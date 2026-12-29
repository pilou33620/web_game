// Spécialités de la famille « energie » (quartiers modernes : energie). Mode d'emploi : LISEZMOI.md.
// Règles (catalogue par défaut de src/ville) : Repères : la base produit 20 ⚡ par niveau (60 au niveau 3) ; un quartier résidentiel de niveau 3 en consomme 24. Le surplus se vend (12 € l'unité).
import * as THREE from '../../three/three.module.js';
import { specialite, baseModerne, OUTILS } from '../Quartiers.js';
import { nouveauModele as M, PAL, DARKM, METAL } from '../models.js';

// La base : la petite turbine et le poste dans deux secteurs fixes (le poste reste là avec une spécialité seule, en emplacement 0) ;
// un décor vide écarte les petits immeubles de remplissage, déplacés dans un site industriel et qui cacheraient les centrales.
OUTILS.decor('siteEnergie', () => {});
baseModerne('energie', { c: null, r: ['e:tac', 'e:poste', null, null, null, null], d: 'siteEnergie' });

const ROUGE = 0xff3b3b, BETON = 0xd9d5c9, GRAVIER = 0xbdb6a6, CHARBON = 0x2a2730;
/** Dessine dans chaque secteur de l'emplacement k, en coordonnées locales : origine au milieu du secteur, +z vers le bord de la case,
 *  x le long du front (|x| < 0,15 côté carrefour, < 0,22 au milieu). f(t, j) remplit le modèle t du j-ième secteur (ou rien). */
function parSecteur(m, k, O, f) {
  O.secteurs(k).forEach((s, j) => { const t = M(); t.height = 0.2; if (f(t, j) !== false) O.incruster(m, t, s.x, s.z, 1, s.a); });
}
/** Le point (lx, lz) du repère local du secteur s, en coordonnées du quartier. */
const versCase = (s, lx, lz) => [s.x + lx * Math.cos(s.a) + lz * Math.sin(s.a), s.z - lx * Math.sin(s.a) + lz * Math.cos(s.a)];
/** Champ de panneaux photovoltaïques dans le secteur s : rangées alignées sur la case (pas sur le secteur), toutes tournées vers +z. */
function champPV(m, O, s) {
  for (let x = -0.9; x < 0.9; x += 0.058) for (let z = -0.9; z < 0.9; z += 0.05) {
    const dx = x - s.x, dz = z - s.z, lx = dx * Math.cos(s.a) - dz * Math.sin(s.a), lz = dx * Math.sin(s.a) + dz * Math.cos(s.a);
    if (lz < -0.16 || lz > 0.24 || Math.abs(lx) > 0.1 + (lz + 0.16) * 0.42 || Math.hypot(x, z) > 0.76) continue;
    m.body.box(0.004, 0.022, 0.004, METAL, { x, y: O.Y0, z: z - 0.004 });
    m.body.box(0.052, 0.003, 0.034, 0x23417a, { x, y: O.Y0 + 0.02, z, rx: 0.5 }); m.win.box(0.05, 0.001, 0.003, 0x9ab8e8, { x, y: O.Y0 + 0.031, z: z - 0.015, rx: 0.5 }); // (le liseré qui accroche la lumière)
  }
}
const dalle = (t, w, d, c, x = 0, z = 0) => t.body.box(w, 0.004, d, c, { x, y: 0, z });
/** Tour de refroidissement : hyperboloïde blanche, bassin au pied, panache de vapeur. */
function tourRefroid(t, x, z, s) {
  t.body.cyl(0.19 * s, 0.19 * s, 0.012, 20, 0x5f9fc8, { x, y: 0, z });
  t.body.lathe([[0.17, 0], [0.13, 0.22], [0.1, 0.4], [0.11, 0.52], [0.112, 0.53], [0.105, 0.53], [0.094, 0.4], [0, 0.39]] /* (et l'intérieur, vu d'en haut) */.map(([a, b]) => [a * s, b * s]), 20, (xx, yy) => (yy > 0.49 * s ? 0xcfc9bf : PAL.white), { x, y: 0, z });
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; t.body.seg([x + Math.cos(a) * 0.17 * s, 0, z + Math.sin(a) * 0.17 * s], [x + Math.cos(a + 0.3) * 0.17 * s, 0.03 * s, z + Math.sin(a + 0.3) * 0.17 * s], 0.005, 0xc9c3b8); }
  t.neon.box(0.014, 0.014, 0.014, ROUGE, { x: x + 0.11 * s, y: 0.52 * s, z });
  t.emitters.push({ x, y: 0.56 * s, z, type: 'steam', rate: 14 });
  t.height = Math.max(t.height, 0.56 * s);
}
/** Grande éolienne posée en (x, z) du quartier (pas en miniature : tous les rotors regardent vers +z, face au même vent). */
function eolienne(m, O, x, z, h, id) {
  const y = O.Y0, L = h * 0.3;
  m.body.cyl(0.006, 0.014, h, 8, (xx, yy) => (yy - y > 0.05 && yy - y < 0.08 ? PAL.red : PAL.white), { x, y, z });
  m.body.cyl(0.04, 0.045, 0.02, 8, BETON, { x, y, z });
  m.body.box(0.024, 0.024, 0.06, PAL.white, { x, y: y + h - 0.004, z: z + 0.005 });
  m.neon.box(0.01, 0.01, 0.01, ROUGE, { x, y: y + h + 0.024, z: z - 0.018 });
  m.parts.push({ id, pivot: [x, y + h + 0.008, z + 0.04], axis: 'z', speed: 'windfast', geo: O.geoDe(g => {
    g.ball(0.012, PAL.white);
    for (let i = 0; i < 3; i++) g.add(new THREE.BoxGeometry(0.016, L, 0.004).translate(0, L / 2 + 0.006, 0), (xx, yy) => (Math.hypot(xx, yy) > L * 0.85 ? PAL.red : PAL.white), { rz: i * Math.PI * 2 / 3 });
  }) });
  m.height = Math.max(m.height, y + h + L);
}

