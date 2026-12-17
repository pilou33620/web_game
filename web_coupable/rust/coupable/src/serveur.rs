//! Le serveur local du jeu : sert l'interface (web/) et l'API, fait tourner les manches en direct.
//!
//! Lancement :  coupable            (puis ouvrir http://127.0.0.1:8830)
//! Options   :  --port 8830  --lan  --local  --no-browser  --browser  --no-update
//! Sur un Raspberry Pi (ou un Linux sans écran), le jeu s'ouvre tout seul au réseau local et affiche son
//! adresse ; en mode réseau, l'appairage des web tools (web_tools_commun) protège l'accès.
//! Le serveur seul connaît les coupables : l'interface ne les apprend qu'au verdict.

use std::collections::BTreeMap;
use std::path::{Component, Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::Duration;

use serde_json::{json, Value};
use web_tools_commun::appairage::{self, Garde};
use web_tools_commun::serveur::{decoder_chemin, Reponse, Requete, Serveur};

use crate::donnees::*;
use crate::niveaux;
use crate::sim::{Config, Partie};

pub const PORT: u16 = 8830;
pub const VERSION: &str = env!("CARGO_PKG_VERSION");
/// Manches gardées en mémoire, tous joueurs confondus (les plus anciennes sont oubliées) ; ~3 Mo chacune au plus.
const MANCHES_MAX: usize = 16;

/// La racine du jeu (web/) : le dossier courant s'il contient web/index.html, sinon le premier dossier
/// au-dessus de l'exécutable qui le contient.
pub fn racine() -> &'static Path {
    static R: OnceLock<PathBuf> = OnceLock::new();
    R.get_or_init(|| {
        let cwd = std::env::current_dir().unwrap_or_else(|_| PathBuf::from("."));
        let jeu = |d: &Path| d.join("web").join("index.html").is_file();
        if jeu(&cwd) {
            return cwd;
        }
        let exe = std::env::current_exe().ok().and_then(|e| std::fs::canonicalize(e).ok());
        exe.and_then(|e| e.ancestors().find(|d| jeu(d)).map(Path::to_path_buf)).unwrap_or(cwd)
    })
}

/// Base64 (sans dépendance) : les images de la foule voyagent en entiers 16 bits.
fn base64(o: &[u8]) -> String {
    const A: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut s = String::with_capacity(o.len().div_ceil(3) * 4);
    for c in o.chunks(3) {
        let n = (c[0] as u32) << 16 | (*c.get(1).unwrap_or(&0) as u32) << 8 | *c.get(2).unwrap_or(&0) as u32;
        for k in 0..4 {
            s.push(if k <= c.len() { A[(n >> (18 - 6 * k) & 63) as usize] as char } else { '=' });
        }
    }
    s
}
fn i16s(v: impl Iterator<Item = f64>) -> String {
    let o: Vec<u8> = v.flat_map(|x| ((x * 1000.0).round().clamp(-32768.0, 32767.0) as i16).to_le_bytes()).collect();
    base64(&o)
}
fn graine() -> u32 {
    let n = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(1);
    (n as u32 ^ (n >> 32) as u32).max(1)
}
fn usize_de(v: &Value, k: &str) -> Option<usize> {
    v.get(k).and_then(Value::as_u64).map(|x| x as usize)
}

pub struct App {
    manches: BTreeMap<u64, Partie>,
    suivant: u64,
    pub reseau: Vec<String>,
    pub maj: String,
}

impl Default for App {
    fn default() -> App {
        App { manches: BTreeMap::new(), suivant: 1, reseau: vec![], maj: String::new() }
    }
}

/// Ce que l'interface peut savoir d'une manche au départ (sans les coupables).
fn depart(id: u64, p: &Partie) -> Value {
    let c = &p.cfg;
    let vus = if c.partiel { 1.min(p.signes.len()) } else { p.signes.len() };
    let nb = if c.mode == "complices" { 2 } else { c.equipe.max(1) };
    json!({
        "id": id, "nom": c.nom, "decor": c.decor, "mode": c.mode, "meteo": c.meteo, "seed": c.seed,
        "plan": p.plan.vue(), "agents": p.agents.iter().map(|a| json!({"i": a.i, "look": a.look})).collect::<Vec<_>>(),
        "voitures": if p.voitures.is_empty() { Value::Null } else { json!(p.voitures) },
        "signes": &p.signes[..vus], "caches": p.signes.len() - vus, "partiel": c.partiel, "marqueur": c.marqueur, "mefiant": c.mefiant,
        "nbCoupables": nb, "ciblesAffichees": p.cibles_affichees,
        "point": if c.mode == "bombe" { json!(p.point) } else { Value::Null },
        "table": p.table,
    })
}

