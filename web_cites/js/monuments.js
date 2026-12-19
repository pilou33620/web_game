// ─────────────────────────────────────────────────────────────
//  Les centres-villes de l'archipel : chaque ville garde le centre-ville du moteur (ses tours autour du carrefour), avec 1 ou 2 lieux
//  typiques dans sa couronne. Le moteur garde son centre-ville généraliste pour les autres cartes et les autres jeux : ces variantes
//  s'ajoutent ici par son API des spécialités (une « spécialité » de dessin seul, sans règles), puis sont retirées de la liste lue par la
//  simulation : rien ne change dans les règles, les choix des IA ni les sauvegardes.
//  centreDe(nom de ville) → les spécialités à passer à e.ville.poser pour le centre-ville de cette ville ([] : le centre généraliste).
//  À importer avant creerVille (le catalogue des quartiers doit être complet).
//  Les lieux sont dessinés comme les installations (≈ 1,2 de large, façade en +z) et posés par la variante dans les secteurs 0 et 2 de
//  la couronne (gardés vides), à l'échelle SC, façade tournée vers le carrefour.
// ─────────────────────────────────────────────────────────────
import { nouvelleSpecialite, specialitesDe } from '../graphismes/ville/specialites.js';
import { windows, nouveauModele } from '../graphismes/engine/models.js';
import { traverse, traversee } from './plans.js';

const DES = {}, D = (nom, f) => { DES[nom] = f; }; // les dessins des lieux, à l'échelle des installations
const Y = 0.012; // le dessus de la dalle
const PIERRE = 0xebe1c8, BLANC = 0xf4f1ea, ARDOISE = 0x56606c, ZINC = 0x8a96a2, OR = 0xe2b84a, BRONZE = 0x7a5c40, EAU = 0x8cc6dc, VERT = 0x6fa84a, BOIS = 0x6a4a32;
const dalle = (m, c = 0xd9d2c2, r = 0.6) => m.body.hexp(r, Y, c);
/** Bloc de façade : murs, fenêtres sur les deux grands côtés (±z), corniche. */
function bloc(m, w, h, d, c, x, z, cols = 0, rows = 1, y = Y, ry = 0) {
  m.body.box(w, h, d, c, { x, y, z, ry }); m.body.box(w + 0.014, 0.014, d + 0.014, c, { x, y: y + h, z, ry });
  if (cols) windows(m, w, h, d, y, cols, rows, { x, z, ry });
}
/** Toit à la Mansart (ardoise) sur un bloc w × d posé en y. */
const mansart = (m, w, d, y, x = 0, z = 0, c = ARDOISE, ry = 0) => { m.body.box(w, 0.05, d, c, { x, y, z, ry }); m.body.roof(w * 0.96, d * 0.7, 0.045, c, { x, y: y + 0.05, z, ry }); };
/** Rangée de colonnes de x0 à x1 (n), hauteur h, en z. */
function colonnes(m, x0, x1, z, y, h, n, c = BLANC, r = 0.011) { for (let i = 0; i < n; i++) m.body.cyl(r, r, h, 8, c, { x: x0 + (x1 - x0) * i / (n - 1), y, z }); }
/** Flèche gothique : tour carrée puis flèche octogonale. */
function fleche(m, x, z, w, h, hf, c, cf = c) {
  m.body.box(w, h, w, c, { x, y: Y, z }); for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) m.body.cone(w * 0.12, w * 0.6, 4, c, { x: x + sx * w * 0.42, y: Y + h, z: z + sz * w * 0.42 });
  m.body.cone(w * 0.42, hf, 8, cf, { x, y: Y + h, z }); m.win.box(w * 0.3, h * 0.28, 0.004, 0x9fb6d8, { x, y: Y + h * 0.55, z: z + w / 2 + 0.002 });
}
/** Palmier : stipe incliné, palmes en étoile. */
function palmier(m, x, z, h = 0.26) {
  m.body.cyl(0.008, 0.012, h, 5, 0x8a6a48, { x, y: Y, z, rz: 0.08 });
  for (let k = 0; k < 7; k++) { const a = k * 0.9; m.body.box(0.012, 0.004, 0.12, 0x4f9a3e, { x: x + Math.sin(a) * 0.05 + 0.02, y: Y + h - 0.01, z: z + Math.cos(a) * 0.05, ry: a, rx: 0.35 }); }
}
const arbre = (m, x, z, s = 1) => { m.body.cyl(0.006 * s, 0.008 * s, 0.05 * s, 5, BOIS, { x, y: Y, z }); m.body.ball(0.04 * s, VERT, { x, y: Y + 0.07 * s, z }, 0); };
/** Maison à colombages : murs, pans de bois en façade (+z et −z), toit pentu. */
function colombages(m, x, z, w, h, c, bois, toit, ry = 0) {
  m.body.box(w, h, 0.12, c, { x, y: Y, z, ry }); m.body.roof(w + 0.02, 0.15, h * 0.9, toit, { x, y: Y + h, z, ry });
  const o = (dx, dz) => ({ x: x + dx * Math.cos(ry) + dz * Math.sin(ry), z: z - dx * Math.sin(ry) + dz * Math.cos(ry) });
  for (const s of [1, -1]) {
    for (const f of [-0.45, 0, 0.45]) m.body.box(0.008, h, 0.004, bois, { ...o(f * w, s * 0.061), y: Y, ry });
    for (const f of [0.35, 0.7]) m.body.box(w, 0.008, 0.004, bois, { ...o(0, s * 0.061), y: Y + h * f, ry });
    m.win.box(w * 0.5, h * 0.18, 0.004, 0xbcd0e0, { ...o(0, s * 0.062), y: Y + h * 0.45, ry });
  }
}
/** Arc de triomphe : deux piles, l'arche, l'attique. */
function arc(m, w, h, d, c, x = 0, z = 0) {
  for (const s of [-1, 1]) m.body.box(w * 0.32, h * 0.7, d, c, { x: x + s * w * 0.34, y: Y, z });
  m.body.box(w, h * 0.3, d, c, { x, y: Y + h * 0.7, z }); m.body.box(w * 1.04, h * 0.04, d * 1.06, c, { x, y: Y + h * 0.82, z });
  m.body.cyl(w * 0.18, w * 0.18, d * 0.98, 12, c, { x, y: Y + h * 0.7, z: z - d * 0.49, rx: Math.PI / 2 });
}