// ── Centrale thermique : la grande cheminée et le parc à charbon ; le cycle combiné gaz et la vieille tranche charbon à côté.
specialite('energie', 'thermique', {
  nom: 'Centrale thermique', icone: '🏭',
  cout: 3500, entretien: 80, tech: null,
  plus: 'Beaucoup d’électricité ⚡ tout de suite, sans recherche.', moins: 'Fumées et camions de charbon : à tenir loin des logements et des vignes.',
  effets: { emplois: 150, prod: { elec: 50 }, conso: { eau: 4 } },
  voisinage: { pollution: [3, 2], bruit: [1, 1], trafic: [1, 1] },
  profils: ['energie', 'industrie'],
  r: ['-', 'e:gaz', 'e:charbon'],
  dessin(m, rng, k, niveau, O) {
    parSecteur(m, k, O, (t, j) => {
      if (j) return false;
      dalle(t, 0.34, 0.4, GRAVIER, 0, 0.04);
      t.body.box(0.2, 0.12, 0.12, 0x9c5a44, { x: 0.02, y: 0, z: -0.08 }); t.body.box(0.21, 0.014, 0.13, 0xe0d6c4, { x: 0.02, y: 0.12, z: -0.08 }); // salle des machines
      t.win.box(0.17, 0.02, 0.122, 0xffe2a8, { x: 0.02, y: 0.06, z: -0.08 });
      t.body.box(0.1, 0.22, 0.1, 0x8e9aa4, { x: 0.06, y: 0, z: 0.05 }); t.body.box(0.104, 0.02, 0.104, 0x6b6f75, { x: 0.06, y: 0.204, z: 0.05 }); // chaudière
      for (const y of [0.07, 0.14]) t.body.box(0.104, 0.008, 0.104, 0x6b6f75, { x: 0.06, y, z: 0.05 }); t.win.box(0.102, 0.01, 0.03, 0xffe2a8, { x: 0.06, y: 0.17, z: 0.05 });
      for (let i = 0; i < 7; i++) t.body.cyl(0.024 - (i + 1) * 0.0012, 0.024 - i * 0.0012, 0.07, 10, i % 2 ? PAL.white : 0xd8433a, { x: -0.1, y: i * 0.07, z: 0.11 }); // cheminée rouge et blanche
      t.body.cyl(0.017, 0.017, 0.012, 10, DARKM, { x: -0.1, y: 0.49, z: 0.11 }); t.neon.box(0.01, 0.01, 0.01, ROUGE, { x: -0.083, y: 0.46, z: 0.11 });
      t.body.seg([-0.08, 0.1, 0.1], [0.02, 0.12, 0.06], 0.014, 0x6b6f75); // carneau
      t.emitters.push({ x: -0.1, y: 0.52, z: 0.11, type: 'dark', rate: 12 }, { x: 0.06, y: 0.25, z: 0.05, type: 'smoke', rate: 4 });
      for (const [x, z, r] of [[0.1, 0.22, 0.06], [-0.04, 0.24, 0.045]]) t.body.cone(r, r * 0.7, 7, CHARBON, { x, y: 0, z, ry: rng() * 3 }); // parc à charbon
      t.height = 0.55;
    });
  },
});