/// Le verdict : les coupables, le piège, la fenêtre du replay.
fn verdict(p: &Partie, juste: bool, sauve: bool) -> Value {
    let (de, a) = p.fenetre_replay();
    json!({
        "ok": true, "juste": juste, "sauve": sauve, "coupables": p.coupables, "suspects": p.suspects(), "signes": p.signes,
        "piege": p.piege, "piegeManque": p.piege_manque, "mefiance": p.mefiance, "fenetre": [de, a], "tEvenement": p.t_evenement,
    })
}

impl App {
    fn nouvelle(&mut self, c: Config) -> Value {
        let id = self.suivant;
        self.suivant += 1;
        let p = Partie::creer(c);
        let v = depart(id, &p);
        self.manches.insert(id, p);
        while self.manches.len() > MANCHES_MAX {
            self.manches.pop_first();
        }
        v
    }

    /// Traite une requête de l'API ; rend (code, JSON).
    pub fn api(&mut self, methode: &str, chemin: &str, corps: &[u8]) -> (u16, Value) {
        let e: Value = if corps.is_empty() { json!({}) } else { serde_json::from_slice(corps).unwrap_or(json!({})) };
        let erreur = |code: u16, m: &str| (code, json!({"ok": false, "msg": m}));
        match (methode, chemin) {
            ("GET", "/api/info") => return (200, json!({"version": VERSION, "reseau": self.reseau, "maj": self.maj})),
            ("GET", "/api/donnees") => {
                let mut d = catalogue();
                d["CAMPAGNE"] = niveaux::campagne();
                return (200, d);
            }
            ("POST", "/api/manche") => {
                let seed = e.get("seed").and_then(Value::as_u64).map(|s| s as u32).unwrap_or_else(graine);
                let c = match e.get("type").and_then(Value::as_str) {
                    Some("campagne") => match e.get("id").and_then(Value::as_str).and_then(niveaux::enquete) {
                        Some(c) => c,
                        None => return erreur(404, "enquête inconnue"),
                    },
                    _ => niveaux::infini(usize_de(&e, "niveau").unwrap_or(1), seed),
                };
                return (200, self.nouvelle(Config { seed, ..c }));
            }
            _ => {}
        }
        let Some(id) = e.get("id").and_then(Value::as_u64) else { return erreur(400, "manche ?") };
        let Some(p) = self.manches.get_mut(&id) else { return erreur(404, "manche inconnue (relancez)") };
        let n = p.agents.len();
        match (methode, chemin) {
            ("POST", "/api/avancer") => {
                // la simulation en direct : on calcule jusqu'à l'image demandée, puis on envoie les nouvelles
                let jusqua = usize_de(&e, "jusqua").unwrap_or(0);
                while !p.fini && p.nb_images() <= jusqua {
                    p.avancer();
                }
                let (de, a) = (usize_de(&e, "depuis").unwrap_or(0).min(p.nb_images()), p.nb_images());
                let tours = std::f64::consts::TAU;
                let images = i16s(p.histo[de * n * CANAUX..a * n * CANAUX].iter().enumerate().map(|(k, &x)| {
                    let x = x as f64;
                    if k % CANAUX == 2 { x - (x / tours).round() * tours } else { x } // (cap ramené dans ±π)
                }));
                let nv = p.voitures.len();
                let voitures = i16s(p.histo_v[de * nv..a * nv].iter().map(|&z| z as f64));
                let t = p.t;
                let morts: Vec<Value> = p.agents.iter().filter(|a| a.mort >= 0.0).map(|a| json!({"i": a.i, "t": a.mort})).collect();
                let looks: Vec<Value> = p.agents.iter().filter(|a| a.look2.is_some() && a.t_look2 <= t + 0.5).map(|a| json!({"i": a.i, "look2": a.look2, "t": a.t_look2})).collect();
                let bombe = if p.fini { p.objets.iter().position(|o| o.bombe) } else { None };
                (200, json!({"ok": true, "depuis": de, "n": a, "images": images, "voitures": voitures, "objets": p.objets, "morts": morts, "looks": looks, "tEvenement": p.t_evenement, "fini": p.fini, "bombe": bombe}))
            }
            ("POST", "/api/alerter") => {
                let i = usize_de(&e, "i").unwrap_or(usize::MAX);
                p.alerter(i);
                (200, json!({"ok": true})) // (pas « repéré » : l'inspecteur réseau dirait qui est coupable)
            }
            ("POST", "/api/arreter") => {
                let Some(i) = usize_de(&e, "i").filter(|&i| i < n) else { return erreur(400, "suspect ?") };
                let t = e.get("t").and_then(Value::as_f64).unwrap_or(DUREE);
                while !p.fini && p.t < t {
                    p.avancer();
                }
                let juste = p.coupables.contains(&i);
                let avant = p.t_evenement < 0.0 || t < p.t_evenement;
                (200, verdict(p, juste, juste && avant))
            }
            ("POST", "/api/question") => {
                while !p.fini {
                    p.avancer();
                }
                (200, json!({"ok": true, "suspects": p.suspects(), "nb": p.coupables.len()}))
            }
            ("POST", "/api/repondre") => {
                while !p.fini {
                    p.avancer();
                }
                let choix: Vec<usize> = e.get("choix").and_then(Value::as_array).map(|l| l.iter().filter_map(Value::as_u64).map(|x| x as usize).collect()).unwrap_or_default();
                let juste = choix.len() == p.coupables.len() && choix.iter().all(|i| p.coupables.contains(i));
                (200, verdict(p, juste, false))
            }
            _ => erreur(404, "inconnu"),
        }
    }
}

