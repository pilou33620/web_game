//! La simulation d'une manche : la foule, les coupables et leurs comportements (profilage), la chronologie,
//! l'enregistrement image par image (pour l'affichage en direct et le replay).
//! Axe x : gauche → droite ; axe z : haut de l'écran (−) → bas (+).

use std::collections::HashMap;
use std::f64::consts::PI;

use serde::{Deserialize, Serialize};

use crate::donnees::*;
use crate::hasard::Hasard;
use crate::plan::{dist, plan, pt, Plan, Pt};

// ---------------------------------------------------------------------- configuration

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Config {
    pub nom: String,
    pub decor: String,
    pub mode: String,
    pub meteo: String,
    pub foule: usize,
    pub ressemblance: u8,
    pub sosies: usize,
    pub mouvement: String,
    pub surcouches: Vec<String>,
    pub nerveux: bool,
    pub fuite: bool,
    pub contact: bool,
    pub faux: usize,
    pub visiteurs: usize,
    pub leurres_louches: bool,
    pub partiel: bool,
    pub marqueur: String,
    pub equipe: usize,
    pub reactive: bool,
    pub cibles: usize,
    pub piege: bool,
    pub mefiant: bool,
    pub seed: u32,
}

impl Default for Config {
    fn default() -> Config {
        Config {
            nom: String::new(), decor: "noel_nuit".into(), mode: "meurtre".into(), meteo: "jour".into(), foule: 120, ressemblance: 0, sosies: 0,
            mouvement: "libre".into(), surcouches: vec![], nerveux: false, fuite: false, contact: false, faux: 0, visiteurs: 3,
            leurres_louches: false, partiel: false, marqueur: "toujours".into(), equipe: 1, reactive: false, cibles: 1, piege: false, mefiant: false, seed: 1,
        }
    }
}

fn cible_agent(mode: &str) -> bool {
    CIBLE_AGENT.contains(&mode)
}

/// Les signatures du coupable principal (fiche de profil et résultat).
pub fn signes_de(c: &Config) -> Vec<String> {
    let mut l: Vec<String> = vec![];
    if c.mouvement != "libre" {
        l.push(c.mouvement.clone());
    }
    l.extend(c.surcouches.iter().cloned());
    if c.equipe > 1 {
        l.push("relais".into());
    }
    if c.contact {
        l.push("contact".into());
    }
    if c.mode == "complices" {
        l.push("diversion".into());
    }
    if c.mode == "etalage" {
        l.push("comptoir".into());
    }
    l
}

/// Corrige une configuration pour qu'elle soit jouable (mouvement compatible avec le mode et le décor).
pub fn normaliser(mut c: Config) -> Config {
    if !DECORS.contains(&c.decor.as_str()) {
        c.decor = "noel_nuit".into();
    }
    if !MODES.iter().any(|m| m.0 == c.mode) {
        c.mode = "meurtre".into();
    }
    if !METEOS.contains(&c.meteo.as_str()) {
        c.meteo = "jour".into();
    }
    c.foule = c.foule.clamp(30, 240);
    if !MOUVEMENTS.contains(&c.mouvement.as_str()) {
        c.mouvement = "libre".into();
    }
    if c.mode == "espion" && c.mouvement != "filature" && c.mouvement != "parallele" {
        c.mouvement = "filature".into();
    }
    if c.mouvement == "parallele" && (c.decor != "rue" || !cible_agent(&c.mode)) {
        c.mouvement = "filature".into();
    }
    if c.mouvement == "filature" && !cible_agent(&c.mode) {
        c.mouvement = "rode".into();
    }
    if c.mouvement == "contre_courant" && !["gare", "stade", "festival"].contains(&c.decor.as_str()) {
        c.mouvement = "longe".into();
    }
    let voulu = |s: &str| c.surcouches.iter().any(|x| x == s) || (s == "nerveux" && c.nerveux) || (s == "fuite" && c.fuite);
    let mut sc: Vec<String> = SURCOUCHES.iter().chain(SURCOUCHES_FILATURE.iter()).filter(|s| voulu(s)).map(|s| s.to_string()).collect();
    sc.retain(|s| !((s == "synchro" || s == "demi_tour") && !cible_agent(&c.mode)) && !(s == "traverse" && (c.decor != "rue" || !cible_agent(&c.mode))));
    c.surcouches = sc;
    c.equipe = if c.mode == "espion" { c.equipe.clamp(1, 3) } else { 1 };
    c.cibles = if cible_agent(&c.mode) { c.cibles.clamp(1, 3) } else { 1 };
    c.contact = c.contact && c.mode == "complices";
    c.ressemblance = c.ressemblance.min(2);
    if signes_de(&c).is_empty() {
        c.surcouches = vec!["nerveux".into()]; // toujours au moins un indice
    }
    c.nerveux = c.surcouches.iter().any(|s| s == "nerveux");
    c.fuite = c.surcouches.iter().any(|s| s == "fuite");
    c
}

// ---------------------------------------------------------------------- foule

#[derive(Clone, Debug, Default, Serialize, PartialEq)]
pub struct Look {
    pub c: usize,
    pub b: usize,
    pub p: usize,
    pub t: u8,
    pub h: usize,
    pub u: i32,
    pub taille: f64,
    pub larg: f64,
    pub sac: i32,
    pub echarpe: i32,
    pub lunettes: bool,
    pub sacoche: bool,
    pub vip: bool,
}

/// Une apparence au hasard : habits, coiffure, taille, carrure, accessoires.
fn apparence(rnd: &mut Hasard, decor: &str, meteo: &str) -> Look {
    let t = rnd.tirer(chapeaux_du_decor(decor));
    let froid = decor.starts_with("noel");
    let soleil = decor == "plage";
    let ou = |rnd: &mut Hasard, pr: f64, n: usize| if rnd.f() < pr { rnd.n(n) as i32 } else { -1 };
    let c = rnd.n(CORPS.len());
    let b = rnd.n(BAS.len());
    let p = rnd.n(PEAU.len());
    let h = rnd.n(if cheveux(t) { CHEVEUX_C.len() } else { CHAPEAU.len() });
    let u = if meteo == "pluie" { ou(rnd, 0.45, CHAPEAU.len()) } else { -1 };
    let taille = if rnd.f() < 0.08 { 0.74 + rnd.f() * 0.08 } else { 0.9 + rnd.f() * 0.22 }; // (quelques enfants)
    let larg = 0.88 + rnd.f() * 0.28;
    let sac = ou(rnd, 0.18, CORPS.len());
    let echarpe = ou(rnd, if froid { 0.4 } else { 0.12 }, CHAPEAU.len());
    let lunettes = rnd.f() < if soleil { 0.35 } else { 0.12 };
    let sacoche = rnd.f() < 0.12;
    Look { c, b, p, t, h, u, taille, larg, sac, echarpe, lunettes, sacoche, vip: false }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Role {
    #[default]
    Aucun,
    Coupable,
    Complice,
    Victime,
    Vip,
    Leurre,
    Visiteur,
    Sosie,
    Faux,
    FausseCible,
    Suivi,
}

/// Ce que vise quelqu'un : une personne (qui bouge) ou un endroit.
#[derive(Clone, Copy, Debug)]
pub enum Vise {
    A(usize),
    P(Pt),
}

#[derive(Clone, Copy, Debug)]
struct Rdv {
    c: Vise,
    t0: f64,
    t1: f64,
    serre: bool,
}

#[derive(Clone, Debug, Default)]
pub struct Agent {
    pub i: usize,
    pub x: f64,
    pub z: f64,
    pub vx: f64,
    pub vz: f64,
    pub cap: f64,
    vit: f64,
    pub look: Look,
    pub look2: Option<Look>,
    pub t_look2: f64,
    cible: Option<Pt>,
    pause: f64,
    pub mort: f64,
    /// Blessée (ou empoisonnée) : elle marche encore un peu et s'effondre à ce moment-là.
    pub agonie: Option<f64>,
    pub role: Role,
    mv: &'static str,
    nerveux: bool,
    fuite: bool,
    t_fuite: f64,
    nerf: f64,
    t_act: f64,
    fait: bool,
    regard: f64,
    anim: u8,
    t_anim: f64,
    viser: Option<Vise>,
    chasse: bool,
    flux: bool,
    cadeau: i32,
    depot: Option<Pt>,
    t_depart: f64,
    rdv: Option<Rdv>,
    mul: f64,
    regarde_vers: Option<usize>,
    t_regarde: f64,
    client: bool,
    t_achat: f64,
    servi: bool,
    au_comptoir: Option<f64>,
    siege: Option<Pt>,
    etape: u8,
    t_boit: f64,
    ancre: Option<Pt>,
    pub vole: bool,
    ang: Option<f64>,
    poste: Option<Pt>,
    pose: bool,
    cible_fixe: Option<Pt>,
    pub cible_perso: Option<Vise>,
    balayage: bool,
    saccade: bool,
    cs: bool,
    synchro: bool,
    demi_tour: bool,
    cs_t: Option<f64>,
    recul: Option<Pt>,
    recul_fin: f64,
    regard_arriere: f64,
    t_arriere: f64,
    detour: Option<(Pt, f64)>,
    t_bloc: f64,
    l_bloc: Option<f64>,
    cote: f64,
    t_cote: f64,
    sortie: Option<Pt>,
    verse: Option<f64>,
    pub agite: Option<f64>,
    contact_fait: bool,
    t_contact: Option<f64>,
    bouc: Option<usize>,
    t_bouc: f64,
    issues: Option<Vec<(Pt, f64, f64)>>,
    k_issue: usize,
    t_issue: f64,
    t_vers_issue: f64,
    pretexte: Option<Pt>,
    pose_pretexte: bool,
    pub fenetre: Option<(f64, f64)>,
    poste_attente: Option<Pt>,
    vitrine_fin: Option<Pt>,
    sens: f64,
    comme_vip: bool,
    k_demi: usize,
    dt_perso: Option<Vec<f64>>,
    retour: Option<Pt>,
    retour_fin: f64,
    a_traverse: bool,
    obj_traversee: Option<Pt>,
    fin_traversee: f64,
    soupcon: f64,
    pub t_reaction: f64,
    presse: f64,
    decal: Option<f64>,
    piege: bool,
    mefie: bool,
}

impl Agent {
    pub fn pt(&self) -> Pt {
        pt(self.x, self.z)
    }
    fn vitesse(&self) -> f64 {
        self.vx.hypot(self.vz)
    }
}

#[derive(Clone, Copy, Debug, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum EtatObjet {
    Porte(usize),
    Sol { x: f64, y: f64, z: f64 },
}

/// Un objet qu'on porte puis qu'on pose (cadeau), ou posé puis emporté (article de l'étal).
#[derive(Clone, Debug, Serialize)]
pub struct ObjetMobile {
    pub couleur: usize,
    #[serde(serialize_with = "temps_ou_null")]
    pub t: f64,
    pub avant: EtatObjet,
    pub apres: Option<EtatObjet>,
    #[serde(skip)]
    pub bombe: bool,
}
fn temps_ou_null<S: serde::Serializer>(t: &f64, s: S) -> Result<S::Ok, S::Error> {
    if t.is_finite() { s.serialize_f64(*t) } else { s.serialize_none() }
}

#[derive(Clone, Debug, Serialize)]
pub struct Voiture {
    pub x: f64,
    pub sens: f64,
    pub z: f64,
    #[serde(skip)]
    v: f64,
    #[serde(skip)]
    vmax: f64,
    pub couleur: usize,
}

// ---------------------------------------------------------------------- outils de placement