// ── Parc éolien : trois grandes machines, une par secteur, tournées vers le même vent ; plateformes et poste de livraison.
specialite('energie', 'eolien', {
  nom: 'Parc éolien', icone: '🌬️',
  cout: 4000, entretien: 40, tech: 'ecologie',
  plus: 'Électricité propre ⚡, aucune pollution, peu d’entretien.', moins: 'Moins que la thermique pour plus cher, et le souffle des pales s’entend alentour.',
  effets: { emplois: 40, prod: { elec: 30 } },
  voisinage: { bruit: [2, 1] },
  profils: ['energie'],
  r: ['-', '-', '-'],
  dessin(m, rng, k, niveau, O) {
    parSecteur(m, k, O, (t, j) => {
      dalle(t, 0.12, 0.12, GRAVIER, 0, 0.06); dalle(t, 0.03, 0.2, GRAVIER, 0, -0.08); // plateforme de grutage, piste
      t.body.box(0.05, 0.035, 0.035, 0xe8e4da, { x: 0.08, y: 0, z: -0.04 }); t.body.box(0.054, 0.006, 0.039, 0x5a7a5a, { x: 0.08, y: 0.035, z: -0.04 }); // poste de livraison
    });
    O.secteurs(k, 0.61).forEach((s, j) => {
      eolienne(m, O, s.x, s.z, 0.46 + j * 0.04, 'eolienne' + k + j);
      for (const [lx, lz] of [[-0.12, 0.1], [-0.09, 0.16]]) O.arbre(m, ...versCase(s, lx, lz), 'moderne', rng, 1); // une haie d'arbres
    });
  },
});

// ── Ferme solaire : deux champs de panneaux et une tour solaire entourée de ses héliostats.
specialite('energie', 'solaire', {
  nom: 'Ferme solaire', icone: '☀️',
  cout: 1800, entretien: 15, tech: null,
  plus: 'La moins chère à poser et à entretenir, silencieuse et propre.', moins: 'Produit peu ⚡ : un emplacement mal rentabilisé.',
  effets: { emplois: 20, prod: { elec: 18 } },
  profils: ['energie'],
  r: ['-', '-', '-'],
  dessin(m, rng, k, niveau, O) {
    parSecteur(m, k, O, (t, j) => {
      dalle(t, 0.36, 0.44, 0xcfc4a4, 0, 0.04);
      if (j) return t.body.box(0.05, 0.03, 0.03, 0xe8e4da, { x: -0.1, y: 0, z: -0.15 }); // (un onduleur au bout des rangées)
      for (let i = 0; i < 28; i++) { // héliostats en arcs autour de la tour, inclinés vers elle
        const a = (i % 14) / 13 * Math.PI * 1.5 - Math.PI * 0.75, r = i < 14 ? 0.11 : 0.17, x = Math.sin(a) * r, z = 0.05 + Math.cos(a) * r;
        if (Math.hypot(x, z - 0.05) < 0.08 || z < -0.17 || Math.abs(x) > 0.17 + z * 0.2) continue;
        t.body.cyl(0.002, 0.002, 0.018, 4, METAL, { x, y: 0, z });
        t.win.box(0.03, 0.002, 0.022, 0x8fc8f0, { x, y: 0.02, z, ry: a, rx: -0.5 });
      }
      t.body.cyl(0.014, 0.022, 0.36, 8, BETON, { x: 0, y: 0, z: 0.05 }); // la tour
      t.body.box(0.036, 0.05, 0.036, 0x3a3f55, { x: 0, y: 0.34, z: 0.05 }); t.neon.box(0.04, 0.032, 0.04, 0xfff2b0, { x: 0, y: 0.35, z: 0.05 }); // le récepteur, éblouissant
      t.neon.box(0.01, 0.01, 0.01, ROUGE, { x: 0, y: 0.4, z: 0.05 });
      t.body.box(0.07, 0.04, 0.04, 0xe8e4da, { x: 0.1, y: 0, z: -0.12 }); // onduleurs, salle de commande
      t.height = 0.41;
    });
    O.secteurs(k).slice(1).forEach(s => champPV(m, O, s));
  },
});

