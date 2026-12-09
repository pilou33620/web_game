//! Les niveaux : la campagne (35 enquêtes en 5 chapitres) et le mode infini.
//! Une enquête = une configuration de manche (le hasard de la foule change à chaque essai).

use serde_json::{json, Value};

use crate::donnees::*;
use crate::hasard::Hasard;
use crate::sim::Config;

struct Plus {
    ressemblance: u8,
    sosies: usize,
    faux: usize,
    leurres_louches: bool,
    partiel: bool,
    cibles: usize,
    piege: bool,
    equipe: usize,
}
const P0: Plus = Plus { ressemblance: 0, sosies: 0, faux: 0, leurres_louches: false, partiel: false, cibles: 0, piege: false, equipe: 1 };

fn e(nom: &str, decor: &str, mode: &str, meteo: &str, foule: usize, signes: &[&str], p: Plus) -> Config {
    Config {
        nom: nom.into(), decor: decor.into(), mode: mode.into(), meteo: meteo.into(), foule,
        mouvement: signes.iter().find(|x| MOUVEMENTS.contains(x)).unwrap_or(&"libre").to_string(),
        surcouches: signes.iter().filter(|x| SURCOUCHES.contains(x) || SURCOUCHES_FILATURE.contains(x)).map(|s| s.to_string()).collect(),
        contact: signes.contains(&"contact"),
        ressemblance: p.ressemblance, sosies: p.sosies, faux: p.faux, leurres_louches: p.leurres_louches, partiel: p.partiel, cibles: p.cibles, piege: p.piege, equipe: p.equipe,
        ..Config::default()
    }
}

macro_rules! p { ($($k:ident : $v:expr),*) => { Plus { $($k: $v,)* ..P0 } }; }

