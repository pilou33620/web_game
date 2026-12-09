// Spécialités de la famille « residentiel » (quartiers modernes : residentiel). Mode d'emploi : LISEZMOI.md.
// Chaque spécialité met trois bâtiments-décors ('d:…') dans ses secteurs : un élément plein (pas un jardin), pour que l'immeuble
// principal du quartier ne vienne pas s'y poser. Dessinés à l'échelle des bâtiments natifs (n:immeuble), puis grossis de 1/RS :
// le quartier les repose en miniature (× RS), ils retombent à la taille des immeubles voisins.
import { specialite, baseModerne, OUTILS } from '../Quartiers.js';
import { nouveauModele, immeuble, windows, geoDe, PAL } from '../models.js';

const { MOB, incruster } = OUTILS;
// Échelle des miniatures de la couronne : plus grande que 0,32 pour que leur place réservée couvre tout le secteur (sinon les petits
// immeubles de remplissage les cachent). Sans effet sur la base, dont la couronne n'a que des bâtiments natifs.
const RS = 0.42; baseModerne('residentiel', { rs: RS });
const B = (m, w, h, d, c, x, z, y = 0, ry = 0) => m.body.box(w, h, d, c, { x, y, z, ry });
const W = (m, w, h, d, x, z, y, c = 0xffe2a8) => m.win.box(w, h, d, c, { x, y, z });
/** Un décor dessiné à l'échelle native (façade vers +z, emprise ≈ x ±0,2, z −0,25…+0,18 : le coin entre deux rues). */
const decor = (nom, f) => OUTILS.decor(nom, (m, ep, rng) => { const t = nouveauModele(); f(t, rng); incruster(m, t, 0, 0, 1 / RS, 0, 0); });
const arbre = (m, x, z, s = 1, c = 0x6c9c3a) => { m.body.cyl(0.005 * s, 0.007 * s, 0.05 * s, 5, 0x7a5236, { x, y: 0, z }); m.body.ball(0.032 * s, c, { x, y: 0.07 * s, z }, 1); };
const voiture = (m, x, z, ry, c) => { m.body.box(0.06 * MOB, 0.022 * MOB, 0.11 * MOB, c, { x, y: 0.004, z, ry }); m.body.box(0.054 * MOB, 0.02 * MOB, 0.055 * MOB, 0x2f3446, { x, y: 0.004 + 0.022 * MOB, z, ry }); };
const parking = (m, x, z, n, rng, l = 0.05) => { B(m, n * 0.034 + 0.01, 0.003, l, 0x5a5a62, x, z); for (let k = 0; k < n; k++) if (rng() < 0.75) voiture(m, x + (k - (n - 1) / 2) * 0.034, z, 0, rng.pick([0xe0503a, 0x3a6fd8, 0xf2f0ea, 0xf2b033, 0x3fa86b, 0x2f2b36])); };
/** (lx, lz) tourné de ry autour de (x, z). */
const R = (x, z, ry, lx, lz) => ({ x: x + lx * Math.cos(ry) + lz * Math.sin(ry), z: z - lx * Math.sin(ry) + lz * Math.cos(ry) });

