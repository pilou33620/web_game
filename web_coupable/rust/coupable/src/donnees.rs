//! Les données fixes du jeu : dimensions, palettes, modes, signatures de comportement (profilage), décors.

use serde_json::{json, Value};

pub const DUREE: f64 = 20.0;
pub const HZ: f64 = 30.0;
pub const PAS: f64 = 1.0 / HZ;
pub const W: f64 = 12.0; // la place : x ∈ [−W/2, W/2]
pub const D: f64 = 18.0; //           z ∈ [−D/2, D/2] (haut de l'écran : z négatif)
pub const R_AGENT: f64 = 0.26; // rayon d'un bonhomme (dessiné à l'échelle 1,6)
pub const CANAUX: usize = 6; // par bonhomme et par image : x, z, cap, vitesse, regard, animation

pub mod anim {
    pub const RIEN: u8 = 0;
    pub const AGITE: u8 = 1;
    pub const SURSAUT: u8 = 2;
    pub const VERSE: u8 = 3;
    pub const BOIT: u8 = 4;
}

pub const DECORS: [&str; 8] = ["noel_nuit", "noel_jour", "plage", "festival", "gare", "parc", "stade", "rue"];
pub const NOMS_DECORS: [(&str, &str); 8] = [
    ("noel_nuit", "Marché de Noël"), ("noel_jour", "Place de Noël"), ("plage", "Plage"), ("festival", "Festival"),
    ("gare", "Gare"), ("parc", "Parc"), ("stade", "Parvis du stade"), ("rue", "Rue commerçante"),
];
pub const METEOS: [&str; 4] = ["jour", "pluie", "brouillard", "nuit"];

/// (clé, nom, bandeau, question, titre du chrono)
pub const MODES: [(&str, &str, &str, &str, &str); 7] = [
    ("meurtre", "Meurtre", "Un meurtre va avoir lieu", "Qui l'a tué ?", "Qui est le tueur ?"),
    ("bombe", "Bombe", "Une bombe va exploser", "Qui a posé la bombe ?", "Trouve le poseur"),
    ("pickpocket", "Pickpocket", "Un pickpocket rôde", "Qui a volé le portefeuille ?", "Trouve le voleur"),
    ("poison", "Empoisonnement", "Un verre va être empoisonné", "Qui a empoisonné le verre ?", "Surveille l'homme au verre"),
    ("complices", "Complices", "Deux complices vont frapper", "Qui sont les complices ?", "Trouve les deux complices"),
    ("etalage", "Vol à l'étalage", "Un vol à l'étal se prépare", "Qui a volé à l'étal ?", "Surveille l'étal"),
    ("espion", "Espion", "La cible est suivie", "Qui suit la cible ?", "Trouve l'espion"),
];
pub const CIBLE_AGENT: [&str; 4] = ["meurtre", "pickpocket", "espion", "complices"];

