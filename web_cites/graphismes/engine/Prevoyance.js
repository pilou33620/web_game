// ─────────────────────────────────────────────────────────────
//  Prévoir et tenir bon : ce qu'on voit des réserves de l'entrepôt (palettes et fûts dans sa cour), les champs inondables (levée de terre, vannes côté fleuve) et leur eau brune, la tempête (sacs de sable, bateaux
//  tirés au sec, gerbes d'écume sur la côte), les paratonnerres et la ligne électrique que la foudre vient de couper (ses arcs bleus), l'usine qui veut partir (caisses, chariot, convoi de camions) et celle qui est partie (panneau, chaîne). set({ … }) : des indices de cases ; reserves : [[case, vivres
//  de 0 à 1, carburant de 0 à 1]…], 1 : un entrepôt de niveau 3 plein.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { geoDe } from './models.js';
import { axeVers } from './Avenues.js';
import { makeRng } from './noise.js';

/** La cour de l'entrepôt et la place des fûts [x, z, largeur, profondeur], dans le repère du quartier (src/modeles/entrepot.js les garde libres). */
export const COUR = [0.04, 0.335, 0.42, 0.11], FUTS = [-0.28, 0.335, 0.14, 0.11];
const PI = Math.PI, PI3 = PI / 3, O = new THREE.Object3D(), C = new THREE.Color(), NP = [12, 3, 3], NF = [6, 4, 2], CARTONS = [0xc87a4a, 0xe0b878, 0x6aa0c8, 0xd8a860, 0xf0e2c0, 0x8fb070], SABLE = 0xd8c08a, OMBRE = 0xc2a872, BOIS = 0xc89a64, FER = 0x4b535e, BLANC = 0xf4f6f8, JAUNE = 0xf2c23a;
const palette = () => geoDe(g => { g.box(0.03, 0.003, 0.027, BOIS); g.box(0.027, 0.017, 0.024, 0xffffff, { y: 0.003 }); for (const z of [-0.0121, 0.0121]) g.box(0.012, 0.007, 0.0006, 0xf4efe2, { y: 0.008, z }); g.box(0.0275, 0.0016, 0.0245, 0xe8e2d2, { y: 0.011 }); });
const fut = () => geoDe(g => { g.cyl(0.0088, 0.0088, 0.022, 12, 0xffffff); for (const y of [0.006, 0.0145]) g.cyl(0.0092, 0.0092, 0.0012, 12, 0xe0e0e0, { y }); g.cyl(0.0078, 0.0078, 0.0006, 12, 0xd8d8d8, { y: 0.022 }); });
const talus = (ferme) => geoDe(g => { // un côté de levée, le long de z, interrompu au milieu s'il y passe une rue : un talus d'herbe, sa crête de terre, ses piquets
  const r = makeRng('levee'); if (ferme) { for (let k = 0; k < 6; k++) g.ball(0.036 + r() * 0.006, k % 3 ? 0x8fb552 : 0x7fa548, { y: 0.008, z: (k - 2.5) * 0.044, sy: 0.95 }, 1); g.box(0.018, 0.004, 0.26, 0xc0a878, { y: 0.0405 }); } for (const s of [-1, 1]) { for (let k = 0; k < 9; k++) { const z = s * (0.13 + k * 0.044); g.ball(0.036 + r() * 0.006, k % 3 ? 0x8fb552 : 0x7fa548, { y: 0.008, z, sy: 0.95 }, 1); g.ball(0.012, k % 2 ? 0xa3c566 : 0x94b85a, { x: (r() - 0.5) * 0.04, y: 0.034, z }, 0); } g.box(0.018, 0.004, 0.36, 0xc0a878, { y: 0.0405, z: s * 0.306 }); for (const z of [0.12, 0.48]) g.box(0.008, 0.062, 0.008, 0x8a6a48, { z: s * z }); }
});
const vanne = () => geoDe(g => { // le côté du fleuve : un muret de pierre, trois vannes et leurs volants, l'échelle graduée
  g.box(0.05, 0.04, 0.98, 0xc9bfa8); g.box(0.058, 0.006, 0.99, 0xe9e0cc, { y: 0.04 }); for (const z of [-0.2, 0, 0.2]) { g.box(0.052, 0.034, 0.12, 0x5a7f86, { y: 0.008, z }); for (const s of [-1, 1]) g.box(0.03, 0.11, 0.014, 0xe9e0cc, { z: z + s * 0.066 }); g.box(0.034, 0.01, 0.15, FER, { y: 0.108, z }); g.box(0.014, 0.05, 0.1, 0x3f7f98, { y: 0.05, z }); for (let k = 0; k < 4; k++) g.box(0.016, 0.003, 0.1, 0x2f5f78, { y: 0.056 + k * 0.011, z }); g.cyl(0.003, 0.003, 0.03, 6, FER, { y: 0.112, z }); g.cyl(0.016, 0.016, 0.004, 14, 0xd8433a, { y: 0.14, z }); g.cyl(0.009, 0.009, 0.0046, 10, FER, { y: 0.1398, z }); }
  g.box(0.006, 0.13, 0.016, BLANC, { x: 0.03, z: 0.36 }); for (let k = 0; k < 6; k++) g.box(0.0066, 0.009, 0.0164, k % 2 ? 0x2f5f8a : 0xd8433a, { x: 0.03, y: 0.012 + k * 0.02, z: 0.36 });
});
const botte = () => geoDe(g => { g.cyl(0.017, 0.017, 0.026, 14, 0xe0bc5a, { rx: PI / 2, z: -0.013 }); for (const z of [-0.0134, 0.0128]) { g.cyl(0.011, 0.011, 0.001, 12, 0xc89a3e, { rx: PI / 2, z }); g.cyl(0.005, 0.005, 0.0014, 10, 0xe8cc7a, { rx: PI / 2, z: z - 0.0002 }); } });
const heron = () => geoDe(g => { for (const s of [-1, 1]) g.cyl(0.0008, 0.0008, 0.026, 4, 0x6a6a58, { x: s * 0.003 }); g.ball(0.0075, 0xe4e9ee, { y: 0.032, sz: 1.6 }, 1); g.seg([0, 0.034, 0.008], [0, 0.054, 0.013], 0.0018, 0xf4f6f8); g.ball(0.0032, 0xf4f6f8, { y: 0.055, z: 0.014 }, 0); g.cone(0.0013, 0.014, 5, 0xf0a83a, { y: 0.055, z: 0.017, rx: PI / 2 }); g.box(0.008, 0.002, 0.012, 0x7a8896, { y: 0.033, z: -0.008 }); });
const canot = () => geoDe(g => { g.box(0.026, 0.011, 0.07, 0xe8743a, { y: -0.002 }); g.box(0.0184, 0.011, 0.0184, 0xe8743a, { y: -0.002, z: 0.035, ry: PI / 4 }); g.box(0.018, 0.003, 0.06, 0x3a4048, { y: 0.0085 }); for (const [z, c] of [[-0.016, 0xf2c23a], [0.012, 0x3f7fc8]]) { g.box(0.009, 0.014, 0.007, c, { y: 0.01, z }); g.ball(0.0055, 0xf0c8a0, { y: 0.028, z }, 0); g.ball(0.0056, c, { y: 0.0305, z: z - 0.001, sy: 0.6 }, 0); } g.box(0.008, 0.014, 0.008, 0x2f3446, { y: 0.004, z: -0.04 }); });
const sacs = () => geoDe(g => { // un côté de sacs de sable, le long de z : trois rangs en quinconce, une bâche, des planches au milieu
  const r = makeRng('sacs'); for (let h = 0; h < 3; h++) for (let k = 0; k < 13 - h; k++) { const z = (k - (12 - h) / 2) * 0.064; if (Math.abs(z) < 0.075) continue; g.ball(0.019, (k + h) % 3 ? SABLE : OMBRE, { x: (r() - 0.5) * 0.008, y: 0.01 + h * 0.0165, z, sy: 0.56, sz: 1.75, ry: (r() - 0.5) * 0.3 }, 1); if (!h) g.ball(0.019, OMBRE, { x: 0.026, y: 0.01, z: z + 0.02, sy: 0.56, sz: 1.7 }, 1); }
  for (const s of [-1, 1]) g.box(0.012, 0.07, 0.01, FER, { z: s * 0.076 }); for (let k = 0; k < 4; k++) g.box(0.005, 0.0135, 0.15, k % 2 ? 0xd8a868 : BOIS, { y: 0.003 + k * 0.0145 });
});
const auSec = () => geoDe(g => { // un bateau de pêche tiré à terre sur son ber, bâché et amarré
  for (const z of [-0.045, 0.03]) { g.box(0.075, 0.006, 0.01, 0x8a6a48, { z }); for (const s of [-1, 1]) { g.box(0.007, 0.036, 0.008, 0x8a6a48, { x: s * 0.03, z }); g.seg([s * 0.036, 0.004, z], [s * 0.026, 0.03, z], 0.0025, 0x6a5038); } }
  g.box(0.01, 0.014, 0.15, 0x7a4a3a, { y: 0.01 }); g.box(0.03, 0.014, 0.142, 0xc8503c, { y: 0.02 }); g.box(0.05, 0.02, 0.15, BLANC, { y: 0.032 }); g.box(0.0354, 0.02, 0.0354, BLANC, { y: 0.032, z: 0.075, ry: PI / 4 }); g.box(0.052, 0.005, 0.152, 0x3f7fc8, { y: 0.044 }); g.box(0.0368, 0.005, 0.0368, 0x3f7fc8, { y: 0.044, z: 0.075, ry: PI / 4 });
  g.box(0.044, 0.012, 0.086, 0x4a8fc0, { y: 0.052, z: -0.03 }); g.cone(0.034, 0.022, 4, 0x5a9fd0, { y: 0.064, z: -0.03, ry: PI / 4 }); for (const z of [-0.055, -0.005]) g.box(0.046, 0.0136, 0.0025, 0xf4efe2, { y: 0.052, z }); g.box(0.03, 0.03, 0.032, 0xffffff, { y: 0.052, z: 0.036 }); g.box(0.031, 0.01, 0.033, 0x2f4f6a, { y: 0.066, z: 0.036 }); g.box(0.034, 0.004, 0.036, 0xc8503c, { y: 0.082, z: 0.036 }); g.cyl(0.0012, 0.0012, 0.05, 4, FER, { y: 0.086, z: 0.03 });
  for (const s of [-1, 1]) { g.seg([s * 0.024, 0.05, 0.05], [s * 0.066, 0.002, 0.075], 0.0012, 0xf4efe2); g.seg([s * 0.024, 0.05, -0.065], [s * 0.066, 0.002, -0.085], 0.0012, 0xf4efe2); }
});
const gerbe = () => geoDe(g => { const r = makeRng('gerbe'); for (let k = 0; k < 16; k++) { const a = r() * 6.283, h = r(), d = (1 - h) * 0.07 + 0.01; g.ball(0.026 * (1.15 - h), k % 4 ? 0xffffff : 0xd8ecf4, { x: Math.cos(a) * d * 0.6, y: h * 0.19, z: Math.sin(a) * d * 1.6 }, 0); } });
const poidsLourd = () => geoDe(g => { // un semi-remorque chargé des machines de l'usine, l'avant vers +z
  g.box(0.05, 0.036, 0.034, 0xd8433a, { y: 0.012, z: 0.076 }); g.box(0.046, 0.014, 0.028, BLANC, { y: 0.048, z: 0.074 }); g.box(0.0505, 0.013, 0.014, 0x2b3646, { y: 0.033, z: 0.0865 }); for (const s of [-1, 1]) g.box(0.01, 0.005, 0.002, 0xfff2c0, { x: s * 0.016, y: 0.016, z: 0.0935 }); g.box(0.034, 0.008, 0.18, 0x3a4048, { y: 0.01, z: -0.02 });
  g.box(0.052, 0.005, 0.15, 0x8a6a48, { y: 0.018, z: -0.032 }); g.box(0.042, 0.03, 0.034, BOIS, { y: 0.023, z: 0.02 }); for (const y of [0.029, 0.045]) g.box(0.043, 0.003, 0.035, 0x9a7244, { y, z: 0.02 }); g.box(0.036, 0.024, 0.03, 0x5f7f8a, { y: 0.023, z: -0.022 }); g.cyl(0.011, 0.011, 0.03, 12, 0x8fa0aa, { y: 0.047, z: -0.022 }); g.cyl(0.014, 0.014, 0.05, 14, 0xe0a23a, { y: 0.037, z: -0.1, rx: PI / 2 }); for (const s of [-1, 1]) g.box(0.003, 0.008, 0.148, 0xd8433a, { x: s * 0.0265, y: 0.021, z: -0.032 });
  for (const z of [0.006, -0.036, -0.078]) g.box(0.0545, 0.002, 0.003, JAUNE, { y: 0.054, z }); for (const s of [-1, 1]) for (const z of [0.07, 0.03, -0.062, -0.086]) g.cyl(0.0115, 0.0115, 0.01, 10, 0x22262c, { x: s * 0.024 + 0.005, y: 0.0115, z, rz: PI / 2 });
});
const demenager = () => geoDe(g => { // au coin de l'usine : les caisses, le chariot qui les charge, la grande flèche du départ
  for (const [x, z, y, w, c] of [[-0.05, 0.01, 0, 0.044, BOIS], [-0.052, 0.012, 0.036, 0.036, 0xd8b078], [-0.004, 0.026, 0, 0.036, 0xb8884e], [-0.03, -0.04, 0, 0.05, 0xc8965a]]) { const h = w * 0.8; g.box(w, h, w, c, { x, y, z, ry: x * 5 }); for (const k of [0.12, 0.8]) g.box(w * 1.03, h * 0.1, w * 1.03, 0x8a6a40, { x, y: y + h * k, z, ry: x * 5 }); }
  g.box(0.026, 0.018, 0.034, 0xf2a03a, { x: 0.052, y: 0.006, z: 0.006 }); g.box(0.022, 0.003, 0.024, FER, { x: 0.052, y: 0.048, z: 0.002 }); for (const s of [-1, 1]) { g.box(0.002, 0.026, 0.002, FER, { x: 0.052 + s * 0.01, y: 0.024, z: 0.012 }); g.box(0.002, 0.026, 0.002, FER, { x: 0.052 + s * 0.01, y: 0.024, z: -0.008 }); g.box(0.002, 0.05, 0.003, FER, { x: 0.052 + s * 0.008, y: 0.003, z: 0.026 }); g.box(0.003, 0.0016, 0.026, 0x9aa4ae, { x: 0.052 + s * 0.007, y: 0.02, z: 0.04 }); for (const z of [-0.006, 0.018]) g.cyl(0.007, 0.007, 0.006, 10, 0x22262c, { x: 0.052 + s * 0.012 + 0.003, y: 0.007, z, rz: PI / 2 }); }
  g.ball(0.0055, 0xf0c8a0, { x: 0.052, y: 0.041, z: 0 }, 0); g.box(0.01, 0.013, 0.007, 0x3f7fc8, { x: 0.052, y: 0.024, z: 0 }); g.box(0.022, 0.018, 0.018, 0xd8b078, { x: 0.052, y: 0.022, z: 0.042 });
  for (const s of [-1, 1]) g.cyl(0.0025, 0.0025, 0.12, 6, FER, { x: s * 0.035, z: -0.075 }); g.box(0.1, 0.05, 0.005, JAUNE, { y: 0.082, z: -0.075 }); g.box(0.106, 0.056, 0.003, 0x3a4048, { y: 0.079, z: -0.0755 }); for (const z of [-0.0722, -0.0792]) { g.box(0.046, 0.01, 0.001, 0x2f3446, { x: -0.012, y: 0.102, z }); g.cone(0.017, 0.028, 3, 0x2f3446, { x: 0.01, y: 0.107, z, rz: -PI / 2, sz: 0.04 }); }
});
const aLouer = () => geoDe(g => { // l'usine partie : un grand panneau, la clé du terrain, une chaîne et ses plots, des herbes folles
  for (const s of [-1, 1]) { g.box(0.007, 0.13, 0.007, 0x8a6a48, { x: s * 0.052 }); g.seg([s * 0.052, 0.1, 0], [s * 0.052, 0.002, -0.045], 0.003, 0x8a6a48); } g.box(0.136, 0.072, 0.006, BLANC, { y: 0.07 }); g.box(0.136, 0.016, 0.0068, 0xd8433a, { y: 0.126 }); g.box(0.142, 0.004, 0.009, 0x6a5038, { y: 0.142 });
  g.cyl(0.015, 0.015, 0.0022, 16, JAUNE, { x: -0.032, y: 0.096, z: 0.0028, rx: PI / 2 }); g.cyl(0.007, 0.007, 0.0026, 12, BLANC, { x: -0.032, y: 0.096, z: 0.0028, rx: PI / 2 }); g.box(0.054, 0.006, 0.002, JAUNE, { x: 0.008, y: 0.093, z: 0.004 }); for (const x of [0.02, 0.031]) g.box(0.005, 0.012, 0.002, JAUNE, { x, y: 0.083, z: 0.004 });
  for (const x of [-0.12, 0.12]) { g.cyl(0.006, 0.008, 0.034, 8, 0xd8433a, { x, z: 0.03 }); g.cyl(0.0065, 0.0065, 0.007, 8, BLANC, { x, y: 0.018, z: 0.03 }); } for (let k = 0; k < 8; k++) { const a = k / 8, b = (k + 1) / 8, y = (t) => 0.03 - Math.sin(t * PI) * 0.014; g.seg([-0.12 + a * 0.24, y(a), 0.03], [-0.12 + b * 0.24, y(b), 0.03], 0.0014, 0x7a838c); }
  const r = makeRng('friche'); for (let k = 0; k < 22; k++) g.cone(0.004, 0.018 + r() * 0.022, 4, [0x8fae4a, 0xb0b05a, 0x7a9a42][k % 3], { x: (r() - 0.5) * 0.24, z: (r() - 0.5) * 0.09, rz: (r() - 0.5) * 0.4 });
});
const HAUTEUR = 0.74; // (la pointe d'un paratonnerre)
const paratonnerre = () => geoDe(g => { // un mât d'acier haubané, sa tête de cuivre, le câble qui descend jusqu'à la terre, son regard et son panneau
  const CUIVRE = 0xc8793a, GRIS = 0xaab4bd; g.cyl(0.04, 0.046, 0.016, 8, 0xc9c4b8); g.box(0.034, 0.006, 0.034, 0x8a929c, { y: 0.016 }); for (const x of [-1, 1]) for (const z of [-1, 1]) g.cyl(0.0024, 0.0024, 0.006, 6, FER, { x: x * 0.012, y: 0.022, z: z * 0.012 });
  for (const [y, h, r] of [[0.02, 0.24, 0.0085], [0.26, 0.21, 0.0065], [0.47, 0.17, 0.0048]]) { g.cyl(r * 0.92, r, h, 8, GRIS, { y }); g.cyl(r * 1.35, r * 1.35, 0.01, 8, 0x7c868f, { y: y + h - 0.006 }); } for (const [y, h] of [[0.34, 0.03], [0.4, 0.03]]) g.cyl(0.0068, 0.0068, h, 8, y < 0.37 ? 0xd8433a : BLANC, { y });
  g.cyl(0.0036, 0.0036, 0.05, 6, CUIVRE, { y: 0.63 }); g.cyl(0.016, 0.012, 0.01, 12, CUIVRE, { y: 0.655 }); g.cyl(0.012, 0.016, 0.008, 12, 0xe0a060, { y: 0.665 }); g.cone(0.0044, HAUTEUR - 0.673, 8, 0xe8b070, { y: 0.673 }); for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4; g.seg([Math.cos(a) * 0.008, 0.67, Math.sin(a) * 0.008], [Math.cos(a) * 0.026, 0.7, Math.sin(a) * 0.026], 0.0013, CUIVRE); }
  for (let k = 0; k < 3; k++) { const a = k * 2.0944 + 0.5, c = Math.cos(a), s = Math.sin(a); g.seg([c * 0.006, 0.46, s * 0.006], [c * 0.13, 0.008, s * 0.13], 0.0011, 0x6f7a83); g.box(0.018, 0.014, 0.018, 0xc9c4b8, { x: c * 0.13, z: s * 0.13, ry: -a }); g.cyl(0.0022, 0.0022, 0.014, 6, FER, { x: c * 0.127, y: 0.012, z: s * 0.127 }); }
  g.seg([0.0085, 0.64, 0.004], [0.0105, 0.03, 0.005], 0.0014, CUIVRE); for (let k = 0; k < 7; k++) g.box(0.006, 0.0035, 0.005, 0x8a5a30, { x: 0.01, y: 0.06 + k * 0.08, z: 0.005 }); g.seg([0.0105, 0.03, 0.005], [0.03, 0.017, 0.012], 0.0014, CUIVRE); g.seg([0.03, 0.017, 0.012], [0.05, 0.004, 0.02], 0.0014, CUIVRE); g.box(0.026, 0.009, 0.022, 0x7f8a5a, { x: 0.058, z: 0.022 }); g.box(0.02, 0.0012, 0.016, 0xb8c070, { x: 0.058, y: 0.009, z: 0.022 });
  g.box(0.026, 0.026, 0.002, JAUNE, { y: 0.09, z: 0.0105 }); g.box(0.0285, 0.0285, 0.0014, FER, { y: 0.0888, z: 0.0098 }); g.box(0.004, 0.011, 0.0008, FER, { x: 0.002, y: 0.1025, z: 0.0117, rz: -0.35 }); g.box(0.004, 0.011, 0.0008, FER, { x: -0.001, y: 0.0935, z: 0.0117, rz: -0.35 }); g.box(0.008, 0.0026, 0.0008, FER, { y: 0.102, z: 0.0118 });
});
const eclat = () => geoDe(g => { const r = makeRng('arc'); let a = [0, 0, 0]; for (let k = 1; k < 7; k++) { const b = [(r() - 0.5) * 0.05, k * 0.026, (r() - 0.5) * 0.05]; g.seg(a, b, 0.0036 - k * 0.0003, 0xffffff, 3); if (k === 3) g.seg(b, [b[0] + 0.03, b[1] + 0.02, b[2] - 0.02], 0.002, 0xffffff, 3); a = b; } });
const levee = () => talus(true), leveeRue = () => talus(false);
const FAIRE = { palette, fut, levee, leveeRue, vanne, botte, heron, canot, sacs, auSec, gerbe, poidsLourd, demenager, aLouer, paratonnerre, eclat }, mer = (v) => !v || v.h < 0, CLES = ['reserves', 'inondables', 'noyes', 'sacs', 'rentres', 'tempete', 'departs', 'parties', 'paratonnerres', 'foudroyes'];