fn sur_route(p: &Plan, x: f64, z: f64) -> bool {
    p.rue.as_ref().is_some_and(|r| x.abs() < r.route + 0.1 && r.passages.iter().all(|zc| (z - zc).abs() > 0.75)) // (chaussée hors passages piétons)
}
fn libre(p: &Plan, x: f64, z: f64, marge: f64) -> bool {
    x.abs() < W / 2.0 - 0.25 && z.abs() < D / 2.0 - 0.25 && !sur_route(p, x, z) && p.obstacles.iter().all(|c| (c.x - x).hypot(c.z - z) > c.r + marge)
}
fn point_libre(p: &Plan, rnd: &mut Hasard, marge: f64, zone: Option<&dyn Fn(f64, f64) -> bool>) -> Pt {
    for _ in 0..if zone.is_some() { 300 } else { 80 } {
        let x = (rnd.f() - 0.5) * (W - 0.8);
        let z = (rnd.f() - 0.5) * (D - 0.8);
        if zone.is_none_or(|f| f(x, z)) && libre(p, x, z, marge) {
            return pt(x, z);
        }
    }
    if zone.is_some() { point_libre(p, rnd, marge, None) } else { pt(0.0, 2.0) }
}
fn point_pres(p: &Plan, rnd: &mut Hasard, c: Pt, r0: f64, r1: f64) -> Pt {
    for _ in 0..40 {
        let a = rnd.f() * PI * 2.0;
        let r = r0 + rnd.f() * (r1 - r0);
        let (x, z) = (c.x + a.cos() * r, c.z + a.sin() * r);
        if libre(p, x, z, R_AGENT + 0.08) {
            return pt(x, z);
        }
    }
    point_libre(p, rnd, 0.3, None)
}
fn borne(v: f64, m: f64) -> f64 {
    v.clamp(-m, m)
}
fn cote(x: f64) -> f64 {
    if x >= 0.0 { 1.0 } else { -1.0 }
}
fn angle(r: f64) -> f64 {
    r.sin().atan2(r.cos())
}

/// Allure de celui qui doit agir : il accélère si le temps presse (le méfait doit avoir lieu avant ~16 s) ;
/// sinon il garde l'allure de la foule (foncer le trahirait).
fn presse(a: &Agent, q: Pt, t: f64, fin: f64) -> f64 {
    (dist(a.pt(), q) / (fin - t).max(0.8) / a.vit * 1.4).clamp(1.05, 2.6)
}

// ---------------------------------------------------------------------- la partie

pub struct Partie {
    pub cfg: Config,
    pub plan: Plan,
    pub agents: Vec<Agent>,
    rnd: Hasard,
    pub t: f64,
    pub pas: usize,
    /// Toutes les images : `CANAUX` valeurs par bonhomme, bout à bout.
    pub histo: Vec<f32>,
    pub histo_v: Vec<f32>,
    pub objets: Vec<ObjetMobile>,
    pub evenement: Option<Pt>,
    pub t_evenement: f64,
    pub victime: Option<usize>,
    pub cible: Option<usize>,
    pub point: Option<Pt>,
    pub table: Option<Pt>,
    pub coupables: Vec<usize>,
    pub leurres: Vec<usize>,
    pub fini: bool,
    pub signes: Vec<String>,
    pub t_action: f64,
    t_contact: f64,
    slots: Vec<usize>,
    pub cibles_affichees: Vec<usize>,
    pub demi_tours: Vec<f64>,
    demi_en_cours: f64,
    pub t_traversee: f64,
    pub t_traversee_reelle: f64,
    pub piege: Option<usize>,
    pub piege_manque: Option<String>,
    pub mefiance: bool,
    pub voitures: Vec<Voiture>,
}

const IMITABLES: [&str; 7] = ["nerveux", "fuite", "longe", "balayage", "saccade", "contre_surveillance", "errance"];

impl Partie {
    pub fn nb_images(&self) -> usize {
        self.histo.len() / (self.agents.len() * CANAUX).max(1)
    }

    fn pos(&self, v: Vise) -> Pt {
        match v {
            Vise::A(i) => self.agents[i].pt(),
            Vise::P(q) => q,
        }
    }
    fn vise_cible(&self) -> Vise {
        match self.cible {
            Some(i) => Vise::A(i),
            None => Vise::P(self.point.unwrap_or_default()),
        }
    }

    /// Une nouvelle manche ; avancer() la déroule ensuite pas à pas.
    pub fn creer(cfg: Config) -> Partie {
        let c = normaliser(cfg);
        let mut rnd = Hasard::new(c.seed);
        let mut pl = plan(&c.decor, &mut rnd, &c.meteo);
        if c.decor == "festival" {
            pl.flux = Some(pt(0.0, -1.0)); // tout le monde se dirige vers la scène
        }
        let chapeaux = chapeaux_du_decor(&c.decor);
        let mut agents: Vec<Agent> = Vec::with_capacity(c.foule);
        let rue_route = pl.rue.as_ref().map(|r| r.route);
        let hors = move |x: f64, _z: f64| rue_route.is_none_or(|r| x.abs() > r + 0.3); // (personne ne démarre sur la chaussée)
        for i in 0..c.foule {
            let mut q = point_libre(&pl, &mut rnd, 0.3, Some(&hors));
            for _ in 0..20 {
                if !agents.iter().any(|a| dist(a.pt(), q) < 0.6) {
                    break;
                }
                q = point_libre(&pl, &mut rnd, 0.3, Some(&hors));
            }
            let cap = rnd.f() * PI * 2.0;
            let vit = 0.7 + rnd.f() * 0.45;
            let look = apparence(&mut rnd, &c.decor, &c.meteo);
            let pause = rnd.f() * 2.0;
            let nerf = 1.0 + rnd.f() * 2.0;
            agents.push(Agent { i, x: q.x, z: q.z, cap, vit, look, pause, nerf, mort: -1.0, mv: "libre", t_act: 99.0, cadeau: -1, mul: 1.0, ..Default::default() });
        }
        let mut p = Partie {
            signes: signes_de(&c), cfg: c.clone(), plan: pl, agents, rnd, t: 0.0, pas: 0, histo: vec![], histo_v: vec![], objets: vec![], evenement: None,
            t_evenement: -1.0, victime: None, cible: None, point: None, table: None, coupables: vec![], leurres: vec![], fini: false, t_action: 0.0,
            t_contact: 99.0, slots: vec![], cibles_affichees: vec![], demi_tours: vec![], demi_en_cours: -1.0, t_traversee: -1.0, t_traversee_reelle: -1.0,
            piege: None, piege_manque: None, mefiance: false, voitures: vec![],
        };
        p.t_action = 8.5 + p.rnd.f() * 2.5;
        p.installer(&c, chapeaux);
        p.enregistrer();
        p
    }

    /// Tire au hasard un bonhomme sans rôle qui passe le filtre (ou n'importe lequel sans rôle).
    fn prendre(&mut self, filtre: impl Fn(&Agent) -> bool) -> Option<usize> {
        let l: Vec<usize> = self.agents.iter().filter(|a| a.role == Role::Aucun && filtre(a)).map(|a| a.i).collect();
        let l = if l.is_empty() { self.agents.iter().filter(|a| a.role == Role::Aucun).map(|a| a.i).collect() } else { l };
        if l.is_empty() { None } else { Some(self.rnd.tirer(&l)) }
    }
    fn poser(&mut self, i: usize, q: Pt) {
        self.agents[i].x = q.x;
        self.agents[i].z = q.z;
    }
    fn pres(&mut self, c: Pt, r0: f64, r1: f64) -> Pt {
        point_pres(&self.plan, &mut self.rnd, c, r0, r1)
    }
    fn libre_zone(&mut self, marge: f64, zone: &dyn Fn(f64, f64) -> bool) -> Pt {
        point_libre(&self.plan, &mut self.rnd, marge, Some(zone))
    }
    fn vu(&self, i: usize) -> Look {
        self.agents[i].look2.clone().unwrap_or_else(|| self.agents[i].look.clone()) // l'apparence à la fin (celle des portraits)
    }
    fn donner_surcouches(&mut self, i: usize, sc: &[String]) {
        for s in sc {
            let a = &mut self.agents[i];
            match s.as_str() {
                "nerveux" => a.nerveux = true,
                "fuite" => a.fuite = true,
                "balayage" => a.balayage = true,
                "saccade" => a.saccade = true,
                "contre_surveillance" => a.cs = true,
                "synchro" => a.synchro = true,
                "demi_tour" => a.demi_tour = true,
                _ => {}
            }
        }
    }

