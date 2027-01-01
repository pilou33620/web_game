// ─────────────────────────────────────────────────────────────
//  Les quartiers des réseaux d'une ville (web_power) : électricité, eau, déchets ; chacun a trois niveaux (<id>_n1…n3 : des machines en plus sur la même case).
//  Leurs spécialités (ANNEXES : deux au plus) sont des annexes posées au bord de la case, sur deux places que chaque dessin laisse libres ; les centrales de centrales.js
//  et le barrage les reçoivent aussi (PLACES). Au catalogue du moteur : moderne_q_<id>, moderne_q_<id>~<spé>, moderne_q_<id>~<spé>~<spé>.
//  fil : sur une rivière, son cours suit les deux côtés par où elle passe ; offshore : en mer (cell.mer).
// ─────────────────────────────────────────────────────────────
import { CATALOG } from '../engine/Buildings.js';
import { MODELS } from '../engine/models.js';
import { SPECIALITES } from '../engine/Quartiers.js';
import { disque, rect, touche, Y } from './quartiers/villes_plan.js';
import { foule } from './merveilles.js';
import { cheminee, cloture, eolienne, faire, hall, inscrire, poste, reduire } from './centrales.js';

const PI = Math.PI, BLANC = 0xf4f6f8, BETON = 0xd6d2c8, GRIS = 0x9aa4ae, FER = 0x4b535e, ROUGE = 0xd84a3a, JAUNE = 0xf2c23a, BLEU = 0x2a5aa8, AZUR = 0x3b88c8, SARCELLE = 0x3d8b85, VERT = 0x4f9a4a, ORANGE = 0xe08a34, VERRE = 0x9cc6da, EAU = 0x3f93b8, BOUE = 0x7a7048, ENROBE = 0x8a8782, HERBE = 0x86b058, BRIQUE = 0xb8654a, TUILE = 0xb8553c, CREME = 0xf2e8d4;

// ── Les pièces
/** Un bassin rond : sa paroi, son eau, sa passerelle. */
const rond = (v, nom, x, z, r, { eau = EAU, h = 0.03, pont = true, mur = BETON } = {}) => v.lieu(nom, (T) => { T.cyl(r, r, h, 32, mur); T.cyl(r - 0.008, r - 0.008, 0.001, 32, eau, { y: h }, eau === EAU ? 'water' : 'solid'); T.torus(r - 0.004, 0.0045, 5, 32, 0xe9e5da, { y: h + 0.001, rx: PI / 2 }); if (!pont) return; T.box(r * 2, 0.004, 0.016, GRIS, { y: h + 0.012 }); for (const s of [-1, 1]) T.box(r * 2, 0.0025, 0.002, JAUNE, { y: h + 0.026, z: s * 0.008 }); T.cyl(0.012, 0.016, h + 0.012, 12, BETON); T.cyl(0.01, 0.01, 0.014, 10, FER, { y: h + 0.012 }); }, x, z, 0.5, 1, r);
/** Un bassin rectangulaire à n couloirs. */
const long = (v, nom, x, z, w, d, { eau = EAU, ry = 0, n = 1, h = 0.022 } = {}) => v.lieu(nom, (T) => { T.box(w, h, d, BETON); const l = (w - 0.012) / n; for (let i = 0; i < n; i++) T.box(l - 0.008, 0.001, d - 0.02, eau, { x: -w / 2 + 0.006 + l * (i + 0.5), y: h }, eau === EAU ? 'water' : 'solid'); for (const s of [-1, 1]) T.box(w, 0.003, 0.002, GRIS, { y: h + 0.014, z: s * (d / 2 - 0.004) }); }, x, z, ry, 1, w, d);
/** Une cuve à fond plat, son toit, son anneau de couleur, son échelle. */
const cuve = (T, x, z, r, h, { col = BLANC, bande = AZUR, dome = 0.25 } = {}) => { T.cyl(r, r, h, 24, col, { x, z }); T.lathe([[r + 0.002, 0], [r * 0.7, r * dome * 0.7], [0, r * dome]], 24, 0xdce3e8, { x, y: h, z }); T.cyl(r + 0.0012, r + 0.0012, h * 0.12, 24, bande, { x, y: h * 0.72, z }); T.box(0.006, h, 0.003, FER, { x: x + r * 0.7, z: z + r * 0.72, ry: 0.78 }); };
/** Un bâtiment à toit à deux pans, ses fenêtres, sa porte. */
const maison = (T, w, h, d, { mur = CREME, toit = TUILE, pente = 0.5 } = {}) => { T.box(w + 0.008, 0.006, d + 0.008, 0xb8b2a6); T.box(w, h, d, mur); T.gable(w + 0.012, d * pente, d + 0.014, toit, { y: h }); const n = Math.max(1, Math.round(w / 0.04)); for (let i = 0; i < n; i++) T.box(0.012, h * 0.4, d + 0.002, VERRE, { x: ((i + 0.5) / n - 0.5) * w * 0.9, y: h * 0.4 }, 'winWarm'); T.box(0.014, h * 0.6, 0.003, 0x6a4a34, { x: w * 0.25, z: d / 2 + 0.001 }); };
/** Un camion, l'avant vers +z. */
const camion = (T, x, z, ry = 0, benne = VERT) => { const c = Math.cos(ry), s = Math.sin(ry), q = (dz, o) => ({ ...o, x: x + s * dz, z: z + c * dz, ry }); T.box(0.019, 0.016, 0.014, BLANC, q(0.019, { y: 0.004 })); T.box(0.0195, 0.006, 0.0145, 0x35404e, q(0.0195, { y: 0.0125 }), 'winWarm'); T.box(0.02, 0.02, 0.03, benne, q(-0.006, { y: 0.005 })); for (const k of [0.016, -0.012]) T.box(0.0215, 0.007, 0.007, 0x26282c, q(k, {})); };
/** Une conduite le long de pts ([x, z] ou [x, z, y]), sur ses appuis. */
const tuyau = (v, pts, r = 0.009, col = AZUR, y = 0.022) => { for (let i = 1; i < pts.length; i++) { const [a, b, h = y] = pts[i - 1], [c, d, k = y] = pts[i]; v.b.rod(a, Y + h, b, c, Y + k, d, r, r, col, { seg: 9 }); v.b.ball(r * 1.05, col, { x: c, y: Y + k, z: d }); v.b.box(0.006, Math.max(0.004, (h + k) / 2 - r), 0.012, FER, { x: (a + c) / 2, y: Y, z: (b + d) / 2 }); v.reserver(rect((a + c) / 2, (b + d) / 2, r * 2 + 0.006, Math.hypot(c - a, d - b), Math.atan2(c - a, d - b))); } };
/** Un tas (compost, charbon, gravats). */
const tas = (T, x, z, r, h, c1, c2) => T.lathe([[r, 0], [r * 0.8, h * 0.35], [r * 0.48, h * 0.72], [r * 0.15, h], [0, h]], 14, (a, b, c, i, o) => o.setHex((i * 7) % 5 ? c1 : c2), { x, z });
/** Un andain : un tas allongé. */
const andain = (T, x, z, l, r, c1, c2) => { T.gable(l, r * 0.9, r * 2, c1, { x, z }); for (let i = 0; i < l / 0.03; i++) T.ball(r * 0.34, i % 2 ? c2 : c1, { x: x - l / 2 + 0.015 + i * 0.03, y: r * 0.45, z: z + (i % 3 - 1) * r * 0.42, sy: 0.7, detail: 0 }); };
/** Une benne de déchèterie, son contenu. */
const benne = (T, x, z, col, plein, ry = 0) => { T.box(0.05, 0.026, 0.028, col, { x, z, ry }); T.box(0.045, 0.004, 0.023, plein, { x, y: 0.025, z, ry }); for (const k of [-0.016, 0, 0.016]) T.box(0.003, 0.026, 0.0295, 0x3a4048, { x: x + Math.cos(ry) * k, z: z - Math.sin(ry) * k, ry }); };
/** Des conteneurs (batteries, onduleurs) : n sur la longueur, avec leurs aérations. */
const conteneur = (T, x, z, { col = BLANC, bande = VERT, l = 0.085, ry = 0 } = {}) => { const o = { x, z, ry }; T.box(l + 0.008, 0.004, 0.036, BETON, o); T.box(l, 0.032, 0.028, col, { ...o, y: 0.004 }); T.box(l + 0.001, 0.005, 0.0288, bande, { ...o, y: 0.028 }); for (let i = 0; i < 4; i++) { const k = ((i + 0.5) / 4 - 0.5) * l; T.box(0.012, 0.016, 0.0295, 0x8a949e, { x: x + Math.cos(ry) * k, y: 0.009, z: z - Math.sin(ry) * k, ry }); } T.box(l * 0.3, 0.007, 0.018, GRIS, { ...o, y: 0.036 }); };
/** Un château d'eau : le fût, la coupe, son bandeau. */
const chateau = (T, h, r, { bande = AZUR } = {}) => { T.cyl(r * 0.5, r * 0.56, 0.01, 24, 0xb8b2a6); T.lathe([[r * 0.34, 0], [r * 0.25, h * 0.3], [r * 0.24, h * 0.62], [r * 0.5, h * 0.76], [r, h * 0.9], [r, h], [r * 0.9, h * 1.04], [0, h * 1.1]], 28, 0xece8de, { y: 0.006 }); T.cyl(r + 0.0015, r + 0.0015, h * 0.045, 28, bande, { y: 0.006 + h * 0.925 }); for (let i = 0; i < 4; i++) T.box(0.008, 0.014, 0.003, VERRE, { y: h * (0.12 + i * 0.14), z: r * 0.27 }, 'winWarm'); T.box(0.016, 0.026, 0.004, 0x5c6872, { y: 0.006, z: r * 0.34 }); T.cyl(0.002, 0.002, 0.03, 5, FER, { y: h * 1.1 }); };
/** Le local en dur d'un captage, sa porte bleue. */
const local = (T, w = 0.08, d = 0.06, col = CREME, h = 0.042) => { T.box(w + 0.008, 0.005, d + 0.008, 0xb8b2a6); T.box(w, h, d, col); T.box(w + 0.012, 0.006, d + 0.012, 0x6a747e, { y: h }); T.box(0.018, 0.028, 0.003, BLEU, { x: -w * 0.2, y: 0.004, z: d / 2 + 0.001 }); T.box(0.02, 0.01, 0.003, VERRE, { x: w * 0.22, y: 0.022, z: d / 2 + 0.001 }, 'winWarm'); };
/** Une tête de puits : sa dalle, sa vanne, sa pompe. */
const puits = (v, nom, x, z, col = AZUR) => v.lieu(nom, (T) => { T.cyl(0.042, 0.044, 0.007, 20, BETON); T.cyl(0.012, 0.012, 0.036, 12, col, { y: 0.007 }); T.cyl(0.018, 0.018, 0.005, 12, FER, { y: 0.02 }); T.box(0.016, 0.018, 0.016, 0x35567a, { y: 0.043 }); T.torus(0.009, 0.0018, 5, 12, ROUGE, { x: 0.02, y: 0.034, rx: PI / 2 }); }, x, z, 0, 1, 0.046);
/** Le derrick d'un forage profond. */
const derrick = (T, h) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) T.rod(a * 0.034, 0, b * 0.034, a * 0.007, h, b * 0.007, 0.0032, 0.002, ROUGE); for (let i = 1; i < 6; i++) { const y = h * i / 6, r = 0.034 - 0.027 * i / 6; for (const s of [-1, 1]) { T.box(r * 2, 0.0028, 0.0028, BLANC, { y, z: s * r }); T.box(0.0028, 0.0028, r * 2, BLANC, { x: s * r, y }); } } T.box(0.022, 0.012, 0.022, JAUNE, { y: h }); T.cyl(0.0035, 0.0035, h * 0.8, 6, GRIS, { y: 0 }); T.box(0.09, 0.006, 0.09, FER); };
/** Un moteur et ses ailettes : pompe, groupe. */
const pompe = (T, x, z, col = AZUR) => { T.box(0.05, 0.005, 0.024, BETON, { x, z }); T.rod(x - 0.02, 0.015, z, x + 0.008, 0.015, z, 0.0095, 0.0095, col, { seg: 12 }); T.cyl(0.012, 0.012, 0.012, 14, GRIS, { x: x + 0.016, y: 0.008, z }); T.cyl(0.005, 0.005, 0.02, 8, GRIS, { x: x + 0.016, y: 0.016, z }); };
const quai = (T, w, d) => { for (let i = 0; i < w / 0.05; i++) T.box(0.003, 0.001, d, 0xf0ece4, { x: -w / 2 + 0.025 + i * 0.05, y: 0.0042 }); };
const arbres = (v, n) => v.remplir(() => null, {}, { arbres: n });