/// Liste blanche : une extension absente de la table n'est pas servie (404).
fn type_mime(p: &Path) -> Option<&'static str> {
    Some(match p.extension().and_then(|x| x.to_str()).unwrap_or("") {
        "html" => "text/html; charset=utf-8",
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "json" => "application/json; charset=utf-8",
        "png" => "image/png",
        "svg" => "image/svg+xml",
        "ico" => "image/x-icon",
        _ => return None,
    })
}

/// Un fichier de web/, rien hors de ce dossier : chemin décodé, chaque segment ordinaire et sans point en tête,
/// une extension de la table ; sinon 404.
fn fichier(chemin: &str) -> Reponse {
    let introuvable = || Reponse::texte(404, "introuvable");
    let rel = decoder_chemin(if chemin == "/" { "index.html" } else { chemin.trim_start_matches('/') });
    let p = Path::new(&rel);
    let sur = p.components().all(|c| matches!(c, Component::Normal(s) if !s.to_string_lossy().starts_with('.')));
    let Some(mime) = type_mime(p) else { return introuvable() };
    if !sur {
        return introuvable();
    }
    match std::fs::read(racine().join("web").join(p)) {
        Ok(o) => Reponse::new(200, mime, o),
        Err(_) => introuvable(),
    }
}

static GARDE: OnceLock<Garde> = OnceLock::new();
fn garde() -> &'static Garde {
    GARDE.get().expect("garde non initialisée")
}

fn servir(r: &mut Requete, app: &Arc<Mutex<App>>) -> Reponse {
    if let Some(rep) = garde().filtrer(r) {
        return rep;
    }
    let chemin = r.chemin().to_string();
    if !chemin.starts_with("/api/") {
        if !r.lecture() {
            return Reponse::texte(405, "méthode refusée");
        }
        return fichier(&chemin);
    }
    let corps = if r.lecture() {
        Vec::new()
    } else {
        match r.lire_corps(64 * 1024) {
            Ok(c) => c,
            Err(_) => return Reponse::json(413, &json!({"ok": false, "msg": "requête trop grosse"})),
        }
    };
    let methode = r.methode.clone();
    let (code, v) = {
        let mut a = app.lock().unwrap_or_else(|e| e.into_inner());
        std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| a.api(&methode, &chemin, &corps))).unwrap_or_else(|_| (500, json!({"ok": false, "msg": "erreur interne du moteur"})))
    };
    Reponse::json(code, &v)
}

// ---------------------------------------------------------------------- lancement

#[derive(Debug, Default, PartialEq)]
pub struct Args {
    pub port: u16,
    pub lan: bool,
    pub local: bool,
    pub no_browser: bool,
    pub browser: bool,
    pub no_update: bool,
}

pub const USAGE: &str = "usage: coupable [--port 8830] [--lan | --local] [--no-browser | --browser] [--no-update]";