    fn installer(&mut self, c: &Config, chapeaux: &[u8]) {
        // 1) Le coupable principal
        let c0 = self.prendre(|a| a.x.abs() < 4.2 && a.z.abs() < 6.5).expect("foule vide");
        self.agents[c0].role = Role::Coupable;
        self.agents[c0].mv = MOUVEMENTS.iter().copied().find(|m| *m == c.mouvement).unwrap_or("libre");
        self.agents[c0].t_act = self.t_action;
        self.donner_surcouches(c0, &c.surcouches);
        if c.mouvement == "contre_courant" {
            let q = self.libre_zone(0.4, &|x, z| z < -4.5 && x.abs() < 4.0);
            self.poser(c0, q);
        }
        if c.mouvement == "longe" {
            let q = self.libre_zone(0.4, &|x, z| (x.abs() > W / 2.0 - 1.3 || z.abs() > D / 2.0 - 1.3) && z.abs() < 6.0);
            self.poser(c0, q);
        }
        self.coupables.push(c0);
        let look0 = self.agents[c0].look.c;

        // 2) Sa cible : une personne ou un endroit
        if cible_agent(&c.mode) {
            let v = self.prendre(|a| a.look.c != look0).unwrap();
            self.agents[v].role = if c.mode == "espion" { Role::Vip } else { Role::Victime };
            let a0 = self.agents[c0].pt();
            let q = if c.mouvement == "filature" {
                self.pres(a0, 2.4, 3.4)
            } else if c.mouvement == "contre_courant" {
                self.libre_zone(0.4, &|x, z| z > a0.z + 3.5 && z < a0.z + 8.0 && (x - a0.x).abs() < 2.5)
            } else {
                self.pres(a0, 3.5, 6.0)
            };
            self.poser(v, q);
            if self.agents[v].role == Role::Vip {
                let l = &mut self.agents[v].look;
                (l.c, l.b, l.t, l.h, l.sac, l.vip) = (5, 4, 4, 4, -1, true);
            }
            self.cible = Some(v);
            if self.agents[v].role == Role::Victime {
                self.victime = Some(v);
            }
        } else if c.mode == "bombe" {
            let a0 = self.agents[c0].pt();
            let loin: Vec<Pt> = self.plan.depots.iter().copied().filter(|d| dist(*d, a0) > 3.0 && dist(*d, a0) < 9.0).collect();
            let d = if loin.is_empty() { self.rnd.tirer(&self.plan.depots.clone()) } else { self.rnd.tirer(&loin) };
            self.point = Some(self.pres(d, 0.0, 0.3));
        } else if c.mode == "poison" {
            let tab = self.rnd.tirer(&self.plan.tables.clone());
            self.table = Some(tab);
            self.point = Some(self.pres(tab, 0.76, 0.9)); // côté empoisonneur
            let v = self.prendre(|a| a.look.c != look0).unwrap();
            self.agents[v].role = Role::Victime;
            self.victime = Some(v);
            self.cible = Some(v);
            let siege = self.pres(tab, 0.76, 0.9);
            self.agents[v].siege = Some(siege);
            self.poser(v, siege);
            self.agents[v].pause = 1e9;
            if dist(self.agents[c0].pt(), tab) < 3.0 {
                let q = self.pres(tab, 4.0, 6.5);
                self.poser(c0, q);
            }
        } else if c.mode == "etalage" {
            let q0 = self.plan.etal.comptoir;
            self.point = Some(q0);
            if dist(self.agents[c0].pt(), q0) < 3.0 {
                let q = self.pres(q0, 4.0, 6.5);
                self.poser(c0, q);
            }
        }
        if c.mouvement == "fixe" || c.mouvement == "faux_pretexte" {
            let cc = if c.mode == "poison" { self.table.unwrap() } else { self.pos(self.vise_cible()) };
            if dist(self.agents[c0].pt(), cc) > 5.0 {
                let q = self.pres(cc, 3.5, 5.0);
                self.poser(c0, q);
            }
        }
        if let (true, Some(v)) = (self.plan.rue.is_some(), self.cible) {
            // en rue : la cible remonte un trottoir, le fileur derrière elle ou sur le trottoir d'en face
            let sv = if self.rnd.f() < 0.5 { -1.0 } else { 1.0 };
            let sens = if self.rnd.f() < 0.5 { -1.0 } else { 1.0 };
            self.agents[v].sens = sens;
            let (dx, dz) = (self.rnd.f(), self.rnd.f());
            let q = self.pres(pt(sv * (3.0 + dx * 1.4), -sens * (5.5 + dz * 1.5)), 0.0, 0.4);
            self.poser(v, q);
            if c.mouvement == "parallele" {
                let q = self.pres(pt(-sv * 3.6, q.z - sens * 0.8), 0.0, 0.6);
                self.poser(c0, q);
            } else if c.mouvement == "filature" {
                let q = self.pres(pt(sv * 3.6, q.z - sens * 2.8), 0.0, 0.6);
                self.poser(c0, q);
            }
        }
        if let Some(v) = self.cible {
            self.cibles_affichees.push(v);
        }
        for _ in 1..c.cibles {
            // plusieurs cibles possibles : une seule est la vraie
            let Some(f) = self.prendre(|a| a.look.c != look0 && a.x.abs() < 4.5 && a.z.abs() < 7.0) else { break };
            self.agents[f].role = Role::FausseCible;
            if self.agents[self.cible.unwrap()].look.vip {
                let l = &mut self.agents[f].look;
                (l.c, l.b, l.t, l.h, l.sac, l.vip) = (5, 4, 4, 4, -1, true);
            }
            if self.plan.rue.is_some() {
                self.agents[f].sens = if self.rnd.f() < 0.5 { -1.0 } else { 1.0 };
            }
            self.agents[f].comme_vip = c.mode == "espion";
            self.cibles_affichees.push(f);
        }
        let mut ca = std::mem::take(&mut self.cibles_affichees);
        self.rnd.melanger(&mut ca);
        self.cibles_affichees = ca;
        let veut = |s: &str| c.surcouches.iter().any(|x| x == s);
        if veut("demi_tour") {
            self.demi_tours = vec![4.8 + self.rnd.f() * 1.2, 10.5 + self.rnd.f() * 1.5];
        }
        if veut("traverse") {
            self.t_traversee = 7.5 + self.rnd.f() * 1.5;
        }

        // 3) Le complice (fait diversion)
        if c.mode == "complices" {
            let v = self.cible.unwrap();
            let c1 = self.prendre(|_| true).unwrap();
            self.agents[c1].role = Role::Complice;
            self.agents[c1].t_act = self.t_action - 2.0;
            let q = self.pres(self.agents[v].pt(), 3.0, 5.0);
            self.poser(c1, q);
            self.agents[c0].t_act = self.t_action + 0.6;
            self.t_contact = 1.8 + self.rnd.f() * 1.4;
            self.coupables.push(c1);
        }
        if c.equipe > 1 {
            // équipe en relais : chacun suit un tronçon
            let bornes = if c.equipe == 2 { vec![0.0, 9.0 + self.rnd.f() * 1.5, DUREE + 1.0] } else { vec![0.0, 6.5 + self.rnd.f(), 12.5 + self.rnd.f(), DUREE + 1.0] };
            self.agents[c0].fenetre = Some((bornes[0], bornes[1]));
            for k in 1..c.equipe {
                let f = self.prendre(|_| true).unwrap();
                let mv0 = self.agents[c0].mv;
                let a = &mut self.agents[f];
                a.role = Role::Coupable;
                a.fenetre = Some((bornes[k], bornes[k + 1]));
                a.mv = if k % 2 == 1 && self.plan.rue.is_some() { "parallele" } else if mv0 == "parallele" && self.plan.rue.is_none() { "filature" } else { mv0 };
                a.t_act = 99.0;
                self.donner_surcouches(f, &c.surcouches);
                let q = self.pres(self.agents[self.cible.unwrap()].pt(), 4.0, 7.0);
                self.poser(f, q);
                self.coupables.push(f);
            }
        }
        if veut("changement") {
            // en route, il retire sa casquette, change de veste ou ouvre un parapluie
            for &i in &self.coupables.clone() {
                let mut l = self.agents[i].look.clone();
                if !cheveux(l.t) {
                    l.t = if self.rnd.f() < 0.5 { 0 } else { 5 };
                    l.h = self.rnd.n(CHEVEUX_C.len());
                } else if c.meteo == "pluie" && l.u < 0 {
                    l.u = self.rnd.n(CHAPEAU.len()) as i32;
                } else {
                    l.c = (l.c + 3 + self.rnd.n(8)) % CORPS.len();
                    l.echarpe = -1;
                }
                let t2 = match self.agents[i].fenetre {
                    Some((d, _)) => d + 2.0 + self.rnd.f() * 2.0,
                    None => 5.5 + self.rnd.f() * 4.0,
                };
                self.agents[i].look2 = Some(l);
                self.agents[i].t_look2 = t2;
            }
        }

        // 4) Les deux leurres : près des faits, habit plus ou moins semblable, parfois un comportement louche aussi
        let centre = if c.mode == "poison" { Vise::P(self.table.unwrap()) } else { self.vise_cible() };
        let centres: Vec<Vise> = if self.cibles_affichees.len() > 1 { self.cibles_affichees.iter().map(|&i| Vise::A(i)).collect() } else { vec![centre] };
        let mut leurres: Vec<usize> = vec![];
        for k in 0..2 {
            let cc = if k == 0 { centre } else { centres[if centres.len() > 1 { 1 + self.rnd.n(centres.len() - 1) } else { 0 }] };
            let pc = self.pos(cc);
            let mut proches: Vec<usize> = self.agents.iter().filter(|a| a.role == Role::Aucun && !leurres.contains(&a.i)).map(|a| a.i).collect();
            proches.sort_by(|&a, &b| dist(self.agents[a].pt(), pc).total_cmp(&dist(self.agents[b].pt(), pc)));
            let proches: Vec<usize> = proches.into_iter().skip(2).take(24).collect();
            leurres.push(self.rnd.tirer(&proches));
        }
        for (k, &i) in leurres.iter().enumerate() {
            self.agents[i].role = Role::Leurre;
            self.leurres.push(i);
            let modele = self.vu(self.coupables[k % self.coupables.len()]);
            match c.ressemblance {
                2 => {
                    let u = self.agents[i].look.u;
                    self.agents[i].look = Look { u, ..modele };
                }
                1 => {
                    let autres: Vec<u8> = chapeaux.iter().copied().filter(|&x| x != modele.t).collect();
                    let t = self.rnd.tirer(&autres);
                    let h = self.rnd.n(if cheveux(t) { CHEVEUX_C.len() } else { CHAPEAU.len() });
                    let l = &mut self.agents[i].look;
                    (l.c, l.b, l.t, l.h) = (modele.c, modele.b, t, h);
                }
                _ => {
                    while self.agents[i].look.c == modele.c && self.agents[i].look.t == modele.t {
                        let d = self.rnd.n(5);
                        let l = &mut self.agents[i].look;
                        l.c = (l.c + 1 + d) % CORPS.len();
                    }
                }
            }
            let cc = if k == 1 && centres.len() > 1 { self.rnd.tirer(&centres) } else { centre };
            self.agents[i].rdv = Some(Rdv { c: cc, t0: self.t_action - 3.0, t1: self.t_action + 6.0, serre: false });
        }
        if c.piege {
            // le piège : un leurre a (presque) tout le profil… mais vise quelqu'un d'autre
            let a = leurres[1];
            self.agents[a].piege = true;
            self.agents[a].rdv = None;
            self.piege = Some(a);
            let autre = self.cibles_affichees.iter().copied().find(|&i| Some(i) != self.cible);
            let cp = match autre {
                Some(j) => Vise::A(j),
                None if cible_agent(&c.mode) => {
                    let j = self.prendre(|b| b.look.c != look0).unwrap();
                    self.agents[j].role = Role::Suivi; // (un innocent que le piège suit)
                    Vise::A(j)
                }
                None => Vise::P(self.rnd.tirer(&self.plan.attractions.clone())),
            };
            self.agents[a].cible_perso = Some(cp);
            self.agents[a].mv = if self.agents[c0].mv == "libre" { "rode" } else { self.agents[c0].mv };
            let mut sc = c.surcouches.clone();
            self.piege_manque = if sc.len() > 1 { Some(sc.remove(self.rnd.n(sc.len()))) } else { None };
            if sc.iter().any(|s| s == "fuite") {
                self.agents[a].t_fuite = self.t_action + 1.0 + self.rnd.f() * 2.0;
            }
            self.donner_surcouches(a, &sc);
            if c.ressemblance >= 1 {
                let u = self.agents[a].look.u;
                self.agents[a].look = Look { u, ..self.vu(c0) };
            }
        }
        if c.leurres_louches {
            let propres: Vec<String> = self.signes.iter().filter(|s| IMITABLES.contains(&s.as_str()) || (s.as_str() == "contre_courant" && self.plan.flux.is_some())).cloned().collect();
            for &i in &leurres {
                // un sous-ensemble strict du profil… ou, si le profil n'a qu'un indice, un autre comportement louche
                let pool: Vec<String> = if propres.len() > 1 {
                    let mut m = propres.clone();
                    self.rnd.melanger(&mut m);
                    let n = 1 + self.rnd.n(propres.len() - 1);
                    m.into_iter().take(n).collect()
                } else {
                    let autres: Vec<&str> = IMITABLES.iter().copied().filter(|s| !self.signes.iter().any(|x| x == s)).collect();
                    vec![self.rnd.tirer(&autres).to_string()]
                };
                self.donner(i, &pool);
            }
        }
        for _ in 0..c.visiteurs {
            // des innocents viennent aussi tout près de la cible : s'approcher ne trahit personne
            let Some(a) = self.prendre(|_| true) else { break };
            let t0 = 1.5 + self.rnd.f() * 13.5;
            let cc = self.rnd.tirer(&centres);
            let t1 = t0 + 3.0 + self.rnd.f() * 3.0;
            self.agents[a].role = Role::Visiteur;
            self.agents[a].rdv = Some(Rdv { c: cc, t0, t1, serre: true });
        }
        for _ in 0..c.sosies {
            if let Some(a) = self.prendre(|_| true) {
                let (pp, u) = (self.agents[a].look.p, self.agents[a].look.u);
                self.agents[a].look = Look { p: pp, u, ..self.vu(c0) };
                self.agents[a].role = Role::Sosie;
            }
        }

        // 5) Les faux suspects : des innocents au comportement louche
        for _ in 0..c.faux {
            let Some(a) = self.prendre(|_| true) else { break };
            self.agents[a].role = Role::Faux;
            let mut choix = vec!["nerveux", "nerveux", "fuite", "longe", "fixe", "balayage", "balayage", "saccade", "errance", "contre_surveillance"];
            if self.plan.flux.is_some() {
                choix.extend(["contre_courant", "contre_courant"]);
            }
            let s = self.rnd.tirer(&choix).to_string();
            self.donner(a, &[s]);
        }

        // 6) Rôles propres aux modes
        if c.mode == "bombe" {
            let point = self.point.unwrap();
            self.porter(c0, point, self.t_action);
            self.agents[c0].depot = Some(point);
            for &i in &leurres {
                let d = self.pres(point, 1.1, 2.8);
                let td = self.t_action - 4.0 + self.rnd.f() * 7.0;
                self.porter(i, d, td);
            }
            for i in 0..self.agents.len() {
                if self.agents[i].role == Role::Aucun && self.rnd.f() < 0.15 {
                    let d = if self.rnd.f() < 0.6 { self.rnd.tirer(&self.plan.depots.clone()) } else { point_libre(&self.plan, &mut self.rnd, 0.3, None) };
                    let td = 1.0 + self.rnd.f() * 14.0;
                    self.porter(i, d, td);
                }
            }
        }
        if c.mode == "etalage" {
            self.slots = (0..self.plan.etal.slots.len()).map(|k| {
                let s = self.plan.etal.slots[k];
                self.objets.push(ObjetMobile { couleur: k % CADEAU.len(), t: f64::INFINITY, avant: EtatObjet::Sol { x: s.x, y: 0.62, z: s.z }, apres: None, bombe: false });
                self.objets.len() - 1
            }).collect();
            let mut autres: Vec<usize> = self.agents.iter().filter(|a| a.role == Role::Aucun).map(|a| a.i).collect();
            self.rnd.melanger(&mut autres);
            let clients: Vec<usize> = leurres.iter().copied().chain(autres.into_iter().take(4)).collect();
            for (k, i) in clients.into_iter().enumerate() {
                let ta = if k < 2 { self.t_action - 3.0 + self.rnd.f() * 6.0 } else { 1.0 + self.rnd.f() * 15.0 };
                self.agents[i].client = true;
                self.agents[i].t_achat = ta;
            }
        }
        if c.mode == "espion" {
            self.t_evenement = 10.0;
        }
        if self.plan.flux.is_some() {
            for i in 0..self.agents.len() {
                let a = &self.agents[i];
                if a.role == Role::Aucun && !a.client && a.cadeau < 0 && self.rnd.f() < 0.5 {
                    self.agents[i].flux = true;
                }
            }
        }
        if let Some(route) = self.plan.rue.as_ref().map(|r| r.route) {
            for a in &mut self.agents {
                if a.x.abs() < route + 0.3 {
                    a.x = cote(a.x) * (route + 0.4); // (au départ, tout le monde est sur un trottoir)
                }
            }
            for i in 0..self.agents.len() {
                let a = &self.agents[i];
                if matches!(a.role, Role::Aucun | Role::Faux | Role::Visiteur) && !a.client && a.cadeau < 0 && self.rnd.f() < 0.65 {
                    self.agents[i].sens = if self.rnd.f() < 0.5 { 1.0 } else { -1.0 }; // marcheurs dans les deux sens
                }
            }
            for (x, sens) in [(-1.15, 1.0), (1.15, -1.0)] {
                for k in 0..3 {
                    let z = -11.0 + k as f64 * 7.6 + self.rnd.f() * 2.0;
                    let vmax = 2.4 + self.rnd.f() * 0.9;
                    let couleur = self.rnd.n(CORPS.len());
                    self.voitures.push(Voiture { x, sens, z, v: 0.0, vmax, couleur });
                }
            }
        }
    }