// ── Centrale nucléaire : deux tours de refroidissement et, entre elles, le bâtiment réacteur à dôme et la salle des machines.
specialite('energie', 'nucleaire', {
  nom: 'Centrale nucléaire', icone: '☢️',
  cout: 14000, entretien: 120, tech: 'energie_av', // (ré-étalonnée : à 180 €/mois, elle perdait encore de l'argent en remplaçant 2 ou 3 zones énergétiques)
  plus: 'Une production énorme ⚡ sans fumée : de quoi vendre aux autres îles.', moins: 'Très chère, boit de l’eau 💧 pour son refroidissement, et le risque ☢️ inquiète alentour.',
  effets: { emplois: 350, prod: { elec: 160 }, besoin: { eau: 20 } },
  voisinage: { risque: [2, 2] },
  profils: ['energie', 'industrie'],
  r: ['-', '-', '-'],
  dessin(m, rng, k, niveau, O) {
    parSecteur(m, k, O, (t, j) => {
      if (j !== 1) return tourRefroid(t, 0, 0.06, j ? 0.62 : 0.72);
      dalle(t, 0.34, 0.42, BETON, 0, 0.04);
      t.body.cyl(0.075, 0.075, 0.15, 18, 0xe6e2da, { x: -0.04, y: 0, z: 0.1 }); t.body.ball(0.075, 0xd8d2c8, { x: -0.04, y: 0.15, z: 0.1, sy: 0.6 }, 1); // réacteur
      t.body.cyl(0.077, 0.077, 0.012, 18, 0xd8433a, { x: -0.04, y: 0.12, z: 0.1 });
      t.body.box(0.09, 0.1, 0.08, 0xcfd6dc, { x: 0.09, y: 0, z: 0.13 }); // bâtiment combustible
      t.body.box(0.24, 0.09, 0.08, 0xb8c4cc, { x: 0.02, y: 0, z: -0.04 }); t.body.box(0.245, 0.012, 0.085, 0x3a6fd8, { x: 0.02, y: 0.09, z: -0.04 }); // salle des machines
      t.win.box(0.2, 0.014, 0.082, 0xcfe8ff, { x: 0.02, y: 0.05, z: -0.04 });
      t.body.cyl(0.012, 0.016, 0.22, 8, BETON, { x: 0.12, y: 0, z: 0.03 }); t.neon.box(0.01, 0.01, 0.01, ROUGE, { x: 0.12, y: 0.22, z: 0.03 }); // cheminée de ventilation
      for (let i = -2; i <= 2; i++) t.body.box(0.006, 0.03, 0.006, 0xe8c040, { x: i * 0.06, y: 0, z: -0.17 }); // clôture du site sensible
      t.body.box(0.26, 0.006, 0.004, 0xe8c040, { x: 0, y: 0.028, z: -0.17 });
      t.height = 0.25;
    });
  },
});

