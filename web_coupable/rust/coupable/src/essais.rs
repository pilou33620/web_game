//! Vérifie la logique des manches et le profilage sur beaucoup de graines : cargo test --release

use std::collections::{BTreeMap, HashSet};

use crate::donnees::*;
use crate::niveaux::{enquetes, infini};
use crate::plan::{dist, pt};
use crate::sim::{normaliser, Config, EtatObjet, Partie, Vise};

fn jouer(c: Config) -> Partie {
    let mut p = Partie::creer(c);
    while !p.fini {
        p.avancer();
    }
    p
}
fn cfg(mode: &str, decor: &str, mouvement: &str, seed: u32) -> Config {
    Config { mode: mode.into(), decor: decor.into(), mouvement: mouvement.into(), seed, ..Config::default() }
}
struct S {
    x: f64,
    z: f64,
    v: f64,
    r: f64,
}
fn serie(p: &Partie, i: usize, de: f64, a: f64) -> Vec<S> {
    ((de * HZ).round() as usize..=(a * HZ).round() as usize)
        .map(|k| S { x: p.canal(k, i, 0), z: p.canal(k, i, 1), v: p.canal(k, i, 3), r: p.canal(k, i, 4) })
        .collect()
}
fn moy(l: &[f64]) -> f64 {
    if l.is_empty() { f64::NAN } else { l.iter().sum::<f64>() / l.len() as f64 }
}
fn cote(x: f64) -> f64 {
    if x >= 0.0 { 1.0 } else { -1.0 }
}

fn verifier(p: &Partie, msg: &str) {
    assert_eq!(p.nb_images(), (DUREE * HZ) as usize + 1, "{msg}");
    assert!(p.t_evenement > 0.0 && p.t_evenement < 18.6, "{msg} : méfait à {:.2}", p.t_evenement);
    let s = p.suspects();
    assert_eq!(s.iter().collect::<HashSet<_>>().len(), p.coupables.len() + 2, "{msg}");
    for c in &p.coupables {
        assert!(s.contains(c), "{msg}");
    }
    let m = p.cfg.mode.as_str();
    if m == "meurtre" || m == "poison" {
        assert!(p.agents[p.victime.unwrap()].mort > 0.0, "{msg} : la victime n'est pas tombée");
    }
    if m == "meurtre" || m == "poison" {
        // elle ne tombe pas sur le coup : quelques secondes plus tard, ailleurs
        let v = p.victime.unwrap();
        let tm = p.agents[v].mort;
        assert!(tm > p.t_evenement + 0.5 || tm >= DUREE - 1.1, "{msg} : morte sur le coup ({:.2} / {:.2})", tm, p.t_evenement);
    }
    if m == "bombe" {
        assert_eq!(p.objets.iter().filter(|o| o.bombe).count(), 1, "{msg}");
    }
    if m == "pickpocket" || m == "complices" {
        assert!(p.agents[p.victime.unwrap()].vole, "{msg}");
    }
    if m == "etalage" {
        assert!(p.objets.iter().any(|o| matches!(o.apres, Some(EtatObjet::Porte(i)) if i == p.coupables[0])), "{msg} : rien volé");
    }
    if m == "complices" {
        assert!(p.agents[p.coupables[1]].agite.is_some(), "{msg} : pas de diversion");
    }
    for a in &p.agents {
        assert!(a.x.abs() <= W / 2.0 && a.z.abs() <= D / 2.0, "{msg}");
        for c in &p.plan.obstacles {
            assert!((a.x - c.x).hypot(a.z - c.z) > c.r - 0.06, "{msg} : agent dans un obstacle");
        }
    }
    let (de, a) = p.fenetre_replay();
    assert!(de < a && a < p.nb_images(), "{msg}");
    if let Some(rue) = &p.plan.rue {
        let nv = p.voitures.len();
        for k in (0..p.nb_images()).step_by(5) {
            for i in 0..p.agents.len() {
                let (x, z) = (p.canal(k, i, 0), p.canal(k, i, 1));
                assert!(!(x.abs() < 2.2 && rue.passages.iter().all(|zc| (z - zc).abs() > 0.8)), "{msg} : piéton sur la chaussée");
                for (j, c) in p.voitures.iter().enumerate() {
                    let cz = p.histo_v[k * nv + j] as f64;
                    assert!((x - c.x).hypot(z - cz) > 0.75, "{msg} : voiture sur un piéton à {:.1} s", k as f64 / HZ);
                }
            }
        }
    }
}