    fn porter(&mut self, i: usize, depot: Pt, t_depart: f64) {
        let couleur = self.rnd.n(CADEAU.len()) as i32;
        let d = self.pres(depot, 0.0, 0.3);
        let a = &mut self.agents[i];
        a.cadeau = couleur;
        a.depot = Some(d);
        a.t_depart = t_depart;
    }

    /// Donne à un innocent (leurre ou faux suspect) un ou plusieurs comportements louches.
    fn donner(&mut self, i: usize, signes: &[String]) {
        for s in signes {
            match s.as_str() {
                "nerveux" => self.agents[i].nerveux = true,
                "fuite" => {
                    self.agents[i].fuite = true;
                    self.agents[i].t_fuite = 9.0 + self.rnd.f() * 6.0;
                }
                "contre_courant" if self.plan.flux.is_some() => {
                    self.agents[i].mv = "contre_courant";
                    let q = self.libre_zone(0.4, &|_x, z| z < -3.0);
                    self.poser(i, q);
                }
                "longe" => self.agents[i].mv = "longe",
                "errance" => self.agents[i].mv = "errance",
                "balayage" => self.agents[i].balayage = true,
                "saccade" => self.agents[i].saccade = true,
                "contre_surveillance" => self.agents[i].cs = true,
                "fixe" => {
                    self.agents[i].mv = "fixe";
                    self.agents[i].cible_fixe = Some(self.rnd.tirer(&self.plan.attractions.clone()));
                }
                _ => {}
            }
        }
    }

    fn choisir_cible(&mut self, i: usize) -> Pt {
        let t = self.t;
        let a = &self.agents[i];
        if let Some(r) = a.rdv {
            if t >= r.t0 && t <= r.t1 {
                let c = self.pos(r.c);
                return if r.serre { self.pres(c, R_AGENT * 2.0 + 0.05, 1.0) } else { self.pres(c, 0.9, 2.2) };
            }
        }
        if a.flux {
            let f = self.plan.flux.unwrap();
            let (x, z) = (a.x, a.z);
            if x * f.x + z * f.z > D / 2.0 - 2.0 {
                return self.libre_zone(0.3, &|x, z| x * f.x + z * f.z > D / 2.0 - 1.8); // arrivé au bout du flux : il attend là
            }
            let dx = self.rnd.f();
            return self.pres(pt(x + f.x * 4.0 + (dx - 0.5) * 2.0, z + f.z * 4.0), 0.0, 0.8);
        }
        if a.sens != 0.0 {
            // marcheur de la rue : avance le long du trottoir, change parfois de trottoir, fait demi-tour au bout
            if a.z.abs() > D / 2.0 - 1.3 && a.z.signum() == a.sens {
                self.agents[i].sens = -a.sens;
            }
            let a = &self.agents[i];
            let (s0, vip, z, sens) = (cote(a.x), a.role == Role::Vip, a.z, a.sens);
            let change = self.rnd.f() < 0.12 && !vip;
            let cx = if change { -s0 } else { s0 };
            let (r1, r2) = (self.rnd.f(), self.rnd.f());
            return self.pres(pt(cx * (2.75 + r1 * 1.9), borne(z + sens * (3.0 + r2 * 3.0), D / 2.0 - 0.8)), 0.0, 0.4);
        }
        if a.role == Role::Victime {
            let (ax, az) = (a.x, a.z);
            let anc = *self.agents[i].ancre.get_or_insert(pt(ax, az));
            return self.pres(anc, 0.0, 2.2); // la victime flâne près de son point de départ
        }
        if self.rnd.f() < 0.35 && !self.plan.attractions.is_empty() {
            let q = self.rnd.tirer(&self.plan.attractions.clone());
            return self.pres(q, 0.0, 0.5);
        }
        point_libre(&self.plan, &mut self.rnd, 0.3, None)
    }

    /// Déplacement « signature » avant d'agir. Rend vrai si le mouvement est imposé.
    fn signature(&mut self, i: usize, cible: Vise) -> bool {
        let t = self.t;
        let cp = self.pos(cible);
        let atteint = |a: &Agent| a.cible.is_none_or(|c| dist(a.pt(), c) < 0.25);
        let mv = self.agents[i].mv;
        match mv {
            "contre_courant" => {
                let f = self.plan.flux.unwrap_or(pt(0.0, -1.0));
                if atteint(&self.agents[i]) {
                    let a = self.agents[i].pt();
                    let r = self.rnd.f();
                    let q = self.pres(pt(borne(a.x - f.x * 3.0 + (r - 0.5) * 1.5, W / 2.0 - 0.8), borne(a.z - f.z * 3.0, D / 2.0 - 0.8)), 0.0, 0.5);
                    self.agents[i].cible = Some(q);
                }
                true
            }
            "filature" | "parallele" => {
                let ci = match cible {
                    Vise::A(j) => j,
                    Vise::P(_) => self.cible.unwrap_or(i),
                };
                let (c, vc) = (self.agents[ci].pt(), self.agents[ci].vitesse());
                let a = self.agents[i].pt();
                let d = dist(a, c);
                if mv == "parallele" {
                    // depuis le trottoir d'en face, à la hauteur de la cible
                    let sc = cote(c.x);
                    let decal = match self.agents[i].decal {
                        Some(x) => x,
                        None => {
                            let x = (self.rnd.f() - 0.5) * 2.2;
                            self.agents[i].decal = Some(x);
                            x
                        }
                    };
                    let voulu = pt(-sc * c.x.abs().clamp(2.9, 4.5), borne(c.z + decal, D / 2.0 - 0.8));
                    let en_face = cote(a.x) == -sc && (a.z - voulu.z).abs() < 1.8;
                    if vc < 0.15 && en_face {
                        self.trainer_ou_arreter(i, ci);
                        return true;
                    }
                    let ag = &mut self.agents[i];
                    ag.cible = if dist(a, voulu) < 0.3 { None } else { Some(voulu) };
                    ag.mul = if (a.z - voulu.z).abs() > 1.2 || !en_face { 1.35 } else { 0.95 };
                    if ag.cible.is_none() {
                        ag.viser = Some(Vise::A(ci));
                    }
                    return true;
                }
                let ag = &mut self.agents[i];
                if d > 2.6 {
                    ag.cible = Some(c);
                    ag.mul = 1.2;
                } else if vc < 0.15 {
                    // la cible s'arrête : le fileur synchronisé s'arrête net, les autres traînent autour
                    if ag.synchro || d < 1.5 {
                        ag.cible = None;
                        ag.viser = Some(Vise::A(ci));
                    } else {
                        self.trainer_ou_arreter(i, ci);
                    }
                } else if d < 1.5 {
                    ag.cible = None;
                    ag.viser = Some(Vise::A(ci));
                } else {
                    ag.cible = Some(c);
                    ag.mul = 0.85;
                }
                true
            }
            "rode" => {
                let a = self.agents[i].pt();
                let ang = *self.agents[i].ang.get_or_insert((a.z - cp.z).atan2(a.x - cp.x));
                if atteint(&self.agents[i]) {
                    let ang = ang + 0.75;
                    self.agents[i].ang = Some(ang);
                    let q = self.pres(pt(cp.x + ang.cos() * 2.4, cp.z + ang.sin() * 2.4), 0.0, 0.4);
                    self.agents[i].cible = Some(q);
                }
                true
            }
            "fixe" => {
                let vise_pt = self.agents[i].cible_fixe.unwrap_or(cp);
                let suit_personne = self.agents[i].cible_fixe.is_none() && matches!(cible, Vise::A(_));
                let a = self.agents[i].pt();
                let poste = self.agents[i].poste;
                if poste.is_none() || (suit_personne && dist(poste.unwrap(), vise_pt) > 4.5) {
                    // une seule fois pour un endroit fixe ; suit une personne qui s'éloigne ; du côté d'où il arrive
                    let d = dist(a, vise_pt).max(1e-6);
                    let mut q = self.pres(pt(vise_pt.x + (a.x - vise_pt.x) / d * 2.8, vise_pt.z + (a.z - vise_pt.z) / d * 2.8), 0.0, 1.2);
                    if dist(q, vise_pt) > 4.2 {
                        q = self.pres(vise_pt, 2.4, 3.6);
                    }
                    self.agents[i].poste = Some(q);
                }
                let ag = &mut self.agents[i];
                let mut poste = ag.poste.unwrap();
                if dist(a, poste) > 0.6 && ag.pose && dist(a, vise_pt) > 1.8 && dist(a, vise_pt) < 3.9 {
                    poste = a; // (bousculé : il reste là où il est, tant qu'il voit sa cible)
                    ag.poste = Some(a);
                }
                if dist(a, poste) > 0.6 {
                    ag.cible = Some(poste);
                } else {
                    ag.cible = None;
                    ag.viser = Some(if suit_personne { cible } else { Vise::P(vise_pt) });
                    ag.pose = true;
                }
                true
            }
            "errance" => {
                // zigzag permanent, jamais de pause
                self.agents[i].pause = 0.0;
                if atteint(&self.agents[i]) {
                    let q = self.pres(self.agents[i].pt(), 1.5, 3.2);
                    self.agents[i].cible = Some(q);
                }
                true
            }
            "bouclier" => {
                // se colle derrière un passant qui va vers sa cible, et en change régulièrement
                let a = self.agents[i].pt();
                let change = match self.agents[i].bouc {
                    None => true,
                    Some(b) => t > self.agents[i].t_bouc || dist(a, self.agents[b].pt()) > 2.5,
                };
                if change {
                    let mut best = None;
                    let mut bd = 1e9;
                    for b in &self.agents {
                        if b.i == i || b.role != Role::Aucun || b.mort >= 0.0 {
                            continue;
                        }
                        let d = dist(a, b.pt());
                        if d > 3.5 {
                            continue;
                        }
                        let sc = dist(b.pt(), cp) + d * 0.5;
                        if sc < bd {
                            bd = sc;
                            best = Some(b.i);
                        }
                    }
                    self.agents[i].bouc = best;
                    self.agents[i].t_bouc = t + 3.0 + self.rnd.f() * 2.0;
                }
                let Some(b) = self.agents[i].bouc else { return false };
                let (bx, bz, bvx, bvz, bcap) = (self.agents[b].x, self.agents[b].z, self.agents[b].vx, self.agents[b].vz, self.agents[b].cap);
                let vb = bvx.hypot(bvz);
                let q = if vb > 0.1 { pt(bx - bvx / vb * 0.62, bz - bvz / vb * 0.62) } else { pt(bx - bcap.sin() * 0.62, bz - bcap.cos() * 0.62) };
                let ag = &mut self.agents[i];
                ag.cible = if dist(a, q) < 0.15 { None } else { Some(q) };
                ag.mul = 1.1;
                true
            }
            "sorties" => {
                // passe voir deux issues (les plus proches) et les regarde, puis rejoint la zone
                if self.agents[i].issues.is_none() {
                    let a = self.agents[i].pt();
                    let mut zones: Vec<(f64, f64)> = vec![(-1.0, 0.0), (1.0, 0.0), (0.0, -1.0), (0.0, 1.0)];
                    let ecart = |&(sx, sz): &(f64, f64)| if sx != 0.0 { W / 2.0 - sx * a.x } else { D / 2.0 - sz * a.z };
                    zones.sort_by(|u, v| ecart(u).total_cmp(&ecart(v)));
                    let mut issues = vec![];
                    for &(sx, sz) in zones.iter().take(2) {
                        let dans = move |x: f64, z: f64| {
                            (if sx < 0.0 { x < -W / 2.0 + 1.2 } else if sx > 0.0 { x > W / 2.0 - 1.2 } else if sz < 0.0 { z < -D / 2.0 + 1.2 } else { z > D / 2.0 - 1.2 }) && dist(pt(x, z), a) < 8.0
                        };
                        let q = self.libre_zone(0.4, &dans);
                        issues.push((q, sx, sz));
                    }
                    self.agents[i].issues = Some(issues);
                    self.agents[i].k_issue = 0;
                }
                let ag = &mut self.agents[i];
                let issues = ag.issues.as_ref().unwrap();
                if ag.k_issue >= issues.len() {
                    return false;
                }
                let (q, sx, sz) = issues[ag.k_issue];
                if ag.t_issue > 0.0 {
                    ag.cible = None;
                    ag.viser = Some(Vise::P(pt(q.x + sx * 3.0, q.z + sz * 3.0)));
                    if t > ag.t_issue {
                        ag.t_issue = 0.0;
                        ag.k_issue += 1;
                    }
                    return true;
                }
                ag.cible = Some(q);
                ag.mul = 1.3;
                if ag.t_vers_issue == 0.0 {
                    ag.t_vers_issue = t + 6.0;
                }
                if dist(ag.pt(), q) < 0.5 || t > ag.t_vers_issue {
                    ag.t_issue = t + 1.3; // (bloqué : il regarde l'issue de là où il est)
                    ag.t_vers_issue = 0.0;
                }
                true
            }
            "faux_pretexte" => {
                // planté près d'un stand, de profil, la tête tournée vers sa cible
                if self.agents[i].pretexte.is_none() {
                    let l: Vec<Pt> = self.plan.attractions.iter().copied().filter(|q| dist(*q, cp) > 1.4 && dist(*q, cp) < 4.0).collect();
                    let q = if l.is_empty() { self.pres(cp, 2.0, 3.5) } else { let s = self.rnd.tirer(&l); self.pres(s, 0.0, 0.3) };
                    self.agents[i].pretexte = Some(q);
                }
                let ag = &mut self.agents[i];
                let a = ag.pt();
                if ag.pose_pretexte && dist(a, ag.pretexte.unwrap()) > 0.55 && dist(a, cp) > 1.2 && dist(a, cp) < 4.5 {
                    ag.pretexte = Some(a); // (bousculé : il reste là, l'air de rien)
                }
                if dist(a, ag.pretexte.unwrap()) > 0.55 {
                    ag.cible = ag.pretexte;
                    ag.mul = 1.2;
                    return true;
                }
                ag.pose_pretexte = true;
                ag.cible = None;
                let (dx, dz) = (cp.x - a.x, cp.z - a.z);
                let l = dx.hypot(dz).max(1e-6);
                ag.viser = Some(Vise::P(pt(a.x - dz / l, a.z + dx / l))); // (le corps de profil, face au stand)
                ag.regard = angle(dx.atan2(dz) - ag.cap).clamp(-1.6, 1.6);
                true
            }
            "longe" => {
                if atteint(&self.agents[i]) {
                    let a = self.agents[i].pt();
                    let q = self.libre_zone(0.3, &|x, z| (x.abs() > W / 2.0 - 1.3 || z.abs() > D / 2.0 - 1.3) && dist(pt(x, z), a) < 5.0);
                    self.agents[i].cible = Some(q);
                }
                true
            }
            _ => false,
        }
    }