// ── Paris : la tour Eiffel, l'Arc de triomphe et sa place de l'Étoile ─────────────
D('lieuEiffel', (m) => {
  dalle(m, 0xcfc6a8); m.body.box(0.9, 0.004, 0.5, 0x8fbf5a, { y: Y, z: 0.15 }); // le Champ-de-Mars
  const N = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (const [sx, sz] of N) {
    m.body.truss([sx * 0.24, Y, sz * 0.24], [sx * 0.085, 0.52, sz * 0.085], 0.045, BRONZE, 0.004);
    m.body.truss([sx * 0.085, 0.54, sz * 0.085], [sx * 0.035, 1.12, sz * 0.035], 0.03, BRONZE, 0.0035);
  }
  for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) m.body.box(sz ? 0.34 : 0.02, 0.03, sx ? 0.34 : 0.02, BRONZE, { x: sx * 0.16, y: 0.16, z: sz * 0.16 }); // les arches du bas
  m.body.box(0.24, 0.03, 0.24, BRONZE, { y: 0.52 }); m.body.box(0.11, 0.025, 0.11, BRONZE, { y: 1.12 });
  m.body.truss([0, 1.14, 0], [0, 1.7, 0], 0.035, BRONZE, 0.003); m.body.box(0.05, 0.04, 0.05, BRONZE, { y: 1.7 }); m.body.cyl(0.003, 0.006, 0.18, 4, 0xd8d8d8, { y: 1.74 });
  m.neon.box(0.06, 0.012, 0.06, 0xffd27a, { y: 1.72 }); // le phare du sommet
});
D('lieuEtoile', (m) => {
  dalle(m, 0xd6cfbf); m.body.cyl(0.42, 0.42, 0.006, 24, 0x5e6064, { y: Y }); m.body.cyl(0.3, 0.3, 0.008, 24, 0xd9d2c2, { y: Y }); // l'anneau de l'Étoile
  arc(m, 0.42, 0.56, 0.26, 0xeee4cc); m.neon.box(0.02, 0.012, 0.02, 0xffb04a, { y: Y + 0.012 }); // la flamme
  for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; m.body.box(0.02, 0.004, 0.2, 0x5e6064, { x: Math.sin(a) * 0.5, y: Y, z: Math.cos(a) * 0.5, ry: a }); } // les douze avenues
});

// ── Marseille : Notre-Dame-de-la-Garde sur son rocher, le Vieux-Port ─────────────
D('lieuGarde', (m) => {
  dalle(m, 0xb8ad98); m.body.cyl(0.18, 0.5, 0.36, 7, 0xa49a88, { y: Y }); m.body.cyl(0.2, 0.22, 0.02, 7, 0xcfc4ae, { y: 0.37 }); // le rocher et le parvis
  for (let i = 0; i < 6; i++) m.body.box(0.3, 0.022, 0.14, i % 2 ? 0x8a9a8e : BLANC, { y: 0.39 + i * 0.022, z: -0.02 }); // la nef rayée
  m.body.ball(0.06, 0x8a9a8e, { y: 0.52, z: -0.05, sy: 0.8 });
  for (let i = 0; i < 8; i++) m.body.box(0.12, 0.03, 0.12, i % 2 ? 0x8a9a8e : BLANC, { y: 0.39 + i * 0.03, z: 0.12 }); // le clocher
  m.body.box(0.1, 0.08, 0.1, BLANC, { y: 0.63, z: 0.12 }); m.body.cyl(0.02, 0.03, 0.06, 6, OR, { y: 0.71, z: 0.12 }); m.body.ball(0.022, OR, { y: 0.79, z: 0.12 }); // la Bonne Mère dorée
});
D('lieuVieuxPort', (m) => {
  dalle(m, 0xd8cfbc); m.body.box(0.86, 0.006, 0.6, 0x2f8fb0, { y: Y, z: -0.02 }); // le bassin
  m.body.box(0.3, 0.004, 0.16, 0xd0d6dc, { y: Y + 0.16, z: 0.36 }); for (const [x, z] of [[-0.12, 0.3], [0.12, 0.3], [-0.12, 0.42], [0.12, 0.42]]) m.body.cyl(0.004, 0.004, 0.16, 5, 0xc0c4c8, { x, y: Y, z }); // l'Ombrière
  for (let i = 0; i < 9; i++) { const x = -0.34 + (i % 5) * 0.17, z = i < 5 ? -0.2 : 0.06; m.body.box(0.035, 0.022, 0.12, i % 3 ? BLANC : 0x2a5f9a, { x, y: Y + 0.004, z }); m.body.cyl(0.002, 0.002, 0.16, 4, 0xd8d4cc, { x, y: Y + 0.02, z }); }
  for (const s of [-1, 1]) { m.body.box(0.08, 0.12, 0.08, 0xcfa878, { x: s * 0.42, y: Y, z: -0.3 }); m.body.cyl(0.05, 0.05, 0.05, 8, 0xcfa878, { x: s * 0.42, y: Y + 0.12, z: -0.3 }); } // les forts de l'entrée
});

// ── Lyon : la basilique de Fourvière sur sa colline, la tour Part-Dieu (le « Crayon ») ─────────────
D('lieuFourviere', (m) => {
  dalle(m, 0x7fae5a); m.body.cyl(0.36, 0.55, 0.14, 8, 0x6f9e4a, { y: Y }); // la colline
  bloc(m, 0.42, 0.22, 0.2, BLANC, 0, 0, 5, 2, 0.15); m.body.roof(0.42, 0.2, 0.06, 0x9aa0a6, { y: 0.37 });
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { m.body.cyl(0.04, 0.04, 0.32, 8, BLANC, { x: sx * 0.22, y: 0.15, z: sz * 0.1 }); for (let k = 0; k < 4; k++) m.body.box(0.014, 0.02, 0.014, BLANC, { x: sx * 0.22 + Math.sin(k * 1.57) * 0.035, y: 0.47, z: sz * 0.1 + Math.cos(k * 1.57) * 0.035 }); }
  m.body.cyl(0.004, 0.004, 0.1, 4, OR, { y: 0.43 }); m.body.ball(0.016, OR, { y: 0.53 }); // la Vierge dorée
});
D('lieuCrayon', (m) => {
  dalle(m); m.body.cyl(0.13, 0.15, 1.2, 4, 0xc08a5a, { y: Y, ry: Math.PI / 4 }); // le fût
  for (let i = 0; i < 10; i++) m.win.box(0.19, 0.04, 0.19, 0x9cb8cc, { y: Y + 0.1 + i * 0.105, sx: 0.98, sz: 0.98 });
  m.body.cone(0.11, 0.24, 4, 0xa8483a, { y: Y + 1.2, ry: Math.PI / 4 }); // la pointe
  bloc(m, 0.5, 0.12, 0.3, 0xd4d0c8, 0, 0.32, 8, 1); // le centre commercial au pied
});