#[test]
fn manches_jouables() {
    let mut n = 0;
    let t0 = std::time::Instant::now();
    for (mode, ..) in MODES {
        for decor in DECORS {
            for meteo in METEOS {
                for seed in 1..=2 {
                    let c = Config {
                        mode: mode.into(), decor: decor.into(), meteo: meteo.into(), seed, foule: 160, faux: 4, leurres_louches: true, mouvement: "rode".into(),
                        nerveux: true, fuite: true, ressemblance: 2, ..Config::default()
                    };
                    verifier(&jouer(c), &format!("{mode}/{decor}/{meteo}/{seed}"));
                    n += 1;
                }
            }
        }
    }
    for mv in MOUVEMENTS {
        for (mode, ..) in MODES {
            let c = Config { surcouches: SURCOUCHES.iter().map(|s| s.to_string()).collect(), contact: true, foule: 170, faux: 6, ..cfg(mode, "gare", mv, 5) };
            verifier(&jouer(c), &format!("{mv}/{mode}"));
            n += 1;
        }
    }
    for (id, _, q) in enquetes() {
        for seed in 1..=8 {
            verifier(&jouer(Config { seed, ..q.clone() }), &format!("enquête {id} graine {seed}"));
            n += 1;
        }
    }
    for niv in 1..=30 {
        for seed in 1..=4 {
            verifier(&jouer(infini(niv, seed)), &format!("infini {niv}/{seed}"));
            n += 1;
        }
    }
    println!("OK — {n} manches, {:.0} ms par manche", t0.elapsed().as_millis() as f64 / n as f64);
}