    /// La cible s'est arrêtée : le fileur synchronisé s'arrête net (l'œil sur elle), les autres traînent autour.
    fn trainer_ou_arreter(&mut self, i: usize, ci: usize) {
        if self.agents[i].synchro {
            self.agents[i].cible = None;
            self.agents[i].viser = Some(Vise::A(ci));
        } else if self.agents[i].cible.is_none_or(|c| dist(self.agents[i].pt(), c) < 0.2) {
            let q = self.pres(self.agents[i].pt(), 0.3, 0.9);
            self.agents[i].cible = Some(q);
            self.agents[i].mul = 0.5;
        }
    }

    // ------------------------------------------------------------------ un pas de simulation

    /// Avance la manche d'un pas (1/30 s).
    pub fn avancer(&mut self) {
        if self.fini {
            return;
        }
        let t = self.t;
        let cible = self.vise_cible();
        let n = self.agents.len();
        for i in 0..n {
            if self.agents[i].mort >= 0.0 {
                let a = &mut self.agents[i];
                (a.vx, a.vz, a.anim) = (0.0, 0.0, 0);
                continue;
            }
            let mut impose = false;
            {
                let a = &mut self.agents[i];
                a.mul = 1.0;
                a.viser = None;
                a.regard = 0.0;
                a.chasse = false;
                if a.t_anim <= t {
                    a.anim = 0;
                }
                if let (Some(j), true) = (a.regarde_vers, t < a.t_regarde) {
                    a.viser = Some(Vise::A(j));
                }
            }
            let role = self.agents[i].role;
            if self.agents[i].agonie.is_some() {
                impose = self.agonie(i);
            } else if role == Role::Coupable || role == Role::Complice {
                impose = self.coupable(i, cible);
            } else if role == Role::Victime {
                impose = self.victime(i) || (self.cfg.mode != "poison" && t < self.t_action - 1.0 && self.cible_script(i));
            } else if role == Role::Vip || self.agents[i].comme_vip {
                impose = self.cible_script(i);
            } else if self.agents[i].cadeau >= 0 && t >= self.agents[i].t_depart {
                impose = self.deposer(i);
            } else if self.agents[i].client && !self.agents[i].servi && t >= self.agents[i].t_achat {
                impose = self.acheter(i, 1.7);
            }
            let a = &self.agents[i];
            if !impose && a.fuite && a.t_fuite > 0.0 && t >= a.t_fuite {
                impose = self.fuir(i);
            } else if !impose && a.mv != "libre" && role != Role::Coupable && role != Role::Complice {
                let v = a.cible_perso.or(a.cible_fixe.map(Vise::P)).unwrap_or(cible);
                impose = self.signature(i, v);
            }
            if self.cfg.reactive && (role == Role::Victime || role == Role::Vip) && t < self.t_action - 2.5 {
                self.reagir(i); // (plus de réaction juste avant les faits : le méfait doit rester possible)
            }
            if self.agents[i].presse > t {
                self.agents[i].mul *= 1.4;
            }

            // Nervosité : arrêts brusques, demi-tours, coups d'œil
            if self.agents[i].nerveux && !self.agents[i].chasse && self.agents[i].pause <= 0.0 {
                self.agents[i].nerf -= PAS;
                if self.agents[i].nerf <= 0.0 {
                    let (r1, r2, r3) = (self.rnd.f(), self.rnd.f(), self.rnd.f());
                    let a = &mut self.agents[i];
                    a.nerf = 1.1 + r1 * 1.3;
                    a.pause = 0.35 + r2 * 0.45;
                    if r3 < 0.3 && !impose {
                        a.cible = Some(pt(borne(a.x - a.vx * 2.0, W / 2.0 - 0.5), borne(a.z - a.vz * 2.0, D / 2.0 - 0.5)));
                    }
                }
            }
            // Contre-filature : s'arrête, regarde derrière lui, revient quelques pas en arrière
            if self.agents[i].cs && !self.agents[i].chasse && !self.agents[i].fait {
                if let Some(r) = self.agents[i].recul {
                    if dist(self.agents[i].pt(), r) < 0.3 || t > self.agents[i].recul_fin {
                        self.agents[i].recul = None;
                    } else {
                        self.agents[i].cible = Some(r);
                        impose = true;
                    }
                } else if self.agents[i].pause <= 0.0 {
                    let premier = 1.0 + self.rnd.f() * 1.5;
                    let a = &mut self.agents[i];
                    let cs_t = a.cs_t.unwrap_or(premier) - PAS;
                    a.cs_t = Some(cs_t);
                    if cs_t <= 0.0 && a.vitesse() > 0.15 {
                        let v = a.vitesse();
                        let (ux, uz, ax, az) = (a.vx / v, a.vz / v, a.x, a.z);
                        let (r1, r2) = (self.rnd.f(), self.rnd.f());
                        let q = self.pres(pt(ax - ux * 2.0, az - uz * 2.0), 0.0, 0.4);
                        let a = &mut self.agents[i];
                        a.cs_t = Some(2.2 + r1 * 1.2);
                        a.pause = 0.7;
                        a.regard_arriere = if r2 < 0.5 { -1.5 } else { 1.5 };
                        a.t_arriere = t + 0.7;
                        a.recul = Some(q);
                        a.recul_fin = t + 2.4;
                    }
                }
            }
            if self.agents[i].saccade && !self.agents[i].chasse {
                let k = (t / 1.3 + i as f64).floor() as i64;
                self.agents[i].mul *= if k % 2 != 0 { 1.6 } else { 0.45 };
            }

            let (mut dx, mut dz) = (0.0, 0.0);
            if self.agents[i].pause > 0.0 {
                let a = &mut self.agents[i];
                a.pause -= PAS;
                if a.nerveux {
                    a.regard = (t * 7.0 + i as f64).sin() * 1.1;
                }
                if a.t_arriere > t {
                    a.regard = a.regard_arriere;
                }
            } else {
                if self.agents[i].balayage {
                    self.agents[i].regard = (t * 3.2 + i as f64).sin() * 1.25;
                }
                let a = &self.agents[i];
                if !impose && a.cible.is_none_or(|c| dist(a.pt(), c) < 0.2) {
                    if a.cible.is_some() {
                        let r = self.rnd.f();
                        let a = &mut self.agents[i];
                        a.cible = None;
                        a.pause = if a.cs { 0.3 + r * 0.8 } else if a.role == Role::Vip || a.comme_vip { 1.2 + r * 1.5 } else if a.sens != 0.0 { 0.05 } else { 0.4 + r * 2.6 };
                    } else {
                        let q = self.choisir_cible(i);
                        self.agents[i].cible = Some(q);
                    }
                }
                if let Some(cib) = self.agents[i].cible {
                    (dx, dz) = self.diriger(i, cib, t);
                }
            }
            let k = (7.0 * PAS).min(1.0);
            let a = &mut self.agents[i];
            a.vx += (dx - a.vx) * k;
            a.vz += (dz - a.vz) * k;
        }
        self.separer();
        if !self.voitures.is_empty() {
            self.rouler();
        }
        self.pas += 1;
        self.t = self.pas as f64 * PAS;
        self.enregistrer();
        if self.t >= DUREE - 1e-9 {
            self.fini = true;
        }
    }