// ── Toulouse : le Capitole et sa croix occitane, la fusée Ariane de la Cité de l'espace ─────────────
D('lieuCapitole', (m) => {
  dalle(m, 0xd8b8a0); const BRIQUE = 0xd38268;
  bloc(m, 1.0, 0.2, 0.18, BRIQUE, 0, -0.3, 14, 2); m.body.box(1.0, 0.03, 0.18, 0x8a8f96, { y: Y + 0.21, z: -0.3 });
  bloc(m, 0.3, 0.24, 0.2, BLANC, 0, -0.2, 0); colonnes(m, -0.12, 0.12, -0.09, Y, 0.2, 8, 0xf6efe4); m.body.box(0.3, 0.04, 0.04, BLANC, { y: Y + 0.2, z: -0.09 });
  m.body.box(0.2, 0.05, 0.06, BLANC, { y: Y + 0.24, z: -0.12 }); m.neon.box(0.12, 0.01, 0.01, 0xffe0a0, { y: Y + 0.14, z: -0.085 });
  for (const [w, d] of [[0.3, 0.03], [0.03, 0.3]]) m.body.box(w, 0.003, d, OR, { y: Y, z: 0.22 }); for (let k = 0; k < 12; k++) m.body.ball(0.008, OR, { x: Math.sin(k * 0.524) * 0.16, y: Y, z: 0.22 + Math.cos(k * 0.524) * 0.16 }); // la croix occitane sur la place
});
D('lieuAriane', (m) => {
  dalle(m, 0xcfd3d6); m.body.cyl(0.36, 0.36, 0.01, 20, 0x8fbf5a, { y: Y });
  m.body.cyl(0.055, 0.055, 0.9, 12, BLANC, { y: Y + 0.04 }); m.body.cone(0.055, 0.16, 12, BLANC, { y: Y + 0.94 }); m.body.box(0.112, 0.03, 0.02, 0x2a5f9a, { y: Y + 0.6 });
  for (const s of [-1, 1]) { m.body.cyl(0.03, 0.03, 0.6, 10, 0xe6e2da, { x: s * 0.09, y: Y + 0.04 }); m.body.cone(0.03, 0.08, 10, 0xe6e2da, { x: s * 0.09, y: Y + 0.64 }); }
  m.body.box(0.28, 0.04, 0.1, 0x6a6e78, { y: Y }); bloc(m, 0.3, 0.1, 0.16, 0xe8eef2, 0.28, 0.3, 4, 1); m.body.ball(0.08, 0xd8e2ea, { x: -0.28, y: Y + 0.04, z: 0.3 }, 1); // le hall, le planétarium
});

// ── Nice : la promenade des Anglais (palmiers, chaises bleues) et le Negresco ─────────────
D('lieuNegresco', (m) => {
  dalle(m, 0xe6d8b8); m.body.box(1.1, 0.004, 0.16, 0xe0c890, { y: Y, z: 0.4 }); m.body.box(1.1, 0.004, 0.12, 0x5f6266, { y: Y, z: 0.22 }); // la plage, la promenade
  bloc(m, 0.56, 0.3, 0.26, BLANC, 0, -0.12, 9, 4); m.body.cyl(0.07, 0.07, 0.06, 12, BLANC, { y: Y + 0.3, z: -0.1 }); m.body.ball(0.075, 0xe4909a, { y: Y + 0.36, z: -0.1, sy: 0.9 }, 1); m.body.cone(0.012, 0.05, 6, 0x5e9a7a, { y: Y + 0.42, z: -0.1 }); // le dôme rose
  m.body.box(0.56, 0.02, 0.27, 0xe4909a, { y: Y + 0.31, z: -0.12, sx: 0.5 }); m.neon.box(0.2, 0.02, 0.004, 0x6ad0ff, { y: Y + 0.24, z: 0.01 });
  for (let i = 0; i < 6; i++) { palmier(m, -0.5 + i * 0.2, 0.3); m.body.box(0.02, 0.024, 0.02, 0x2f7fd0, { x: -0.42 + i * 0.2, y: Y, z: 0.3 }); } // palmiers et chaises bleues
});

// ── Nantes : le château des ducs de Bretagne, le Grand Éléphant ─────────────
D('lieuChateauDucs', (m) => {
  dalle(m, 0x7fae5a); m.body.box(0.86, 0.006, 0.86, 0x4f8fa8, { y: Y }); // les douves
  const P = 0xe6dfcf, w = 0.6;
  for (const [x, z, ww, dd] of [[0, -w / 2, w, 0.05], [0, w / 2, w, 0.05], [-w / 2, 0, 0.05, w], [w / 2, 0, 0.05, w]]) m.body.box(ww, 0.14, dd, P, { x, y: Y, z });
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { m.body.cyl(0.07, 0.075, 0.2, 10, P, { x: sx * w / 2, y: Y, z: sz * w / 2 }); m.body.cyl(0.078, 0.078, 0.025, 10, P, { x: sx * w / 2, y: Y + 0.2, z: sz * w / 2 }); }
  bloc(m, 0.34, 0.16, 0.16, BLANC, 0.04, -0.12, 6, 2); m.body.roof(0.34, 0.16, 0.12, ARDOISE, { x: 0.04, y: Y + 0.16, z: -0.12 }); // le grand logis
  for (const x of [-0.06, 0.04, 0.14]) m.body.cone(0.015, 0.06, 4, ARDOISE, { x, y: Y + 0.2, z: -0.04 }); // les lucarnes
  m.body.box(0.12, 0.006, 0.2, 0x8a7a60, { y: Y + 0.01, z: 0.38 }); // le pont d'entrée
});
D('lieuElephant', (m) => {
  dalle(m, 0xb8b2a6); const G = 0x8c7c6a, F = 0x5a5048;
  m.body.ball(0.2, G, { y: 0.34, sx: 1.3, sy: 0.9 }, 1); // le corps
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) m.body.cyl(0.045, 0.05, 0.24, 8, G, { x: sx * 0.15, y: Y, z: sz * 0.09 });
  m.body.ball(0.11, G, { x: 0.3, y: 0.42, sx: 0.9 }, 1); for (const s of [-1, 1]) m.body.box(0.02, 0.16, 0.14, F, { x: 0.27, y: 0.34, z: s * 0.12, ry: s * 0.3 }); // la tête, les oreilles
  m.body.pipe([[0.38, 0.4, 0], [0.45, 0.3, 0], [0.47, 0.18, 0], [0.5, 0.12, 0]], 0.022, F); // la trompe
  m.body.box(0.2, 0.012, 0.16, 0xd8d0c0, { y: 0.56 }); for (const [x, z] of [[-0.09, -0.07], [0.09, -0.07], [-0.09, 0.07], [0.09, 0.07]]) m.body.cyl(0.004, 0.004, 0.08, 4, BOIS, { x, y: 0.56, z }); m.body.box(0.22, 0.01, 0.18, 0xb04a3a, { y: 0.64 }); // la terrasse des passagers
  for (let i = 0; i < 6; i++) m.body.box(0.06, 0.004, 0.06, 0xa0a8b0, { x: -0.45 + i * 0.18, y: Y, z: 0.36 }); // la nef des Machines
});