// ── Centrale géothermique : les puits et leurs tuyaux d'eau brûlante, la salle des turbines, les aérorefroidisseurs ; au pied d'un volcan seulement (volcan.js).
specialite('energie', 'geothermie', {
  nom: 'Centrale géothermique', icone: '🌋', volcan: true,
  cout: 5000, entretien: 45, tech: null,
  plus: 'La chaleur du volcan : beaucoup d’électricité propre ⚡, jour et nuit, pour presque rien.', moins: 'À 3 cases au plus du volcan : la prochaine éruption peut la détruire.',
  effets: { emplois: 80, prod: { elec: 75 } },
  profils: ['energie'],
  r: ['-', '-', '-'],
  dessin(m, rng, k, niveau, O) {
    parSecteur(m, k, O, (t, j) => {
      const ACIER = 0xd0d5da, TUILE = 0x3f7f98; dalle(t, 0.34, 0.4, 0x8a8078, 0, 0.04);
      if (!j) { // la salle des turbines, deux tours à ventilateurs qui fument
        t.body.box(0.2, 0.085, 0.13, 0xf0ece2, { x: 0, y: 0, z: -0.05 }); t.body.box(0.21, 0.016, 0.14, TUILE, { x: 0, y: 0.085, z: -0.05 }); t.win.box(0.17, 0.022, 0.132, 0xffe2a8, { x: 0, y: 0.045, z: -0.05 });
        for (const x of [-0.08, 0, 0.08]) { t.body.box(0.07, 0.07, 0.08, 0xc9c3b8, { x, y: 0, z: 0.12 }); t.body.cyl(0.03, 0.026, 0.03, 12, PAL.white, { x, y: 0.07, z: 0.12 }); t.body.cyl(0.024, 0.024, 0.004, 12, DARKM, { x, y: 0.097, z: 0.12 }); t.emitters.push({ x, y: 0.11, z: 0.12, type: 'steam', rate: 2 }); }
      } else { // un champ de puits : têtes rouges, tuyaux argentés à lyres de dilatation, séparateur, bassin turquoise
        for (const [x, z] of [[-0.1, 0.17], [0.02, 0.2], [0.12, 0.13]]) { t.body.cyl(0.02, 0.024, 0.012, 10, BETON, { x, y: 0, z }); t.body.cyl(0.008, 0.008, 0.05, 8, 0xd8433a, { x, y: 0.012, z }); t.body.box(0.034, 0.008, 0.008, 0xd8433a, { x, y: 0.042, z }); t.body.pipe([[x, 0.03, z], [x, 0.03, z - 0.05], [x, 0.06, z - 0.05], [x, 0.06, z - 0.09], [x, 0.03, z - 0.09], [x, 0.03, -0.06]], 0.007, ACIER); t.emitters.push({ x, y: 0.07, z, type: 'steam', rate: 1.5 }); }
        t.body.seg([-0.13, 0.03, -0.06], [0.14, 0.03, -0.06], 0.011, ACIER); t.body.cyl(0.028, 0.028, 0.1, 12, ACIER, { x: -0.08, y: 0, z: -0.11 }); t.body.ball(0.028, ACIER, { x: -0.08, y: 0.1, z: -0.11 }); t.body.cyl(0.055, 0.055, 0.006, 14, 0x5a4f48, { x: 0.06, y: 0.003, z: -0.12 }); t.body.cyl(0.047, 0.047, 0.004, 14, 0x55c8c4, { x: 0.06, y: 0.0065, z: -0.12 });
      }
      t.height = 0.2;
    });
  },
});

// ── Batteries géantes : des rangées de conteneurs blancs à liseré vert, leurs transformateurs, et une tour qui stocke l'énergie en soulevant des blocs (stockage.js).
specialite('energie', 'batteries', {
  nom: 'Batteries géantes', icone: '🔋',
  cout: 4500, entretien: 45, tech: 'energie_av',
  plus: 'Gardent le surplus d’électricité (jusqu’à 150 ⚡) et le rendent les mois où il en manque.', moins: 'Ne produisent rien : sans vent, soleil ou centrale en surplus, elles restent vides.',
  effets: { emplois: 30 },
  profils: ['energie'],
  r: ['-', '-', '-'],
  dessin(m, rng, k, niveau, O) {
    parSecteur(m, k, O, (t, j) => {
      const VERTE = 0x46d08a; dalle(t, 0.34, 0.4, GRAVIER, 0, 0.04);
      if (j === 1) { // la tour à blocs : un noyau, quatre bras, des blocs de couleur empilés autour
        t.body.box(0.05, 0.34, 0.05, 0x5f6b78, { x: 0, y: 0, z: 0.05 }); for (const [a, l] of [[0, 0.13], [Math.PI / 2, 0.13]]) t.body.box(l * 2, 0.012, 0.016, 0xf2c23a, { x: 0, y: 0.34, z: 0.05, ry: a }); t.neon.box(0.01, 0.01, 0.01, ROUGE, { x: 0, y: 0.36, z: 0.05 });
        for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, x = Math.cos(a) * 0.1, z = 0.05 + Math.sin(a) * 0.1, h = 3 + (i * 5 % 4); for (let n = 0; n < h; n++) t.body.box(0.045, 0.028, 0.045, n % 2 ? 0xe9e4d8 : 0x4a90c8, { x, y: n * 0.03, z, ry: -a }); }
        t.body.box(0.002, 0.14, 0.002, DARKM, { x: 0.12, y: 0.2, z: 0.05 }); t.body.box(0.04, 0.03, 0.04, 0xf08a3c, { x: 0.12, y: 0.17, z: 0.05 }); t.height = 0.38; return;
      }
      for (let r = 0; r < 4; r++) for (const x of [-0.075, 0.075]) { const z = -0.1 + r * 0.08; if (r === 0 && j === 2 && x > 0) continue; t.body.box(0.125, 0.048, 0.044, 0xf4f6f8, { x, y: 0.004, z }); t.body.box(0.127, 0.006, 0.046, VERTE, { x, y: 0.034, z }); for (let i = 0; i < 4; i++) t.body.box(0.02, 0.006, 0.03, 0xb4bcc4, { x: x - 0.045 + i * 0.03, y: 0.052, z }); t.neon.box(0.006, 0.006, 0.002, VERTE, { x: x + 0.05, y: 0.02, z: z + 0.023 }); }
      t.body.box(0.05, 0.05, 0.04, 0x8e9aa4, { x: 0.1, y: 0, z: 0.22 }); for (const x of [0.085, 0.1, 0.115]) t.body.cyl(0.004, 0.004, 0.03, 6, 0xc8703a, { x, y: 0.05, z: 0.22 });
      t.height = 0.2;
    });
  },
});