pub fn lire_args(argv: &[String]) -> Result<Args, String> {
    let mut a = Args { port: PORT, ..Default::default() };
    let mut i = 0;
    while i < argv.len() {
        let x = argv[i].as_str();
        let (cle, val) = match x.split_once('=') {
            Some((k, v)) => (k, Some(v.to_string())),
            None => (x, None),
        };
        match cle {
            "--port" => {
                let v = match val {
                    Some(v) => v,
                    None => {
                        i += 1;
                        argv.get(i).cloned().ok_or("--port attend un nombre")?
                    }
                };
                a.port = v.parse().map_err(|_| format!("port invalide : {v}"))?;
            }
            "--lan" if val.is_none() => a.lan = true,
            "--local" if val.is_none() => a.local = true,
            "--no-browser" if val.is_none() => a.no_browser = true,
            "--browser" if val.is_none() => a.browser = true,
            "--no-update" if val.is_none() => a.no_update = true,
            _ => return Err(format!("option inconnue : {x}")),
        }
        i += 1;
    }
    Ok(a)
}

fn est_raspberry() -> bool {
    std::fs::read_to_string("/proc/device-tree/model").map(|m| m.contains("Raspberry")).unwrap_or(false)
}

fn sans_ecran() -> bool {
    cfg!(target_os = "linux") && std::env::var_os("DISPLAY").is_none() && std::env::var_os("WAYLAND_DISPLAY").is_none()
}

fn ouvrir_navigateur(url: &str) {
    let r = if cfg!(target_os = "windows") {
        Command::new("cmd").args(["/C", "start", "", url]).stdout(Stdio::null()).stderr(Stdio::null()).spawn()
    } else if cfg!(target_os = "macos") {
        Command::new("open").arg(url).spawn()
    } else {
        Command::new("xdg-open").arg(url).stdout(Stdio::null()).stderr(Stdio::null()).spawn()
    };
    if r.is_err() {
        println!("Ouvrez {url} dans votre navigateur.");
    }
}

/// Mise à jour par git (avance rapide seulement). Rend vrai si le code a changé.
fn mise_a_jour() -> Result<bool, String> {
    let git = |args: &[&str]| -> Result<String, String> {
        let o = Command::new("git").args(args).current_dir(racine()).env("GIT_TERMINAL_PROMPT", "0").stdin(Stdio::null()).output().map_err(|e| e.to_string())?;
        if o.status.success() {
            Ok(String::from_utf8_lossy(&o.stdout).trim().to_string())
        } else {
            Err(String::from_utf8_lossy(&o.stderr).trim().to_string())
        }
    };
    if !racine().join(".git").exists() {
        return Ok(false);
    }
    let avant = git(&["rev-parse", "HEAD"])?;
    git(&["fetch", "--quiet", "origin"])?;
    if git(&["merge", "--ff-only", "--quiet", "@{u}"]).is_err() {
        return Err("modifications locales : mise à jour mise de côté".into());
    }
    Ok(git(&["rev-parse", "HEAD"])? != avant)
}

pub fn main() {
    let argv: Vec<String> = std::env::args().skip(1).collect();
    let args = match lire_args(&argv) {
        Ok(a) => a,
        Err(e) => {
            eprintln!("{USAGE}\ncoupable: {e}");
            std::process::exit(2);
        }
    };
    let _ = std::env::set_current_dir(racine());
    let auto = est_raspberry() || sans_ecran();
    let reseau = !args.local && (args.lan || auto);
    let srv = match Serveur::ouvrir(args.port, reseau, 1) {
        Ok(s) => s,
        Err(_) => {
            println!("\nImpossible d'ouvrir le port {}. Le jeu tourne peut-être déjà : essayez --port {}.", args.port, args.port + 1);
            std::process::exit(1);
        }
    };
    let mut app = App::default();
    if !args.no_update {
        match mise_a_jour() {
            Ok(true) if std::env::var_os("COUPABLE_RELANCEUR").is_some() => {
                println!("Nouvelle version installée : relance du jeu…");
                std::process::exit(75); // demarrer_WEB_COUPABLE recompile et relance
            }
            Ok(true) => app.maj = "Nouvelle version téléchargée : relancez le jeu pour en profiter.".into(),
            Ok(false) => app.maj = "Le jeu est à jour.".into(),
            Err(e) => app.maj = format!("Pas de mise à jour ({e})."),
        }
    }
    let _ = GARDE.set(Garde::new("Trouve le coupable", reseau, None, None));
    garde().brancher(&srv);
    let port = srv.port();
    let adresses = if reseau { appairage::adresses_poste() } else { Vec::new() };
    app.reseau = adresses.iter().map(|ip| garde().adresse(ip, port)).collect();
    let url = format!("http://127.0.0.1:{port}");
    println!("\n  Trouve le coupable {VERSION} — {url}");
    if reseau {
        println!("\n   Pour jouer depuis un téléphone, une tablette ou un PC du réseau local, ouvrez :\n");
        for a in &app.reseau {
            println!("      {a}");
        }
        let _ = std::fs::write(racine().join("adresse-reseau.txt"), app.reseau.join("\n") + "\n");
        garde().annoncer();
    }
    if !app.maj.is_empty() {
        println!("  {}", app.maj);
    }
    let app = Arc::new(Mutex::new(app));
    if args.browser || (!args.no_browser && !auto) {
        let u = url.clone();
        std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(700));
            ouvrir_navigateur(&u);
        });
    }
    srv.servir(Arc::new(move |r: &mut Requete| servir(r, &app)));
}