pub fn chapitres() -> Vec<(&'static str, &'static str, Vec<Config>)> {
    let x = true;
    vec![
        ("Premiers pas", "Un indice à la fois, fiche complète", vec![
            e("L'ombre du sapin", "noel_nuit", "meurtre", "jour", 100, &["nerveux"], P0),
            e("Le cadeau de trop", "noel_jour", "bombe", "jour", 100, &["rode"], P0),
            e("Quai numéro 3", "gare", "pickpocket", "jour", 110, &["contre_courant"], P0),
            e("Un dernier verre", "parc", "poison", "jour", 110, &["fixe"], P0),
            e("Main leste", "festival", "etalage", "jour", 110, &[], P0),
            e("Sur ses talons", "plage", "espion", "jour", 110, &["filature"], P0),
            e("Tour de passe-passe", "stade", "complices", "jour", 120, &["longe"], P0),
        ]),
        ("Le profileur", "Deux indices, météo, faux suspects ; victime signalée au début seulement", vec![
            e("Sous la pluie", "gare", "meurtre", "pluie", 130, &["filature", "fuite"], p!(ressemblance: 1, faux: 3)),
            e("Coup d'envoi", "stade", "bombe", "jour", 140, &["contre_courant", "nerveux"], p!(faux: 4)),
            e("Nuit blanche", "festival", "pickpocket", "nuit", 140, &["rode", "fuite"], p!(ressemblance: 1, faux: 3)),
            e("Brume de Noël", "noel_nuit", "poison", "brouillard", 130, &["faux_pretexte", "nerveux"], p!(faux: 3)),
            e("Le kiosque", "gare", "etalage", "pluie", 140, &["balayage", "fuite"], p!(ressemblance: 1, faux: 4)),
            e("Allées sombres", "parc", "espion", "nuit", 140, &["filature", "contre_surveillance"], p!(faux: 4)),
            e("Le duo de la place", "noel_jour", "complices", "jour", 140, &["rode", "contact"], p!(ressemblance: 1, faux: 3)),
        ]),
        ("Expert", "Profil partiel, sosies et leurres louches", vec![
            e("Marée noire", "plage", "meurtre", "nuit", 170, &["fixe", "nerveux", "fuite"], p!(ressemblance: 2, sosies: 2, faux: 6, leurres_louches: x, partiel: x)),
            e("Heure de pointe", "gare", "bombe", "brouillard", 180, &["contre_courant", "nerveux", "fuite"], p!(ressemblance: 2, faux: 7, leurres_louches: x, partiel: x)),
            e("Pluie de confettis", "festival", "complices", "pluie", 170, &["bouclier", "contact", "balayage"], p!(ressemblance: 2, faux: 6, leurres_louches: x, partiel: x)),
            e("Le banc vide", "parc", "poison", "brouillard", 170, &["sorties", "nerveux", "fuite"], p!(ressemblance: 2, sosies: 2, faux: 6, leurres_louches: x, partiel: x)),
            e("Fin de match", "stade", "pickpocket", "nuit", 190, &["contre_courant", "nerveux", "fuite"], p!(ressemblance: 2, faux: 8, leurres_louches: x, partiel: x)),
            e("Vitrine", "noel_nuit", "etalage", "brouillard", 180, &["faux_pretexte", "saccade", "fuite"], p!(ressemblance: 2, sosies: 3, faux: 7, leurres_louches: x, partiel: x)),
            e("L'agent double", "gare", "espion", "pluie", 200, &["filature", "contre_surveillance", "balayage"], p!(ressemblance: 2, sosies: 3, faux: 8, leurres_louches: x, partiel: x)),
        ]),
        ("Profileur d'élite", "Profils techniques de 3 à 4 signatures, tout est mélangé", vec![
            e("Le marcheur", "gare", "meurtre", "jour", 190, &["errance", "balayage", "saccade"], p!(ressemblance: 2, sosies: 3, faux: 9, partiel: x)),
            e("Sortie de secours", "stade", "bombe", "pluie", 200, &["sorties", "contre_surveillance", "nerveux", "fuite"], p!(ressemblance: 2, faux: 9, partiel: x)),
            e("Dans la foule", "festival", "pickpocket", "nuit", 210, &["bouclier", "saccade", "fuite"], p!(ressemblance: 2, sosies: 2, faux: 10, partiel: x)),
            e("Le connaisseur", "parc", "etalage", "brouillard", 190, &["faux_pretexte", "balayage", "fuite"], p!(ressemblance: 2, sosies: 3, faux: 9, partiel: x)),
            e("Rendez-vous manqué", "gare", "complices", "brouillard", 200, &["errance", "contact", "contre_surveillance"], p!(ressemblance: 2, faux: 10, partiel: x)),
            e("Le dernier verre", "plage", "poison", "pluie", 190, &["faux_pretexte", "contre_surveillance", "saccade", "fuite"], p!(ressemblance: 2, sosies: 3, faux: 10, partiel: x)),
            e("L'ombre", "noel_nuit", "espion", "nuit", 210, &["filature", "contre_surveillance", "saccade", "balayage"], p!(ressemblance: 2, sosies: 4, faux: 10, partiel: x)),
        ]),
        ("Filatures", "Rue commerçante : trouve qui suit la cible, avec les techniques des pros", vec![
            e("Premiers pas dans la rue", "rue", "espion", "jour", 120, &["filature", "synchro"], p!(faux: 3)),
            e("De l'autre côté", "rue", "espion", "jour", 140, &["parallele", "synchro"], p!(faux: 4)),
            e("Le test du demi-tour", "rue", "espion", "jour", 150, &["filature", "demi_tour"], p!(faux: 5, ressemblance: 1)),
            e("Changement de trottoir", "rue", "espion", "pluie", 150, &["parallele", "traverse", "demi_tour"], p!(faux: 5, ressemblance: 1, cibles: 2)),
            e("Le caméléon", "rue", "espion", "pluie", 160, &["filature", "changement", "demi_tour"], p!(faux: 6, ressemblance: 1, piege: x)),
            e("Le relais", "rue", "espion", "jour", 170, &["parallele", "synchro", "traverse"], p!(equipe: 2, faux: 6, ressemblance: 1)),
            e("L'équipe fantôme", "rue", "espion", "nuit", 190, &["filature", "changement", "traverse", "demi_tour", "synchro"], p!(equipe: 3, faux: 8, ressemblance: 2, cibles: 3, piege: x, partiel: x)),
        ]),
    ]
}

/// Toutes les enquêtes, avec les réglages qui montent par chapitre ; (id, chapitre, config).
pub fn enquetes() -> Vec<(String, usize, Config)> {
    let mut l = vec![];
    for (k, (_, _, qs)) in chapitres().into_iter().enumerate() {
        for (j, mut q) in qs.into_iter().enumerate() {
            q.visiteurs = [3, 5, 7, 8, 6][k];
            q.marqueur = if k > 0 { "debut" } else { "toujours" }.into();
            q.leurres_louches |= k >= 1;
            q.reactive = k >= 1;
            if q.cibles == 0 {
                q.cibles = if k == 2 || k == 3 { 1 + j % 3 } else { 1 };
            }
            q.piege |= k >= 2 && j % 2 == 1;
            q.mefiant = k >= 3;
            l.push((format!("{}-{}", k + 1, j + 1), k, q));
        }
    }
    l
}