// ── Les spécialités : une annexe de 0,17 × 0,13
const socle = (T, col = ENROBE) => T.box(0.168, 0.004, 0.128, col);
export const ANNEXES = {
  filtres: ['Dépoussiéreurs et désulfuration', (T) => { socle(T); for (const x of [-0.045, 0.02]) { T.box(0.05, 0.09, 0.06, 0xc8ced4, { x, y: 0.03 }); for (const s of [-1, 1]) for (const z of [-0.022, 0.022]) T.box(0.005, 0.03, 0.005, FER, { x: x + s * 0.02, z }); T.box(0.054, 0.006, 0.064, VERT, { x, y: 0.12 }); } T.cyl(0.018, 0.02, 0.13, 16, BLANC, { x: 0.064 }); T.cyl(0.0185, 0.0195, 0.014, 16, VERT, { x: 0.064, y: 0.1 }); T.rod(-0.02, 0.1, 0, 0.064, 0.1, 0, 0.009, 0.009, GRIS); }],
  lownox: ['Brûleurs bas NOx', (T) => { socle(T); hall(T, 0.1, 0.05, 0.07, { bande: VERT, lanterneaux: 1 }); for (const z of [-0.03, 0.03]) cuve(T, 0.066, z, 0.014, 0.056, { bande: VERT }); T.rod(-0.05, 0.062, 0, -0.05, 0.1, 0, 0.007, 0.007, GRIS); }],
  desodo: ['Couverture et désodorisation', (T) => { socle(T); for (const x of [-0.05, 0]) { T.cyl(0.022, 0.022, 0.06, 20, 0xe2ede4, { x }); T.cyl(0.0228, 0.0228, 0.01, 20, VERT, { x, y: 0.042 }); T.cyl(0.008, 0.008, 0.03, 10, GRIS, { x, y: 0.06 }); } T.box(0.05, 0.035, 0.05, BLANC, { x: 0.052 }); T.cyl(0.016, 0.016, 0.006, 14, FER, { x: 0.052, y: 0.035 }); T.rod(-0.05, 0.088, 0, 0, 0.088, 0, 0.006, 0.006, VERT); }],
  sechage: ['Déshydratation des boues', (T) => { socle(T); T.box(0.12, 0.05, 0.08, 0xd8eef4, { x: -0.014 }, 'glass'); T.gable(0.124, 0.024, 0.086, 0xd8eef4, { x: -0.014, y: 0.05 }, 'glass'); for (const x of [-0.07, -0.014, 0.042]) { T.box(0.003, 0.05, 0.082, BLANC, { x }); } for (const z of [-0.02, 0.02]) andain(T, -0.014, z, 0.1, 0.013, 0x5e4a35, 0x7c6244); camion(T, 0.066, 0, 0, ORANGE); }],
  casiers: ['Casiers étanches et lixiviats', (T) => { socle(T, 0x3a3f46); for (const x of [-0.045, 0.012]) { T.box(0.05, 0.008, 0.1, 0x23272d, { x }); T.box(0.04, 0.001, 0.09, 0x6a5a34, { x, y: 0.008 }); } cuve(T, 0.06, -0.03, 0.019, 0.045, { bande: ORANGE }); T.box(0.03, 0.026, 0.032, BLANC, { x: 0.06, z: 0.03 }); }],
  biogaz: ['Captage du biogaz', (T) => { socle(T); T.ball(0.042, 0xeef2ec, { x: -0.03, y: 0.018, sy: 0.9 }); T.cyl(0.043, 0.044, 0.018, 24, SARCELLE, { x: -0.03 }); T.cyl(0.006, 0.008, 0.1, 10, GRIS, { x: 0.05, z: -0.03 }); T.cone(0.007, 0.022, 8, 0xff8a3a, { x: 0.05, y: 0.1, z: -0.03 }, 'neonGold'); T.box(0.04, 0.03, 0.03, SARCELLE, { x: 0.05, z: 0.03 }); T.rod(0.01, 0.012, 0, 0.05, 0.012, -0.03, 0.005, 0.005, JAUNE); }],
  fumees: ['Traitement des fumées', (T) => { socle(T); T.box(0.07, 0.1, 0.06, 0xdfe5ea, { x: -0.035, y: 0.02 }); for (let i = 0; i < 3; i++) T.cone(0.012, 0.024, 4, GRIS, { x: -0.056 + i * 0.021, y: -0.002, rx: PI, ry: 0.78 }); T.box(0.074, 0.008, 0.064, SARCELLE, { x: -0.035, y: 0.12 }); cuve(T, 0.045, -0.025, 0.021, 0.08, { bande: SARCELLE }); cuve(T, 0.045, 0.03, 0.017, 0.055, { bande: SARCELLE }); }],
  secours: ['Groupe électrogène de secours', (T) => { socle(T); T.box(0.1, 0.045, 0.045, ORANGE, { x: -0.024, y: 0.004, z: -0.02 }); for (let i = 0; i < 5; i++) T.box(0.011, 0.024, 0.0465, 0x8a5420, { x: -0.06 + i * 0.018, y: 0.012, z: -0.02 }); T.cyl(0.005, 0.005, 0.035, 8, FER, { x: 0.01, y: 0.049, z: -0.02 }); T.rod(-0.05, 0.018, 0.035, 0.005, 0.018, 0.035, 0.014, 0.014, BLANC, { seg: 14 }); for (const x of [-0.04, -0.006]) T.box(0.006, 0.012, 0.022, FER, { x, z: 0.035 }); T.box(0.034, 0.036, 0.03, BLANC, { x: 0.06, z: 0.015 }); T.box(0.035, 0.006, 0.031, JAUNE, { x: 0.06, y: 0.026, z: 0.015 }); }],
  ferme: ['Bâtiment fermé et air traité', (T) => { socle(T); T.box(0.15, 0.05, 0.1, VERT); T.gable(0.156, 0.022, 0.108, 0xdfe5ea, { y: 0.05 }); for (const x of [-0.04, 0.02]) T.box(0.034, 0.034, 0.003, BLANC, { x, z: 0.051 }); T.cyl(0.009, 0.01, 0.07, 12, GRIS, { x: 0.06, y: 0.03, z: -0.03 }); }],
  batteries: ['Batteries sur place', (T) => { socle(T); for (const z of [-0.04, 0, 0.04]) conteneur(T, -0.02, z, { l: 0.1 }); T.box(0.026, 0.03, 0.04, GRIS, { x: 0.062 }); for (const s of [-1, 1]) T.cyl(0.0028, 0.0036, 0.014, 6, 0xb86a4a, { x: 0.062, y: 0.03, z: s * 0.012 }); }],
  atelier: ['Atelier de maintenance', (T) => { socle(T); hall(T, 0.12, 0.05, 0.07, { bande: ORANGE, lanterneaux: 2 }); camion(T, -0.03, 0.046, PI / 2, ORANGE); for (let i = 0; i < 3; i++) T.rod(0.045, 0.006 + i * 0.006, 0.048, 0.078, 0.006 + i * 0.006, 0.048, 0.003, 0.003, GRIS); }],
  panneaux: ['Panneaux solaires', (T) => { socle(T, 0x9cbc62); for (const z of [-0.04, 0, 0.04]) for (const x of [-0.042, 0.042]) { for (const s of [-0.025, 0.025]) T.cyl(0.0018, 0.0022, 0.016, 5, FER, { x: x + s, z }); T.box(0.076, 0.003, 0.034, 0xc4ccd4, { x, y: 0.0185, z, rx: 0.5 }, 'metal'); T.box(0.073, 0.003, 0.032, BLEU, { x, y: 0.0195, z, rx: 0.5 }, 'metal'); } }],
};
const A = [[-0.33, 0.43, -PI / 6], [0.33, 0.43, PI / 6]]; // (le bord sud de la case, à gauche et à droite : ce que laissent libre les dessins d'ici)
/** Les deux places des annexes [x, z, ry], pour les quartiers dessinés ailleurs. */
export const PLACES = { solaire: [[-0.33, 0.43, -PI / 6], [-0.52, 0.02, PI / 2]], eolien: [[-0.33, 0.43, -PI / 6], [0.03, 0.5, 0]], thermique: [[0.36, -0.41, -PI / 6], [-0.27, -0.46, PI / 6]], nucleaire: [[0.34, 0.45, PI / 6], [-0.18, 0.52, -PI / 6]], fusion: [[0.25, 0.48, PI / 6], [-0.25, 0.48, -PI / 6]], barrage: [[0.22, 0.53, 0], [0.22, -0.53, 0]] };
/** Pose les annexes d'un quartier (villes_plan.js, opts.annexes), avant le reste. */
export const annexes = (id, specs) => (v) => specs.slice(0, 2).forEach((s, i) => { const [x, z, ry] = (PLACES[id] || A)[i]; if (id === 'offshore') for (const a of [-0.07, 0.07]) for (const b of [-0.05, 0.05]) v.T(x, z, ry, 1, MERE).cyl(0.005, 0.005, Y - MERE, 8, JAUNE, { x: a, z: b }); if (ANNEXES[s]) v.lieu('Annexe ' + s, ANNEXES[s][1], x, z, ry, 1, 0.168, 0.128); });