// ── Écoquartier : bois, toits verts, panneaux solaires, potagers ──
const BOIS = 0xc68f5c, BOIS2 = 0x9a6a3e, HERBE = 0x8fb63c, SOLAIRE = PAL.panel, TERRE = 0x7a5a3a;
/** Une rangée de panneaux solaires inclinés vers le sud (+z), sur cadre clair. */
function panneaux(m, x, z, y, n, l = 0.05) { for (let k = 0; k < n; k++) { const px = x + (k - (n - 1) / 2) * (l + 0.006); B(m, l, 0.004, 0.034, 0xd8dce4, px, z, y + 0.006, 0); m.body.box(l - 0.004, 0.004, 0.036, SOLAIRE, { x: px, y: y + 0.014, z, rx: 0.45 }); } }
function potager(m, x, z, w, d) { B(m, w, 0.004, d, TERRE, x, z); for (let k = 0; k < 4; k++) B(m, w * 0.85, 0.01, d * 0.1, k % 2 ? 0x6c9c3a : 0x9cc24a, x, z - d * 0.36 + k * d * 0.24, 0.004); B(m, w + 0.008, 0.012, 0.006, BOIS2, x, z + d / 2); }
decor('resEcoBois', (m, rng) => { // immeuble à ossature bois : lames verticales, toit vert, panneaux, balcons fleuris
  const w = 0.3, d = 0.18, h = 0.3, z0 = -0.05;
  B(m, w, h, d, BOIS, 0, z0); B(m, w + 0.01, 0.016, d + 0.01, 0xe8e2d6, 0, z0); windows(m, w, h, d, 0.01, 5, 4, { z: z0 });
  for (let k = 0; k <= 10; k++) for (const s of [-1, 1]) B(m, 0.004, h, 0.004, BOIS2, -w / 2 + k * w / 10, z0 + s * (d / 2 + 0.002));
  for (let f = 1; f < 4; f++) { B(m, w * 0.9, 0.006, 0.03, 0xf0ece4, 0, z0 + d / 2 + 0.015, f * h / 4); B(m, w * 0.9, 0.012, 0.006, f % 2 ? 0xe2504a : 0x6c9c3a, 0, z0 + d / 2 + 0.03, f * h / 4 + 0.006); } // balcons et jardinières
  B(m, w + 0.012, 0.012, d + 0.012, HERBE, 0, z0, h); for (const x of [-0.11, 0.11]) m.body.ball(0.018, 0x5e9a3a, { x, y: h + 0.016, z: z0 - 0.05 }, 1);
  panneaux(m, 0, z0 + 0.03, h + 0.012, 4);
  potager(m, -0.1, 0.13, 0.12, 0.08); arbre(m, 0.12, 0.13, 1.2); m.body.cyl(0.014, 0.014, 0.04, 8, 0x3a8a6a, { x: w / 2 + 0.02, y: 0, z: z0 + 0.04 }); // récupérateur d'eau de pluie
});
decor('resEcoGradins', (m, rng) => { // immeuble en gradins plantés, coiffé de panneaux, une serre et un potager au pied
  immeuble(m, 0, -0.06, 0, rng, 0, 1, 0.55); const rf = m.roofs.pop();
  panneaux(m, 0, rf.z - 0.02, rf.y, 4, 0.055);
  B(m, 0.1, 0.05, 0.07, 0xd8eef2, 0.13, 0.13); m.body.roof(0.1, 0.07, 0.03, 0xe8f6f8, { x: 0.13, y: 0.05, z: 0.13 }); B(m, 0.08, 0.02, 0.05, 0x7fb23c, 0.13, 0.13, 0.002); // serre vitrée
  potager(m, -0.08, 0.14, 0.14, 0.08);
});
decor('resEcoJardin', (m, rng) => { // maisons en bande à sheds solaires, jardin partagé, petite éolienne
  for (let k = 0; k < 3; k++) {
    const x = -0.14 + k * 0.095, z = -0.12;
    B(m, 0.09, 0.1, 0.12, k % 2 ? BOIS : 0xe9e4d8, x, z); B(m, 0.092, 0.01, 0.122, HERBE, x, z, 0.1);
    m.body.box(0.088, 0.006, 0.07, SOLAIRE, { x, y: 0.125, z: z + 0.01, rx: 0.5 }); B(m, 0.088, 0.03, 0.006, 0xe8e2d6, x, z - 0.02, 0.1); // shed tourné au soleil
    W(m, 0.06, 0.03, 0.124, x, z, 0.05); B(m, 0.02, 0.045, 0.004, BOIS2, x - 0.025, z + 0.062);
  }
  potager(m, -0.06, 0.06, 0.16, 0.1); potager(m, 0.13, 0.04, 0.08, 0.1); for (const [x, z] of [[0.15, -0.12], [0.08, 0.15]]) arbre(m, x, z, 1.1);
  m.body.box(0.03, 0.03, 0.03, BOIS2, { x: -0.17, y: 0, z: 0.1 }); // compost
  const mx = 0.15, mz = -0.03; m.body.cyl(0.003, 0.004, 0.18, 6, 0xe8e4ec, { x: mx, y: 0, z: mz }); // éolienne à axe vertical
  m.parts.push({ id: 'eolV', geo: geoDe(g => { for (let k = 0; k < 3; k++) { const a = k * 2.094; g.box(0.004, 0.06, 0.012, 0xf4f4f0, { x: Math.cos(a) * 0.02, z: Math.sin(a) * 0.02, ry: -a }); } g.cyl(0.002, 0.002, 0.06, 4, 0xb0b4bc); }), pivot: [mx, 0.15, mz], axis: 'y', speed: 3 });
});