    /// La vitesse voulue vers `cib` : détour si l'on est bloqué, passages piétons en rue, glisse le long des obstacles.
    fn diriger(&mut self, i: usize, cib: Pt, t: f64) -> (f64, f64) {
        let a = self.agents[i].pt();
        let l0 = dist(a, cib);
        if let Some((_, fin)) = self.agents[i].detour {
            if t > fin || dist(a, self.agents[i].detour.unwrap().0) < 0.3 {
                self.agents[i].detour = None;
            }
        }
        if t >= self.agents[i].t_bloc {
            // Bloqué (coincé contre un obstacle) : détour par un point qui le contourne, du côté libre
            if let (None, Some(lb)) = (self.agents[i].detour, self.agents[i].l_bloc) {
                if lb - l0 < 0.15 && l0 > 0.6 {
                    let (ux, uz) = ((cib.x - a.x) / l0, (cib.z - a.z) / l0);
                    let mut ob = None;
                    let mut bd = 1.6;
                    for c in self.plan.pres(a.x + ux * 0.8, a.z + uz * 0.8) {
                        let (ox, oz) = (c.x - a.x, c.z - a.z);
                        let le = ox * ux + oz * uz;
                        if !(-0.2..=l0).contains(&le) {
                            continue;
                        }
                        let lat = (-ox * uz + oz * ux).abs() - c.r;
                        if lat < bd {
                            bd = lat;
                            ob = Some(*c);
                        }
                    }
                    let q = if let Some(ob) = ob {
                        let sg = {
                            let s = ((a.x - ob.x) * -uz + (a.z - ob.z) * ux).signum();
                            if s == 0.0 { 1.0 } else { s }
                        };
                        let m = ob.r + R_AGENT + 0.45;
                        let cote_de = |k: f64| pt(ob.x - uz * k * m + ux * 0.3, ob.z + ux * k * m + uz * 0.3);
                        match [cote_de(sg), cote_de(-sg)].into_iter().find(|c| libre(&self.plan, c.x, c.z, R_AGENT)) {
                            Some(c) => c,
                            None => self.pres(cote_de(-sg), 0.0, 0.8),
                        }
                    } else {
                        let sg = if self.rnd.f() < 0.5 { 1.0 } else { -1.0 };
                        self.pres(pt(a.x + ux * 0.6 - uz * 1.6 * sg, a.z + uz * 0.6 + ux * 1.6 * sg), 0.0, 0.5)
                    };
                    self.agents[i].detour = Some((q, t + 1.5));
                }
            }
            self.agents[i].l_bloc = Some(l0);
            self.agents[i].t_bloc = t + 1.0;
        }
        let mut but = self.agents[i].detour.map(|d| d.0).unwrap_or(cib);
        if self.plan.rue.is_some() {
            but = self.itineraire(i, but); // (en rue : on ne traverse qu'aux passages piétons)
        }
        let ag = &self.agents[i];
        let l = dist(a, but).max(1e-9);
        let sp = ag.vit * ag.mul;
        let (mut dx, mut dz) = ((but.x - a.x) / l * sp, (but.z - a.z) / l * sp);
        let obstacles: Vec<_> = self.plan.pres(a.x, a.z).copied().collect();
        let ag = &mut self.agents[i];
        for c in obstacles {
            // contournement : on glisse le long d'un obstacle au lieu de buter dedans
            let (ox, oz) = (c.x - a.x, c.z - a.z);
            if ox.abs() > c.r + 1.0 || oz.abs() > c.r + 1.0 {
                continue;
            }
            let dd = ox.hypot(oz);
            let marge = dd - c.r - R_AGENT;
            if marge > 0.5 || dd < 1e-6 || l < dd - c.r {
                continue; // (cible atteinte avant l'obstacle)
            }
            let vers = (dx * ox + dz * oz) / dd;
            if vers <= 0.0 {
                continue;
            }
            if t - ag.t_cote > 1.0 {
                ag.cote = 0.0;
            }
            let (mut tx, mut tz) = (-oz / dd, ox / dd);
            if ag.cote == 0.0 {
                ag.cote = if tx * dx + tz * dz >= 0.0 { 1.0 } else { -1.0 }; // (on garde le même côté pour ne pas hésiter devant l'obstacle)
            }
            ag.t_cote = t;
            tx *= ag.cote;
            tz *= ag.cote;
            if (a.x + tx * 0.6).abs() > W / 2.0 - 0.3 || (a.z + tz * 0.6).abs() > D / 2.0 - 0.3 {
                ag.cote = -ag.cote; // (pas vers le bord : on y resterait coincé)
                tx = -tx;
                tz = -tz;
            }
            let w = (1.0 - marge / 0.5).min(1.0);
            dx += (tx * sp * 1.2 - ox / dd * vers) * w;
            dz += (tz * sp * 1.2 - oz / dd * vers) * w;
            let nn = dx.hypot(dz).max(1e-9);
            dx = dx / nn * sp;
            dz = dz / nn * sp;
        }
        (dx, dz)
    }

    /// Séparation (grille de voisinage), obstacles, bords, chaussée, voitures, orientation.
    fn separer(&mut self) {
        const T: f64 = 0.6;
        let cle = |x: f64, z: f64| (((x + 20.0) / T) as i64) * 1000 + ((z + 20.0) / T) as i64;
        let mut g: HashMap<i64, Vec<usize>> = HashMap::new();
        for a in &self.agents {
            g.entry(cle(a.x, a.z)).or_default().push(a.i);
        }
        for i in 0..self.agents.len() {
            {
                let a = &mut self.agents[i];
                a.x += a.vx * PAS;
                a.z += a.vz * PAS;
                if a.mort >= 0.0 {
                    continue;
                }
            }
            if !self.agents[i].chasse {
                // (celui qui fonce se fraie un chemin : la foule s'écarte, pas lui)
                let (cx, cz) = (((self.agents[i].x + 20.0) / T) as i64, ((self.agents[i].z + 20.0) / T) as i64);
                for di in -1..=1 {
                    for dj in -1..=1 {
                        let Some(l) = g.get(&((cx + di) * 1000 + cz + dj)) else { continue };
                        for &j in l {
                            if j == i {
                                continue;
                            }
                            let (bx, bz, bmort) = (self.agents[j].x, self.agents[j].z, self.agents[j].mort >= 0.0);
                            let a = &mut self.agents[i];
                            let (ex, ez) = (a.x - bx, a.z - bz);
                            let d2 = ex * ex + ez * ez;
                            let m = if bmort { R_AGENT * 2.0 + 0.35 } else { R_AGENT * 2.0 }; // (on contourne un corps)
                            if d2 < m * m && d2 > 1e-8 {
                                let d = d2.sqrt();
                                let f = (m - d) * if bmort { 0.5 } else { 0.25 } / d;
                                a.x += ex * f;
                                a.z += ez * f;
                            }
                        }
                    }
                }
            }
            let (ax, az) = (self.agents[i].x, self.agents[i].z);
            let obstacles: Vec<_> = self.plan.pres(ax, az).copied().collect();
            let a = &mut self.agents[i];
            for c in obstacles {
                let (ex, ez) = (a.x - c.x, a.z - c.z);
                let m = c.r + R_AGENT;
                if ex.abs() > m || ez.abs() > m {
                    continue;
                }
                let d = ex.hypot(ez);
                if d < m {
                    let nn = if d > 1e-6 { d } else { 1.0 };
                    a.x = c.x + ex / nn * m;
                    a.z = c.z + ez / nn * m;
                    if a.cible.is_some_and(|q| (q.x - c.x).hypot(q.z - c.z) < c.r + R_AGENT) {
                        a.cible = None;
                    }
                }
            }
            a.x = a.x.clamp(-W / 2.0 + R_AGENT, W / 2.0 - R_AGENT);
            a.z = a.z.clamp(-D / 2.0 + R_AGENT, D / 2.0 - R_AGENT);
            if sur_route(&self.plan, a.x, a.z) {
                a.x = cote(a.x) * (self.plan.rue.as_ref().unwrap().route + 0.1); // (pas sur la chaussée hors des passages)
            }
            for c in &self.voitures {
                // on ne traverse pas une voiture arrêtée sur le passage
                let (ex, ez) = (a.x - c.x, a.z - c.z);
                let (px, pz) = (0.5 + R_AGENT - ex.abs(), 0.95 + R_AGENT - ez.abs());
                if px > 0.0 && pz > 0.0 {
                    if pz < px {
                        a.z += if ez >= 0.0 { pz } else { -pz };
                    } else {
                        a.x += if ex >= 0.0 { px } else { -px };
                    }
                }
            }
            let viser = a.viser;
            let voulu = match viser {
                Some(v) => {
                    let q = match v {
                        Vise::A(j) => (self.agents[j].x, self.agents[j].z),
                        Vise::P(q) => (q.x, q.z),
                    };
                    let a = &self.agents[i];
                    Some((q.0 - a.x).atan2(q.1 - a.z))
                }
                None => {
                    let a = &self.agents[i];
                    if a.vx * a.vx + a.vz * a.vz > 0.01 { Some(a.vx.atan2(a.vz)) } else { None }
                }
            };
            if let Some(v) = voulu {
                let a = &mut self.agents[i];
                a.cap += angle(v - a.cap) * (8.0 * PAS).min(1.0);
            }
        }
    }

    fn vitrine_proche(&self, a: Pt) -> Pt {
        *self.plan.attractions.iter().min_by(|p, q| dist(**p, a).total_cmp(&dist(**q, a))).unwrap()
    }

    /// Relais : avant son tronçon, le fileur attend plus loin sur le trajet de la cible, l'air de rien.
    fn attente(&mut self, i: usize, cible: Vise) -> bool {
        let ci = match cible {
            Vise::A(j) => j,
            _ => self.cible.unwrap_or(i),
        };
        let c = &self.agents[ci];
        let (cx, cz, sens) = (c.x, c.z, if c.sens != 0.0 { c.sens } else if c.vitesse() > 0.1 { c.vz.signum() } else { 1.0 });
        if self.agents[i].poste_attente.is_none() {
            let x = if self.plan.rue.is_some() { (if self.rnd.f() < 0.5 { -1.0 } else { 1.0 }) * 4.3 } else { cx };
            let r = self.rnd.f();
            let q = self.pres(pt(x, borne(cz + sens * (4.0 + r * 2.0), D / 2.0 - 1.0)), 0.0, 0.8);
            self.agents[i].poste_attente = Some(q);
        }
        let a = self.agents[i].pt();
        let poste = self.agents[i].poste_attente.unwrap();
        if dist(a, poste) > 0.5 {
            self.agents[i].cible = Some(poste);
            return true;
        }
        let v = self.vitrine_proche(a);
        let ag = &mut self.agents[i];
        ag.cible = None;
        ag.viser = Some(Vise::P(v));
        ag.regard = borne(angle((cx - a.x).atan2(cz - a.z) - ag.cap), 1.5); // (devant une vitrine, mais l'œil sur la cible)
        true
    }

    /// Relais : son tronçon fini, il décroche et entre dans une boutique (reste devant une vitrine).
    fn decroche(&mut self, i: usize) -> bool {
        if self.agents[i].vitrine_fin.is_none() {
            let v = self.vitrine_proche(self.agents[i].pt());
            let q = self.pres(v, 0.0, 0.3);
            self.agents[i].vitrine_fin = Some(q);
        }
        let ag = &mut self.agents[i];
        let v = ag.vitrine_fin.unwrap();
        if dist(ag.pt(), v) > 0.4 {
            ag.cible = Some(v);
            return true;
        }
        ag.cible = None;
        ag.viser = Some(Vise::P(pt(v.x * 1.3, v.z)));
        true
    }