// ── Les quartiers
const DESSINS = {
  /** L'usine au fil de l'eau : la rivière, son seuil et ses vannes, l'usine de brique sur la rive. */
  fil(v, n, X, { cotes: [a, b] = [3, 0] } = {}) {
    const q = (k, r) => [Math.cos(k * PI / 3) * r, Math.sin(k * PI / 3) * r], w = 0.15 + n * 0.02; v.eau([a, q(a, 0.3), [0, 0], q(b, 0.3), b], [w, w, w, w * 0.9, w * 0.9]);
    const dx = q(b, 1)[0] - q(a, 1)[0], dz = q(b, 1)[1] - q(a, 1)[1], ry = Math.atan2(dx, dz), T = v.T(0, 0, ry), L = w + 0.05; // (+z : l'aval)
    T.box(L, 0.05, 0.03, BETON); T.box(L + 0.02, 0.006, 0.05, 0x7c7873, { y: 0.072 }); for (const s of [-1, 1]) T.box(L + 0.02, 0.012, 0.003, BLANC, { y: 0.078, z: s * 0.024 });
    for (let i = 0; i <= n + 1; i++) { const x = (i / (n + 1) - 0.5) * L; T.box(0.014, 0.074, 0.06, 0xe9e5da, { x }); if (i > n) continue; T.box(L / (n + 1) - 0.018, 0.026, 0.004, AZUR, { x: x + L / (n + 1) / 2, y: 0.03, z: -0.018 }); for (let k = 0; k < 4; k++) T.ball(0.011, 0xf4fafc, { x: x + L / (n + 1) * (0.2 + k * 0.2), y: 0.022, z: 0.034 + (k % 2) * 0.012, detail: 1 }); }
    const c = Math.cos(ry), s = Math.sin(ry), a0 = ((a - b) % 6 + 6) % 6, cote = a0 > 3 ? -1 : 1, P = (x, z) => [x * c + z * s, -x * s + z * c], l = 0.1 + n * 0.055; // (l'usine du côté extérieur du coude : la place est plus large)
    { const [x, z] = P(cote * (w / 2 + 0.1), 0.03); v.lieu('Usine', (U) => { U.box(0.1, 0.085, l, n > 2 ? BLANC : BRIQUE); U.gable(l + 0.014, 0.04, 0.112, n > 2 ? 0x2f78c8 : TUILE, { y: 0.085, ry: PI / 2 }); for (let i = 0; i < n + 1; i++) for (const k of [-1, 1]) U.box(0.003, 0.045, 0.026, VERRE, { x: k * 0.0505, y: 0.022, z: ((i + 0.5) / (n + 1) - 0.5) * l }, 'winWarm'); }, x, z, ry, 1, 0.112, l + 0.014); }
    { const [x, z] = P(-cote * (w / 2 + 0.13), -0.08); v.lieu('Logis', (U) => maison(U, 0.1, 0.05, 0.07), x, z, ry, 1, 0.11, 0.08); } { const [x, z] = P(cote * (w / 2 + 0.24), -0.06); if (n > 1) poste(v, X, x, z, ry + PI / 2); }
    arbres(v, 60);
  },
  /** La turbine à combustion : une, deux puis trois turbines, leurs grandes prises d'air, leurs cheminées courtes, les cuves de fioul. */
  tac(v, n, X) {
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.24 - 0.06; v.lieu('Turbine ' + i, (T) => { T.box(0.19, 0.006, 0.4, 0xb8b2a6); T.box(0.1, 0.1, 0.07, 0xdfe5ea, { y: 0.07, z: -0.15 }); for (let k = 0; k < 5; k++) T.box(0.102, 0.004, 0.072, 0x8a949e, { y: 0.08 + k * 0.018, z: -0.15 }); for (const s of [-1, 1]) T.box(0.008, 0.07, 0.06, FER, { x: s * 0.042, z: -0.15 }); T.box(0.09, 0.06, 0.15, BLANC, { y: 0.006, z: -0.03 }); T.box(0.092, 0.012, 0.152, ROUGE, { y: 0.045, z: -0.03 }); T.box(0.07, 0.05, 0.05, GRIS, { y: 0.006, z: 0.075 }); T.cyl(0.032, 0.036, 0.2, 20, 0xe2e6ea, { y: 0.006, z: 0.145 }); T.cyl(0.034, 0.034, 0.012, 20, ROUGE, { y: 0.17, z: 0.145 }); T.box(0.05, 0.03, 0.03, 0x8a98a4, { x: 0.07, y: 0.006, z: 0.02 }); }, x, -0.12, 0, 1, 0.2, 0.41); v.fumee(x, Y + 0.22, 0.025, 'smoke', 0.07); }
    v.lieu('Fioul', (T) => { T.box(0.11, 0.01, 0.11 * n + 0.02, BETON); for (let i = 0; i < n; i++) cuve(T, 0, (i - (n - 1) / 2) * 0.11, 0.045, 0.06, { bande: ROUGE, dome: 0.2 }); }, n > 2 ? 0.44 : 0.4, -0.06, 0, 1, 0.115, 0.11 * n + 0.02); poste(v, X, 0, 0.3, 0); v.lieu('Conduite', (T) => local(T, 0.11, 0.06, BLANC), -0.3, 0.24, 0, 1, 0.12, 0.07); foule(v, 4, -0.2, 0, 0.16, 0.2); arbres(v, 40);
  },
  /** Le cycle combiné : la salle des machines, les hautes chaudières de récupération et leurs cheminées, les aérocondenseurs, la station de gaz. */
  gaz(v, n, X) {
    v.lieu('Machines', (T) => hall(T, 0.16 + n * 0.11, 0.11, 0.15, { bande: ORANGE, lanterneaux: n + 1 }), -0.06, 0.1, 0, 1, 0.18 + n * 0.11, 0.17);
    for (let i = 0; i < n; i++) { const x = -0.06 + (i - (n - 1) / 2) * 0.13; v.lieu('Chaudière ' + i, (T) => { T.box(0.08, 0.16, 0.14, 0xdfe5ea); for (let k = 0; k < 4; k++) T.box(0.083, 0.004, 0.143, 0x8e9aa4, { y: 0.03 + k * 0.034 }); T.box(0.086, 0.007, 0.146, ORANGE, { y: 0.16 }); T.cyl(0.02, 0.023, 0.34, 18, BLANC, { z: -0.1 }); for (const k of [0.27, 0.3]) T.cyl(0.0212, 0.0216, 0.012, 18, ORANGE, { y: k, z: -0.1 }); }, x, -0.11, 0, 1, 0.09, 0.25); v.fumee(x, Y + 0.36, -0.21, 'steam', 0.12); }
    for (let i = 0; i < n; i++) v.lieu('Froid ' + i, (T) => { for (const a of [-1, 1]) for (const b of [-1, 0, 1]) T.box(0.006, 0.06, 0.006, FER, { x: a * 0.05, z: b * 0.05 }); T.box(0.12, 0.02, 0.12, GRIS, { y: 0.06 }); for (const a of [-0.03, 0.03]) { T.gable(0.118, 0.04, 0.056, 0xc8d2da, { y: 0.08, z: a }); } for (const a of [-0.03, 0.03]) for (const b of [-0.03, 0.03]) T.cyl(0.022, 0.022, 0.003, 14, 0x3a424a, { x: a, y: 0.057, z: b }); }, 0.44, -0.2 + i * 0.15, 0, 1, 0.13, 0.13);
    v.lieu('Gaz', (T) => { T.box(0.14, 0.004, 0.14, 0xc8c2b4); for (const z of [-0.035, 0, 0.035]) { T.rod(-0.06, 0.018, z, 0.06, 0.018, z, 0.006, 0.006, JAUNE); T.torus(0.009, 0.002, 5, 12, ROUGE, { y: 0.036, z, rx: PI / 2 }); T.cyl(0.0022, 0.0022, 0.018, 6, FER, { y: 0.018, z }); } cloture(T, 0.15, 0.15); }, -0.45, -0.14, 0, 1, 0.15, 0.15); poste(v, X, -0.02, 0.33, 0); foule(v, 6, -0.3, 0.2, 0.2, 0.25); arbres(v, 42);
  },
  /** La biomasse : les troncs empilés, le hangar à plaquettes, la chaudière de bois, le silo, la cheminée. */
  biomasse(v, n, X) {
    v.lieu('Chaufferie', (T) => { hall(T, 0.2, 0.09, 0.14, { bande: VERT, mur: 0xb98a5a, lanterneaux: 2 }); T.box(0.09, 0.17, 0.1, 0xdfe5ea, { x: 0.02, z: -0.1 }); T.box(0.094, 0.01, 0.104, VERT, { x: 0.02, y: 0.17, z: -0.1 }); }, -0.02, 0.02, 0, 1, 0.22, 0.31); v.lieu('Cheminée', (T) => cheminee(T, 0.3, 0.022), 0.17, -0.18, 0, 1, 0.045); v.fumee(0.17, Y + 0.33, -0.18, 'steam', 0.12);
    for (let i = 0; i < n; i++) v.lieu('Silo ' + i, (T) => { cuve(T, 0, 0, 0.042, 0.16, { bande: VERT, dome: 0.5 }); }, 0.24 + i * 0.1, 0.0, 0, 1, 0.046); tuyau(v, [[0.24, 0, 0.17], [0.06, -0.04, 0.17]], 0.009, GRIS, 0.17);
    for (let i = 0; i < n + 1; i++) v.lieu('Troncs ' + i, (T) => { for (let r = 0; r < 4; r++) for (let k = 0; k < 6 - r; k++) T.rod(-0.08, 0.0095 + r * 0.0165, (k - (5 - r) / 2) * 0.019, 0.08, 0.0095 + r * 0.0165, (k - (5 - r) / 2) * 0.019, 0.0095, 0.0095, (k + r) % 3 ? 0x9a6e44 : 0xb8885a, { seg: 7 }); }, -0.4, -0.24 + i * 0.14, 0, 1, 0.165, 0.118);
    v.lieu('Plaquettes', (T) => { tas(T, -0.03, 0, 0.065, 0.055, 0xc89a60, 0xb0844c); tas(T, 0.04, 0.02, 0.05, 0.04, 0xb0844c, 0xc89a60); T.box(0.024, 0.02, 0.04, JAUNE, { x: 0.1 }); T.box(0.02, 0.016, 0.018, 0x35404e, { x: 0.1, y: 0.02 }, 'winWarm'); }, -0.06, -0.4, 0, 1, 0.24, 0.14); poste(v, X, 0.28, 0.2, 0); arbres(v, 60);
  },
  /** Les petits réacteurs : des dômes bas à demi enterrés sous l'herbe, un de plus à chaque niveau, leur salle des machines commune. */
  smr(v, n, X) {
    for (let i = 0; i < n; i++) { const x = -0.06 + (i - (n - 1) / 2) * 0.23; v.lieu('Module ' + i, (T) => { T.lathe([[0.105, 0], [0.09, 0.02], [0.07, 0.03]], 30, 0x8fb552); T.cyl(0.066, 0.07, 0.07, 30, 0xece8de); T.cyl(0.068, 0.068, 0.008, 30, SARCELLE, { y: 0.058 }); T.lathe([[0.066, 0], [0.056, 0.024], [0.034, 0.038], [0, 0.044]], 30, 0xf4f1ea, { y: 0.07 }); T.cyl(0.009, 0.01, 0.01, 10, GRIS, { y: 0.113 }); }, x, -0.2, 0, 1, 0.108); tuyau(v, [[x, -0.1], [x, 0.0]], 0.01, 0xd8dee4); }
    v.lieu('Machines', (T) => hall(T, 0.2 + n * 0.1, 0.075, 0.12, { bande: SARCELLE, lanterneaux: n + 1 }), -0.06, 0.07, 0, 1, 0.22 + n * 0.1, 0.14);
    v.lieu('Froid', (T) => { for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * 0.1; T.box(0.09, 0.055, 0.09, 0xd8dee4, { z }); T.box(0.094, 0.005, 0.094, SARCELLE, { y: 0.055, z }); T.cyl(0.034, 0.03, 0.014, 18, GRIS, { y: 0.06, z }); T.cyl(0.029, 0.029, 0.001, 18, 0x3a424a, { y: 0.074, z }); } }, 0.43, 0.02, 0, 1, 0.1, 0.1 * n); v.fumee(0.43, Y + 0.1, 0.02, 'steam', 0.12);
    v.lieu('Accueil', (T) => { T.box(0.1, 0.045, 0.05, BLANC); T.box(0.102, 0.014, 0.052, VERRE, { y: 0.02 }, 'winWarm'); T.box(0.106, 0.004, 0.056, 0x7db04c, { y: 0.045 }); }, -0.42, 0.22, 0, 1, 0.11, 0.06); poste(v, X, 0, 0.3, 0); foule(v, 6, -0.4, -0.2, 0.25, 0.32); arbres(v, 60);
  },
  /** Les batteries : des allées de conteneurs, leurs onduleurs, le poste. */
  batterie(v, n, X) {
    const L = []; for (let z = -0.42; z < 0.3; z += 0.062) for (let x = -0.4; x < 0.42; x += 0.11) if (Math.max(Math.abs(x) + 0.05, (Math.abs(x) + 0.05) * 0.5 + (Math.abs(z) + 0.02) * 0.866) < 0.6 && !(x > 0.1 && z > 0.05) && Math.abs(x + 0.01) > 0.04) L.push([x, z]); v.sol([[-0.5, -0.42], [0.5, -0.42], [0.5, 0.28], [-0.5, 0.28]], 0xc4c0b8, { h: 0.002, garde: false });
    poste(v, X, 0.3, 0.17, 0); L.sort((p, q) => q[1] - p[1]).slice(0, Math.round(L.length * n / 3)).forEach(([x, z], i) => v.lieu('Batterie ' + i, (T) => conteneur(T, 0, 0, { bande: i % 6 === 5 ? ORANGE : VERT }), x, z, 0, 1, 0.094, 0.037)); v.lieu('Local', (T) => local(T, 0.09, 0.05, BLANC), 0, 0.38, 0, 1, 0.1, 0.06); arbres(v, 50);
  },
  /** Le poste électrique : des travées de transformateurs et leurs portiques, un pylône au bout ; le bâtiment de commande. */
  poste(v, n, X) {
    v.sol(rect(0, -0.1, 0.92, 0.6), 0xbdb9b0, { h: 0.002, garde: false }); const P = [[0, -0.1], [-0.28, -0.1], [0.28, -0.1]]; for (const [x, z] of n === 1 ? P.slice(0, 1) : n === 2 ? [[-0.15, -0.1], [0.15, -0.1]] : P) v.lieu('Travée ' + x, () => X.substationYard(v.b, x, z, 0.27, 0.24, Y, 0), x, z, 0, 1, 0.28, 0.26);
    for (let i = 0; i < n + 1; i++) { const x = (i - n / 2) * 0.24; v.lieu('Pylône ' + i, () => reduire(v.b, x, -0.36, 0.5, () => X.pylon(v.b, x, -0.36, 0.5, 0, Y)), x, -0.36, 0, 1, 0.06); }
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.2; v.lieu('Transformateur ' + i, (T) => { T.box(0.1, 0.006, 0.07, BETON); T.box(0.06, 0.05, 0.042, 0x8a98a4, { y: 0.006 }); for (const s of [-1, 1]) T.box(0.005, 0.04, 0.05, 0x76848f, { x: s * 0.036, y: 0.01, z: 0 }); for (const s of [-0.018, 0, 0.018]) { T.cyl(0.004, 0.006, 0.026, 8, 0xb86a4a, { x: s, y: 0.056 }); } T.rod(-0.02, 0.07, -0.026, 0.02, 0.07, -0.026, 0.007, 0.007, GRIS); }, x, 0.11, 0, 1, 0.105, 0.075); }
    v.lieu('Commande', (T) => local(T, 0.13, 0.06, BLANC, 0.045), 0, 0.3, 0, 1, 0.14, 0.07); arbres(v, 44);
  },
  /** L'interconnexion : la halle des convertisseurs, ses grands pylônes, les drapeaux des deux régions. */
  frontiere(v, n, X) {
    v.lieu('Halle', (T) => { hall(T, 0.24 + n * 0.06, 0.13, 0.17, { bande: 0x7a5ab0, lanterneaux: 3 }); }, 0, -0.02, 0, 1, 0.26 + n * 0.06, 0.19); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const x = s * 0.4, z = -0.24 + i * 0.16; v.lieu('Pylône ' + s + i, () => reduire(v.b, x, z, 0.62, () => X.pylon(v.b, x, z, 0.62, 0, Y)), x, z, 0, 1, 0.066); } poste(v, X, -0.14, -0.3, 0); poste(v, X, 0.14, -0.3, 0);
    v.lieu('Drapeaux', (T) => { for (const [x, c] of [[-0.05, 0x3b74b8], [0, JAUNE], [0.05, 0x7a5ab0]]) { T.cyl(0.0022, 0.003, 0.12, 6, BLANC, { x }); T.box(0.034, 0.02, 0.002, c, { x: x + 0.018, y: 0.098 }); } }, 0, 0.22, 0, 1, 0.17, 0.03); foule(v, 5, -0.12, 0.12, 0.26, 0.34); arbres(v, 50);
  },
  /** Le captage de source : la résurgence entre ses rochers, la margelle, la maisonnette de pierre et le ruisseau. */
  source(v, n) {
    v.sol(disque(-0.05, -0.12, 0.17, 22), 0xb9b4a6, { h: 0.004 }); v.sol(disque(-0.05, -0.12, 0.145, 22), EAU, { h: 0.007, mat: 'water', garde: false }); v.sol(disque(-0.05, -0.12, 0.146, 22), 0x2c6f8f, { h: 0.0055, garde: false }); const T = v.T(-0.05, -0.12, 0, 1, Y); for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2; if (a > 1.2 && a < 1.8) continue; T.ball(0.016 + (i % 3) * 0.008, [0xa8a293, 0x92897a, 0xbdb6a6][i % 3], { x: Math.cos(a) * 0.165, y: 0.008, z: Math.sin(a) * 0.165, sy: 0.8, detail: 0 }); }
    for (let i = 0; i < 6; i++) T.ball(0.05 - i * 0.004, i % 2 ? 0x9a9284 : 0xaca28e, { x: -0.1 + i * 0.045, y: 0.016 + (i % 3) * 0.02, z: -0.19 - (i % 2) * 0.03, detail: 0 }); for (let i = 0; i < 5; i++) T.ball(0.012, 0xf4fafc, { x: -0.02 + (i % 3) * 0.014, y: 0.012, z: -0.13 + i * 0.006, detail: 0 }); v.reserver(rect(-0.05, -0.33, 0.34, 0.14)); // (les rochers d'où elle jaillit)
    for (let i = 0; i < n; i++) v.lieu('Captage ' + i, (U) => { maison(U, 0.08, 0.045, 0.06, { mur: 0xcfc6b2, toit: 0x6a747e }); }, [0.24, -0.34, 0.26][i], [-0.06, 0.02, -0.28][i], 0, 1, 0.09, 0.07); tuyau(v, [[0.1, -0.06], [0.2, -0.06]]); if (n > 1) tuyau(v, [[-0.2, -0.04], [-0.3, 0.0]]); if (n > 2) tuyau(v, [[0.1, -0.2], [0.22, -0.27]]);
    if (n > 1) rond(v, 'Réserve', 0.02, 0.2, 0.05 + n * 0.008, { pont: false }); arbres(v, 90);
  },
  /** Le forage en nappe : des têtes de puits dans un pré clos, leur local, la conduite qui les relie. */
  forage(v, n) {
    const P = [[-0.24, -0.16], [0.1, -0.3], [0.36, -0.08], [-0.1, -0.42], [-0.42, 0.06]].slice(0, n * 2 - 1); v.lieu('Station', (T) => local(T, 0.1 + n * 0.02, 0.07), 0, 0.1, 0, 1, 0.12 + n * 0.02, 0.09); v.lieu('Enclos', (T) => cloture(T, 0.08, 0.06), 0.17, 0.12, 0, 1, 0.08, 0.06);
    P.forEach(([x, z], i) => { puits(v, 'Puits ' + i, x, z); const l = Math.hypot(x, z - 0.06), u = 0.05 / l, k = 1 - 0.03 / l; tuyau(v, [[x - x * u, z + (0.06 - z) * u], [x - x * k, z + (0.06 - z) * k]], 0.007); }); if (n > 1) v.lieu('Ballon', (T) => { for (let i = 0; i < n; i++) { T.rod(-0.04, 0.026, i * 0.045 - 0.03, 0.04, 0.026, i * 0.045 - 0.03, 0.018, 0.018, BLANC, { seg: 16 }); for (const s of [-0.025, 0.025]) T.box(0.006, 0.012, 0.03, FER, { x: s, z: i * 0.045 - 0.03 }); } }, 0.25, 0.25, 0, 1, 0.1, 0.045 * n + 0.01); arbres(v, 70);
  },
  /** Le forage profond : son derrick, les pompes, le bac à boue, la cuve. */
  forageP(v, n) {
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.26; v.lieu('Derrick ' + i, (T) => derrick(T, 0.3), x, -0.2, 0, 1, 0.1, 0.1); v.lieu('Pompes ' + i, (T) => { for (const k of [-1, 1]) pompe(T, k * 0.03, 0); }, x, -0.07, 0, 1, 0.12, 0.03); }
    v.lieu('Local', (T) => local(T, 0.14, 0.07), -0.05, 0.1, 0, 1, 0.15, 0.08); v.lieu('Cuve', (T) => { cuve(T, 0, 0, 0.05 + n * 0.006, 0.07); }, 0.17, 0.12, 0, 1, 0.056 + n * 0.006); tuyau(v, [[0, -0.05], [0, 0.05]]); long(v, 'Boues', -0.32, 0.04, 0.12, 0.09, { eau: 0x9a8a68 }); v.lieu('Tiges', (T) => { for (let i = 0; i < 6; i++) T.rod(-0.07, 0.006, i * 0.011 - 0.027, 0.07, 0.006, i * 0.011 - 0.027, 0.004, 0.004, GRIS); }, 0.36, -0.02, PI / 2, 1, 0.15, 0.07); arbres(v, 66);
  },
  /** La prise d'eau en rivière : son bassin d'arrivée, la grille et le dégrilleur, la salle des pompes. */
  prise(v, n) {
    v.sol(rect(0, -0.34, 0.5, 0.22), 0xcfc6b2, { h: 0.01 }); v.sol(rect(0, -0.34, 0.47, 0.19), 0x2c6f8f, { h: 0.011, garde: false }); v.sol(rect(0, -0.34, 0.47, 0.19), EAU, { h: 0.0125, mat: 'water', garde: false }); const T = v.T(0, -0.22, 0, 1, Y);
    for (let i = 0; i < n + 1; i++) { const x = (i - n / 2) * 0.13; v.lieu('Grille ' + i, (U) => { U.box(0.1, 0.05, 0.05, BETON); for (let k = 0; k < 7; k++) U.box(0.003, 0.044, 0.004, FER, { x: (k - 3) * 0.012, z: -0.026 }); U.box(0.11, 0.006, 0.06, GRIS, { y: 0.05 }); U.box(0.07, 0.03, 0.02, JAUNE, { y: 0.056 }); }, x, -0.2, 0, 1, 0.11, 0.05); tuyau(v, [[x, -0.17], [x, -0.05]], 0.012); } T.box(0.006, 0.07, 0.006, FER, { x: 0.25, z: -0.12 }); T.box(0.03, 0.02, 0.003, ROUGE, { x: 0.25, y: 0.07, z: -0.12 });
    v.lieu('Pompes', (U) => hall(U, 0.16 + n * 0.1, 0.07, 0.11, { bande: AZUR, lanterneaux: n + 1 }), 0, 0.02, 0, 1, 0.18 + n * 0.1, 0.13); tuyau(v, [[0.1, 0.09], [0.1, 0.2], [0.24, 0.2]], 0.013); v.lieu('Gardien', (U) => maison(U, 0.09, 0.045, 0.065), -0.16, 0.2, 0, 1, 0.1, 0.075); arbres(v, 60);
  },
  /** La potabilisation : les décanteurs ronds, le hall des filtres, les réactifs, la bâche d'eau claire sous l'herbe. */
  potab(v, n) {
    v.lieu('Filtres', (T) => { hall(T, 0.3, 0.07, 0.12, { bande: AZUR, lanterneaux: 4 }); }, 0, 0.0, 0, 1, 0.32, 0.14); for (let i = 0; i < n + 1; i++) rond(v, 'Décanteur ' + i, (i - n / 2) * 0.23, -0.22, 0.095, { eau: 0x58aecb }); long(v, 'Couloirs', 0.37, 0.02, 0.15, 0.2, { n: n + 1 });
    v.lieu('Réactifs', (T) => { for (let i = 0; i < n + 1; i++) cuve(T, (i - n / 2) * 0.045, 0, 0.018, 0.07 + (i % 2) * 0.02, { bande: [JAUNE, VERT, ORANGE, AZUR][i] }); }, -0.35, -0.02, 0, 1, 0.045 * n + 0.05, 0.045); v.lieu('Laboratoire', (T) => { T.box(0.14, 0.05, 0.06, BLANC); T.box(0.142, 0.016, 0.062, VERRE, { y: 0.022 }, 'winWarm'); T.box(0.148, 0.005, 0.068, AZUR, { y: 0.05 }); }, -0.24, 0.16, 0, 1, 0.15, 0.07);
    v.lieu('Eau claire', (T) => { T.box(0.2, 0.02, 0.1, 0x7db04c); T.box(0.21, 0.01, 0.11, BETON); for (const x of [-0.06, 0, 0.06]) T.cyl(0.007, 0.007, 0.014, 10, BLANC, { x, y: 0.02 }); }, 0.05, 0.19, 0, 1, 0.21, 0.11); if (n > 2) v.lieu('Membranes', (T) => hall(T, 0.14, 0.05, 0.08, { bande: SARCELLE, lanterneaux: 2 }), 0.0, -0.45, 0, 1, 0.16, 0.1); foule(v, 5, -0.3, -0.1, 0.21, 0.25); arbres(v, 46);
  },
  /** Le château d'eau : un, puis deux, puis trois, dans un square. */
  chateau(v, n) {
    const P = [[[0, -0.1, 0.5]], [[-0.17, -0.05, 0.5], [0.18, -0.2, 0.42]], [[-0.22, 0.0, 0.5], [0.04, -0.26, 0.6], [0.28, 0.0, 0.44]]][n - 1]; P.forEach(([x, z, h], i) => { v.T(x, z).cyl(0.13, 0.132, 0.003, 28, 0xe2dccc); v.lieu('Château ' + i, (T) => chateau(T, h, 0.095 + h * 0.03, { bande: [AZUR, SARCELLE, ROUGE][i] }), x, z, 0, 1, 0.1 + h * 0.03); });
    v.lieu('Local', (T) => local(T, 0.09, 0.06), 0.02, 0.2, 0, 1, 0.1, 0.07); foule(v, 7, -0.2, 0.2, 0.1, 0.14); arbres(v, 90);
  },
  /** Le réservoir : des cuves de béton à demi enterrées sous l'herbe, leur chambre de vannes. */
  reservoir(v, n) {
    const P = [[-0.02, -0.14, 0.2], [-0.33, 0.06, 0.13], [0.33, 0.06, 0.13], [0.34, -0.26, 0.1]].slice(0, [1, 3, 4][n - 1]); P.forEach(([x, z, r], i) => v.lieu('Réservoir ' + i, (T) => { T.lathe([[r, 0], [r * 0.9, 0.03], [r * 0.82, 0.045]], 34, 0x8fb552); T.cyl(r * 0.82, r * 0.82, 0.07, 34, 0xe2ddd0); T.cyl(r * 0.83, r * 0.83, 0.008, 34, AZUR, { y: 0.06 }); T.cyl(r * 0.77, r * 0.79, 0.006, 34, 0x7db04c, { y: 0.07 }); for (let k = 0; k < 5; k++) T.cyl(0.006, 0.006, 0.014, 8, BLANC, { x: Math.cos(k * 1.256) * r * 0.5, y: 0.075, z: Math.sin(k * 1.256) * r * 0.5 }); T.box(0.014, 0.07, 0.006, FER, { z: r * 0.83 }); }, x, z, 0, 1, r));
    v.lieu('Vannes', (T) => local(T, 0.12, 0.07, 0xcfc6b2), 0, 0.17, 0, 1, 0.13, 0.08); tuyau(v, [[0, 0.06], [0, 0.13]], 0.013); arbres(v, 80);
  },
  /** La station de pompage : la halle, ses pompes dehors et leur gros collecteur bleu, les ballons anti-bélier. */
  pompage(v, n) {
    v.lieu('Halle', (T) => { T.box(0.18 + n * 0.08, 0.075, 0.12, BRIQUE); T.gable(0.19 + n * 0.08, 0.045, 0.132, 0x6a747e, { y: 0.075 }); const k = n + 2; for (let i = 0; i < k; i++) T.box(0.026, 0.044, 0.122, VERRE, { x: ((i + 0.5) / k - 0.5) * (0.17 + n * 0.08), y: 0.02 }, 'winWarm'); T.box(0.19 + n * 0.08, 0.006, 0.126, CREME, { y: 0.07 }); }, 0, -0.22, 0, 1, 0.2 + n * 0.08, 0.135);
    const w = 0.12 + n * 0.1; for (let i = 0; i < n + 1; i++) { const x = (i / n - 0.5) * w; v.lieu('Pompe ' + i, (T) => pompe(T, 0, 0), x, -0.07, PI / 2, 1, 0.055, 0.03); } tuyau(v, [[-w / 2 - 0.05, 0.0], [w / 2 + 0.05, 0.0], [w / 2 + 0.05, 0.12]], 0.015); for (let i = 0; i < n; i++) v.lieu('Ballon ' + i, (T) => { cuve(T, 0, 0, 0.026, 0.1, { bande: AZUR, dome: 0.8 }); }, -0.14 + i * 0.1, 0.1, 0, 1, 0.03); v.lieu('Local', (T) => local(T), -0.02, 0.24, 0, 1, 0.09, 0.07); arbres(v, 70);
  },
  /** Le lagunage : des étangs en cascade, de l'eau brune à l'eau claire, leurs roseaux et leurs canards. */
  lagunage(v, n) {
    const C = [0x7f8a50, 0x5f9a7a, 0x4a9ab8], ovale = (x, z, a, b) => Array.from({ length: 24 }, (_, i) => { const t = i / 24 * PI * 2; return [x + Math.cos(t) * a * (1 + 0.1 * Math.sin(2 * t)), z + Math.sin(t) * b * (1 + 0.08 * Math.cos(3 * t))]; });
    const L = [[-0.3, -0.16, 0.22, 0.15], [0.05, -0.34, 0.2, 0.12], [0.34, -0.1, 0.17, 0.17]], M = [[-0.06, 0.04, 0.16, 0.1], [0.12, 0.25, 0.14, 0.08], [-0.34, 0.16, 0.13, 0.09]]; for (const [i, [x, z, a, b]] of [...L, ...M].slice(0, [3, 5, 6][n - 1]).entries()) { const k = i % 3; v.sol(ovale(x, z, a, b), 0xb7a980, { h: 0.005 }); v.sol(ovale(x, z, a - 0.014, b - 0.014), C[k], { h: 0.007, garde: false }); const T = v.T(x, z, 0, 1, Y + 0.006); for (let j = 0; j < 40; j++) { const t = v.rng() * 2.6 + i, h = v.rng.range(0.03, 0.055); T.cone(0.0028, h, 4, v.rng.pick([0x86a448, 0x9ab456, 0xb8ac60]), { x: Math.cos(t) * a * 0.88, z: Math.sin(t) * b * 0.86 }); } for (let j = 0; j < 3; j++) { const t = v.rng() * 6, u = v.rng() * 0.5; T.ball(0.007, k ? BLANC : 0x8a6a48, { x: Math.cos(t) * a * u, y: 0.004, z: Math.sin(t) * b * u, sz: 1.4, detail: 0 }); } }
    v.lieu('Cabane', (T) => maison(T, 0.06, 0.035, 0.05, { mur: 0xa8784a }), -0.02, 0.4, 0, 1, 0.07, 0.06); arbres(v, 70);
  },
  /** La station d'épuration : les clarificateurs et leurs ponts, les bassins d'aération, les digesteurs, le bâtiment de traitement. */
  step(v, n) {
    for (const [x, z] of [[-0.34, -0.14], [-0.12, -0.34], [-0.38, 0.12]].slice(0, n)) rond(v, 'Clarificateur ' + x, x, z, 0.115, { eau: 0x4f98a8 }); long(v, 'Aération', 0.02, -0.08, 0.17, 0.22, { eau: 0x6a8a68, n: 2 }); if (n > 1) long(v, 'Aération 2', 0.22, -0.08, 0.17, 0.22, { eau: 0x6a8a68, n: 2 });
    for (let i = 0; i < n; i++) v.lieu('Digesteur ' + i, (T) => { T.lathe([[0.05, 0], [0.066, 0.03], [0.068, 0.07], [0.05, 0.11], [0.02, 0.13], [0, 0.132]], 26, 0xe9e5da); T.cyl(0.0695, 0.0695, 0.007, 26, SARCELLE, { y: 0.05 }); T.cyl(0.01, 0.01, 0.014, 10, GRIS, { y: 0.13 }); }, 0.14 + i * 0.145, -0.31 + i * 0.05, 0, 1, 0.07);
    v.lieu('Traitement', (T) => hall(T, 0.24, 0.065, 0.1, { bande: SARCELLE, lanterneaux: 3 }), 0.02, 0.14, 0, 1, 0.26, 0.12); v.lieu('Dégrilleur', (T) => { T.box(0.1, 0.04, 0.07, BETON); for (let i = 0; i < 5; i++) T.box(0.003, 0.05, 0.02, FER, { x: (i - 2) * 0.014, y: 0.02, z: 0.02 }); T.box(0.05, 0.03, 0.03, ORANGE, { x: -0.02, y: 0.04, z: -0.02 }); }, 0.3, 0.15, 0, 1, 0.11, 0.08); v.lieu('Bureaux', (T) => { T.box(0.11, 0.05, 0.05, BLANC); T.box(0.112, 0.016, 0.052, VERRE, { y: 0.022 }, 'winWarm'); T.box(0.116, 0.005, 0.056, SARCELLE, { y: 0.05 }); }, 0, 0.3, 0, 1, 0.12, 0.06); arbres(v, 46);
  },
  /** Le dessalement : la halle des membranes, les rangées de tubes, le bassin d'eau de mer, les cuves d'eau douce. */
  dessal(v, n, X) {
    v.lieu('Membranes', (T) => hall(T, 0.2 + n * 0.08, 0.08, 0.15, { bande: 0x2f9ac0, lanterneaux: n + 2 }), -0.08, -0.02, 0, 1, 0.22 + n * 0.08, 0.17); long(v, 'Eau de mer', -0.1, -0.3, 0.36, 0.14, { n: 3 }); for (let i = 0; i < n + 1; i++) v.lieu('Tubes ' + i, (T) => { for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) T.rod(-0.07, 0.01 + r * 0.014, (k - 1) * 0.014, 0.07, 0.01 + r * 0.014, (k - 1) * 0.014, 0.0058, 0.0058, r % 2 ? 0xd8eef4 : BLANC, { seg: 8 }); for (const s of [-0.06, 0.06]) T.box(0.004, 0.05, 0.05, AZUR, { x: s }); }, 0.24, -0.38 + i * 0.075, 0, 1, 0.15, 0.055);
    for (let i = 0; i < n; i++) v.lieu('Eau douce ' + i, (T) => cuve(T, 0, 0, 0.055, 0.075, { bande: 0x2f9ac0 }), 0.42 - (i === 2 ? 0.12 : 0), 0.0 + (i === 1 ? 0.14 : i === 2 ? 0.1 : 0), 0, 1, 0.058); tuyau(v, [[-0.1, -0.22], [-0.1, -0.11]], 0.014); poste(v, X, -0.12, 0.2, 0); v.lieu('Bureaux', (T) => local(T, 0.11, 0.055, BLANC), 0.1, 0.24, 0, 1, 0.12, 0.065); arbres(v, 44);
  },
  /** Le dépôt des camions : leurs garages, la cour où ils se rangent, la station de lavage. */
  garage(v, n) {
    v.lieu('Garages', (T) => { const w = 0.2 + n * 0.1, k = n * 2 + 2; T.box(w, 0.06, 0.1, CREME); T.box(w + 0.01, 0.008, 0.11, VERT, { y: 0.06 }); for (let i = 0; i < k; i++) T.box(w / k - 0.012, 0.042, 0.003, i % 3 ? 0x6a8a6a : 0x35404e, { x: ((i + 0.5) / k - 0.5) * w, y: 0.003, z: 0.051 }); }, 0, -0.3, 0, 1, 0.21 + n * 0.1, 0.115);
    v.sol(rect(0, -0.06, 0.74, 0.3), ENROBE, { h: 0.003 }); const T = v.T(0, -0.06, 0, 1, Y + 0.003); quai(T, 0.7, 0.06); let k = 0; for (const z of [-0.09, 0.0, 0.09]) for (let i = 0; i < 13; i++) if (k < n * 11 && (i * 5 + z * 100 | 0) % 7) { camion(T, -0.325 + i * 0.05, z, 0, [VERT, VERT, ORANGE, JAUNE][k % 4]); k++; }
    v.lieu('Lavage', (U) => { for (const s of [-1, 1]) U.box(0.006, 0.05, 0.09, AZUR, { x: s * 0.03 }); U.box(0.07, 0.006, 0.095, AZUR, { y: 0.05 }); for (const s of [-1, 1]) U.cyl(0.008, 0.008, 0.04, 10, 0x5aa0d8, { x: s * 0.02 }); }, 0.26, 0.19, 0, 1, 0.075, 0.1); v.lieu('Vestiaires', (U) => maison(U, 0.13, 0.05, 0.07), -0.05, 0.2, 0, 1, 0.14, 0.08); foule(v, 6, -0.1, 0.1, 0.12, 0.14); arbres(v, 44);
  },
  /** Le quai de transfert : la rampe, la halle où les bennes vident dans les gros camions qui attendent dessous. */
  quai(v, n) {
    v.lieu('Halle', (T) => { const w = 0.24 + n * 0.09; T.box(w, 0.03, 0.17, BETON); T.box(w, 0.08, 0.16, 0xdfe5ea, { y: 0.03 }); T.gable(w + 0.012, 0.035, 0.176, VERT, { y: 0.11 }); for (let i = 0; i <= n; i++) { const x = ((i + 0.5) / (n + 1) - 0.5) * w; T.box(0.06, 0.05, 0.003, 0x35404e, { x, y: 0.032, z: 0.081 }); T.box(0.062, 0.006, 0.004, JAUNE, { x, y: 0.03, z: 0.083 }); } }, 0, -0.18, 0, 1, 0.26 + n * 0.09, 0.19);
    v.sol(rect(0, 0.03, 0.66, 0.2), ENROBE, { h: 0.003 }); const T = v.T(0, 0.03, 0, 1, Y + 0.003); for (let i = 0; i <= n; i++) { const x = ((i + 0.5) / (n + 1) - 0.5) * (0.24 + n * 0.09); T.box(0.03, 0.034, 0.085, [0x3b74b8, VERT, ORANGE, 0x8a5ab0][i], { x, y: 0.006, z: -0.02 }); T.box(0.027, 0.03, 0.022, BLANC, { x, y: 0.004, z: 0.04 }); T.box(0.0275, 0.01, 0.0225, 0x35404e, { x, y: 0.02, z: 0.041 }, 'winWarm'); } camion(T, 0.27, 0.04, 0.4); camion(T, -0.28, 0.02, 2.4);
    v.lieu('Pesée', (U) => { U.box(0.1, 0.006, 0.045, GRIS); U.box(0.03, 0.035, 0.028, BLANC, { x: 0.07 }); U.box(0.032, 0.01, 0.029, VERRE, { x: 0.07, y: 0.018 }, 'winWarm'); }, -0.05, 0.22, 0, 1, 0.18, 0.05); arbres(v, 56);
  },
  /** La décharge : les casiers en terrasses, recouverts d'herbe à mesure, l'engin et les mouettes. */
  decharge(v, n) {
    const B = [[-0.16, -0.14, 0.3, 0.2, 0], [0.24, -0.18, 0.24, 0.24, 1], [-0.02, 0.1, 0.34, 0.13, 2]].slice(0, n), C = [0x8a7a5c, 0x6f6450, 0xa89878, 0xc8c0b0, 0x5a7ab0, 0xb86a5a];
    B.forEach(([x, z, w, d], i) => v.lieu('Casier ' + i, (T) => { for (let k = 0; k < 4; k++) T.box(w * (1 - k * 0.17), 0.018, d * (1 - k * 0.17), k === 3 || i < n - 1 ? 0x8fb552 : 0x9a8a68, { y: k * 0.017 }); if (i < n - 1) { for (const s of [-1, 1]) T.cyl(0.004, 0.004, 0.03, 6, JAUNE, { x: s * w * 0.12, y: 0.07 }); return; } for (let k = 0; k < 110; k++) { const u = v.rng.range(-0.42, 0.42), t = v.rng.range(-0.42, 0.42), m = Math.max(Math.abs(u), Math.abs(t)) * 2, y = Math.min(3, Math.floor((1 - m) / 0.17)) * 0.017 + 0.018; T.box(0.008, 0.005, 0.01, v.rng.pick(C), { x: u * w, y, z: t * d, ry: v.rng() * 3 }); } T.box(0.032, 0.014, 0.022, JAUNE, { x: 0.02, y: 0.07 }); T.box(0.014, 0.014, 0.016, 0x35404e, { x: 0.016, y: 0.084 }, 'winWarm'); T.box(0.004, 0.014, 0.03, GRIS, { x: 0.04, y: 0.07 }); for (let k = 0; k < 9; k++) T.box(0.011, 0.0015, 0.003, BLANC, { x: v.rng.range(-0.12, 0.12), y: v.rng.range(0.12, 0.2), z: v.rng.range(-0.1, 0.1), ry: v.rng() * 6 }); }, x, z, 0, 1, w, d));
    v.lieu('Pesée', (T) => { local(T, 0.07, 0.045, BLANC, 0.034); T.box(0.05, 0.005, 0.08, GRIS, { x: 0.075 }); camion(T, 0.075, 0, PI); }, -0.04, 0.27, 0, 1, 0.2, 0.09); { const T = v.T(0, 0); for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2, r = 0.55; T.cyl(0.0016, 0.0016, 0.03, 4, FER, { x: Math.cos(a) * r, z: Math.sin(a) * r }); } } arbres(v, 60);
  },
  /** La déchèterie : le quai en hauteur où montent les voitures, les bennes de toutes les couleurs, la recyclerie. */
  decheterie(v, n) {
    const C = [[0x3b74b8, 0xc8955c], [VERT, 0x6fa040], [ORANGE, 0x8a949e], [0x8a5ab0, 0xd8d0bc], [ROUGE, 0x5a4a3a], [JAUNE, 0xe8e4da]], k = n * 2 + 2; v.lieu('Quai', (T) => { const w = 0.08 * k / 2 + 0.06; T.box(w, 0.026, 0.1, BETON); T.box(w - 0.01, 0.002, 0.09, ENROBE, { y: 0.026 }); for (let i = 0; i < k; i++) { const s = i % 2 ? 1 : -1, x = ((i >> 1) + 0.5 - k / 4) * 0.075; benne(T, x, s * 0.07, ...C[i % 6]); } for (const x of [-0.05, 0.03]) { T.box(0.03, 0.01, 0.015, x > 0 ? ROUGE : AZUR, { x, y: 0.03 }); T.box(0.016, 0.007, 0.0135, 0x35404e, { x, y: 0.04 }, 'winWarm'); } T.box(0.08, 0.005, 0.05, BETON, { x: w / 2 + 0.036, y: 0.011, rz: -0.33 }); }, -0.04, -0.14, 0, 1, 0.08 * k / 2 + 0.2, 0.17);
    v.lieu('Gardien', (T) => local(T, 0.07, 0.05, BLANC), 0.34, 0.06, 0, 1, 0.08, 0.06); if (n > 1) v.lieu('Recyclerie', (T) => { maison(T, 0.16, 0.06, 0.09, { mur: 0xe8b86a, toit: VERT }); T.box(0.06, 0.016, 0.003, BLANC, { y: 0.045, z: 0.048 }); }, -0.2, 0.13, 0, 1, 0.17, 0.1); if (n > 2) v.lieu('Verts', (T) => { tas(T, 0, 0, 0.05, 0.035, 0x6f8a3c, 0x8fa84a); tas(T, 0.07, 0.01, 0.04, 0.028, 0x8a6a42, 0x6f8a3c); }, 0.08, 0.13, 0, 1, 0.2, 0.1); foule(v, 7, -0.05, 0.2, 0.22, 0.27); arbres(v, 60);
  },
  /** Le compostage : les andains qui fument, le retourneur, le broyeur de branches. */
  compost(v, n) {
    v.sol(rect(-0.06, -0.12, 0.66, 0.42), 0xa8a296, { h: 0.003 }); const T = v.T(-0.06, -0.12, 0, 1, Y + 0.003); for (let i = 0; i < n * 2 + 1; i++) { andain(T, 0, -0.17 + i * 0.057, 0.5 + (i % 2) * 0.06, 0.02, i % 2 ? 0x5e4a35 : 0x6f5638, i % 2 ? 0x7c6244 : 0x86a04a); } for (const x of [-0.2, 0.1]) v.fumee(x, Y + 0.03, -0.18, 'steam', 0.05); { const z = -0.17 + 0.057; T.box(0.03, 0.034, 0.07, JAUNE, { x: 0.18, y: 0.012, z }); T.box(0.02, 0.014, 0.024, 0x35404e, { x: 0.18, y: 0.046, z }, 'winWarm'); }
    v.lieu('Broyeur', (U) => { tas(U, -0.05, 0, 0.045, 0.045, 0x6f8a3c, 0x8a6a42); U.box(0.05, 0.03, 0.03, ORANGE, { x: 0.03 }); U.box(0.05, 0.005, 0.014, FER, { x: 0.074, y: 0.034, rz: 0.5 }); }, 0.39, -0.02, PI / 2, 1, 0.2, 0.1); v.lieu('Local', (U) => maison(U, 0.1, 0.045, 0.065, { mur: 0xa8784a, toit: VERT }), 0.02, 0.21, 0, 1, 0.11, 0.075); if (n > 1) v.lieu('Sacs', (U) => { for (let i = 0; i < 12; i++) U.box(0.022, 0.011, 0.016, i % 3 ? 0x7db04c : CREME, { x: (i % 4 - 1.5) * 0.026, y: (i >> 2) * 0.011, z: 0 }); }, -0.18, 0.2, 0, 1, 0.11, 0.03); arbres(v, 60);
  },
  /** Le centre de tri : la grande halle, ses tapis, les balles de papier, de plastique et d'acier empilées dehors. */
  tri(v, n) {
    v.lieu('Halle', (T) => { hall(T, 0.26 + n * 0.07, 0.09, 0.2, { bande: JAUNE, lanterneaux: n + 2 }); }, -0.02, -0.14, 0, 1, 0.28 + n * 0.07, 0.22); v.b.rod(-0.1, Y + 0.01, 0.12, -0.02, Y + 0.07, -0.04, 0.01, 0.01, FER, { seg: 4 }); const C = [0xd8cdb4, 0x5a9ad0, 0xe07a8a, 0x9aa4ae, 0x7db04c, 0xf0f0ec];
    for (let i = 0; i < n + 1; i++) v.lieu('Balles ' + i, (T) => { for (let y = 0; y < 3; y++) for (let k = 0; k < 5 - y; k++) for (const z of [-0.011, 0.011]) T.box(0.022, 0.017, 0.02, C[(i * 2 + k % 2) % 6], { x: (k - (4 - y) / 2) * 0.0235, y: y * 0.0175, z }); }, -0.28 + i * 0.16, 0.13, 0, 1, 0.125, 0.045); v.lieu('Apport', (T) => { tas(T, 0, 0, 0.045, 0.03, 0xd8cdb4, 0x5a9ad0); camion(T, 0.075, 0.01, -PI / 2, JAUNE); }, 0.4, -0.02, PI / 2, 1, 0.2, 0.1); v.lieu('Accueil', (T) => { T.box(0.11, 0.05, 0.05, BLANC); T.box(0.112, 0.016, 0.052, VERRE, { y: 0.022 }, 'winWarm'); T.box(0.116, 0.005, 0.056, JAUNE, { y: 0.05 }); }, 0, 0.26, 0, 1, 0.12, 0.06); arbres(v, 50);
  },
  /** L'incinérateur : la fosse et sa halle, les fours, la grande cheminée ; une ligne de plus à chaque niveau. */
  incin(v, n, X) {
    v.lieu('Fosse', (T) => { T.box(0.26, 0.1, 0.1, 0xdfe5ea); T.box(0.264, 0.008, 0.104, VERT, { y: 0.1 }); for (let i = 0; i < 4; i++) T.box(0.044, 0.045, 0.003, 0x35404e, { x: -0.095 + i * 0.063, y: 0.003, z: 0.051 }); }, -0.06, 0.1, 0, 1, 0.27, 0.11); for (let i = 0; i < n; i++) { const x = -0.06 + (i - (n - 1) / 2) * 0.13; v.lieu('Four ' + i, (T) => { T.box(0.11, 0.19, 0.16, i % 2 ? 0xe8ecef : BLANC); T.box(0.05, 0.12, 0.162, VERRE, { y: 0.04 }, 'winWarm'); T.box(0.115, 0.01, 0.166, VERT, { y: 0.19 }); T.box(0.07, 0.06, 0.08, GRIS, { y: 0.0, z: -0.12 }); }, x, -0.05, 0, 1, 0.118, 0.17); v.reserver(rect(x, -0.18, 0.08, 0.1)); }
    v.lieu('Cheminée', (T) => cheminee(T, 0.42 + n * 0.03, 0.026), -0.06, -0.31, 0, 1, 0.05); v.fumee(-0.06, Y + 0.45 + n * 0.03, -0.31, 'steam', 0.14); { const T = v.T(-0.06, 0.2, 0, 1, Y); T.box(0.36, 0.003, 0.08, ENROBE); v.reserver(rect(-0.06, 0.2, 0.36, 0.08)); for (let i = 0; i < n + 1; i++) camion(T, -0.1 + i * 0.07, 0, PI); } v.lieu('Mâchefers', (T) => { tas(T, -0.03, 0, 0.045, 0.035, 0x6a6660, 0x7c7872); tas(T, 0.035, 0.01, 0.04, 0.028, 0x7c7872, 0x6a6660); }, -0.42, 0.02, PI / 2, 1, 0.16, 0.1); poste(v, X, 0.4, 0.1, PI / 2); v.lieu('Chaleur', (T) => { cuve(T, 0, 0, 0.04, 0.09, { bande: ROUGE }); }, 0.3, -0.16, 0, 1, 0.043); arbres(v, 50);
  },
  /** Les déchets dangereux : des fûts sous leur auvent, des cuves dans leur rétention, le four, tout dans sa clôture. */
  dangereux(v, n) {
    v.lieu('Traitement', (T) => hall(T, 0.22, 0.08, 0.12, { bande: ORANGE, lanterneaux: 2 }), -0.05, -0.02, 0, 1, 0.24, 0.14); v.lieu('Cheminée', (T) => cheminee(T, 0.26, 0.018), 0.13, -0.02, 0, 1, 0.036); v.fumee(0.13, Y + 0.29, -0.02, 'smoke', 0.06); for (let i = 0; i < n; i++) v.lieu('Fûts ' + i, (T) => { T.box(0.15, 0.006, 0.1, BETON); for (const a of [-1, 1]) for (const b of [-1, 1]) T.box(0.004, 0.06, 0.004, FER, { x: a * 0.07, z: b * 0.045 }); T.box(0.156, 0.005, 0.106, JAUNE, { y: 0.06, rx: 0.06 }); for (let k = 0; k < 28; k++) T.cyl(0.0072, 0.0072, 0.02, 10, [JAUNE, AZUR, ROUGE, FER][k % 4], { x: (k % 7 - 3) * 0.018, y: 0.006, z: (Math.floor(k / 7) - 1.5) * 0.018 }); }, -0.28 + i * 0.2, -0.22, 0, 1, 0.16, 0.11);
    v.lieu('Cuves', (T) => { const w = 0.07 * n + 0.03; T.box(w, 0.014, 0.08, 0xc4bcae); for (let i = 0; i < n; i++) cuve(T, (i - (n - 1) / 2) * 0.065, 0, 0.026, 0.07, { bande: ORANGE }); }, 0.3, 0.02 + (n > 2 ? 0.02 : 0), PI / 2, 1, 0.07 * n + 0.03, 0.085); v.lieu('Contrôle', (T) => local(T, 0.1, 0.055, BLANC), -0.06, 0.18, 0, 1, 0.11, 0.065); { const T = v.T(0, -0.1); cloture(T, 0.92, 0.5); } v.lieu('Panneau', (T) => { T.cyl(0.0018, 0.0018, 0.035, 5, FER); T.cone(0.014, 0.022, 3, JAUNE, { y: 0.034 }); }, 0.1, 0.24, 0, 1, 0.016); arbres(v, 46);
  },
  /** Le méthaniseur : ses dômes verts, le gazomètre, la fosse à fumier, le moteur. */
  metha(v, n) {
    for (const [i, [x, z]] of [[-0.2, -0.2], [0.08, -0.22], [0.32, -0.12], [-0.38, 0.03]].slice(0, n + 1).entries()) v.lieu('Digesteur ' + i, (T) => { const r = i === 3 ? 0.085 : 0.105; T.cyl(r, r, 0.05, 32, BETON); T.cyl(r + 0.001, r + 0.001, 0.012, 32, 0x3a6a3a, { y: 0.034 }); T.lathe([[r, 0], [r * 0.86, r * 0.3], [r * 0.5, r * 0.5], [0, r * 0.58]], 32, i % 2 ? 0x5a9a58 : 0x4a8a4c, { y: 0.05 }); T.box(0.016, 0.06, 0.02, GRIS, { x: r + 0.002 }); }, x, z, 0, 1, i === 3 ? 0.088 : 0.108);
    v.lieu('Fosse', (T) => { T.box(0.17, 0.024, 0.1, BETON); T.box(0.155, 0.004, 0.085, 0x6a5234, { y: 0.022 }); tas(T, -0.03, 0, 0.035, 0.05, 0x7a6038, 0x8a7044); camion(T, 0.11, 0.01, -PI / 2, ROUGE); }, -0.08, 0.04, 0, 1, 0.24, 0.11); v.lieu('Moteur', (T) => { conteneur(T, 0, 0, { col: 0x3a7a5a, bande: BLANC }); T.cyl(0.005, 0.005, 0.05, 8, GRIS, { x: 0.03, y: 0.036 }); T.ball(0.03, BLANC, { x: 0.09, y: 0.02 }); T.cyl(0.006, 0.006, 0.07, 8, GRIS, { x: -0.07 }); T.cone(0.006, 0.018, 8, 0xff8a3a, { x: -0.07, y: 0.07 }, 'neonGold'); }, 0.18, 0.1, 0, 1, 0.24, 0.07); v.lieu('Local', (T) => maison(T, 0.09, 0.045, 0.06, { mur: 0xa8784a, toit: VERT }), 0, 0.24, 0, 1, 0.1, 0.07); arbres(v, 60);
  },
};
const PRE = 0x9cbc62, COUR = 0xc4c0b8, SOLS = { fil: PRE, tac: COUR, gaz: COUR, biomasse: 0xb8b890, smr: 0xa4c078, batterie: PRE, poste: 0xb4bc8c, frontiere: PRE, source: HERBE, forage: HERBE, forageP: PRE, prise: PRE, potab: 0xb4c48c, chateau: HERBE, reservoir: HERBE, pompage: PRE, lagunage: HERBE, step: 0xb0c088, dessal: COUR, garage: COUR, quai: COUR, decharge: 0xa8a878, decheterie: PRE, compost: PRE, tri: COUR, incin: COUR, dangereux: COUR, metha: PRE };
/** En mer : les éoliennes sur leurs fondations jaunes (trois, cinq, sept), le poste en mer, le bateau de maintenance. */
const MER = {
  offshore(v, n) {
    for (const [x, z, h] of [[-0.3, -0.25, 0.5], [0.3, -0.3, 0.54], [0.02, 0.06, 0.56], [-0.42, 0.14, 0.46], [0.42, 0.1, 0.48], [0, -0.5, 0.48], [-0.05, 0.42, 0.46]].slice(0, n * 2 + 1)) { const T = v.T(x, z, 0, 1, MERE); T.cyl(0.02, 0.024, 0.1, 16, JAUNE); T.cyl(0.036, 0.036, 0.005, 16, FER, { y: 0.07 }); T.torus(0.03, 0.006, 5, 18, 0xf0f8fa, { y: 0.0285, rx: PI / 2 }); eolienne(v, x, z, h, 0.24, 0.5); }
    { const T = v.T(0.16, 0.22, 0.4, 1, MERE); for (const a of [-1, 1]) for (const b of [-1, 1]) T.cyl(0.006, 0.006, 0.09, 8, JAUNE, { x: a * 0.04, z: b * 0.03 }); T.box(0.1, 0.05, 0.08, BLANC, { y: 0.09 }); T.box(0.102, 0.012, 0.082, 0x3b74b8, { y: 0.122 }); T.box(0.03, 0.012, 0.03, GRIS, { x: -0.02, y: 0.14 }); T.rod(0.03, 0.14, 0, 0.08, 0.18, 0, 0.003, 0.002, ROUGE); }
    { const T = v.T(-0.18, 0.22, 2.1, 1, MERE); T.box(0.028, 0.02, 0.08, ORANGE, { y: 0.02 }); T.cone(0.02, 0.03, 4, ORANGE, { y: 0.02, z: 0.04, rx: PI / 2, ry: 0 }); T.box(0.022, 0.022, 0.022, BLANC, { y: 0.04, z: 0.012 }); T.box(0.0225, 0.008, 0.0225, 0x35404e, { y: 0.05, z: 0.013 }, 'winWarm'); }
  },
};
const MERE = -0.02; // (le pied des ouvrages, sous l'eau)