// ── Logements sociaux : barres et tours, aires de jeux, parkings ──
const BETON = [0xe9dfcc, 0xe4e0d8, 0xf0e6d6], PASTEL = [0x7fb0d8, 0xf2c94c, 0xe88a6a, 0x8cc08a];
/** Une barre de logements : façades répétitives, loggias colorées en damier, halls au rez-de-chaussée. */
function barre(m, x, z, w, d, h, ry, rng) {
  const c = rng.pick(BETON), p = rng.pick(PASTEL), n = Math.round(h / 0.032), cols = Math.round(w / 0.03), t = (lx, lz, y) => ({ ...R(x, z, ry, lx, lz), y, ry });
  m.body.box(w, h, d, c, t(0, 0, 0)); m.body.box(w + 0.008, 0.012, d + 0.008, 0xb8b2aa, t(0, 0, h));
  windows(m, w, h, d, 0, cols, n, { x, z, ry });
  for (let f = 1; f < n; f++) for (let k = 0; k < cols; k++) if ((f + k) % 3 === 0) for (const s of [-1, 1]) m.body.box(w / cols * 0.7, 0.024, 0.006, p, t(-w / 2 + (k + 0.5) * w / cols, s * (d / 2 + 0.004), f * h / n)); // loggias en damier
  for (let k = 0; k < 3; k++) m.body.box(0.03, 0.03, 0.006, 0x3d3a44, t(-w / 3 + k * w / 3, d / 2 + 0.003, 0)); // halls
}
function aireJeux(m, x, z) { // sol souple, toboggan, balançoire, bac à sable
  B(m, 0.12, 0.004, 0.08, 0xd86a4a, x, z); B(m, 0.03, 0.04, 0.02, 0x3a6fd8, x - 0.03, z); m.body.box(0.012, 0.004, 0.05, 0xf2c94c, { x: x - 0.03, y: 0.022, z: z + 0.03, rx: 0.7 });
  for (const s of [-1, 1]) m.body.box(0.003, 0.04, 0.003, 0xe0503a, { x: x + 0.03 + s * 0.02, y: 0, z }); B(m, 0.044, 0.003, 0.003, 0xe0503a, x + 0.03, z, 0.04);
  B(m, 0.04, 0.006, 0.03, 0xeed9a0, x + 0.03, z + 0.025);
}
decor('resSocBarre', (m, rng) => { barre(m, 0, -0.06, 0.38, 0.11, 0.3, 0, rng); aireJeux(m, -0.06, 0.1); arbre(m, 0.1, 0.1, 1.1); parking(m, 0, -0.18, 7, rng); });
decor('resSocTour', (m, rng) => { // tour de logements à balcons, city-stade grillagé au pied
  const c = rng.pick(BETON), p = rng.pick(PASTEL), w = 0.16, h = 0.56, x = -0.07, z = -0.08, n = Math.round(h / 0.032);
  B(m, w, h, w, c, x, z); B(m, w + 0.01, 0.014, w + 0.01, 0xb8b2aa, x, z, h); B(m, w * 0.5, 0.04, w * 0.5, 0xd0ccc4, x, z, h + 0.014); // édicule d'ascenseur
  windows(m, w, h, w, 0, 4, n, { x, z }); windows(m, w, h, w, 0, 4, n, { x, z, ry: Math.PI / 2 });
  for (let f = 2; f < n; f += 2) B(m, w + 0.02, 0.006, w + 0.02, f % 4 ? p : 0xf0ece4, x, z, f * h / n); // balcons filants
  B(m, 0.04, 0.034, 0.006, 0x3d3a44, x, z + w / 2 + 0.003);
  const cx = 0.11, cz = 0.02; B(m, 0.1, 0.004, 0.16, 0x3a8a5a, cx, cz); B(m, 0.07, 0.002, 0.13, 0xc8603a, cx, cz, 0.004); // city-stade
  for (const s of [-1, 1]) { B(m, 0.1, 0.03, 0.002, 0x8a9098, cx, cz + s * 0.08, 0.004); B(m, 0.002, 0.03, 0.16, 0x8a9098, cx + s * 0.05, cz, 0.004); B(m, 0.002, 0.03, 0.002, 0xf4f4f0, cx, cz + s * 0.06, 0.004); }
  aireJeux(m, -0.07, 0.12); parking(m, 0.1, -0.17, 3, rng);
});
decor('resSocEquerre', (m, rng) => { barre(m, -0.02, -0.14, 0.32, 0.1, 0.24, 0, rng); barre(m, 0.13, 0.0, 0.2, 0.09, 0.2, Math.PI / 2, rng); parking(m, -0.06, 0.02, 5, rng, 0.06); arbre(m, -0.15, 0.12); arbre(m, 0.02, 0.13, 1.2); });