export class Prevoyance {
  constructor(engine) {
    this.e = engine; this.group = new THREE.Group(); this.group.name = 'prevoyance'; engine.scene.add(this.group); this.geos = {}; this.vu = '';
    this.matEau = new THREE.MeshStandardMaterial({ color: 0xc8a866, roughness: 0.16, metalness: 0, transparent: true, vertexColors: true, depthWrite: false, side: THREE.DoubleSide }); // (l'eau brune du fleuve ; l'alpha des sommets, comme dans Littoral.js)
  }
  lots(nom, L, teinte) { // L : [x, y, z, angle, échelle = 1]…
    if (!L.length) return null; const m = new THREE.InstancedMesh(this.geos[nom] ||= FAIRE[nom](), this.mat, L.length); m.frustumCulled = false; m.castShadow = m.receiveShadow = nom !== 'gerbe'; L.forEach(([x, y, z, a, s = 1], i) => { O.position.set(x, y, z); O.rotation.set(0, a, 0); O.scale.setScalar(s); O.updateMatrix(); m.setMatrixAt(i, O.matrix); if (teinte) m.setColorAt(i, C.setHex(teinte(i))); }); this.group.add(m); return m;
  }
  set(etat = {}) {
    this.etat = etat; this.rues = this.e.roads?.traces;
    const E = Object.fromEntries(CLES.map(k => [k, etat[k] || []])), vu = JSON.stringify(E); if (vu === this.vu) return; this.vu = vu; const G = this.e.grid; for (const o of [...this.group.children]) { this.group.remove(o); if (o.isInstancedMesh) o.dispose(); else o.geometry.dispose(); }
    this.eau = this.flots = this.ecume = this.convoi = this.arcs = null; this.pointes = new Map(); if (!G) return; const B = this.e.buildings, rng = makeRng('prevoyance'), K = (L) => L.map(i => G.cells[i]).filter(Boolean), angle = (c, k) => this.e.littoral.angle(c, k); this.mat = B.bodyMat.userData.plain || B.bodyMat;
    const cote = (c, k, d) => { const a = angle(c, k); return [c.x + Math.cos(a) * d, c.h + 0.02, c.z + Math.sin(a) * d, -a]; }, coin = (c, k, d) => { const a = k * PI3 + PI3 / 2; return [c.x + Math.cos(a) * d, c.h + 0.022, c.z + Math.sin(a) * d, PI / 2 - a]; };
    { // les réserves : la cour se remplit rang par rang
      const P = [], F = [], pose = (L, c, [x0, z0, w, d], [nx, nz], n, dy, y0) => { const r = c.building?.rot || 0, cs = Math.cos(r), sn = Math.sin(r); for (let i = 0; i < n; i++) { const k = i % (nx * nz), x = x0 + ((k % nx + 0.5) / nx - 0.5) * w * 0.94, z = z0 + ((((k / nx) | 0) + 0.5) / nz - 0.5) * d * 0.92; L.push([c.x + x * cs + z * sn, c.h + y0 + ((i / (nx * nz)) | 0) * dy, c.z - x * sn + z * cs, r + (rng() - 0.5) * 0.1]); } };
      for (const [i, v, f] of E.reserves) { const c = G.cells[i]; if (!c?.building) continue; pose(P, c, COUR, NP, Math.round(v * NP[0] * NP[1] * NP[2]), 0.0205, 0.0265); pose(F, c, FUTS, NF, Math.round(f * NF[0] * NF[1] * NF[2]), 0.0228, 0.0265); }
      this.lots('palette', P, i => CARTONS[(i * 7 + (i / 5 | 0)) % CARTONS.length]); this.lots('fut', F, i => (i % 5 === 3 ? 0x3f7fc8 : i % 7 === 2 ? 0x3f9a6a : 0xe8743a));
    }
    { // les champs inondables, et leur eau
      const L = [], R = [], V = []; for (const c of K(E.inondables)) c.n.forEach((v, k) => (v?.river ? V : v?.road ? R : v && v.h >= 0 ? L : []).push(cote(c, k, v?.river ? 0.835 : 0.815))); this.lots('levee', L); this.lots('leveeRue', R); this.lots('vanne', V);
      const N = K(E.noyes); if (N.length) {
        this.eau = new THREE.Mesh(this.e.littoral.nappe(N, new Set(N.flatMap(c => [c.i, ...c.n.flatMap(v => (v ? [v.i] : []))]))), this.matEau); this.eau.renderOrder = 3; this.group.add(this.eau); // (pleine jusqu'aux levées)
        const pose = (n, s, y) => N.flatMap(c => Array.from({ length: n }, () => { const a = rng() * 6.283, d = 0.2 + rng() * 0.42; return [c.x + Math.cos(a) * d, c.h + y, c.z + Math.sin(a) * d, rng() * 6.283, s]; })), b = pose(7, 1.25, 0.05), k = pose(1, 1.35, 0.055); this.lots('heron', pose(3, 1.3, 0.045)); this.flots = [[b, this.lots('botte', b), 1.25], [k, this.lots('canot', k), 1.35]];
      }
    }
    { // la tempête (un port n'a pas de sacs : son bassin touche la mer) : des sacs du côté de la mer (tout autour, loin d'elle), les bateaux au sec, l'écume
      const S = [], R = [], T = []; for (const c of K(E.sacs)) { const M = c.n.flatMap((v, k) => (mer(v) ? [k] : [])); (M.length ? M : [0, 1, 2, 3, 4, 5]).forEach(k => S.push(cote(c, k, 0.79))); }
      for (const c of K(E.rentres)) { const P = [0, 1, 2, 3, 4, 5].filter(k => !mer(c.n[k]) && !mer(c.n[(k + 1) % 6])); P.slice(0, 3).forEach(k => { const p = coin(c, k, 0.76); p[3] += PI / 2; p[4] = 1.15; R.push(p); }); }
      for (const c of K(E.tempete)) c.n.forEach((v, k) => { if (mer(v)) for (const u of [-0.3, 0.02, 0.33]) { const a = angle(c, k); T.push([c.x + Math.cos(a) * 0.95 - Math.sin(a) * u, 0.01, c.z + Math.sin(a) * 0.95 + Math.cos(a) * u, -a, 1, rng() * 6.283]); } });
      this.lots('sacs', S); this.lots('auSec', R); if (T.length) this.ecume = { T, m: this.lots('gerbe', T) };
    }
    { // la foudre : un mât au coin opposé à la rue ; à la ligne coupée, des arcs bleus (posés à chaque image : le pylône se dresse après)
      this.lots('paratonnerre', K(E.paratonnerres).map(c => { const r = c.n.findIndex(v => v?.road), p = coin(c, (Math.max(0, r) + 3) % 6, 0.8); this.pointes.set(c.i, [p[0], p[1] + HAUTEUR, p[2]]); return p; }));
      const F = K(E.foudroyes); if (F.length) { const m = this.lots('eclat', F.flatMap(() => [0, 1, 2, 3].map(() => [0, -9, 0, 0]))); m.material = this.matArc ||= new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 1.5, 6), toneMapped: false }); m.castShadow = false; this.arcs = { F, m }; }
    }
    { // l'usine : ses caisses au coin de la rue, et le convoi qui s'éloigne ; partie, le panneau
      const D = K(E.departs), rues = (c) => c.n.findIndex(v => v?.road), place = (c) => { const k = Math.max(0, rues(c)); return coin(c, k, 0.79); }; this.lots('demenager', D.map(c => { const p = place(c); p[4] = 1.2; return p; })); this.lots('aLouer', K(E.parties).map(c => { const p = place(c); p[4] = 1.25; return p; }));
      const P = D.flatMap(c => { const a = c.n[rues(c)]; if (!a) return []; const chemin = [a], vus = new Set([a]); for (let k = 0; k < 3; k++) { const v = chemin.at(-1).n.filter(v => v?.road && !vus.has(v)).sort((x, y) => Math.hypot(y.x - c.x, y.z - c.z) - Math.hypot(x.x - c.x, x.z - c.z))[0]; if (!v) break; vus.add(v); chemin.push(v); } return chemin.length > 1 ? [0, 1, 2, 3].map(j => ({ chemin, retard: j * 0.75 })) : []; });
      if (P.length) this.convoi = { P, m: this.lots('poidsLourd', P.map(() => [0, -9, 0, 0])) };
    }
    this.update(0, this.e.time || 0);
  }
  /** Le haut du pylône le plus proche de la case c, où la foudre frappe une ligne : [x, y, z]. */
  pylone(c) { const p = (c.ligne || []).filter(p => p.length === 3 && p[2] < 0.1).sort((a, b) => Math.hypot(a[0] - c.x, a[1] - c.z) - Math.hypot(b[0] - c.x, b[1] - c.z))[0]; return p ? [p[0], Math.max(0.01, c.h) + 0.56, p[1]] : [c.x, Math.max(0.01, c.h) + 0.5, c.z]; }
  /** Où la foudre tombe sur la case c : la pointe de son paratonnerre, le pylône de la ligne, sinon le haut du quartier. */
  cible(c) { return this.pointes?.get(c.i) || (c.ligne && !c.building ? this.pylone(c) : [c.x, c.h + 0.4, c.z]); }
  update(dt, t) {
    if (this.etat && this.rues !== this.e.roads?.traces) { this.vu = ''; this.set(this.etat); return; } // (rues redessinées : les levées s'ouvrent pour elles, le convoi les suit)
    if (!(this.group.visible = this.group.children.length > 0 && (!this.e.rig || this.e.rig.dist < 90))) return; if (this.eau) this.eau.position.y = 0.004 + Math.sin(t * 0.8) * 0.002;
    for (const [L, m, s] of this.flots || []) { L.forEach(([x, y, z, a], i) => { O.position.set(x + Math.cos(t * 0.11 + i * 2) * 0.05, y + Math.sin(t * 1.2 + i) * 0.003, z + Math.sin(t * 0.13 + i * 3) * 0.05); O.rotation.set(Math.sin(t + i) * 0.06, a + t * 0.05, Math.cos(t * 0.9 + i) * 0.06); O.scale.setScalar(s); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); m.instanceMatrix.needsUpdate = true; }
    if (this.ecume) { const { T, m } = this.ecume; T.forEach(([x, y, z, a, , p], i) => { const u = (t * 0.55 + p) % 1, h = Math.sin(Math.min(1, u * 1.6) * PI); O.position.set(x, y - 0.03 + h * 0.03, z); O.rotation.set(0, a, 0); O.scale.set(1 + u * 1.4, Math.max(0.001, h * (1.7 + 0.7 * Math.sin(p * 3))), 1.3 + u * 1.2); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); m.instanceMatrix.needsUpdate = true; }
    if (this.arcs) { const { F, m } = this.arcs, pas = Math.floor(t * 13); F.forEach((c, i) => { const [x, y, z] = this.pylone(c); for (let k = 0; k < 4; k++) { const h = (n) => { const s = Math.sin((pas + i * 31 + k * 7) * 12.9898 + n * 78.233) * 43758.5453; return s - Math.floor(s); }, vif = h(1) > 0.45 && h(5 + (pas >> 4)) > 0.2; O.position.set(x + (h(2) - 0.5) * 0.1, y - k * 0.03, z + (h(3) - 0.5) * 0.1); O.rotation.set(h(4) * 6.3, h(6) * 6.3, h(7) * 6.3); O.scale.setScalar(vif ? 0.6 + h(8) * 0.9 : 0.0001); O.updateMatrix(); m.setMatrixAt(i * 4 + k, O.matrix); }
      if (dt && Math.random() < dt * 5) this.e.particles?.emit('ember', x, y - 0.05, z); }); m.instanceMatrix.needsUpdate = true; }
    if (!this.convoi) return; const R = this.e.roads, { P, m } = this.convoi; if (this.traces !== R.traces) { this.traces = R.traces; for (const b of P) b.axes = null; }
    P.forEach((b, i) => { // (à la file, sur la voie de droite ; au bout de la rue, un autre part de l'usine)
      const A = b.axes ||= b.chemin.slice(1).map((v, k) => axeVers(R, b.chemin[k], v)), n = A.length, s = ((t * 0.16 - b.retard) % n + n) % n, k = s | 0, { x, y, z, tx, tz } = A[k].at((s - k) * (A[k].L - 1)), file = A[k].demi < 0.06 ? A[k].demi / 2 : 0.06; // (− 1 : le bout droit ajouté par axeVers)
      O.position.set(x - tz * file, y + 0.034, z + tx * file); O.rotation.set(0, Math.atan2(tx, tz), 0); O.scale.setScalar(Math.min(1, s * 6, (n - s) * 6) + 0.001); O.updateMatrix(); m.setMatrixAt(i, O.matrix);
    }); m.instanceMatrix.needsUpdate = true;
  }
}