/// Les signatures de comportement : (clé, nom, fiche, pourquoi).
pub const SIGNES: [(&str, &str, &str, &str); 23] = [
    ("contre_courant", "Contre-courant", "Remonte la foule à contre-courant", "Quand tout le monde va dans le même sens, celui qui va à l'opposé poursuit un autre but que la foule."),
    ("filature", "Filature", "Suit quelqu'un à distance", "Il garde toujours la même distance avec sa cible et s'arrête quand elle s'arrête."),
    ("rode", "Rôdeur", "Tourne en rond autour d'une zone", "Faire des cercles autour d'un endroit, c'est faire du repérage avant d'agir."),
    ("fixe", "Guet", "Reste immobile et observe", "Rester planté longtemps en fixant le même point, sans rien faire d'autre, trahit l'attente du bon moment."),
    ("longe", "Périphérie", "Longe les bords, évite le centre", "Rester en bordure permet d'observer sans être remarqué et de s'échapper vite."),
    ("nerveux", "Nervosité", "Nerveux : arrêts brusques, regarde partout", "Les arrêts brusques, les demi-tours et les coups d'œil répétés trahissent le stress."),
    ("fuite", "Fuite", "Accélère et quitte les lieux après les faits", "Juste après son geste, il marche bien plus vite que la foule et file vers la sortie."),
    ("diversion", "Diversion", "L'un attire l'attention, l'autre agit", "Pendant que tout le monde regarde celui qui s'agite, son complice a les mains libres."),
    ("contre_surveillance", "Contre-filature", "Fait des demi-tours pour vérifier qu'il n'est pas suivi", "Revenir sur ses pas et regarder derrière soi sans raison, c'est vérifier qu'on n'est pas suivi : le réflexe de quelqu'un qui prépare un mauvais coup."),
    ("faux_pretexte", "Faux prétexte", "Fait semblant de regarder un stand, la tête tournée vers sa cible", "Le corps dit « je regarde le stand », la tête regarde ailleurs : quand les deux ne s'accordent pas, l'intérêt affiché est un prétexte."),
    ("bouclier", "Bouclier humain", "Avance caché dans le sillage des autres passants", "Marcher collé derrière d'autres personnes permet d'approcher sa cible sans être vu ; il change de « bouclier » au fil de la foule."),
    ("errance", "Errance", "Marche sans but et sans jamais s'arrêter", "Un passant va quelque part et s'arrête aux stands ; celui qui tourne en zigzag sans jamais faire de pause attend en réalité une occasion."),
    ("sorties", "Repérage des sorties", "Va voir les sorties une à une avant d'agir", "Avant d'agir, un malfaiteur vérifie par où il pourra s'enfuir : il passe près de chaque issue et la regarde."),
    ("balayage", "Hypervigilance", "Tourne la tête sans arrêt en marchant", "Balayer la foule du regard en permanence, c'est guetter les agents de sécurité et les témoins."),
    ("saccade", "Allure saccadée", "Accélère et ralentit sans raison", "Une allure qui change sans arrêt trahit l'hésitation, ou un rythme calé sur quelqu'un d'autre que soi."),
    ("contact", "Contact furtif", "Croise brièvement son complice avant d'agir", "Une rencontre de quelques secondes, face à face, puis chacun repart de son côté : c'est le signal entre complices."),
    ("parallele", "Filature en parallèle", "Suit sa cible depuis le trottoir d'en face", "Un fileur expérimenté évite de marcher derrière sa cible : il la suit depuis l'autre trottoir, toujours à sa hauteur et à la même allure."),
    ("synchro", "Synchronisation", "S'arrête quand la cible s'arrête, repart avec elle", "Deux inconnus n'ont aucune raison de s'arrêter et de repartir en même temps : c'est la corrélation de mouvement, le premier signe d'une filature."),
    ("demi_tour", "Réaction au demi-tour", "Se détourne vers une vitrine quand la cible fait demi-tour", "Le demi-tour est le test de base de la contre-filature : le fileur surpris s'immobilise net et fait semblant de regarder une vitrine pour ne pas croiser le regard."),
    ("traverse", "Change de trottoir avec la cible", "Traverse peu après que la cible a traversé", "Quand la cible change de trottoir, le fileur doit suivre : une traversée qui suit de près celle de la cible est un indice fort (critère « Environnement » de la méthode TEDD)."),
    ("relais", "Équipe en relais", "Plusieurs fileurs se passent le relais", "Une équipe se relaie pour ne jamais rester trop longtemps près de la cible : chacun suit un tronçon, puis décroche dans une boutique pendant que le suivant prend la suite."),
    ("changement", "Changement d'apparence", "Change d'allure en route (couvre-chef, veste, parapluie)", "Retirer une casquette ou une veste permet de ne pas être reconnu : il faut suivre la silhouette et le comportement, pas seulement les habits."),
    ("comptoir", "Passage éclair", "Ne reste qu'une seconde au comptoir", "Un client reste le temps de payer ; le voleur ne s'arrête qu'un instant."),
];