pub fn enquete(id: &str) -> Option<Config> {
    enquetes().into_iter().find(|e| e.0 == id).map(|e| e.2)
}

/// La campagne pour l'interface (titres, enquêtes et leur fiche).
pub fn campagne() -> Value {
    let toutes = enquetes();
    let ch: Vec<Value> = chapitres().iter().enumerate().map(|(k, (titre, sous, _))| {
        let qs: Vec<Value> = toutes.iter().filter(|e| e.1 == k).map(|(id, _, c)| json!({ "id": id, "nom": c.nom, "decor": c.decor, "mode": c.mode, "meteo": c.meteo })).collect();
        json!({ "titre": titre, "sous": sous, "enquetes": qs })
    }).collect();
    Value::Array(ch)
}

/// Étoiles : 3 si réponse juste en moins de 4 s, 2 en moins de 8 s, 1 sinon (0 si faux).
pub fn etoiles(juste: bool, delai: f64) -> u8 {
    if !juste { 0 } else if delai < 4.0 { 3 } else if delai < 8.0 { 2 } else { 1 }
}

/// Mode infini : la difficulté monte avec le niveau, tout le reste est tiré au hasard.
pub fn infini(niveau: usize, seed: u32) -> Config {
    let n = niveau.max(1);
    let mut r = Hasard::new(seed.wrapping_mul(31).wrapping_add(n as u32));
    let modes = ["meurtre", "bombe", "pickpocket", "poison", "etalage", "espion", "complices"];
    let mode = modes[(n - 1) % modes.len()];
    let decor = if n == 1 {
        "noel_nuit"
    } else if mode == "espion" && r.f() < 0.6 {
        "rue"
    } else {
        let l: Vec<&str> = DECORS.iter().copied().filter(|d| *d != "rue" || ["meurtre", "pickpocket", "espion"].contains(&mode)).collect();
        l.get((r.f() * 7.99) as usize).copied().unwrap_or("gare")
    };
    let meteo = if n < 4 { "jour" } else { ["jour", "jour", "pluie", "brouillard", "nuit"][(r.f() * 5.0) as usize] };
    let nb: usize = if n <= 3 { 1 } else if n <= 8 { 2 } else if n <= 14 { 3 } else { 4 };
    let flux = ["gare", "stade", "festival"].contains(&decor);
    let mut mouvements = vec!["libre", "rode", "fixe", "longe", "bouclier", "errance", "sorties", "faux_pretexte"];
    if flux {
        mouvements.extend(["contre_courant", "contre_courant"]);
    }
    if ["meurtre", "pickpocket", "complices", "espion"].contains(&mode) {
        mouvements.extend(["filature", "filature"]);
    }
    if decor == "rue" {
        mouvements.extend(["parallele", "parallele"]);
    }
    let mouvement = if mode == "espion" { if decor == "rue" && r.f() < 0.5 { "parallele" } else { "filature" } } else { r.tirer(&mouvements) };
    let mut sc: Vec<&str> = SURCOUCHES.to_vec();
    r.melanger(&mut sc);
    let mut surcouches: Vec<String> = sc.into_iter().take(nb.saturating_sub(if mouvement == "libre" { 0 } else { 1 })).map(String::from).collect();
    if mode == "espion" {
        let mut f: Vec<&str> = SURCOUCHES_FILATURE.iter().copied().filter(|x| *x != "traverse" || decor == "rue").collect();
        r.melanger(&mut f);
        surcouches.extend(f.into_iter().take(nb.min(3)).map(String::from));
    }
    Config {
        nom: format!("Niveau {n}"), decor: decor.into(), mode: mode.into(), meteo: meteo.into(), foule: (100 + (n - 1) * 10).min(220), mouvement: mouvement.into(), surcouches,
        contact: mode == "complices" && n >= 6, ressemblance: if n <= 3 { 0 } else if n <= 8 { 1 } else { 2 }, sosies: if n <= 8 { 0 } else { (n - 8).min(6) },
        faux: if n <= 2 { 0 } else { n.min(10) }, visiteurs: (2 + n / 2).min(8), leurres_louches: n >= 4, partiel: n >= 10,
        marqueur: if n >= 5 { "debut" } else { "toujours" }.into(), reactive: n >= 3, cibles: if n >= 7 { 1 + n % 3 } else { 1 }, piege: n >= 8 && n % 2 == 0, mefiant: n >= 10,
        equipe: if mode == "espion" && n >= 12 { 2 + n % 2 } else { 1 }, seed, ..Config::default()
    }
}