// ── Montpellier : l'Opéra Comédie et les Trois Grâces, le château d'eau du Peyrou ─────────────
D('lieuComedie', (m) => {
  dalle(m, 0xe8dcc4);
  bloc(m, 0.5, 0.26, 0.3, 0xefe4cc, 0, -0.2, 6, 2); colonnes(m, -0.16, 0.16, -0.04, Y + 0.08, 0.14, 6, 0xf6efe4, 0.009); m.body.box(0.38, 0.06, 0.05, 0xefe4cc, { y: Y + 0.22, z: -0.04 });
  m.body.box(0.52, 0.04, 0.32, ZINC, { y: Y + 0.27, z: -0.2 }); for (const s of [-1, 1]) m.body.box(0.05, 0.05, 0.05, OR, { x: s * 0.2, y: Y + 0.31, z: -0.06 }); // le toit, les groupes sculptés
  m.body.cyl(0.07, 0.08, 0.03, 12, 0xd8ccb4, { y: Y, z: 0.24 }); m.body.cyl(0.06, 0.06, 0.006, 12, EAU, { y: Y + 0.03, z: 0.24 }); // les Trois Grâces
  for (let k = 0; k < 3; k++) m.body.cyl(0.008, 0.012, 0.07, 6, 0xf0ece4, { x: Math.sin(k * 2.09) * 0.016, y: Y + 0.03, z: 0.24 + Math.cos(k * 2.09) * 0.016 });
  for (let i = 0; i < 4; i++) arbre(m, -0.4 + i * 0.27, 0.42, 0.9);
});
D('lieuPeyrou', (m) => {
  dalle(m, 0xd8ceb4); m.body.box(0.7, 0.04, 0.7, 0xcfc4a8, { y: Y }); // la promenade surélevée
  const P = 0xeee4cc; m.body.cyl(0.14, 0.14, 0.02, 6, P, { y: Y + 0.04 }); for (let k = 0; k < 6; k++) m.body.cyl(0.01, 0.01, 0.14, 8, P, { x: Math.sin(k * 1.047) * 0.12, y: Y + 0.06, z: Math.cos(k * 1.047) * 0.12 }); // le château d'eau
  m.body.cyl(0.15, 0.15, 0.03, 6, P, { y: Y + 0.2 }); m.body.cyl(0.08, 0.13, 0.04, 6, P, { y: Y + 0.23 });
  for (let i = 0; i < 7; i++) { const x = -0.48 + i * 0.16; m.body.box(0.03, 0.26, 0.05, P, { x, y: Y, z: -0.5 }); m.body.box(0.16, 0.04, 0.05, P, { x: x + 0.08, y: Y + 0.22, z: -0.5 }); } // les arches de l'aqueduc Saint-Clément
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) arbre(m, s * 0.28, -0.2 + i * 0.2, 0.8);
});

// ── Strasbourg : la cathédrale de grès rose et sa flèche unique, la Petite France ─────────────
D('lieuCathedraleStras', (m) => {
  dalle(m, 0xd4c4b4); const G = 0xc27a6c;
  bloc(m, 0.3, 0.46, 0.22, G, 0, 0.05, 0); m.body.cyl(0.07, 0.07, 0.01, 16, 0x7a4a6a, { y: Y + 0.32, z: 0.165, rx: Math.PI / 2 }); // la façade et sa rosace
  for (let i = 0; i < 3; i++) m.body.box(0.06, 0.14, 0.004, 0x6a4a5a, { x: -0.09 + i * 0.09, y: Y + 0.04, z: 0.163 }); // les portails
  fleche(m, -0.1, 0.05, 0.1, 0.24, 0.42, G); // la tour nord et sa flèche (la tour sud n'en a pas)
  m.body.box(0.1, 0.12, 0.1, G, { x: 0.1, y: Y + 0.46, z: 0.05 });
  m.body.box(0.2, 0.26, 0.5, G, { y: Y, z: -0.3 }); m.body.roof(0.5, 0.2, 0.12, 0x6c5a52, { y: Y + 0.26, z: -0.3, ry: Math.PI / 2 }); // la nef
});
D('lieuPetiteFrance', (m) => {
  dalle(m, 0xcfc6b6); m.body.box(1.1, 0.006, 0.18, 0x4f8fa8, { y: Y }); // l'Ill
  const murs = [0xf4ead8, 0xf0d8b0, 0xe8c8c0, 0xf4ead8], toit = 0x8a4a3a;
  for (let i = 0; i < 4; i++) { colombages(m, -0.36 + i * 0.24, -0.24, 0.2, 0.2 + (i % 2) * 0.05, murs[i], BOIS, toit); colombages(m, -0.36 + i * 0.24, 0.24, 0.2, 0.18 + ((i + 1) % 2) * 0.05, murs[(i + 2) % 4], BOIS, toit); }
  for (let i = 0; i < 3; i++) m.body.box(0.04, 0.006, 0.05, 0xd84a3a, { x: -0.24 + i * 0.24, y: Y + 0.2, z: -0.17 }); // les géraniums aux fenêtres
});