pub const MOUVEMENTS: [&str; 10] = ["contre_courant", "filature", "parallele", "rode", "fixe", "longe", "bouclier", "errance", "sorties", "faux_pretexte"];
/// Se combinent avec n'importe quel mouvement.
pub const SURCOUCHES: [&str; 5] = ["nerveux", "fuite", "balayage", "saccade", "contre_surveillance"];
/// Propres aux filatures (la cible est une personne).
pub const SURCOUCHES_FILATURE: [&str; 4] = ["synchro", "demi_tour", "traverse", "changement"];

pub const CORPS: [&str; 18] = ["#e0503a", "#3a6fd8", "#f2c94c", "#6bbf59", "#b48ce0", "#2f3446", "#ff8a3d", "#2bb5a8", "#e2607e", "#8a5a3a", "#f0f0f0", "#c62b3a", "#7fb6e8", "#556b2f", "#d9c27a", "#8e44ad", "#ffb3a7", "#1f7a6d"];
pub const BAS: [&str; 10] = ["#33384a", "#2a3a5a", "#5a4a3a", "#6a6a72", "#1e1e24", "#3a5a7a", "#7a5a3a", "#d8d0c0", "#8a2a2a", "#4a6a3a"];
pub const PEAU: [&str; 4] = ["#f0c8a0", "#d9a273", "#a8724a", "#6e4630"];
pub const CHEVEUX_C: [&str; 5] = ["#3a2618", "#6b4423", "#d9b25a", "#1e1e1e", "#b8452a"];
pub const CHAPEAU: [&str; 8] = ["#d8243a", "#2a8a4a", "#3a6fd8", "#f2c94c", "#2f3446", "#f0f0f0", "#ff8a3d", "#b48ce0"];
pub const CADEAU: [&str; 5] = ["#d8243a", "#2a8a4a", "#3a6fd8", "#f2c94c", "#b48ce0"];

/// Couvre-chefs : 0 cheveux courts, 1 bonnet de Noël, 2 bonnet de laine, 3 casquette, 4 chapeau, 5 cheveux longs, 6 béret.
pub fn cheveux(t: u8) -> bool {
    t == 0 || t == 5
}
pub fn chapeaux_du_decor(decor: &str) -> &'static [u8] {
    match decor {
        "noel_nuit" => &[0, 5, 1, 1, 2, 2, 3, 4, 6],
        "noel_jour" => &[0, 5, 1, 1, 1, 2, 3, 6],
        "plage" => &[0, 5, 5, 3, 3, 4, 4],
        "festival" => &[0, 5, 5, 2, 3, 3, 4, 6],
        "gare" => &[0, 5, 2, 3, 4, 4, 6],
        "parc" => &[0, 5, 5, 2, 3, 3, 4, 6],
        "stade" => &[0, 5, 2, 3, 3, 3, 0],
        _ => &[0, 5, 5, 2, 3, 4, 4, 6],
    }
}

/// Tout ce que l'interface affiche (noms, textes, palettes) : une seule source, ici.
pub fn catalogue() -> Value {
    let modes: serde_json::Map<String, Value> = MODES.iter().map(|(k, nom, bandeau, question, chrono)| (k.to_string(), json!({"nom": nom, "bandeau": bandeau, "question": question, "chrono": chrono}))).collect();
    let signes: serde_json::Map<String, Value> = SIGNES.iter().map(|(k, nom, fiche, pourquoi)| (k.to_string(), json!({"nom": nom, "fiche": fiche, "pourquoi": pourquoi}))).collect();
    let decors: serde_json::Map<String, Value> = NOMS_DECORS.iter().map(|(k, n)| (k.to_string(), json!(n))).collect();
    json!({
        "DUREE": DUREE, "HZ": HZ, "W": W, "D": D, "CANAUX": CANAUX,
        "MODES": modes, "SIGNES": signes, "NOMS_DECORS": decors,
        "PALETTE": {"corps": CORPS, "bas": BAS, "peau": PEAU, "cheveux": CHEVEUX_C, "chapeau": CHAPEAU, "cadeau": CADEAU},
    })
}

pub fn signe(k: &str) -> (&'static str, &'static str, &'static str) {
    SIGNES.iter().find(|s| s.0 == k).map(|s| (s.1, s.2, s.3)).unwrap_or(("?", "?", "?"))
}