#[test]
fn profilage_visible() {
    let mut m: BTreeMap<&str, Vec<f64>> = BTreeMap::new();
    let mut ajout = |k: &'static str, v: f64| m.entry(k).or_default().push(v);
    let avant = |p: &Partie| serie(p, p.coupables[0], 2.0, p.t_action - 0.3);
    for seed in 1..=10 {
        let p = jouer(cfg("pickpocket", "gare", "contre_courant", seed));
        let c = serie(&p, p.coupables[0], 0.5, p.t_action - 0.5);
        ajout("contre", (c.last().unwrap().z - c[0].z) / (c.len() as f64 / HZ));
        let p = jouer(cfg("meurtre", "noel_nuit", "filature", seed));
        let (a, v) = (serie(&p, p.coupables[0], 2.0, p.t_action - 0.3), serie(&p, p.victime.unwrap(), 2.0, p.t_action - 0.3));
        ajout("filature", moy(&a.iter().zip(&v).map(|(p, q)| (p.x - q.x).hypot(p.z - q.z)).collect::<Vec<_>>()));
        let p = jouer(cfg("bombe", "parc", "fixe", seed));
        ajout("fixe", moy(&serie(&p, p.coupables[0], 4.0, p.t_action - 0.3).iter().map(|s| s.v).collect::<Vec<_>>()));
        let p = jouer(cfg("poison", "plage", "longe", seed));
        ajout("longe", moy(&serie(&p, p.coupables[0], 3.0, p.t_action - 0.3).iter().map(|s| (W / 2.0 - s.x.abs()).min(D / 2.0 - s.z.abs())).collect::<Vec<_>>()));
        let p = jouer(Config { fuite: true, ..cfg("meurtre", "festival", "rode", seed) });
        let ap = serie(&p, p.coupables[0], p.t_evenement + 1.0, DUREE.min(p.t_evenement + 2.5));
        let foule: Vec<f64> = (0..p.agents.len()).flat_map(|i| serie(&p, i, 5.0, 7.0)).map(|s| s.v).collect();
        ajout("fuite", moy(&ap.iter().map(|s| s.v).collect::<Vec<_>>()) / moy(&foule));
        let p = jouer(cfg("meurtre", "parc", "errance", seed));
        ajout("errance", moy(&avant(&p).iter().map(|s| s.v).collect::<Vec<_>>()));
        let p = jouer(Config { surcouches: vec!["balayage".into()], ..cfg("meurtre", "parc", "libre", seed) });
        ajout("balayage", moy(&avant(&p).iter().filter(|s| s.v > 0.2).map(|s| s.r.abs()).collect::<Vec<_>>()));
        let p = jouer(Config { surcouches: vec!["contre_surveillance".into()], ..cfg("pickpocket", "parc", "libre", seed) });
        let l = avant(&p);
        ajout("contreFilature", (1..l.len()).filter(|&j| l[j].r.abs() > 1.4 && l[j - 1].r.abs() <= 1.4).count() as f64);
        let p = jouer(cfg("poison", "noel_nuit", "faux_pretexte", seed));
        let l: Vec<f64> = serie(&p, p.coupables[0], 5.0, p.t_action - 0.3).iter().filter(|s| s.v < 0.1).map(|s| s.r.abs()).collect();
        ajout("pretexte", if l.is_empty() { 0.0 } else { moy(&l) });
        let p = jouer(Config { contact: true, ..cfg("complices", "parc", "libre", seed) });
        let (a, b) = (serie(&p, p.coupables[0], 1.0, p.t_action - 2.2), serie(&p, p.coupables[1], 1.0, p.t_action - 2.2));
        ajout("contact", a.iter().zip(&b).map(|(p, q)| (p.x - q.x).hypot(p.z - q.z)).fold(9.0, f64::min));
        let p = jouer(cfg("espion", "rue", "parallele", seed));
        let (a, v) = (serie(&p, p.coupables[0], 3.0, 9.0), serie(&p, p.cible.unwrap(), 3.0, 9.0));
        ajout("enFace", moy(&a.iter().zip(&v).map(|(p, q)| if cote(p.x) != cote(q.x) { 1.0 } else { 0.0 }).collect::<Vec<_>>()));
        ajout("hauteur", moy(&a.iter().zip(&v).map(|(p, q)| (p.z - q.z).abs()).collect::<Vec<_>>()));
        for synchro in [true, false] {
            let p = jouer(Config { surcouches: if synchro { vec!["synchro".into()] } else { vec![] }, ..cfg("espion", "rue", "filature", seed) });
            let (a, v) = (serie(&p, p.coupables[0], 2.0, 19.0), serie(&p, p.cible.unwrap(), 2.0, 19.0));
            let l: Vec<f64> = a.iter().zip(&v).filter(|(p, q)| q.v < 0.1 && (p.x - q.x).hypot(p.z - q.z) < 2.6).map(|(p, _)| p.v).collect();
            ajout(if synchro { "synchro" } else { "sansSynchro" }, if l.is_empty() { 0.0 } else { moy(&l) });
        }
        let p = jouer(Config { surcouches: vec!["demi_tour".into()], ..cfg("espion", "rue", "filature", seed) });
        let td = p.demi_tours[0] + 0.4;
        ajout("demiTour", moy(&serie(&p, p.coupables[0], td, td + 1.6).iter().map(|s| s.v).collect::<Vec<_>>()));
        let p = jouer(Config { equipe: 3, surcouches: vec!["changement".into()], ..cfg("espion", "parc", "filature", seed) });
        let ci = p.cible.unwrap();
        let (mut dans, mut hors) = (vec![], vec![]);
        for &i in &p.coupables {
            let (d0, d1) = p.agents[i].fenetre.unwrap();
            assert!(p.agents[i].look2.is_some(), "changement d'apparence absent");
            let dd: Vec<(f64, f64)> = (30..585).map(|k| (k as f64 / HZ, (p.canal(k, i, 0) - p.canal(k, ci, 0)).hypot(p.canal(k, i, 1) - p.canal(k, ci, 1)))).collect();
            dans.push(moy(&dd.iter().filter(|x| x.0 > d0 + 2.0 && x.0 < d1).map(|x| x.1).collect::<Vec<_>>()));
            hors.push(moy(&dd.iter().filter(|x| x.0 < d0 - 0.5 || x.0 > d1 + 2.0).map(|x| x.1).collect::<Vec<_>>()));
        }
        ajout("relaisDans", moy(&dans.into_iter().filter(|x| x.is_finite()).collect::<Vec<_>>()));
        ajout("relaisHors", moy(&hors.into_iter().filter(|x| x.is_finite()).collect::<Vec<_>>()));
        let p = jouer(Config { reactive: true, ..cfg("pickpocket", "rue", "filature", seed) });
        ajout("reaction", if p.agents[p.cible.unwrap()].t_reaction > 0.0 { 1.0 } else { 0.0 });
        let p = jouer(Config { surcouches: vec!["nerveux".into()], cibles: 3, piege: true, ..cfg("meurtre", "parc", "filature", seed) });
        let g = p.piege.unwrap();
        let Some(Vise::A(c)) = p.agents[g].cible_perso else { panic!("piège sans cible") };
        let (a, v) = (serie(&p, g, 3.0, 9.0), serie(&p, c, 3.0, 9.0));
        ajout("piege", moy(&a.iter().zip(&v).map(|(p, q)| (p.x - q.x).hypot(p.z - q.z)).collect::<Vec<_>>()));
        let mut p = Partie::creer(Config { cibles: 3, mefiant: true, ..cfg("meurtre", "gare", "rode", seed) });
        while p.t < 4.0 {
            p.avancer();
        }
        let ok = p.alerter(p.coupables[0]);
        while !p.fini {
            p.avancer();
        }
        ajout("mefiance", if ok { 1.0 } else { 0.0 });
        verifier(&p, &format!("méfiance {seed}"));
        // s'approcher de la victime ne trahit personne : des innocents viennent aussi tout près
        let p = jouer(Config { visiteurs: 5, ..cfg("meurtre", "noel_nuit", "libre", seed) });
        let v = p.victime.unwrap();
        let mut proches = HashSet::new();
        for k in (0..(p.t_evenement * HZ).round() as usize).step_by(3) {
            let vp = pt(p.canal(k, v, 0), p.canal(k, v, 1));
            for i in 0..p.agents.len() {
                if i != v && !p.coupables.contains(&i) && dist(pt(p.canal(k, i, 0), p.canal(k, i, 1)), vp) < 0.9 {
                    proches.insert(i);
                }
            }
        }
        ajout("approches", proches.len() as f64);
        // la victime tombe ailleurs et plus tard : le tueur est déjà loin
        let (v, c) = (p.victime.unwrap(), p.coupables[0]);
        let (te, tm) = (p.t_evenement, p.agents[v].mort);
        let k = |t: f64| (t * HZ).round() as usize;
        let pos = |i: usize, t: f64| pt(p.canal(k(t), i, 0), p.canal(k(t), i, 1));
        ajout("chuteLoin", dist(pos(v, te), pos(v, tm)));
        ajout("tueurLoin", dist(pos(c, tm), pos(v, tm)));
    }
    let r: BTreeMap<&str, f64> = m.iter().map(|(k, l)| (*k, (moy(l) * 100.0).round() / 100.0)).collect();
    println!("profilage : {r:?}");
    let g = |k: &str| r[k];
    assert!(g("contre") > 0.4, "contre-courant invisible");
    assert!(g("filature") > 1.2 && g("filature") < 3.2, "filature invisible");
    assert!(g("fixe") < 0.25, "guet invisible");
    assert!(g("longe") < 1.8, "périphérie invisible");
    assert!(g("fuite") > 1.4, "fuite invisible");
    assert!(g("chuteLoin") > 1.5 && g("tueurLoin") > 2.0, "la victime tombe sur place, à côté du tueur");
    assert!(g("approches") >= 4.0, "trop peu d'innocents s'approchent de la victime");
    assert!(g("errance") > 0.55, "errance invisible");
    assert!(g("balayage") > 0.6, "hypervigilance invisible");
    assert!(g("contreFilature") >= 1.5, "contre-filature invisible");
    assert!(g("pretexte") > 0.6, "faux prétexte invisible");
    assert!(g("contact") < 0.9, "contact furtif invisible");
    assert!(g("enFace") > 0.6 && g("hauteur") < 2.4, "filature en parallèle invisible");
    assert!(g("synchro") < 0.2 && g("sansSynchro") > g("synchro") + 0.1, "synchronisation invisible");
    assert!(g("demiTour") < 0.2, "réaction au demi-tour invisible");
    assert!(g("relaisDans") < g("relaisHors") - 1.0, "relais invisible");
    assert!(g("reaction") >= 0.5, "la victime ne réagit pas");
    assert!(g("piege") < 3.5, "le piège ne suit pas sa propre cible");
    assert_eq!(g("mefiance"), 1.0, "méfiance inactive");
}

#[test]
fn meme_graine_meme_manche() {
    let c = normaliser(cfg("espion", "rue", "parallele", 42));
    let (a, b) = (jouer(c.clone()), jouer(c));
    assert_eq!(a.histo, b.histo);
}