// ── Bordeaux : la place de la Bourse et son miroir d'eau, le Grand Théâtre (formes de maquette_blender/bordeaux_centre.py) ─────────────
D('lieuBourse', (m) => {
  dalle(m, 0xd8d0be); m.body.box(1.12, 0.004, 0.49, 0xd8d0be, { y: Y, z: 0.355 }); // le parvis de pierre
  m.body.box(1.032, 0.013, 0.412, 0xd3cab6, { y: Y, z: 0.32 }); m.body.box(1.0, 0.014, 0.38, 0x5d636a, { y: Y, z: 0.32 }); // la bordure claire, le granit
  m.body.box(0.992, 0.001, 0.372, 0x4a5a6c, { y: Y + 0.014, z: 0.32 }); // le miroir d'eau, gris-bleu comme dans Blender (en vitre, le reflet du ciel du jeu le rendait bleu vif)
  bloc(m, 0.56, 0.18, 0.14, PIERRE, 0, -0.36, 9, 2); mansart(m, 0.56, 0.14, Y + 0.18, 0, -0.36); // le pavillon central
  for (const s of [-1, 1]) { bloc(m, 0.14, 0.17, 0.36, PIERRE, s * 0.36, -0.16, 0, 1); mansart(m, 0.36, 0.14, Y + 0.17, s * 0.36, -0.16, ARDOISE, Math.PI / 2); windows(m, 0.14, 0.17, 0.36, Y, 2, 2, { x: s * 0.36, z: -0.16 }); } // les ailes en U
  m.body.box(0.12, 0.05, 0.06, PIERRE, { y: Y + 0.22, z: -0.3 }); // le fronton
  m.body.cyl(0.04, 0.05, 0.02, 10, 0xcfc4ae, { y: Y, z: -0.12 }); for (let k = 0; k < 3; k++) m.body.cyl(0.006, 0.009, 0.06, 6, BRONZE, { x: Math.sin(k * 2.09) * 0.012, y: Y + 0.02, z: -0.12 + Math.cos(k * 2.09) * 0.012 }); // la fontaine des Trois Grâces
});
D('lieuGrandTheatre', (m) => { // le péristyle de 12 colonnes, la balustrade et ses 12 statues, la salle et son toit de zinc
  dalle(m, 0xd8d0be); const P = 0xe4d8be, C = 0xf0e6cf, VITRE = 0xdcc47c, XL = 0.34, ZA = -0.22, ZF = 0.12, ZP = 0.2, L = 2 * XL;
  m.body.box(L + 0.08, 0.012, ZP - ZA + 0.17, 0xd6cdb8, { y: Y, z: (ZA + ZP + 0.09) / 2 }); // le parvis
  for (let i = 0; i < 3; i++) { const z1 = ZP + 0.06 - 0.02 * i; m.body.box(L - 0.02, 0.01, z1 - ZF, C, { y: Y + 0.012 + 0.01 * i, z: (ZF + z1) / 2 }); } // les marches
  m.body.box(L, 0.188, ZF - ZA, P, { y: Y + 0.012, z: (ZA + ZF) / 2 }); m.body.box(L + 0.012, 0.033, ZF - ZA + 0.006, 0xd5c8ab, { y: Y + 0.012, z: (ZA + ZF) / 2 }); // le corps, le soubassement
  m.body.box(L + 0.016, 0.035, ZP - ZA + 0.016, C, { y: Y + 0.2, z: (ZA + ZP) / 2 }); m.body.box(L + 0.028, 0.008, ZP - ZA + 0.028, C, { y: Y + 0.235, z: (ZA + ZP) / 2 }); // l'entablement, la corniche
  for (let k = 0; k < 12; k++) { // les colonnes (base, fût, chapiteau) et les statues au-dessus
    const x = -XL + 0.03 + (L - 0.06) * k / 11, z = ZP - 0.018;
    m.body.box(0.032, 0.008, 0.032, C, { x, y: Y + 0.042, z }); m.body.cyl(0.0115, 0.0115, 0.138, 8, C, { x, y: Y + 0.05, z }); m.body.box(0.034, 0.012, 0.034, 0xf6eedb, { x, y: Y + 0.188, z });
    m.body.box(0.016, 0.012, 0.016, C, { x, y: Y + 0.243, z }); m.body.cyl(0.006, 0.0065, 0.033, 6, 0xf3ecdc, { x, y: Y + 0.255, z }); m.body.box(0.008, 0.009, 0.008, 0xf3ecdc, { x, y: Y + 0.288, z });
  }
  for (const z of [ZA, ZP]) { m.body.box(L, 0.02, 0.006, C, { y: Y + 0.243, z }); } for (const x of [-XL, XL]) m.body.box(0.006, 0.02, ZP - ZA, C, { x, y: Y + 0.243, z: (ZA + ZP) / 2 }); // la balustrade
  for (let k = 0; k < 9; k++) { const x = -XL + 0.04 + (L - 0.08) * k / 8; m.body.box(0.028, 0.065, 0.002, 0x6a6458, { x, y: Y + 0.045, z: ZF + 0.001 }); m.win.box(0.024, 0.045, 0.002, VITRE, { x, y: Y + 0.13, z: ZF + 0.001 }); m.win.box(0.024, 0.045, 0.002, VITRE, { x, y: Y + 0.06, z: ZA - 0.001 }); m.win.box(0.024, 0.045, 0.002, VITRE, { x, y: Y + 0.13, z: ZA - 0.001 }); } // portes, fenêtres
  for (let k = 0; k < 7; k++) { const z = ZA + 0.03 + (ZF - ZA - 0.06) * k / 6; for (const x of [-XL - 0.001, XL + 0.001]) for (const y of [0.06, 0.13]) m.win.box(0.002, 0.045, 0.022, VITRE, { x, y: Y + y, z }); }
  m.body.box(0.44, 0.067, ZF - ZA - 0.05, P, { y: Y + 0.243, z: (ZA + ZF) / 2 + 0.005 }); m.body.box(0.452, 0.008, ZF - ZA - 0.038, C, { y: Y + 0.31, z: (ZA + ZF) / 2 + 0.005 }); // la salle, plus haute
  m.body.roof(0.452, ZF - ZA - 0.038, 0.052, 0x5c6874, { y: Y + 0.318, z: (ZA + ZF) / 2 + 0.005 }); m.body.box(0.06, 0.014, 0.024, 0x5c6874, { y: Y + 0.366, z: -0.05 }); // le toit de zinc, le lanternon
});

// ── Lille : le beffroi de l'hôtel de ville, la Vieille Bourse et ses façades flamandes ─────────────
D('lieuBeffroi', (m) => {
  dalle(m, 0xcfc6b6); const B = 0xb8664a;
  bloc(m, 0.6, 0.16, 0.18, B, 0, -0.3, 10, 2); // l'hôtel de ville
  m.body.box(0.14, 0.9, 0.14, B, { y: Y, z: -0.08 }); for (let i = 1; i < 6; i++) m.body.box(0.145, 0.01, 0.145, 0xe4dccc, { y: Y + i * 0.15, z: -0.08 }); // le beffroi de brique
  m.body.box(0.16, 0.12, 0.16, 0xe4dccc, { y: Y + 0.9, z: -0.08 }); m.body.cyl(0.03, 0.06, 0.1, 8, 0xe4dccc, { y: Y + 1.02, z: -0.08 }); m.body.cone(0.035, 0.1, 8, ZINC, { y: Y + 1.12, z: -0.08 });
  m.body.cyl(0.035, 0.035, 0.006, 12, BLANC, { y: Y + 0.8, z: -0.007, rx: Math.PI / 2 }); m.win.box(0.03, 0.3, 0.004, 0xbcd0e0, { y: Y + 0.3, z: -0.009 });
});
D('lieuVieilleBourse', (m) => {
  dalle(m, 0xcfc6b6); const B = 0xc4744e, S = 0xeee2c4;
  for (const [x, z, ry] of [[0, -0.3, 0], [0, 0.3, Math.PI], [-0.3, 0, Math.PI / 2], [0.3, 0, -Math.PI / 2]]) {
    const o = (dx) => ({ x: x + dx * Math.cos(ry), z: z - dx * Math.sin(ry) });
    for (let i = 0; i < 4; i++) {
      const p = o(-0.21 + i * 0.14); m.body.box(0.13, 0.2, 0.12, i % 2 ? B : S, { ...p, y: Y, ry });
      for (let k = 0; k < 3; k++) m.body.box(0.13 - k * 0.04, 0.03, 0.12, i % 2 ? B : S, { ...p, y: Y + 0.2 + k * 0.03, ry }); // les pignons à gradins
      windows(m, 0.13, 0.2, 0.12, Y, 2, 2, { ...p, ry });
    }
  }
  m.body.box(0.36, 0.004, 0.36, 0xb8b0a0, { y: Y }); for (let i = 0; i < 6; i++) m.body.box(0.04, 0.02, 0.03, [0xd84a3a, 0x3a6fd8, 0xf2c94c][i % 3], { x: -0.1 + (i % 3) * 0.1, y: Y, z: i < 3 ? -0.05 : 0.05 }); // la cour des bouquinistes
});