// ── Pavillons : maisons à toit de tuiles, pelouse, haie, allée et voiture ──
function pavillon(m, x, z, ry, rng) {
  const mur = rng.pick([0xf4ead8, 0xf2e2c4, 0xe8eef0, 0xf6f0e6, 0xeed8c0]), toit = rng.pick([0xc0573e, 0xb8653e, 0x6a6e7a, 0xa04a3a]), t = (lx, lz, y = 0) => ({ ...R(x, z, ry, lx, lz), y, ry });
  m.body.box(0.17, 0.004, 0.17, 0x86c25a, t(0, 0)); // pelouse
  for (const [lx, lz, a] of [[0, -0.085, 0], [-0.085, 0, 1], [0.085, 0, 1]]) m.body.box(a ? 0.012 : 0.17, 0.022, a ? 0.17 : 0.012, 0x4f8a34, t(lx, lz));
  m.body.box(0.11, 0.07, 0.08, mur, t(-0.015, -0.02)); m.body.roof(0.126, 0.096, 0.05, toit, t(-0.015, -0.02, 0.07));
  m.body.box(0.05, 0.045, 0.06, mur, t(0.06, -0.03)); m.body.box(0.054, 0.006, 0.064, toit, t(0.06, -0.03, 0.045)); m.body.box(0.04, 0.032, 0.004, 0xd8d4cc, t(0.06, 0.001)); // garage
  m.body.box(0.014, 0.034, 0.004, 0x7a4a2e, t(-0.04, 0.021)); const f = R(x, z, ry, 0.0, 0.021); m.win.box(0.03, 0.02, 0.004, 0xffd890, { ...f, y: 0.03, ry }); const b = R(x, z, ry, -0.015, -0.061); m.win.box(0.05, 0.02, 0.004, 0xffd890, { ...b, y: 0.03, ry });
  m.body.box(0.012, 0.03, 0.012, 0xa0583e, t(-0.04, -0.03, 0.09)); // cheminée
  m.body.box(0.04, 0.003, 0.06, 0xbab4aa, t(0.06, 0.055)); if (rng() < 0.7) voiture(m, ...Object.values(R(x, z, ry, 0.06, 0.055)), ry, rng.pick([0xe0503a, 0x3a6fd8, 0xf2f0ea, 0x3fa86b, 0x2f2b36]));
}
decor('resPav3', (m, rng) => { pavillon(m, -0.1, 0.07, 0, rng); pavillon(m, 0.1, 0.07, 0, rng); pavillon(m, 0, -0.14, 0, rng); arbre(m, -0.16, -0.14, 1.2); });
decor('resPavPiscine', (m, rng) => {
  pavillon(m, -0.1, -0.06, 0.25, rng); pavillon(m, 0.11, -0.06, -0.25, rng);
  B(m, 0.12, 0.006, 0.07, 0xf0ece4, 0, 0.12); B(m, 0.1, 0.004, 0.05, 0x48c8e8, 0, 0.12, 0.004); // piscine du lotissement
  m.body.cyl(0.03, 0.03, 0.012, 12, 0x2f3446, { x: 0.13, y: 0.004, z: 0.13 }); for (const x of [-0.12, 0.12]) arbre(m, x, 0.11, 1.1); // trampoline
});
decor('resPavImpasse', (m, rng) => { // trois maisons autour d'une raquette de retournement
  m.body.cyl(0.05, 0.05, 0.004, 14, 0x8a8790, { x: 0, y: 0, z: 0.0 }); B(m, 0.05, 0.004, 0.16, 0x8a8790, 0, 0.1);
  pavillon(m, -0.13, 0.0, Math.PI / 2 - 0.2, rng); pavillon(m, 0.13, 0.0, -Math.PI / 2 + 0.2, rng); pavillon(m, 0, -0.14, 0, rng);
  arbre(m, 0, 0, 1.3); for (const x of [-0.06, 0.06]) arbre(m, x, 0.16, 0.9);
});