    /// Une cible (victime, personne suivie) fait des tests de contre-filature : demi-tours, traversée.
    fn cible_script(&mut self, i: usize) -> bool {
        let t = self.t;
        let vraie = Some(i) == self.cible;
        let dts: Vec<f64> = if vraie {
            self.demi_tours.clone()
        } else if self.agents[i].comme_vip && !self.demi_tours.is_empty() {
            if self.agents[i].dt_perso.is_none() {
                let l: Vec<f64> = self.demi_tours.iter().map(|x| x + 1.5 + self.rnd.f() * 2.0).collect();
                self.agents[i].dt_perso = Some(l);
            }
            self.agents[i].dt_perso.clone().unwrap()
        } else {
            vec![]
        };
        if let Some(&td) = dts.get(self.agents[i].k_demi) {
            if t >= td {
                if self.agents[i].retour.is_none() {
                    let v = &self.agents[i];
                    let vv = v.vitesse();
                    let (dx, dz) = if vv > 0.1 { (v.vx / vv, v.vz / vv) } else { (0.0, if v.sens != 0.0 { v.sens } else { 1.0 }) };
                    let (vx, vz) = (v.x, v.z);
                    let q = self.pres(pt(vx - dx * 3.0, borne(vz - dz * 3.0, D / 2.0 - 0.8)), 0.0, 0.4);
                    let v = &mut self.agents[i];
                    v.pause = 0.7;
                    v.regard_arriere = 1.5;
                    v.t_arriere = t + 0.7;
                    v.retour = Some(q);
                    v.retour_fin = t + 4.0;
                    if vraie {
                        self.demi_en_cours = t;
                    }
                }
                let v = &mut self.agents[i];
                let r = v.retour.unwrap();
                if dist(v.pt(), r) < 0.3 || t > v.retour_fin {
                    v.retour = None;
                    v.k_demi += 1;
                    v.cible = None;
                    return false;
                }
                v.cible = Some(r);
                return true;
            }
        }
        if vraie && self.t_traversee > 0.0 && t >= self.t_traversee && !self.agents[i].a_traverse && self.plan.rue.is_some() {
            let (x, z, sens) = (self.agents[i].x, self.agents[i].z, self.agents[i].sens);
            let q = self.pres(pt(-cote(x) * 3.6, borne(z + if sens != 0.0 { sens } else { 1.0 } * 2.5, D / 2.0 - 1.0)), 0.0, 0.4);
            self.agents[i].a_traverse = true;
            self.agents[i].obj_traversee = Some(q);
            self.t_traversee_reelle = t;
        }
        let v = &mut self.agents[i];
        if let Some(o) = v.obj_traversee {
            if v.fin_traversee == 0.0 {
                v.fin_traversee = t + 8.0;
            }
            if dist(v.pt(), o) < 0.4 || t > v.fin_traversee {
                v.obj_traversee = None;
                v.fin_traversee = 0.0;
            } else {
                v.cible = Some(o);
                return true;
            }
        }
        false
    }

    /// La victime se sent suivie : elle se retourne (parfois sur un innocent), puis presse le pas ou change de trottoir.
    fn reagir(&mut self, i: usize) {
        let t = self.t;
        let a = self.agents[i].pt();
        let proche = self.coupables.iter().copied().filter(|&j| dist(a, self.agents[j].pt()) < 2.3).last();
        let v = &mut self.agents[i];
        v.soupcon = (v.soupcon + if proche.is_some() { PAS } else { -PAS * 0.5 }).max(0.0);
        if v.soupcon > 1.6 && t > v.t_reaction {
            let Some(proche) = proche else { return };
            v.soupcon = 0.0;
            v.t_reaction = t + 5.0;
            let fausse = if self.rnd.f() < 0.4 {
                self.agents.iter().find(|b| b.i != i && !self.coupables.contains(&b.i) && b.mort < 0.0 && dist(a, b.pt()) < 2.3).map(|b| b.i)
            } else {
                None
            };
            let v = &mut self.agents[i];
            v.regarde_vers = Some(fausse.unwrap_or(proche));
            v.t_regarde = t + 0.9;
            v.pause = v.pause.max(0.6);
            v.presse = t + 2.5;
            if self.plan.rue.is_some() && self.rnd.f() < 0.4 {
                let sens = if self.agents[i].sens != 0.0 { self.agents[i].sens } else { 1.0 };
                let q = self.pres(pt(-cote(a.x) * 3.6, borne(a.z + sens * 2.0, D / 2.0 - 1.0)), 0.0, 0.4);
                self.agents[i].obj_traversee = Some(q);
            }
        }
    }

    /// En rue : passer par le passage piéton le plus proche pour changer de trottoir.
    fn itineraire(&self, i: usize, but: Pt) -> Pt {
        let rue = self.plan.rue.as_ref().unwrap();
        let a = self.agents[i].pt();
        let r = rue.route;
        let (sa, sb) = (cote(a.x), cote(but.x));
        let sur_chaussee = a.x.abs() < r + 0.05;
        if sa == sb && !sur_chaussee {
            return but;
        }
        let zm = (a.z + but.z) / 2.0;
        let zc = rue.passages.iter().copied().min_by(|p, q| (p - zm).abs().total_cmp(&(q - zm).abs())).unwrap();
        if sur_chaussee {
            return pt(sb * (r + 0.35), zc + borne(a.z - zc, 0.45));
        }
        if (a.z - zc).abs() > 0.45 || a.x.abs() > r + 0.7 {
            return pt(sa * (r + 0.35), zc);
        }
        if self.voitures.iter().any(|c| (c.z - zc).abs() < 2.4 + c.v * 0.5) {
            return a; // une voiture arrive : on attend sur le trottoir
        }
        pt(sb * (r + 0.35), zc)
    }

    /// Les voitures : elles roulent, gardent leurs distances et s'arrêtent devant un passage piéton occupé.
    fn rouler(&mut self) {
        let rue = self.plan.rue.as_ref().unwrap();
        let r = rue.route;
        for k in 0..self.voitures.len() {
            let (cx, cz, sens) = (self.voitures[k].x, self.voitures[k].z, self.voitures[k].sens);
            let mut vmax = self.voitures[k].vmax;
            for &zc in &rue.passages {
                let d = (zc - cz) * sens;
                if d > 0.9 && d < 3.4 && self.agents.iter().any(|a| a.mort < 0.0 && (a.z - zc).abs() < 0.9 && a.x.abs() < r + 0.3) {
                    vmax = 0.0;
                }
            }
            for (j, o) in self.voitures.iter().enumerate() {
                if j != k && o.x == cx {
                    let d = (o.z - cz) * sens;
                    if d > 0.0 && d < 2.9 {
                        vmax = vmax.min(o.v * 0.85);
                    }
                }
            }
            let mut frein = false;
            for a in &self.agents {
                if a.mort >= 0.0 || (a.x - cx).abs() > 0.95 {
                    continue;
                }
                let d = (a.z - cz) * sens;
                if d > -0.9 && d < 2.6 {
                    vmax = 0.0; // (un piéton devant : on pile)
                    if d < 1.5 {
                        frein = true;
                    }
                }
            }
            let c = &mut self.voitures[k];
            c.v = if frein { 0.0 } else { c.v + (vmax - c.v) * (3.0 * PAS).min(1.0) };
            c.z += c.v * c.sens * PAS;
            if c.z * c.sens > 12.0 {
                c.z -= c.sens * 24.0;
            }
        }
    }

    /// Le joueur a sélectionné quelqu'un : un coupable méfiant qui se sent repéré change de plan.
    pub fn alerter(&mut self, i: usize) -> bool {
        if !self.cfg.mefiant || i >= self.agents.len() || !self.coupables.contains(&i) {
            return false;
        }
        let a = &self.agents[i];
        if a.mefie || a.fait || self.t > a.t_act - 0.5 {
            return false;
        }
        let a = &mut self.agents[i];
        a.mefie = true;
        a.cs = true;
        a.t_act = a.t_act.max((a.t_act + 2.5).min(12.5));
        self.mefiance = true;
        let autres: Vec<usize> = self.cibles_affichees.iter().copied().filter(|&j| Some(j) != self.cible).collect();
        if !autres.is_empty() && self.cfg.mode != "espion" && self.cfg.mode != "poison" {
            // il change de cible
            let nouvelle = self.rnd.tirer(&autres);
            if let Some(anc) = self.cible {
                self.agents[anc].role = Role::FausseCible;
            }
            self.agents[nouvelle].role = Role::Victime;
            self.cible = Some(nouvelle);
            self.victime = Some(nouvelle);
        }
        true
    }

    /// Le méfait : signature avant l'heure, passage à l'acte, puis fuite éventuelle.
    fn coupable(&mut self, i: usize, cible: Vise) -> bool {
        let t = self.t;
        if self.agents[i].fait {
            return self.agents[i].fuite && self.fuir(i);
        }
        if self.cfg.contact && !self.agents[i].contact_fait && t >= self.t_contact && t < self.agents[i].t_act {
            // contact furtif : les deux complices se croisent face à face
            let autre = if self.agents[i].role == Role::Coupable { self.coupables[1] } else { self.coupables[0] };
            if let Some(tc) = self.agents[i].t_contact {
                let a = &mut self.agents[i];
                a.cible = None;
                a.viser = Some(Vise::A(autre));
                if t > tc {
                    a.contact_fait = true;
                }
                return true;
            }
            let (a, b) = (self.agents[i].pt(), self.agents[autre].pt());
            let ag = &mut self.agents[i];
            ag.cible = Some(pt((a.x + b.x) / 2.0, (a.z + b.z) / 2.0));
            ag.mul = 1.2;
            ag.pause = 0.0;
            if dist(a, b) < R_AGENT * 2.0 + 0.25 {
                for k in [i, autre] {
                    self.agents[k].t_contact = Some(t + 0.9);
                    self.agents[k].pause = 0.9;
                }
            }
            return true;
        }
        if self.agents[i].demi_tour && self.demi_en_cours >= 0.0 && t >= self.demi_en_cours && t - self.demi_en_cours < 2.2 {
            // la cible fait demi-tour : il se fige face à une vitrine
            let v = self.vitrine_proche(self.agents[i].pt());
            let a = &mut self.agents[i];
            a.cible = None;
            a.pause = 0.0;
            a.viser = Some(Vise::P(v));
            return true;
        }
        if let Some((d, f)) = self.agents[i].fenetre {
            // équipe en relais : en attente avant son tronçon, décroche après
            if t < d {
                return self.attente(i, cible);
            }
            if t > f {
                return self.decroche(i);
            }
        }
        if t < self.agents[i].t_act {
            return self.signature(i, cible);
        }
        let m = self.cfg.mode.clone();
        if self.agents[i].role == Role::Complice {
            // la diversion : il s'agite près de la victime, tout le monde le regarde
            let v = self.cible.unwrap();
            let vp = self.agents[v].pt();
            match self.agents[i].agite {
                None => {
                    let a = &mut self.agents[i];
                    a.cible = Some(vp);
                    a.mul = 1.4;
                    a.chasse = true;
                    if dist(a.pt(), vp) < 1.4 || t > a.t_act + 4.0 {
                        a.agite = Some(t);
                        a.pause = 2.8;
                        a.cible = None;
                        a.anim = anim::AGITE;
                        a.t_anim = t + 2.8;
                        let ap = a.pt();
                        for b in self.agents.iter_mut() {
                            if b.i != i && b.mort < 0.0 && matches!(b.role, Role::Aucun | Role::Victime | Role::Leurre) && dist(b.pt(), ap) < 3.6 {
                                b.regarde_vers = Some(i);
                                b.t_regarde = t + 2.6;
                                b.pause = b.pause.max(1.6);
                            }
                        }
                    }
                }
                Some(ta) => {
                    if t > ta + 2.8 {
                        self.agents[i].fait = true;
                    }
                    self.agents[i].viser = None;
                }
            }
            return true;
        }
        let aller = |s: &mut Partie, q: Pt, tol: f64| -> bool {
            let fin = if s.cfg.mode == "poison" { 12.5 } else { 15.5 };
            let mul = presse(&s.agents[i], q, t, fin);
            let a = &mut s.agents[i];
            a.chasse = true;
            a.cible = Some(q);
            a.mul = mul;
            dist(a.pt(), q) < tol
        };
        let faire = |s: &mut Partie, pos: Pt| {
            let a = &mut s.agents[i];
            a.fait = true;
            a.chasse = false;
            a.cible = None;
            s.t_evenement = t;
            s.evenement = Some(pos);
        };
        match m.as_str() {
            "meurtre" => {
                // la victime ne se fige pas ; frappée, elle marche encore quelques secondes avant de s'effondrer,
                // et le tueur continue son chemin comme si de rien n'était
                let v = self.cible.unwrap();
                let vp = self.agents[v].pt();
                if aller(self, vp, if t > 14.0 { 1.0 } else { R_AGENT * 2.0 + 0.1 }) {
                    faire(self, vp);
                    let d = 3.0 + self.rnd.f() * 3.0;
                    self.agents[v].agonie = Some((t + d).min(DUREE - 1.0));
                }
            }
            "pickpocket" | "complices" => {
                let v = self.cible.unwrap();
                let vp = self.agents[v].pt();
                if aller(self, vp, if t > 16.0 { 1.4 } else if t > 14.0 { 0.9 } else { R_AGENT * 2.0 + 0.12 }) {
                    faire(self, vp);
                    let vv = &mut self.agents[v];
                    vv.vole = true;
                    vv.anim = anim::SURSAUT;
                    vv.t_anim = t + 0.5;
                    vv.pause = vv.pause.max(0.6);
                }
            }
            "bombe" => return self.deposer(i),
            "poison" => {
                let table = self.table.unwrap();
                if let Some(tv) = self.agents[i].verse {
                    let a = &mut self.agents[i];
                    a.cible = None;
                    a.chasse = false;
                    a.viser = Some(Vise::P(table));
                    if t >= tv {
                        faire(self, table);
                    }
                } else {
                    let q = self.point.unwrap();
                    let arrive = aller(self, q, if t > 13.0 { 0.8 } else { 0.4 });
                    if arrive || t > self.agents[i].t_act + 6.0 {
                        let a = &mut self.agents[i];
                        a.verse = Some(t + 0.9);
                        a.pause = 0.9;
                        a.anim = anim::VERSE;
                        a.t_anim = t + 0.9;
                    }
                }
            }
            "etalage" => {
                if self.acheter(i, 0.35) {
                    return true;
                }
                let q = self.point.unwrap();
                faire(self, q);
            }
            _ => return self.signature(i, cible), // espion : il suit jusqu'au bout
        }
        true
    }

