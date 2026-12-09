//! Le décor d'une manche : objets dessinés, cercles de collision, points d'intérêt, endroits où poser un cadeau.

use std::collections::HashMap;
use std::f64::consts::PI;

use serde::Serialize;
use serde_json::{json, Map, Value};

use crate::donnees::W;
use crate::hasard::Hasard;

#[derive(Clone, Copy, Debug, Default, Serialize, PartialEq)]
pub struct Pt {
    pub x: f64,
    pub z: f64,
}
pub const fn pt(x: f64, z: f64) -> Pt {
    Pt { x, z }
}
pub fn dist(a: Pt, b: Pt) -> f64 {
    (a.x - b.x).hypot(a.z - b.z)
}

#[derive(Clone, Copy, Debug, Serialize)]
pub struct Cercle {
    pub x: f64,
    pub z: f64,
    pub r: f64,
}
const fn c(x: f64, z: f64, r: f64) -> Cercle {
    Cercle { x, z, r }
}

#[derive(Clone, Debug)]
pub struct Objet {
    pub genre: &'static str,
    pub x: f64,
    pub z: f64,
    pub cols: Vec<Cercle>,
    pub extra: Map<String, Value>,
}

#[derive(Clone, Debug)]
pub struct Etal {
    pub x: f64,
    pub z: f64,
    pub rot: f64,
    pub comptoir: Pt,
    pub slots: Vec<Pt>, // posés à 0,62 de haut sur le comptoir
}

#[derive(Clone, Debug)]
pub struct Rue {
    pub route: f64,
    pub passages: Vec<f64>,
}

#[derive(Clone, Debug)]
pub struct Plan {
    pub objets: Vec<Objet>,
    pub obstacles: Vec<Cercle>,
    grille: HashMap<i64, Vec<usize>>,
    pub attractions: Vec<Pt>,
    pub depots: Vec<Pt>,
    pub lampes: Vec<Pt>,
    pub etal: Etal,
    pub flux: Option<Pt>,
    pub rue: Option<Rue>,
    pub tables: Vec<Pt>,
}

impl Plan {
    /// Les obstacles voisins d'un point (rangés par case de 1 m : on ne teste que ceux-là).
    pub fn pres(&self, x: f64, z: f64) -> impl Iterator<Item = &Cercle> {
        self.grille.get(&cle(x.floor() as i64, z.floor() as i64)).into_iter().flatten().map(|&k| &self.obstacles[k])
    }

    /// Ce que l'interface dessine (objets et leurs réglages, lampes, étal, rue).
    pub fn vue(&self) -> Value {
        let objets: Vec<Value> = self
            .objets
            .iter()
            .map(|o| {
                let mut m = Map::new();
                m.insert("type".into(), json!(o.genre));
                m.insert("x".into(), json!(o.x));
                m.insert("z".into(), json!(o.z));
                for (k, v) in &o.extra {
                    m.insert(k.clone(), v.clone());
                }
                Value::Object(m)
            })
            .collect();
        json!({
            "objets": objets, "lampes": self.lampes,
            "etal": {"x": self.etal.x, "z": self.etal.z, "rot": self.etal.rot, "comptoir": self.etal.comptoir},
            "rue": self.rue.as_ref().map(|r| json!({"route": r.route, "passages": r.passages})),
        })
    }
}

fn cle(x: i64, z: i64) -> i64 {
    x * 1000 + z
}

struct Fab {
    objets: Vec<Objet>,
    attractions: Vec<Pt>,
    depots: Vec<Pt>,
    lampes: Vec<Pt>,
}

impl Fab {
    fn o(&mut self, genre: &'static str, x: f64, z: f64, cols: Vec<Cercle>, extra: Value) {
        let extra = match extra {
            Value::Object(m) => m,
            _ => Map::new(),
        };
        self.objets.push(Objet { genre, x, z, cols, extra });
    }
    fn guirlande(&mut self, a: Pt, b: Pt) {
        self.o("guirlande", (a.x + b.x) / 2.0, (a.z + b.z) / 2.0, vec![], json!({"a": a, "b": b}));
    }
    fn banc(&mut self, x: f64, z: f64, r: f64) {
        self.o("banc", x, z, vec![c(x - 0.4, z, 0.35), c(x + 0.4, z, 0.35)], json!({"rot": r}));
        self.attractions.extend([pt(x, z + 0.6), pt(x, z - 0.6)]);
        self.depots.extend([pt(x + 0.95, z), pt(x - 0.95, z)]);
    }
    fn lampe(&mut self, x: f64, z: f64, genre: &'static str) {
        self.o(genre, x, z, vec![c(x, z, 0.1)], json!({}));
        self.lampes.push(pt(x, z));
    }
    fn table(&mut self, x: f64, z: f64) {
        self.o("table", x, z, vec![c(x, z, 0.38)], json!({}));
    }
    fn obstacles(&self) -> Vec<Cercle> {
        self.objets.iter().flat_map(|o| o.cols.iter().copied()).collect()
    }
}