// ── Bayonne : la cathédrale Sainte-Marie et ses deux flèches, les maisons basques sur la Nive ─────────────
D('lieuCathedraleBayonne', (m) => {
  dalle(m, 0xcfc6b6); const G = 0xc4bcaa;
  bloc(m, 0.3, 0.24, 0.18, G, 0, 0.06, 0); m.body.cyl(0.05, 0.05, 0.01, 14, 0x6a5a7a, { y: Y + 0.17, z: 0.155, rx: Math.PI / 2 });
  for (const s of [-1, 1]) fleche(m, s * 0.12, 0.06, 0.09, 0.34, 0.34, G);
  m.body.box(0.2, 0.22, 0.48, G, { y: Y, z: -0.28 }); m.body.roof(0.48, 0.2, 0.1, 0x6a6e74, { y: Y + 0.22, z: -0.28, ry: Math.PI / 2 });
});
D('lieuNive', (m) => {
  dalle(m, 0xcfc6b6); m.body.box(1.1, 0.006, 0.2, 0x5f8f7a, { y: Y }); // la Nive
  const colombs = [0xb8302a, 0x2f6a3a, 0xb8302a, 0x2a4f8a];
  for (let i = 0; i < 4; i++) for (const z of [-0.26, 0.26]) colombages(m, -0.36 + i * 0.24, z, 0.2, 0.26 + ((i + (z > 0)) % 2) * 0.06, BLANC, colombs[(i + (z > 0)) % 4], 0xb05a3a, z > 0 ? Math.PI : 0);
  for (const x of [-0.24, 0.24]) m.body.box(0.06, 0.02, 0.24, 0xa09888, { x, y: Y + 0.004 }); // les ponts
});