// ── Résidence de luxe : tour de verre bronze à résilles dorées, villa, jardin à piscine et palmiers ──
const OR = 0xd4af37, BRONZE = 0x4a5a6e, MARBRE = 0xf6f3ee;
function palmier(m, x, z, h = 0.15) {
  m.body.cyl(0.004, 0.007, h, 5, 0x9a7a52, { x, y: 0, z });
  for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283; m.body.box(0.07, 0.004, 0.016, k % 2 ? 0x4f9a3a : 0x5fae44, { x: x + Math.cos(a) * 0.03, y: h, z: z - Math.sin(a) * 0.03, ry: a, rz: -0.4 }); }
}
decor('resLuxTour', (m, rng) => {
  const w = 0.15, h = 0.64, x = -0.03, z = -0.07, n = 18;
  B(m, w + 0.08, 0.05, w + 0.06, MARBRE, x, z); B(m, w + 0.084, 0.006, w + 0.064, OR, x, z, 0.05); W(m, w + 0.082, 0.03, w + 0.062, x, z, 0.01, 0xfff0c8); // socle de marbre, hall vitré
  B(m, w, h - 0.05, w, BRONZE, x, z, 0.05);
  for (let f = 0; f < n; f++) W(m, w + 0.003, 0.016, w + 0.003, x, z, 0.07 + f * (h - 0.1) / n, 0xffe6b0);
  for (const s of [-0.5, -0.17, 0.17, 0.5]) for (const f of [-1, 1]) { B(m, 0.007, h - 0.05, 0.007, OR, x + s * w, z + f * w / 2, 0.05); B(m, 0.007, h - 0.05, 0.007, OR, x + f * w / 2, z + s * w, 0.05); } // résilles dorées
  B(m, w * 0.8, 0.06, w * 0.8, BRONZE, x, z, h); m.neon.box(w * 0.82, 0.01, w * 0.82, 0xffd77a, { x, y: h + 0.05, z }); B(m, w * 0.6, 0.004, w * 0.3, 0x48c8e8, x, z + 0.01, h + 0.062); // couronne lumineuse, piscine sur le toit
  B(m, 0.07, 0.006, 0.05, OR, x, z + w / 2 + 0.05, 0.05); for (const s of [-1, 1]) m.body.cyl(0.002, 0.002, 0.05, 4, OR, { x: x + s * 0.03, y: 0, z: z + w / 2 + 0.07 }); // marquise dorée
  palmier(m, 0.15, 0.08); palmier(m, -0.15, 0.1, 0.13); palmier(m, 0.15, -0.14, 0.14); voiture(m, x + 0.05, z + w / 2 + 0.09, Math.PI / 2, 0x1e1e24);
});
decor('resLuxJardin', (m, rng) => { // jardin privé : piscine à débordement, pool-house, transats, palmiers, buis taillés
  B(m, 0.4, 0.004, 0.36, 0x7cc24e, 0, -0.04);
  B(m, 0.26, 0.012, 0.13, MARBRE, 0, 0.0); B(m, 0.24, 0.004, 0.11, 0x3fc8e8, 0, 0.0, 0.012);
  B(m, 0.14, 0.06, 0.07, MARBRE, 0, -0.15); B(m, 0.17, 0.008, 0.09, OR, 0, -0.15, 0.06); W(m, 0.1, 0.035, 0.072, 0, -0.15, 0.012, 0xfff0c8); // pool-house
  for (let k = 0; k < 4; k++) m.body.box(0.014, 0.006, 0.034, 0xf4f4f0, { x: -0.09 + k * 0.06, y: 0.004, z: 0.09 });
  for (const x of [-0.11, 0.11]) { m.body.cyl(0.002, 0.002, 0.05, 4, 0x3d3a44, { x, y: 0, z: 0.12 }); m.body.cone(0.03, 0.012, 8, 0xf6f0e4, { x, y: 0.045, z: 0.12 }); }
  palmier(m, -0.17, -0.14, 0.16); palmier(m, 0.17, -0.12, 0.14); palmier(m, 0.17, 0.08, 0.12);
  for (const [x, z] of [[-0.17, 0.0], [-0.17, 0.08], [0.0, 0.15]]) m.body.ball(0.016, 0x3e7a34, { x, y: 0.014, z }, 1);
});
decor('resLuxVilla', (m, rng) => { // villa d'architecte : deux volumes blancs en porte-à-faux, baies, liseré doré, fontaine et portail
  B(m, 0.3, 0.07, 0.15, MARBRE, 0, -0.09); W(m, 0.26, 0.045, 0.152, 0, -0.09, 0.012, 0xfff0c8);
  B(m, 0.2, 0.065, 0.17, MARBRE, 0.05, -0.06, 0.07); B(m, 0.204, 0.006, 0.174, OR, 0.05, -0.06, 0.135); W(m, 0.18, 0.035, 0.172, 0.05, -0.06, 0.085, 0xfff0c8);
  B(m, 0.08, 0.006, 0.14, 0x8fb63c, -0.1, -0.09, 0.07); B(m, 0.1, 0.004, 0.05, 0x3fc8e8, -0.1, 0.03); // toit-jardin, bassin
  m.body.cyl(0.035, 0.038, 0.014, 14, MARBRE, { x: 0.08, y: 0, z: 0.1 }); m.body.cyl(0.03, 0.03, 0.004, 14, 0x48c8e8, { x: 0.08, y: 0.012, z: 0.1 }); m.body.cyl(0.004, 0.006, 0.04, 6, OR, { x: 0.08, y: 0, z: 0.1 }); // fontaine
  for (const s of [-1, 1]) B(m, 0.016, 0.05, 0.016, MARBRE, s * 0.07 - 0.03, 0.17); B(m, 0.12, 0.006, 0.004, OR, -0.03, 0.17, 0.035); // portail
  voiture(m, -0.03, 0.09, 0, 0x1e1e24); palmier(m, -0.17, 0.1); palmier(m, 0.17, -0.16, 0.13);
});

// ── Inscription : mêmes identifiants, dans le même ordre, que les règles (web_cites/js/specialites/residentiel.js) ──
specialite('residentiel', 'ecoquartier', { nom: 'Écoquartier', r: ['d:resEcoBois', 'd:resEcoJardin', 'd:resEcoGradins'] });
specialite('residentiel', 'social', { nom: 'Logements sociaux', r: ['d:resSocBarre', 'd:resSocTour', 'd:resSocEquerre'] });
specialite('residentiel', 'pavillons', { nom: 'Lotissement pavillonnaire', r: ['d:resPav3', 'd:resPavImpasse', 'd:resPavPiscine'] });
specialite('residentiel', 'luxe', { nom: 'Résidence de luxe', r: ['d:resLuxTour', 'd:resLuxJardin', 'd:resLuxVilla'] });