    /// La victime : immobile au moment du meurtre, ou (empoisonnement) s'éloigne de son verre puis revient boire.
    fn victime(&mut self, i: usize) -> bool {
        if self.cfg.mode != "poison" {
            return false;
        }
        let t = self.t;
        let table = self.table.unwrap();
        match self.agents[i].etape {
            0 => {
                self.agents[i].viser = Some(Vise::P(table));
                if t >= self.t_action - 2.5 {
                    let loin: Vec<Pt> = self.plan.attractions.iter().copied().filter(|q| dist(*q, table) > 3.0 && dist(*q, table) < 5.5).collect();
                    let s = if loin.is_empty() { self.rnd.tirer(&self.plan.attractions.clone()) } else { self.rnd.tirer(&loin) };
                    let q = self.pres(s, 0.0, 0.4);
                    let v = &mut self.agents[i];
                    v.etape = 1;
                    v.pause = 0.0;
                    v.cible = Some(q);
                }
            }
            1 => {
                self.agents[i].chasse = true; // (la foule s'écarte devant elle)
                let v = &self.agents[i];
                if v.cible.is_none_or(|c| dist(v.pt(), c) < 0.3) || t > self.t_action + 3.5 {
                    let r = self.rnd.f();
                    let v = &mut self.agents[i];
                    v.etape = 2;
                    v.cible = None;
                    v.pause = 1.5 + r;
                }
            }
            2 => {
                if (self.t_evenement > 0.0 && t > self.t_evenement + 1.2) || t > 15.5 {
                    self.agents[i].etape = 3;
                    self.agents[i].pause = 0.0;
                }
            }
            3 => {
                let te = self.t_evenement;
                let v = &mut self.agents[i];
                v.chasse = true;
                let siege = v.siege.unwrap();
                v.cible = Some(siege);
                v.mul = if t > 15.0 { 1.6 } else { 1.0 };
                if dist(v.pt(), siege) < 0.4 || t > 17.5 {
                    if te < 0.0 {
                        v.cible = None; // (elle attend près de son verre tant qu'il n'est pas empoisonné)
                        v.viser = Some(Vise::P(table));
                        return true;
                    }
                    v.etape = 4;
                    v.cible = None;
                    v.pause = 1e9;
                    v.anim = anim::BOIT;
                    v.t_anim = t + 0.9;
                    v.t_boit = t + 0.9;
                }
            }
            4 => {
                let v = &mut self.agents[i];
                v.viser = Some(Vise::P(table));
                if t >= v.t_boit {
                    let d = 3.0 + self.rnd.f() * 3.0;
                    let v = &mut self.agents[i];
                    v.agonie = Some((t + d).min(DUREE - 0.6)); // (le poison agit en quelques secondes)
                    v.pause = 0.0;
                    v.etape = 5;
                }
            }
            _ => {}
        }
        true
    }

    /// Blessée : elle s'éloigne lentement, en titubant un peu, puis s'effondre.
    fn agonie(&mut self, i: usize) -> bool {
        let t = self.t;
        if t >= self.agents[i].agonie.unwrap() {
            self.agents[i].mort = t;
            return true;
        }
        let a = self.agents[i].pt();
        if self.agents[i].cible.is_none_or(|c| dist(a, c) < 0.4) {
            // elle s'éloigne de son agresseur (ou de la table)
            let de = self.table.unwrap_or_else(|| self.agents[self.coupables[0]].pt());
            let d = dist(a, de).max(0.1);
            let q = self.pres(pt(a.x + (a.x - de.x) / d * 2.5, a.z + (a.z - de.z) / d * 2.5), 0.0, 0.8);
            self.agents[i].cible = Some(q);
        }
        let a = &mut self.agents[i];
        a.pause = 0.0;
        a.chasse = true; // (la foule s'écarte : elle avance malgré tout)
        a.mul = 0.85 + 0.2 * (t * 5.0 + i as f64).sin();
        true
    }

    /// Porteur de cadeau : va le déposer.
    fn deposer(&mut self, i: usize) -> bool {
        let t = self.t;
        let depot = self.agents[i].depot.unwrap();
        let mul = presse(&self.agents[i], depot, t, 15.5);
        let a = &mut self.agents[i];
        a.cible = Some(depot);
        a.pause = 0.0;
        a.mul = mul;
        if dist(a.pt(), depot) < 0.4 || t > a.t_depart + 8.0 || t > 16.5 {
            // (bloqué par la foule : il le pose où il est)
            let bombe = a.role == Role::Coupable;
            let sol = EtatObjet::Sol { x: a.x + a.cap.sin() * 0.25, y: 0.0, z: a.z + a.cap.cos() * 0.25 };
            let couleur = a.cadeau.max(0) as usize;
            let (ax, az) = (a.x, a.z);
            a.cadeau = -1;
            a.pause = 0.6;
            a.cible = None;
            if bombe {
                a.fait = true;
                self.t_evenement = t;
                self.evenement = Some(pt(ax, az));
            }
            self.objets.push(ObjetMobile { couleur, t, avant: EtatObjet::Porte(i), apres: Some(sol), bombe });
            return false;
        }
        true
    }

    /// Client (ou voleur) de l'étal : va au comptoir, y reste « temps », prend un article. Vrai tant que ce n'est pas fini.
    fn acheter(&mut self, i: usize, temps: f64) -> bool {
        let t = self.t;
        if self.agents[i].servi {
            return false;
        }
        let etal = pt(self.plan.etal.x, self.plan.etal.z);
        let comptoir = self.plan.etal.comptoir;
        match self.agents[i].au_comptoir {
            None => {
                let q = match self.agents[i].cible {
                    Some(c) if dist(c, comptoir) < 0.6 => c,
                    _ => self.pres(comptoir, 0.0, 0.35),
                };
                let mul = presse(&self.agents[i], q, t, 15.5);
                let a = &mut self.agents[i];
                a.cible = Some(q);
                if a.role == Role::Coupable {
                    a.chasse = true;
                    a.mul = mul;
                }
                let limite = if a.t_achat > 0.0 { a.t_achat } else { a.t_act };
                if dist(a.pt(), q) < 0.4 || t > limite + 7.0 {
                    a.au_comptoir = Some(t);
                    a.cible = None;
                    a.pause = temps;
                    a.viser = Some(Vise::P(etal));
                }
                true
            }
            Some(tc) => {
                self.agents[i].viser = Some(Vise::P(etal));
                if t < tc + temps {
                    return true;
                }
                if let Some(&k) = self.slots.iter().find(|&&k| self.objets[k].t.is_infinite()) {
                    self.objets[k].t = t;
                    self.objets[k].apres = Some(EtatObjet::Porte(i));
                }
                self.agents[i].servi = true;
                self.agents[i].viser = None;
                false
            }
        }
    }

    /// Fuite : file vers le bord le plus proche, bien plus vite que la foule.
    fn fuir(&mut self, i: usize) -> bool {
        if self.agents[i].sortie.is_none() {
            let a = self.agents[i].pt();
            let (bx, bz) = (W / 2.0 - 0.6 - a.x.abs(), D / 2.0 - 0.6 - a.z.abs());
            let s = if bx < bz { pt(cote(a.x) * (W / 2.0 - 0.6), a.z) } else { pt(a.x, cote(a.z) * (D / 2.0 - 0.6)) };
            let q = self.pres(s, 0.0, 0.6);
            self.agents[i].sortie = Some(q);
        }
        let a = &mut self.agents[i];
        let s = a.sortie.unwrap();
        if dist(a.pt(), s) < 0.4 {
            return false;
        }
        a.cible = Some(s);
        a.mul = 1.8;
        a.pause = a.pause.min(0.0);
        true
    }

    /// Une image de la foule par pas — de quoi rejouer la manche.
    fn enregistrer(&mut self) {
        for a in &self.agents {
            self.histo.extend([a.x as f32, a.z as f32, a.cap as f32, a.vitesse() as f32, a.regard as f32, a.anim as f32]);
        }
        for c in &self.voitures {
            self.histo_v.push(c.z as f32);
        }
    }

    /// Les suspects de la fin (coupable(s) et leurres), dans un ordre au hasard.
    pub fn suspects(&self) -> Vec<usize> {
        let mut l: Vec<usize> = self.coupables.iter().chain(self.leurres.iter()).copied().collect();
        Hasard::new(self.cfg.seed.wrapping_mul(7).wrapping_add(3)).melanger(&mut l);
        l
    }

    /// Fenêtre du replay, en images : quelques secondes avant le méfait, une après.
    pub fn fenetre_replay(&self) -> (usize, usize) {
        let t = if self.t_evenement >= 0.0 { self.t_evenement } else { DUREE - 3.0 };
        let avant = if self.cfg.mode == "espion" { 8.0 } else { 6.0 };
        let de = ((t - avant) * HZ).round().max(0.0) as usize;
        let chute = self.victime.map(|v| self.agents[v].mort + 1.0).unwrap_or(0.0); // (jusqu'à ce que la victime tombe)
        let a = (((t + 1.5).max(chute) * HZ).round() as usize).min(self.nb_images().saturating_sub(1));
        (de, a)
    }

    /// Valeur d'un canal pour un bonhomme à une image.
    pub fn canal(&self, image: usize, i: usize, c: usize) -> f64 {
        self.histo[(image * self.agents.len() + i) * CANAUX + c] as f64
    }
}