// ── Réseau intelligent : la salle de contrôle au toit bombé, son mur d'écrans, les mâts de mesure et les armoires qui clignotent (centrales.js : plus de places pour le courant des centrales).
specialite('energie', 'intelligent', {
  nom: 'Réseau intelligent', icone: '🧠', vie: true,
  cout: 3500, entretien: 40, tech: 'informatique',
  plus: 'Des ordinateurs dirigent le courant : ce quartier transforme 40 % d’électricité de plus.', moins: 'Ne sert à rien sans centrales à brancher.',
  effets: { emplois: 60 }, profils: ['energie'], r: ['-', '-', '-'],
  dessin(m, rng, k, niveau, O) {
    parSecteur(m, k, O, (t, j) => {
      const CYAN = 0x5ad8ff, BLANC = 0xf2f4f6; dalle(t, 0.32, 0.38, 0xc9ccd0, 0, 0.03);
      if (j === 0) { // la salle de contrôle
        t.body.cyl(0.115, 0.12, 0.075, 24, BLANC, { y: 0.004, z: 0.04 }); t.win.cyl(0.1165, 0.1185, 0.036, 24, 0x9fd4ec, { y: 0.026, z: 0.04 }); t.body.cyl(0.122, 0.122, 0.006, 24, 0x3f6f9a, { y: 0.066, z: 0.04 });
        t.body.add(new THREE.SphereGeometry(0.115, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.36, 1), 0xdfe5ea, { y: 0.074, z: 0.04 }); t.neon.cyl(0.024, 0.024, 0.006, 16, CYAN, { y: 0.114, z: 0.04 }); t.body.cyl(0.003, 0.004, 0.12, 6, METAL, { y: 0.118, z: 0.04 }); t.body.cone(0.02, 0.016, 12, BLANC, { x: 0.012, y: 0.2, z: 0.04, rz: -0.8 }); t.neon.box(0.007, 0.007, 0.007, ROUGE, { y: 0.24, z: 0.04 });
        t.body.box(0.05, 0.05, 0.03, 0x3f6f9a, { y: 0.004, z: 0.17 }); t.win.box(0.034, 0.036, 0.0312, 0x9fd4ec, { y: 0.006, z: 0.1702 }); t.height = 0.25; return;
      }
      for (let r = 0; r < 3; r++) { const z = -0.09 + r * 0.11; t.body.box(0.24, 0.062, 0.042, r % 2 ? 0xe4e8ec : BLANC, { y: 0.004, z }); t.body.box(0.244, 0.006, 0.046, 0x3f6f9a, { y: 0.064, z }); for (let i = 0; i < 8; i++) { t.body.box(0.026, 0.05, 0.002, 0x4a5662, { x: -0.105 + i * 0.03, y: 0.009, z: z + 0.0215 }); t.neon.box(0.005, 0.004, 0.0024, (i * 3 + r) % 4 ? 0x5aff9a : CYAN, { x: -0.105 + i * 0.03, y: 0.048, z: z + 0.022 }); } for (const x of [-0.07, 0.07]) t.body.cyl(0.016, 0.016, 0.008, 12, 0x8a96a2, { x, y: 0.07, z }); }
      for (const x of [-0.14, 0.14]) { t.body.cyl(0.004, 0.006, 0.17, 6, METAL, { x, z: 0.2 }); t.body.box(0.03, 0.022, 0.005, 0x23417a, { x, y: 0.15, z: 0.2, rx: -0.5 }); t.neon.box(0.006, 0.006, 0.006, CYAN, { x, y: 0.172, z: 0.2 }); }
      t.height = 0.2;
    });
  },
});