#[cfg(test)]
mod essais {
    use super::*;

    #[test]
    fn ligne_de_commande() {
        let a = |l: &[&str]| l.iter().map(|x| x.to_string()).collect::<Vec<_>>();
        let x = lire_args(&a(&["--port", "9000", "--lan", "--no-browser"])).unwrap();
        assert_eq!((x.port, x.lan, x.no_browser), (9000, true, true));
        assert_eq!(lire_args(&[]).unwrap().port, PORT);
        assert!(lire_args(&a(&["--port"])).is_err());
        assert!(lire_args(&a(&["--inconnu"])).is_err());
    }

    #[test]
    fn fichiers_de_web() {
        let code = |p: &str| fichier(p).code;
        for ok in ["/", "/index.html", "/js/jeu.js", "/js/%6aeu.js"] {
            assert_eq!(code(ok), 200, "{ok}");
        }
        for non in ["/../Cargo.toml", "/%2e%2e/Cargo.toml", "/js/../../Cargo.toml", "/js/", "/.git/HEAD", "/lib/three/LICENSE"] {
            assert_eq!(code(non), 404, "{non}");
        }
    }

    #[test]
    fn base64_juste() {
        assert_eq!(base64(b"Man"), "TWFu");
        assert_eq!(base64(b"Ma"), "TWE=");
        assert_eq!(base64(b"M"), "TQ==");
    }

    #[test]
    fn deroule_api() {
        let mut app = App::default();
        let (c, d) = app.api("GET", "/api/donnees", b"");
        assert_eq!(c, 200);
        assert_eq!(d["CAMPAGNE"].as_array().unwrap().len(), 5);
        let (c, m) = app.api("POST", "/api/manche", br#"{"type":"campagne","id":"5-6","seed":3}"#);
        assert_eq!(c, 200);
        assert!(m.get("coupables").is_none(), "les coupables ne sortent pas au départ");
        assert_eq!(m["nbCoupables"], 2);
        let id = m["id"].as_u64().unwrap();
        let (_, a) = app.api("POST", "/api/avancer", format!(r#"{{"id":{id},"depuis":0,"jusqua":90}}"#).as_bytes());
        assert_eq!(a["n"], 91);
        let n = m["agents"].as_array().unwrap().len();
        assert_eq!(a["images"].as_str().unwrap().len(), (91 * n * CANAUX * 2).div_ceil(3) * 4);
        let (_, q) = app.api("POST", "/api/question", format!(r#"{{"id":{id}}}"#).as_bytes());
        let sus: Vec<u64> = q["suspects"].as_array().unwrap().iter().map(|x| x.as_u64().unwrap()).collect();
        assert_eq!(sus.len(), 4);
        let (_, v) = app.api("POST", "/api/repondre", format!(r#"{{"id":{id},"choix":[{},{}]}}"#, sus[0], sus[1]).as_bytes());
        let coupables: Vec<u64> = v["coupables"].as_array().unwrap().iter().map(|x| x.as_u64().unwrap()).collect();
        assert_eq!(v["juste"], coupables.contains(&sus[0]) && coupables.contains(&sus[1]));
        let (_, v) = app.api("POST", "/api/arreter", format!(r#"{{"id":{id},"i":{},"t":20}}"#, coupables[0]).as_bytes());
        assert_eq!((v["juste"].as_bool(), v["sauve"].as_bool()), (Some(true), Some(false)));
        assert_eq!(app.api("POST", "/api/avancer", br#"{"id":999}"#).0, 404);
        let (_, i) = app.api("POST", "/api/manche", br#"{"type":"infini","niveau":12}"#);
        assert_eq!(i["nom"], "Niveau 12");
    }
}