const NOMS = { fil: 'Usine au fil de l’eau', barrage: 'Barrage', tac: 'Turbine à combustion', gaz: 'Cycle combiné gaz', biomasse: 'Centrale biomasse', smr: 'Petits réacteurs modulaires', offshore: 'Éoliennes en mer', batterie: 'Batteries', poste: 'Poste électrique', frontiere: 'Interconnexion', source: 'Captage de source', forage: 'Forage en nappe', forageP: 'Forage profond', prise: 'Prise d’eau en rivière', potab: 'Usine de potabilisation', chateau: 'Château d’eau', reservoir: 'Réservoir', pompage: 'Station de pompage', lagunage: 'Lagunage', step: 'Station d’épuration', dessal: 'Usine de dessalement', garage: 'Dépôt de camions', quai: 'Quai de transfert', decharge: 'Décharge', decheterie: 'Déchèterie', compost: 'Compostage', tri: 'Centre de tri', incin: 'Incinérateur', dangereux: 'Déchets dangereux', metha: 'Méthaniseur' };
/** Tous les quartiers qui reçoivent des annexes. */
export const SERVICES = Object.keys(NOMS);
export const AVEC_ANNEXES = new Set([...SERVICES, ...Object.keys(PLACES)]);
for (const id of SERVICES) if (!CATALOG[`moderne_q_${id}`]) inscrire(id, NOMS[id], id === 'offshore' ? 'reserve' : 'energie'); // (le barrage y est déjà, tourné vers son fleuve)
Object.assign(CATALOG.moderne_q_offshore, { traverse: false, liens: false });
for (const id of AVEC_ANNEXES) { // (toutes les annexes sur tous : c'est le jeu qui dit lesquelles vont où)
  const base = `moderne_q_${id}`, L = SPECIALITES[id] = Object.assign(Object.keys(ANNEXES).map((s) => ({ base: id, id: s, nom: ANNEXES[s][0] })), { dessinSeul: true }), noter = (...S) => { const t = base + S.map((s) => '~' + s.id).join(''); CATALOG[t] = { ...CATALOG[base], name: [CATALOG[base].name, ...S.map((s) => s.nom)].join(' · '), specialites: S.map((s) => s.id) }; MODELS[t] = MODELS[base]; };
  L.forEach((s, i) => { noter(s); for (const u of L.slice(i + 1)) noter(s, u); });
}