// ── Réserve d'hydrogène : les électrolyseurs en conteneurs, les sphères et les longues cuves blanches (stockage.js : garde le courant d'une saison à l'autre).
specialite('energie', 'hydrogene', {
  nom: 'Réserve d’hydrogène', icone: '💧',
  cout: 8000, entretien: 70, tech: 'energie_av',
  plus: 'Change le surplus d’électricité en gaz et le garde longtemps : trois fois plus que des batteries géantes (450 ⚡).', moins: 'Ne produit rien, et ce gaz inquiète les voisins.',
  effets: { emplois: 50 }, voisinage: { risque: [1, 1] }, profils: ['energie'], r: ['-', '-', '-'],
  dessin(m, rng, k, niveau, O) {
    parSecteur(m, k, O, (t, j) => {
      const BLEU = 0x3a8fd0, BLANC = 0xf4f6f8; dalle(t, 0.33, 0.39, GRAVIER, 0, 0.04);
      if (j === 1) { // deux sphères sur leurs pieds, leur échelle et leur passerelle
        for (const [x, z, r] of [[-0.07, -0.02, 0.066], [0.066, 0.12, 0.082]]) { const y = r + 0.036; t.body.add(new THREE.SphereGeometry(r, 24, 16), BLANC, { x, y, z }); t.body.cyl(r * 1.012, r * 1.012, 0.01, 28, BLEU, { x, y: y - 0.005, z }); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; t.body.seg([x + Math.cos(a) * r * 0.86, 0.004, z + Math.sin(a) * r * 0.86], [x + Math.cos(a) * r * 0.86, y - r * 0.2, z + Math.sin(a) * r * 0.86], 0.004, 0xb8c2cc); } t.body.cyl(0.016, 0.016, 0.008, 12, 0x9aa6b2, { x, y: y + r - 0.002, z }); t.body.seg([x + r * 1.05, 0.004, z], [x + r * 0.4, y + r * 0.95, z], 0.003, METAL); }
        t.body.pipe([[-0.07, 0.03, -0.02], [-0.07, 0.03, 0.12], [0.066, 0.03, 0.12]], 0.007, 0xf2c23a); t.height = 0.22; return;
      }
      if (j === 0) { // les longues cuves couchées
        for (let i = 0; i < 4; i++) { const x = -0.105 + i * 0.07; t.body.add(new THREE.CapsuleGeometry(0.027, 0.2, 6, 16).rotateX(Math.PI / 2), BLANC, { x, y: 0.05, z: 0.03 }); for (const z of [-0.05, 0.11]) t.body.box(0.05, 0.03, 0.016, 0xb8b2a6, { x, y: 0.004, z }); t.body.cyl(0.0275, 0.0275, 0.012, 16, BLEU, { x, y: 0.05, z: 0.024, rx: Math.PI / 2 }); t.body.cyl(0.004, 0.004, 0.03, 6, 0xf2c23a, { x, y: 0.07, z: -0.06 }); }
        t.body.box(0.27, 0.006, 0.01, 0xf2c23a, { y: 0.098, z: -0.06 }); t.height = 0.12; return;
      }
      for (let r = 0; r < 3; r++) { const z = -0.08 + r * 0.1; t.body.box(0.2, 0.06, 0.056, BLEU, { x: -0.02, y: 0.004, z }); for (let i = 0; i < 9; i++) t.body.box(0.003, 0.05, 0.058, 0x2f78b2, { x: -0.108 + i * 0.022, y: 0.009, z }); t.body.box(0.05, 0.018, 0.04, 0xd8dde2, { x: 0.03, y: 0.064, z }); t.body.cyl(0.014, 0.014, 0.004, 12, 0x5a6672, { x: 0.03, y: 0.082, z }); t.neon.box(0.006, 0.006, 0.002, 0x5aff9a, { x: 0.07, y: 0.05, z: z + 0.029 }); t.body.pipe([[0.08, 0.034, z], [0.12, 0.034, z], [0.12, 0.034, 0.18]], 0.006, 0xf2c23a); }
      t.body.cyl(0.02, 0.024, 0.16, 12, 0xd8dde2, { x: 0.13, z: 0.2 }); t.emitters.push({ x: 0.13, y: 0.17, z: 0.2, type: 'steam', rate: 3 }); t.height = 0.2;
    });
  },
});