// ── Clermont-Ferrand : la cathédrale noire en pierre de Volvic, Vercingétorix sur la place de Jaude ─────────────
D('lieuCathedraleNoire', (m) => {
  dalle(m, 0xb0aaa0); const V = 0x45444a;
  bloc(m, 0.28, 0.26, 0.18, V, 0, 0.08, 0); m.body.cyl(0.05, 0.05, 0.01, 14, 0x8a6a9a, { y: Y + 0.18, z: 0.175, rx: Math.PI / 2 });
  for (const s of [-1, 1]) fleche(m, s * 0.11, 0.08, 0.08, 0.38, 0.4, V, 0x3a393f);
  m.body.box(0.22, 0.28, 0.5, V, { y: Y, z: -0.28 }); m.body.roof(0.5, 0.22, 0.1, 0x5a5a62, { y: Y + 0.28, z: -0.28, ry: Math.PI / 2 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) m.body.box(0.03, 0.2, 0.03, V, { x: s * 0.15, y: Y, z: -0.44 + i * 0.14, rz: s * 0.2 }); // les arcs-boutants
});
D('lieuJaude', (m) => {
  dalle(m, 0xd8d2c4); m.body.box(0.9, 0.004, 0.5, 0xcac2b2, { y: Y });
  m.body.box(0.16, 0.14, 0.09, 0xd8d0c0, { y: Y }); m.body.box(0.18, 0.02, 0.11, 0xd8d0c0, { y: Y + 0.14 }); // le socle
  const S = { y: Y + 0.16 }; m.body.ball(0.05, BRONZE, { ...S, y: S.y + 0.07, sx: 1.6, sy: 0.8 }); // le cheval, cabré
  for (const [x, z, rz] of [[-0.05, 0.02, 0], [-0.05, -0.02, 0], [0.04, 0.02, 0.6], [0.04, -0.02, 0.6]]) m.body.cyl(0.008, 0.008, 0.07, 5, BRONZE, { x, y: S.y + (rz ? 0.05 : 0), z, rz });
  m.body.box(0.025, 0.06, 0.03, BRONZE, { x: 0.07, y: S.y + 0.08, rz: -0.6 }); m.body.box(0.025, 0.07, 0.03, BRONZE, { x: -0.01, y: S.y + 0.1 }); m.body.ball(0.016, BRONZE, { x: -0.01, y: S.y + 0.19 });
  m.body.cyl(0.003, 0.003, 0.12, 4, BRONZE, { x: 0.01, y: S.y + 0.15, rz: -0.5 }); // Vercingétorix, l'épée levée
  for (let i = 0; i < 5; i++) arbre(m, -0.36 + i * 0.18, 0.36, 0.8);
  m.body.cone(0.3, 0.18, 7, 0x6a8a4a, { x: 0.3, y: Y, z: -0.42 }); m.body.cyl(0.004, 0.004, 0.1, 4, BLANC, { x: 0.3, y: Y + 0.18, z: -0.42 }); // le puy de Dôme et son antenne, au fond
});

// ── Les centres des villes : jusqu'à deux lieux dans les secteurs 0 et 2 (vus de face par la caméra de départ) ─────────────
const LIEUX = {
  Paris: ['Tour Eiffel et Arc de triomphe', 'lieuEiffel', 'lieuEtoile'],
  Marseille: ['Notre-Dame-de-la-Garde et Vieux-Port', 'lieuGarde', 'lieuVieuxPort'],
  Lyon: ['Fourvière et tour Part-Dieu', 'lieuFourviere', 'lieuCrayon'],
  Toulouse: ['Capitole et Cité de l’espace', 'lieuCapitole', 'lieuAriane'],
  Nice: ['Promenade des Anglais', 'lieuNegresco'],
  Nantes: ['Château des ducs et Grand Éléphant', 'lieuChateauDucs', 'lieuElephant'],
  Montpellier: ['Opéra Comédie et Peyrou', 'lieuComedie', 'lieuPeyrou'],
  Strasbourg: ['Cathédrale et Petite France', 'lieuCathedraleStras', 'lieuPetiteFrance'],
  Bordeaux: ['Place de la Bourse et Grand Théâtre', 'lieuBourse', 'lieuGrandTheatre'],
  Lille: ['Beffroi et Vieille Bourse', 'lieuBeffroi', 'lieuVieilleBourse'],
  Bayonne: ['Cathédrale Sainte-Marie et quais de la Nive', 'lieuCathedraleBayonne', 'lieuNive'],
  'Clermont-Ferrand': ['Cathédrale et place de Jaude', 'lieuCathedraleNoire', 'lieuJaude'],
};
/** Ôte du modèle (corps, fenêtres, lueurs, détails de près) les triangles (9 nombres de pos) que ote(pos, i) désigne.
 *  shortcut: lit les triangles bruts des Geo (pos/nor/col, 9 nombres par triangle) ; à remplacer si le moteur offre une réserve de place aux spécialités. */
function couper(m, ote) {
  for (const g of [m.body, m.win, m.neon, m.d1?.body, m.d1?.win, m.d2?.body, m.d2?.win]) {
    if (!g) continue;
    const P = g.pos, garde = [];
    for (let i = 0; i < P.length; i += 9) if (!ote(P, i)) garde.push(i);
    if (garde.length * 9 === P.length) continue;
    for (const k of ['pos', 'nor', 'col']) { const a = g[k]; g[k] = garde.flatMap(i => a.slice(i, i + 9)); }
  }
}
/** Retire du modèle ce qui se dresse (au-dessus du sol) entièrement dans le disque (x, z, r) : la place d'un lieu. */
function degager(m, x, z, r, y0 = 0.037) { // (y0 : au-dessus des pelouses, pavés et marquages, posés sous 0,03)
  couper(m, (P, i) => { for (let v = i; v < i + 9; v += 3) if (Math.hypot(P[v] - x, P[v + 2] - z) > r) return false; return P[i + 1] > y0 || P[i + 4] > y0 || P[i + 7] > y0; });
}
/** Le centre-ville à cheval sur son fleuve (T : le tracé du fleuve dans la case, js/plans.js ; le modèle n'est pas tourné, voir jeu.js) :
 *  tout ce qui touche la bande d'eau et de sable est ôté (le fleuve du moteur coule dessous), le sol des deux rives refait, les quais posés.
 *  Rive gauche : les lieux au bord de l'eau (le premier face au fleuve), des façades de pierre sur le quai, les tours du centre derrière ;
 *  rive droite : une promenade sur le quai, un jardin et des immeubles bas. Le pont de pierre en amont, le pont levant en aval. */
function enjamber(m, T, lieux, O, rng) {
  const [ax, az] = T.A, [bx, bz] = T.B, l = Math.hypot(bx - ax, bz - az), u = [(bx - ax) / l, (bz - az) / l], n = [-u[1], u[0]]; // u : le courant ; n : vers la rive droite
  const qx = (ax + 2 * T.M[0] + bx) / 4, qz = (az + 2 * T.M[1] + bz) / 4, B = T.berge; // (le milieu de la courbe du fleuve)
  const cote = (x, z) => (x - qx) * n[0] + (z - qz) * n[1], long = (x, z) => (x - qx) * u[0] + (z - qz) * u[1], ici = (t, s) => [qx + u[0] * t + n[0] * s, qz + u[1] * t + n[1] * s];
  const ryU = Math.atan2(-u[1], u[0]), ryN = Math.atan2(-n[1], n[0]), versD = Math.atan2(n[0], n[1]); // (x local le long du fleuve ; x local en travers ; façade +z vers la rive droite)
  const cx = (P, i) => (P[i] + P[i + 3] + P[i + 6]) / 3, cz = (P, i) => (P[i + 2] + P[i + 5] + P[i + 8]) / 3, haut = (P, i, y) => Math.max(P[i + 1], P[i + 4], P[i + 7]) > y;
  // le sol du quartier (son plateau hexagonal : rayon et dessus, couleur au centre), lu avant la coupe
  let r = 0, sol = null; const P0 = m.body.pos;
  for (let v = 0; v < P0.length; v += 3) if (P0[v + 1] < 0.04) { const d = Math.hypot(P0[v], P0[v + 2]); r = Math.max(r, d); if (d < 0.01 && (!sol || P0[v + 1] > sol.y)) sol = { y: P0[v + 1], c: m.body.col.slice(v, v + 3) }; }
  const Y1 = sol.y, dedans = (x, z, marge = 0) => [0, 1, 2, 3, 4, 5].every(k => x * Math.cos(k * Math.PI / 3) + z * Math.sin(k * Math.PI / 3) <= r * 0.866 - marge); // (dans l'hexagone, à la marge près)
  couper(m, (P, i) => { const d = [0, 3, 6].map(v => cote(P[i + v], P[i + v + 2])); return !(Math.min(...d) > B || Math.max(...d) < -B); }); // la bande du fleuve
  couper(m, (P, i) => cote(cx(P, i), cz(P, i)) > B && Math.hypot(cx(P, i), cz(P, i)) < r * 0.8); // la rive droite, toute à refaire (sauf la bordure du quartier)
  // le sol de chaque rive : l'hexagone coupé par la droite cote = c0 (Sutherland-Hodgman), en éventail, à la hauteur y
  const hex = Array.from({ length: 6 }, (_, k) => [r * Math.sin(k * Math.PI / 3), r * Math.cos(k * Math.PI / 3)]);
  const rive = (sg, c0, y, col) => {
    const f = ([x, z]) => sg * cote(x, z) - c0, poly = [];
    hex.forEach((a, k) => { const b = hex[(k + 1) % 6], fa = f(a), fb = f(b); if (fa >= 0) poly.push(a); if (fa * fb < 0) { const t = fa / (fa - fb); poly.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } });
    for (let k = 1; k + 1 < poly.length; k++) {
      let [p, q, w] = [poly[0], poly[k], poly[k + 1]]; if ((w[0] - q[0]) * (p[1] - q[1]) - (w[1] - q[1]) * (p[0] - q[0]) < 0) [q, w] = [w, q]; // (dessus vers le haut)
      for (const [x, z] of [p, q, w]) { m.body.pos.push(x, y, z); m.body.nor.push(0, 1, 0); m.body.col.push(...col); }
    }
    return poly.filter(p => Math.abs(f(p)) < 1e-6); // (les deux bouts de la coupe)
  };
  const VERT_JARDIN = [0.05, 0.2, 0.03], PROMENADE = [0.72, 0.66, 0.55]; // (couleurs déjà linéaires, comme col)
  for (const sg of [-1, 1]) {
    const bout = rive(sg, B, Y1, sg > 0 ? PROMENADE : sol.c);
    if (bout.length === 2) { // le quai : un mur de pierre le long de la berge, d'un bord à l'autre de la case, et son parapet
      const [[x1, z1], [x2, z2]] = bout, lg = Math.hypot(x2 - x1, z2 - z1);
      m.body.box(lg, Y1 + 0.006, 0.03, PIERRE, { x: (x1 + x2) / 2 - n[0] * sg * 0.015, z: (z1 + z2) / 2 - n[1] * sg * 0.015, y: 0, ry: ryU });
      m.body.box(lg, 0.012, 0.008, 0xd8ccb2, { x: (x1 + x2) / 2, z: (z1 + z2) / 2, y: Y1, ry: ryU });
    }
  }
  // rive droite (la Bastide) : le jardin derrière la promenade, ses arbres, et des immeubles bas au fond
  rive(1, B + 0.09, Y1 + 0.0015, VERT_JARDIN);
  for (const t of [-0.3, 0.3]) { const [x, z] = ici(t, B + 0.2); m.body.box(0.02, 0.003, 0.24, 0xd9cfb4, { x, z, y: Y1 + 0.002, ry: ryU + Math.PI / 2 }); } // (les allées)
  { const [x, z] = ici(0, B + 0.2); m.body.cyl(0.035, 0.035, 0.006, 12, 0xd9cfb4, { x, z, y: Y1 + 0.002 }); m.body.cyl(0.022, 0.022, 0.008, 12, 0x5fa8c8, { x, z, y: Y1 + 0.003 }); } // (le bassin)
  for (let k = 0; k < 26; k++) { const t = (rng() - 0.5) * 1.6, s = B + 0.12 + rng() * 0.18, [x, z] = ici(t, s); if (dedans(x, z, 0.05) && Math.abs(t) > 0.06) arbre(m, x, z, 0.8 + rng() * 0.5); }
  for (let t = -0.75; t <= 0.75; t += 0.16) { const [x, z] = ici(t, B + 0.06); if (dedans(x, z, 0.03)) arbre(m, x, z, 0.45); } // (les arbres de la promenade)
  for (let t = -0.7; t <= 0.71; t += 0.175) { const s = B + 0.38, [x, z] = ici(t, s); if (!dedans(x, z, 0.05)) continue; bloc(m, 0.14, 0.05, 0.09, [0xe9dcc0, 0xf1e7d2, 0xdccdb0][Math.floor(rng() * 3)], x, z, 4, 1, Y1, ryU); m.body.roof(0.14, 0.07, 0.025, 0xb5634a, { x, y: Y1 + 0.05, z, ry: ryU }); }
  // rive gauche : les lieux (le premier face à l'eau, le second derrière, en aval), après avoir dégagé leur place
  const places = [[-0.02, -(B + 0.28), 0.5, versD], [0.46, -(B + 0.36), 0.42, Math.atan2(-u[0], -u[1])]];
  lieux.forEach(([lieu], j) => {
    const [t, s, sc, ry] = places[j], [x, z] = ici(t, s), src = nouveauModele(); DES[lieu](src);
    couper(m, (P, i) => Math.hypot(cx(P, i) - x, cz(P, i) - z) < 0.62 * sc && haut(P, i, Y1 + 0.012)); // (sa place : tours et arbres ôtés)
    O.incruster(m, src, x, z, sc, ry, Y1);
  });
  // les façades de pierre blonde sur le quai (toits d'ardoise), là où ni lieu ni pont : les tours du centre restent derrière
  const facades = (t0, t1) => {
    couper(m, (P, i) => { const s = cote(cx(P, i), cz(P, i)), t = long(cx(P, i), cz(P, i)); return s < -B && s > -(B + 0.16) && t > t0 - 0.02 && t < t1 + 0.02 && haut(P, i, Y1 + 0.004); });
    for (let t = t0 + 0.045; t < t1; t += 0.09) {
      const [x, z] = ici(t, -(B + 0.08)); if (!dedans(x, z, 0.04)) continue;
      const h = 0.07 + rng() * 0.02; bloc(m, 0.086, h, 0.1, [PIERRE, 0xe6d6b4, 0xf0e6cc][Math.floor(rng() * 3)], x, z, 3, 2, Y1, versD);
      m.body.roof(0.086, 0.08, 0.03, ARDOISE, { x, y: Y1 + h, z, ry: versD });
    }
  };
  facades(0.27, 0.64); facades(-0.9, -0.52);
  // le pont de pierre, en amont : arches de pierre sur des piles, tablier de brique, médaillons blancs au-dessus des piles
  const tp = -0.45, larg = 2 * B + 0.1, nA = 7, pas = larg / nA, rA = pas * 0.4, yT = 0.012 + rA + 0.004, ep = 0.07;
  const enTravers = (o) => ici(tp, o); // (o : la position le long du pont, de rive gauche à rive droite)
  { const [x, z] = enTravers(0); m.body.box(larg + 0.08, 0.014, ep, 0xa9583e, { x, z, y: yT, ry: ryN }); }
  for (const e of [-1, 1]) { const [x, z] = ici(tp + e * (ep / 2 - 0.003), 0); m.body.box(larg + 0.08, 0.012, 0.006, PIERRE, { x, z, y: yT + 0.014, ry: ryN }); }
  for (let k = 0; k <= nA; k++) {
    const o = -larg / 2 + k * pas, [x, z] = enTravers(o);
    m.body.box(pas - 2 * rA, yT, ep, 0xd8c8a4, { x, z, y: 0, ry: ryN }); // la pile
    for (const e of [-1, 1]) { const [mx, mz] = ici(tp + e * (ep / 2 + 0.001), o); m.body.cyl(0.006, 0.006, 0.002, 8, BLANC, { x: mx, z: mz, y: yT - 0.004, rx: Math.PI / 2, ry: ryN }); }
    if (k === nA) break;
    for (let a = 0; a < 6; a++) { // la voûte : six claveaux sur un demi-cercle
      const am = (a + 0.5) / 6 * Math.PI, [vx, vz] = enTravers(o + pas / 2 - Math.cos(am) * rA);
      m.body.box(rA * Math.PI / 6 + 0.002, 0.006, ep, 0xcdbd98, { x: vx, z: vz, y: 0.012 + Math.sin(am) * rA - 0.003, ry: ryN, rz: am - Math.PI / 2 });
    }
  }
  // le pont levant (Chaban-Delmas), en aval : quatre pylônes, leurs traverses, le tablier entre eux
  const tc = 0.74, yC = 0.05;
  { const [x, z] = ici(tc, 0); m.body.box(2 * B + 0.12, 0.012, 0.06, 0x8e959c, { x, z, y: yC, ry: ryN }); }
  for (const sg of [-1, 1]) {
    for (const e of [-1, 1]) { const [x, z] = ici(tc + e * 0.04, sg * (B + 0.02)); m.body.box(0.026, 0.34, 0.026, 0xc4c9ce, { x, z, y: 0, ry: ryU }); }
    for (const y of [0.2, 0.33]) { const [x, z] = ici(tc, sg * (B + 0.02)); m.body.box(0.1, 0.014, 0.018, 0xb0b6bc, { x, z, y, ry: ryU }); }
  }
}
const ID = {}; // nom de ville → identifiant de la variante
const SC = 0.48, R = 0.44; // (l'échelle d'un lieu dans la case, et sa distance au carrefour : plus grand qu'une tour de la couronne)
for (const [ville, [nom, a, b]] of Object.entries(LIEUX)) {
  const id = 'ville_' + ville.normalize('NFD').replace(/[^\w]/g, '').toLowerCase(), lieux = [[a, 0], ...(b ? [[b, 2]] : [])];
  const sp = nouvelleSpecialite('centre', id, {
    nom, ...(traverse(ville) ? {} : { r: ['-', b ? '-' : 'n:gratteciel', 'n:gratteciel'] }), // (secteurs 0, 2, 4 : les vides « - » gardent la place des lieux, que le remplissage dense contourne)
    dessin(m, rng, k, niveau, O) {
      const T = traversee(ville); if (T) return enjamber(m, T, lieux, O, rng); // (le centre-ville à cheval sur le fleuve)
      for (const [lieu, j] of lieux) {
        const t = j * Math.PI / 3, src = nouveauModele(); DES[lieu](src);
        degager(m, Math.sin(t) * R, Math.cos(t) * R, 0.6 * SC); // (les arbres que le moteur plante aux coins du square tombaient sur les lieux)
        O.incruster(m, src, Math.sin(t) * R, Math.cos(t) * R, SC, t + Math.PI); // (façade tournée vers le carrefour)
      }
    },
  });
  const l = specialitesDe('centre'); l.splice(l.indexOf(sp), 1); // (dessin seul : la simulation ne la voit pas ; la liste n'existe qu'après la première inscription)
  ID[ville] = id;
}
/** Les spécialités de dessin du centre-ville d'une ville ([] hors de l'archipel : le centre-ville généraliste du moteur). */
export const centreDe = (ville) => ID[ville] ? [ID[ville]] : [];
export const VILLES_LIEUX = Object.keys(LIEUX);
/** Les lieux typiques d'une ville ('' hors de l'archipel). */
export const lieuxDe = (ville) => LIEUX[ville]?.[0] || '';