pub fn plan(decor: &str, rnd: &mut Hasard, meteo: &str) -> Plan {
    let mut f = Fab { objets: vec![], attractions: vec![], depots: vec![], lampes: vec![] };
    let mut flux = None;
    let mut rue = None;
    let mut etal_fixe: Option<(Pt, f64)> = None;
    match decor {
        "noel_nuit" => {
            f.o("sapin", 0.0, -6.4, vec![c(0.0, -6.4, 1.25)], json!({}));
            f.attractions.extend([pt(-1.4, -4.8), pt(1.4, -4.8), pt(0.0, -4.6)]);
            for s in [-1.0, 1.0] {
                for z in [-3.0, 0.6, 4.2] {
                    f.o("chalet", s * 5.1, z, vec![c(s * 5.2, z - 0.5, 0.7), c(s * 5.2, z + 0.5, 0.7)], json!({"rot": -s * PI / 2.0, "teinte": (z + 3.0) as i64}));
                    f.attractions.extend([pt(s * 3.9, z - 0.4), pt(s * 3.9, z + 0.4)]);
                }
            }
            for (x, z) in [(-2.0, -1.5), (2.2, 1.0), (-1.5, 4.6), (2.0, 6.0), (0.0, 8.0)] {
                f.table(x, z);
                f.attractions.extend([pt(x + 0.55, z), pt(x - 0.55, z)]);
            }
            for (x, z) in [(-3.0, -4.0), (3.0, -4.0), (-3.0, 2.2), (3.0, 2.2), (-3.0, 7.4), (3.0, 7.4)] {
                f.lampe(x, z, "lampe");
            }
            let l = f.lampes.clone();
            for (a, b) in [(0, 1), (2, 3), (4, 5), (0, 2), (1, 3), (2, 4), (3, 5)] {
                f.guirlande(l[a], l[b]);
            }
            f.o("bonhomme", -4.6, 7.8, vec![c(-4.6, 7.8, 0.32)], json!({}));
            f.o("bonhomme", 4.7, -6.8, vec![c(4.7, -6.8, 0.32)], json!({}));
        }
        "noel_jour" => {
            f.o("tapis", 1.4, -5.6, vec![], json!({}));
            f.o("sapin", 1.4, -5.6, vec![c(1.4, -5.6, 1.5)], json!({"grand": true}));
            for k in 0..10 {
                let a = k as f64 / 10.0 * PI * 2.0 + 0.3;
                f.depots.push(pt(1.4 + a.cos() * 1.9, -5.6 + a.sin() * 1.9));
            }
            for (x, z, r) in [(-2.6, 1.0, 0.0), (3.0, 4.4, 0.2), (-3.0, 6.6, -0.15), (-3.6, -3.8, 0.4)] {
                f.banc(x, z, r);
            }
            for (x, z) in [(-5.4, -8.4), (5.4, -8.4), (-5.4, 8.4), (5.4, 8.4), (-5.4, 0.0), (5.4, 0.0)] {
                f.o("sucre", x, z, vec![c(x, z, 0.14)], json!({}));
            }
            for k in 0..7 {
                let a = rnd.f() * PI * 2.0;
                let rot = rnd.f() * 3.0;
                f.o("cadeau_deco", 1.4 + a.cos() * 1.45, -5.6 + a.sin() * 1.45, vec![], json!({"couleur": k % 5, "rot": rot}));
            }
            f.attractions.extend([pt(1.4, -3.5), pt(-0.6, -4.4), pt(3.4, -4.2)]);
            f.depots.extend([pt(-1.0, 3.0), pt(1.5, 7.0), pt(4.2, -1.5), pt(-4.2, 3.5)]);
        }
        "plage" => {
            f.o("buvette", 0.0, -7.4, vec![c(-0.9, -7.6, 0.8), c(0.9, -7.6, 0.8)], json!({}));
            f.attractions.extend([pt(-0.6, -6.2), pt(0.6, -6.2), pt(0.0, -6.0)]);
            f.depots.extend([pt(-1.9, -6.6), pt(1.9, -6.6)]);
            for (x, z) in [(-5.3, -7.0), (5.3, -7.4), (-5.2, 6.4), (5.4, 5.8)] {
                let rot = rnd.f() * 6.0;
                f.o("palmier", x, z, vec![c(x, z, 0.22)], json!({"rot": rot}));
            }
            let mut pos: Vec<Pt> = vec![];
            let mut essai = 0;
            while pos.len() < 9 && essai < 400 {
                let x = (rnd.f() - 0.5) * (W - 3.0);
                let z = -4.5 + rnd.f() * 12.5;
                if pos.iter().all(|p| dist(*p, pt(x, z)) > 2.4) {
                    pos.push(pt(x, z));
                }
                essai += 1;
            }
            for (k, p) in pos.iter().enumerate() {
                let rot = rnd.f() * 6.0;
                f.o("parasol", p.x, p.z, vec![c(p.x, p.z, 0.12)], json!({"couleur": k % 5, "rot": rot}));
                let rot2 = rnd.f() - 0.5;
                f.o("serviette", p.x + 0.55, p.z + 0.25, vec![], json!({"couleur": (k + 2) % 5, "rot": rot2}));
                f.attractions.extend([pt(p.x - 0.45, p.z + 0.4), pt(p.x + 0.4, p.z - 0.45)]);
                f.depots.push(pt(p.x - 0.35, p.z - 0.35));
            }
        }
        "festival" => {
            f.o("scene", 0.0, -7.6, vec![c(-1.7, -7.7, 0.95), c(0.0, -7.7, 0.95), c(1.7, -7.7, 0.95)], json!({}));
            for k in 0..9 {
                f.attractions.push(pt(-2.6 + k as f64 * 0.65, -5.6 + (k % 3) as f64 * 0.55));
            }
            for (x, z, s) in [(-4.9, -2.4, -1.0), (4.9, 0.4, 1.0), (-4.9, 4.6, -1.0), (4.9, 6.2, 1.0)] {
                f.o("camion", x, z, vec![c(x, z - 0.55, 0.6), c(x, z + 0.55, 0.6)], json!({"rot": -s * PI / 2.0, "couleur": (z + 5.0) as i64}));
                f.attractions.extend([pt(x - s * 1.2, z - 0.2), pt(x - s * 1.2, z + 0.4)]);
                f.depots.push(pt(x - s * 0.95, z + 1.1));
            }
            for (x, z) in [(-2.6, -3.6), (2.6, -3.6), (-2.6, 3.0), (2.6, 3.0)] {
                f.lampe(x, z, "mat");
            }
            let l = f.lampes.clone();
            for (a, b) in [(0, 1), (2, 3), (0, 2), (1, 3), (0, 3)] {
                f.guirlande(l[a], l[b]);
            }
            for (x, z) in [(0.0, 0.8), (-1.2, 5.6), (1.6, 7.0)] {
                f.table(x, z);
                f.attractions.extend([pt(x + 0.55, z), pt(x - 0.55, z)]);
                f.depots.push(pt(x, z + 0.6));
            }
            f.depots.extend([pt(-3.2, -5.2), pt(3.2, -5.2)]);
        }
        "gare" => {
            flux = Some(pt(0.0, -1.0)); // la foule monte vers les quais
            f.o("train", 0.0, -10.9, vec![], json!({}));
            f.o("quai", 0.0, -9.2, vec![], json!({}));
            f.o("panneau", -3.8, -6.6, vec![c(-4.35, -6.6, 0.22), c(-3.25, -6.6, 0.22)], json!({}));
            f.attractions.extend([pt(-3.8, -5.7), pt(-3.2, -5.6), pt(-4.4, -5.7)]);
            f.o("horloge", 0.0, -0.8, vec![c(0.0, -0.8, 0.2)], json!({}));
            f.attractions.extend([pt(0.6, -0.3), pt(-0.6, -0.3)]);
            f.depots.push(pt(0.45, -1.2));
            for (x, z) in [(-3.6, -2.0), (3.6, -2.0), (-3.6, 3.2), (3.6, 3.2)] {
                f.banc(x, z, 0.0);
            }
            f.o("distributeur", 5.2, -5.4, vec![c(5.2, -5.4, 0.4)], json!({"rot": -PI / 2.0}));
            f.attractions.push(pt(4.4, -5.4));
            for (x, z) in [(-1.8, -4.4), (1.8, -4.4), (-1.8, 5.6), (1.8, 5.6)] {
                f.lampe(x, z, "lampe");
            }
            for (x, z) in [(-4.4, 6.6), (-3.0, 7.8)] {
                f.table(x, z);
                f.attractions.extend([pt(x + 0.55, z), pt(x - 0.55, z)]);
                f.depots.push(pt(x, z - 0.6));
            }
        }
        "parc" => {
            f.o("fontaine", 0.0, -0.6, vec![c(0.0, -0.6, 1.35)], json!({}));
            for k in 0..8 {
                let a = k as f64 / 8.0 * PI * 2.0;
                f.attractions.push(pt(a.cos() * 1.8, -0.6 + a.sin() * 1.8));
                if k % 2 == 1 {
                    f.depots.push(pt(a.cos() * 1.75, -0.6 + a.sin() * 1.75));
                }
            }
            f.o("kiosque", 0.0, -7.0, vec![c(0.0, -7.0, 1.3)], json!({}));
            f.attractions.extend([pt(0.0, -5.4), pt(-1.1, -5.6), pt(1.1, -5.6)]);
            for (x, z) in [(-4.6, -4.0), (4.6, -4.4), (-4.9, 1.4), (4.7, 1.8), (-4.4, 7.0), (4.5, 7.4), (-2.8, -7.6), (2.9, -7.8)] {
                let taille = 0.85 + rnd.f() * 0.4;
                f.o("arbre", x, z, vec![c(x, z, 0.3)], json!({"taille": taille}));
                f.depots.push(pt(x + if x < 0.0 { 0.6 } else { -0.6 }, z));
            }
            f.banc(-2.5, 3.4, 0.0);
            f.banc(2.5, 3.4, 0.0);
            f.banc(0.0, 6.6, 0.0);
            for (x, z) in [(-1.3, -3.4), (1.3, -3.4), (-1.3, 5.0), (1.3, 5.0)] {
                f.lampe(x, z, "lampe");
            }
        }
        "stade" => {
            flux = Some(pt(0.0, -1.0)); // la foule monte vers les entrées
            f.o("stade", 0.0, -11.6, vec![], json!({}));
            for x in [-4.6, -1.55, 1.55, 4.6] {
                f.o("portique", x, -8.3, vec![c(x, -8.3, 0.5)], json!({}));
                f.depots.push(pt(x + 0.8, -7.4));
            }
            for s in [-1.0, 1.0] {
                let cols = (0..17).map(|k| c(s * 5.3, -4.0 + k as f64 * 0.5, 0.14)).collect();
                f.o("barriere", s * 5.3, 0.0, cols, json!({"long": 8}));
            }
            for (x, z) in [(-3.0, 4.2), (3.0, 4.2), (-3.0, -3.0), (3.0, -3.0)] {
                f.o("drapeau", x, z, vec![c(x, z, 0.1)], json!({"couleur": if x < 0.0 { 0 } else { 2 }}));
                f.attractions.push(pt(x + 0.5, z + 0.4));
                f.depots.push(pt(x - 0.5, z));
            }
            for (x, z) in [(-3.6, 7.0), (3.6, 7.2)] {
                f.table(x, z);
                f.attractions.extend([pt(x + 0.55, z), pt(x - 0.55, z)]);
                f.depots.push(pt(x, z - 0.6));
            }
            f.attractions.extend([pt(-3.0, -7.2), pt(0.0, -7.3), pt(3.0, -7.2)]);
        }
        _ => {
            // rue : route au centre, trottoirs et boutiques de chaque côté, deux passages piétons
            let r = Rue { route: 2.3, passages: vec![-4.6, 4.4] };
            f.o("route", 0.0, 0.0, vec![], json!({}));
            for &zc in &r.passages {
                f.o("passage", 0.0, zc, vec![], json!({}));
            }
            for s in [-1.0, 1.0] {
                let cols = (0..24).map(|k| c(s * 5.75, -9.2 + k as f64 * 0.8, 0.6)).collect();
                f.o("facade", s * 5.75, 0.0, cols, json!({}));
                let mut z = -7.6;
                let mut k = 0;
                while z < 8.6 {
                    f.o("boutique", s * 5.55, z, vec![], json!({"rot": -s * PI / 2.0, "couleur": (k * 3 + if s > 0.0 { 1 } else { 0 }) % 8}));
                    k += 1;
                    z += 3.05;
                }
                let mut z = -8.3;
                while z <= 8.31 {
                    f.attractions.push(pt(s * 4.6, z)); // devant les vitrines
                    z += 1.5;
                }
                for z in [-7.2, -1.8, 2.0, 7.6] {
                    f.lampe(s * 2.8, z, "lampe"); // (assez loin de la bordure pour ne coincer personne contre la chaussée)
                }
                for z in [-5.9, 0.2, 6.1] {
                    f.o("arbre", s * 3.0, z, vec![c(s * 3.0, z, 0.24)], json!({"taille": 0.6}));
                    f.depots.push(pt(s * 3.5, z + 0.5));
                }
            }
            for z in [-2.4, -1.1] {
                f.table(4.25, z);
            }
            etal_fixe = Some((pt(-4.45, 2.6), PI / 2.0));
            rue = Some(r);
        }
    }
    if f.depots.is_empty() {
        f.depots = f.attractions.clone(); // (décor sans coin prévu pour les cadeaux)
    }
    let placer = |f: &Fab, rnd: &mut Hasard, marge: f64, mx: f64, mz: f64| -> Option<Pt> {
        let obs = f.obstacles();
        for _ in 0..300 {
            let x = (rnd.f() * 2.0 - 1.0) * mx;
            let z = (rnd.f() * 2.0 - 1.0) * mz;
            if obs.iter().all(|c| (c.x - x).hypot(c.z - z) > c.r + marge) {
                return Some(pt(x, z));
            }
        }
        None
    };
    // Au moins deux tables (empoisonnement) et un étal (vol à l'étalage) dans chaque décor
    let nb_tables = f.objets.iter().filter(|o| o.genre == "table").count();
    for _ in nb_tables..2 {
        if let Some(q) = placer(&f, rnd, 1.2, 4.2, 6.5) {
            f.table(q.x, q.z);
            f.attractions.extend([pt(q.x + 0.55, q.z), pt(q.x - 0.55, q.z)]);
        }
    }
    let (q, rot) = match etal_fixe {
        Some(e) => e,
        None => {
            let q = placer(&f, rnd, 1.9, 3.6, 6.0).unwrap_or(pt(0.0, 4.0));
            (q, ((-q.x).atan2(-q.z) / (PI / 2.0)).round() * (PI / 2.0)) // l'étal fait face au centre
        }
    };
    let vers = |lx: f64, lz: f64| pt(q.x + lx * rot.cos() + lz * rot.sin(), q.z - lx * rot.sin() + lz * rot.cos());
    let etal = Etal { x: q.x, z: q.z, rot, comptoir: vers(0.0, 1.0), slots: (0..7).map(|k| vers(-0.66 + k as f64 * 0.22, 0.3)).collect() };
    let (g, d) = (vers(-0.45, -0.05), vers(0.45, -0.05));
    f.o("etal", q.x, q.z, vec![c(g.x, g.z, 0.5), c(d.x, d.z, 0.5)], json!({"rot": rot}));
    // La nuit, des lampadaires en plus le long des bords
    if meteo == "nuit" && f.lampes.len() < 6 {
        for s in [-1.0, 1.0] {
            for z in [-6.0, -1.5, 3.0, 7.5] {
                let x = s * (W / 2.0 - 0.35);
                if !f.objets.iter().any(|o| o.cols.iter().any(|c| (c.x - x).hypot(c.z - z) < c.r + 0.5)) {
                    f.lampe(x, z, "lampe");
                }
            }
        }
    }
    let obstacles = f.obstacles();
    let mut grille: HashMap<i64, Vec<usize>> = HashMap::new();
    for (k, c) in obstacles.iter().enumerate() {
        let m = c.r + 1.3;
        for x in (c.x - m).floor() as i64..=(c.x + m).floor() as i64 {
            for z in (c.z - m).floor() as i64..=(c.z + m).floor() as i64 {
                grille.entry(cle(x, z)).or_default().push(k);
            }
        }
    }
    let tables = f.objets.iter().filter(|o| o.genre == "table").map(|o| pt(o.x, o.z)).collect();
    Plan { objets: f.objets, obstacles, grille, attractions: f.attractions, depots: f.depots, lampes: f.lampes, etal, flux, rue, tables }
}