// ── Câbles supraconducteurs : les bobines refroidies à l'azote dans leur anneau, la tour de froid, les gaines argentées (centrales.js : double les places, plus de courant perdu en route).
specialite('energie', 'supra', {
  nom: 'Câbles supraconducteurs', icone: '❄️', vie: true,
  cout: 9000, entretien: 90, tech: 'fusion',
  plus: 'Ce quartier transforme deux fois plus d’électricité, et les pylônes n’en perdent plus.', moins: 'Il faut du froid extrême jour et nuit : 12 ⚡ par mois.',
  effets: { emplois: 80, conso: { elec: 12 } }, profils: ['energie'], r: ['-', '-', '-'],
  dessin(m, rng, k, niveau, O) {
    parSecteur(m, k, O, (t, j) => {
      const CUIVRE = 0xc87a3a, ARGENT = 0xd4dbe2, GLACE = 0x8fe0ff; dalle(t, 0.33, 0.39, 0xc4c8cc, 0, 0.04);
      if (j === 1) { // l'anneau de bobines, et son cœur glacé
        t.body.cyl(0.13, 0.135, 0.016, 28, 0xa8b0b8, { y: 0.004, z: 0.05 }); t.body.add(new THREE.TorusGeometry(0.088, 0.024, 12, 32).rotateX(Math.PI / 2), ARGENT, { y: 0.052, z: 0.05 }); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; t.body.add(new THREE.TorusGeometry(0.029, 0.007, 6, 14), CUIVRE, { x: Math.cos(a) * 0.088, y: 0.052, z: 0.05 + Math.sin(a) * 0.088, ry: -a }); }
        t.neon.cyl(0.022, 0.022, 0.07, 16, GLACE, { y: 0.02, z: 0.05 }); t.body.cyl(0.03, 0.03, 0.01, 16, ARGENT, { y: 0.09, z: 0.05 }); t.height = 0.14; return;
      }
      if (j === 0) { // la tour de froid : deux cuves givrées et leur panache
        for (const [x, h] of [[-0.06, 0.2], [0.05, 0.26]]) { t.body.cyl(0.04, 0.04, h, 20, 0xf2f6f8, { x, y: 0.004, z: 0.02 }); t.body.add(new THREE.SphereGeometry(0.04, 20, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 1), 0xe2eaf0, { x, y: h + 0.004, z: 0.02 }); for (const y of [0.05, h - 0.03]) t.body.cyl(0.0412, 0.0412, 0.006, 20, GLACE, { x, y, z: 0.02 }); t.emitters.push({ x, y: h + 0.03, z: 0.02, type: 'steam', rate: 2 }); }
        t.body.box(0.2, 0.05, 0.07, 0x5f7f9a, { y: 0.004, z: 0.15 }); t.win.box(0.16, 0.02, 0.0712, 0x9fd4ec, { y: 0.022, z: 0.15 }); t.body.pipe([[0.05, 0.05, 0.02], [0.13, 0.05, 0.02], [0.13, 0.05, 0.15]], 0.008, ARGENT); t.height = 0.3; return;
      }
      for (let r = 0; r < 4; r++) { const z = -0.11 + r * 0.075; t.body.seg([-0.14, 0.036, z], [0.14, 0.036, z], 0.017, ARGENT, 12); for (let i = 0; i < 6; i++) t.body.cyl(0.0185, 0.0185, 0.006, 12, i % 2 ? CUIVRE : GLACE, { x: -0.122 + i * 0.05, y: 0.036, z, rz: Math.PI / 2 }); for (const x of [-0.1, 0, 0.1]) t.body.box(0.012, 0.02, 0.03, 0x8a949e, { x, y: 0.002, z }); }
      for (const x of [-0.08, 0.08]) { t.body.cyl(0.014, 0.018, 0.1, 10, 0x8a5a44, { x, y: 0.004, z: 0.2 }); for (let i = 0; i < 4; i++) t.body.cyl(0.021, 0.021, 0.004, 12, 0x9c6a52, { x, y: 0.02 + i * 0.02, z: 0.2 }); } t.height = 0.16;
    });
  },
});

// ── Centrale à fusion : le tokamak d'InstallationsEnergie (hall circulaire, tore, plasma), les batteries et le poste de livraison.
specialite('energie', 'fusion', {
  nom: 'Centrale à fusion', icone: '⚛️',
  cout: 15000, entretien: 250, tech: 'fusion',
  plus: 'La plus grosse production ⚡ de l’archipel, sans fumée, sans risque ni eau de refroidissement.', moins: 'Très chère à poser et à entretenir : il faut une grande ville (ou des contrats) pour boire tout ce courant.',
  effets: { emplois: 300, prod: { elec: 300 } },
  profils: ['energie', 'industrie'],
  r: ['e:fusion', 'e:batterie', 'e:poste'],
});