/** Le dessin d'un quartier, agrandi et recentré jusqu'aux bords de la case et aux places des annexes (un forage seul y serait perdu) ; les arbres ensuite, à leur taille. */
const remplirCase = (dessin) => (v, n, X, o) => {
  const avant = v.pris.length, pieces = Object.fromEntries(Object.entries(v.b.buckets).map(([m, L]) => [m, L.length])), fumees = []; let fin = null;
  dessin(Object.assign(Object.create(v), { remplir: (...a) => { fin = a; }, fumee: (...a) => fumees.push(a) }), n, X, o);
  const P = v.pris.splice(avant), xs = P.flat().map((p) => p[0]), zs = P.flat().map((p) => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2, places = A.map(([x, z, ry]) => rect(x, z, 0.168, 0.128, ry));
  const en = (k, dz) => P.map((q) => q.map(([x, z]) => [(x - cx) * k, (z - cz) * k + dz])), tient = (Q) => Q.every((q) => q.every(([x, z]) => Math.max(Math.abs(x), Math.abs(x) / 2 + Math.abs(z) * 0.866) < 0.645) && !places.some((a) => touche(a, q)));
  let k = 1.8, dz = 0; for (; k > 1; k -= 0.05) { dz = [-0.16, -0.12, -0.08, -0.04, 0].find((d) => tient(en(k, d))); if (dz != null) break; }
  if (k <= 1) { k = 1; dz = cz; } const x0 = k === 1 ? 0 : cx;
  for (const [m, L] of Object.entries(v.b.buckets)) for (const g of L.slice(pieces[m] || 0)) g.translate(-x0, -Y, -cz).scale(k, k, k).translate(0, Y, dz);
  for (const q of P) v.pris.push(q.map(([x, z]) => [(x - x0) * k, (z - cz) * k + dz])); for (const [x, y, z, ...a] of fumees) v.fumee((x - x0) * k, Y + (y - Y) * k, (z - cz) * k + dz, ...a); if (fin) v.remplir(...fin);
};

/** Les constructeurs ; ils lisent opts.specialites (les annexes) et, pour fil, opts.cotes (par où passe la rivière). */
export function creerServices(cat) {
  const { fil, ...L } = DESSINS, out = faire(cat, { fil, ...Object.fromEntries(Object.entries(L).map(([id, f]) => [id, remplirCase(f)])) }, SOLS); faire(cat, MER, {}, out, { nu: true });
  for (let n = 1; n <= 3; n++) { out[`fil_n${n}`].riviere = true; cat.builders[`barrage_n${n}`].riviere = true; }
  return out;
}
