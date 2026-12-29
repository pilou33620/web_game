// ─────────────────────────────────────────────────────────────
//  L'entrepôt de secours (règles : src/ville/vivres.js) : la halle des vivres et ses quais, le dépôt de carburant derrière son muret, la cour ; puis la halle aux grains et ses silos, puis la chambre froide
//  et l'hélicoptère. Les palettes de la cour montrent ce qu'il reste en réserve : engine/Prevoyance.js les pose dans COUR et les fûts dans FUTS (repère du quartier).
// ─────────────────────────────────────────────────────────────
import { TYPES } from '../ville/donnees.js';
import '../ville/vivres.js';
import { rect, Y } from './quartiers/villes_plan.js';
import { foule } from './merveilles.js';
import { cloture, faire, hall, inscrire } from './centrales.js';
import { COUR, FUTS } from '../engine/Prevoyance.js';

inscrire('entrepot', TYPES.entrepot.nom, 'industrie');
const PI = Math.PI, BLANC = 0xf4f6f8, VERT = 0x3f9a6a, ORANGE = 0xf08a3c, GRIS = 0x9aa4ae, FER = 0x4b535e, BETON = 0xd6d2c8, BITUME = 0x7c8288, VERRE = 0x9cc6da, JAUNE = 0xf2c23a, BOIS = 0xc89a64;
/** Un camion, l'avant vers +z : fourgon à bandes, ou citerne. */
function camion(T, col, citerne = false) {
  T.box(0.034, 0.006, 0.112, FER, { y: 0.008 }); T.box(0.034, 0.03, 0.026, col, { y: 0.012, z: 0.044 }); T.box(0.0344, 0.011, 0.014, 0x2f3a48, { y: 0.027, z: 0.0502 }); T.box(0.03, 0.004, 0.002, 0xfff2c0, { y: 0.014, z: 0.058 });
  if (citerne) { T.cyl(0.0165, 0.0165, 0.074, 14, 0xe6eaee, { y: 0.0305, z: 0.029, rx: -PI / 2 }, 'metal'); for (const z of [-0.036, -0.008, 0.02]) T.cyl(0.017, 0.017, 0.004, 14, col, { y: 0.0305, z: z + 0.002, rx: -PI / 2 }); T.box(0.006, 0.004, 0.06, GRIS, { y: 0.046, z: -0.008 }); }
  else { T.box(0.037, 0.038, 0.076, BLANC, { y: 0.014, z: -0.012 }); T.box(0.0376, 0.008, 0.0766, col, { y: 0.026, z: -0.012 }); T.box(0.033, 0.032, 0.002, 0xd8dee2, { y: 0.016, z: -0.0505 }); }
  for (const s of [-1, 1]) for (const z of [0.04, -0.024, -0.042]) T.cyl(0.0085, 0.0085, 0.007, 12, 0x24282e, { x: s * 0.0165 + 0.0035, y: 0.0085, z, rz: PI / 2 });
}
/** Une palette filmée de cartons ou de sacs. */
const palette = (T, x, z, ry, col, h = 0.018) => { T.box(0.024, 0.003, 0.02, BOIS, { x, z, ry }); T.box(0.022, h, 0.018, col, { x, y: 0.003, z, ry }); T.box(0.0225, 0.002, 0.0185, 0xf4efe2, { x, y: 0.003 + h * 0.5, z, ry }); };
/** Une cuve de carburant : ses viroles, son toit bombé, l'échelle, la passerelle et le bandeau orange. */
function cuve(T, r, h) {
  T.cyl(r + 0.004, r + 0.006, 0.005, 26, BETON); T.cyl(r, r, h, 26, 0xeef1f3, { y: 0.004 }); for (let i = 1; i < 4; i++) T.cyl(r + 0.0008, r + 0.0008, 0.0015, 26, 0xc6ced4, { y: 0.004 + h * i / 4 }); T.cyl(r + 0.0012, r + 0.0012, h * 0.16, 26, ORANGE, { y: h * 0.72 }); T.lathe([[r, 0], [r * 0.7, 0.007], [0, 0.011]], 26, 0xdfe5e9, { y: 0.004 + h });
  T.torus(r - 0.001, 0.0011, 5, 26, JAUNE, { y: h + 0.018, rx: PI / 2 }); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; T.cyl(0.0008, 0.0008, 0.014, 4, JAUNE, { x: Math.cos(a) * (r - 0.001), y: h + 0.004, z: Math.sin(a) * (r - 0.001) }); } for (const s of [-0.004, 0.004]) T.box(0.0012, h + 0.012, 0.0012, FER, { x: s, y: 0.004, z: r + 0.003 }); for (let i = 0; i < 12; i++) T.box(0.008, 0.001, 0.001, FER, { x: 0, y: 0.008 + i * h / 12, z: r + 0.003 });
}
const DESSINS = {
  entrepot(v, n) {
    const [cx, cz, cw, cd] = COUR, [fx, fz, fw, fd] = FUTS; v.sol(rect(-0.02, 0.2, 1.02, 0.44), BITUME, { h: 0.003, garde: false }); v.sol(rect(cx, cz, cw, cd), 0x8d9398, { h: 0.0042, garde: false }); v.reserver(rect(cx, cz, cw, cd)); v.sol(rect(fx, fz, fw, fd), 0xb0a894, { h: 0.0042, garde: false }); v.reserver(rect(fx, fz, fw, fd));
    { const T = v.T(cx, cz, 0, 1, Y + 0.0045); for (const s of [-1, 1]) { T.box(cw, 0.0008, 0.003, JAUNE, { z: s * cd / 2 }); T.box(0.003, 0.0008, cd, JAUNE, { x: s * cw / 2 }); } for (let i = 1; i < 6; i++) T.box(0.0015, 0.0007, cd, 0xf0ece0, { x: (i / 6 - 0.5) * cw }); }
    // la halle des vivres : trois quais couverts, des panneaux solaires, son enseigne
    v.lieu('Halle', (T) => {
      hall(T, 0.44, 0.105, 0.22, { bande: VERT, lanterneaux: 4 }); T.box(0.46, 0.005, 0.06, 0x2f7f56, { y: 0.066, z: 0.138 }); for (const x of [-0.2, -0.07, 0.07, 0.2]) T.cyl(0.0028, 0.0028, 0.062, 8, BLANC, { x, y: 0.004, z: 0.164 });
      for (const x of [-0.135, 0, 0.135]) { T.box(0.06, 0.046, 0.005, 0x55606a, { x, y: 0.012, z: 0.1125 }); for (let k = 0; k < 5; k++) T.box(0.058, 0.0014, 0.0062, 0x7c8892, { x, y: 0.018 + k * 0.008, z: 0.1125 }); T.box(0.068, 0.012, 0.018, 0x3a4048, { x, y: 0, z: 0.119 }); for (const s of [-1, 1]) T.box(0.004, 0.05, 0.008, JAUNE, { x: x + s * 0.034, y: 0.01, z: 0.115 }); }
      T.box(0.07, 0.036, 0.004, BLANC, { y: 0.107, z: 0.105 }); T.cyl(0.0085, 0.0085, 0.02, 14, VERT, { x: -0.016, y: 0.115, z: 0.1085 }); T.cyl(0.0089, 0.0089, 0.003, 14, GRIS, { x: -0.016, y: 0.134, z: 0.1085 }); T.box(0.018, 0.006, 0.0012, 0xd8433a, { x: 0.014, y: 0.122, z: 0.1078 }); T.box(0.006, 0.018, 0.0012, 0xd8433a, { x: 0.014, y: 0.116, z: 0.1078 });
      for (let i = 0; i < 6; i++) for (const z of [-0.075, 0.075]) { T.box(0.05, 0.002, 0.034, 0x2a5aa8, { x: (i - 2.5) * 0.068, y: 0.121, z, rx: 0.28 }, 'metal'); T.box(0.052, 0.003, 0.003, BLANC, { x: (i - 2.5) * 0.068, y: 0.112, z: z + 0.014 }); }
      for (const [x, z, c] of [[-0.19, 0.142, 0xc87a4a], [-0.068, 0.14, 0xd8b06a], [0.066, 0.142, 0x5a9ac8]]) palette(T, x, z, 0, c, 0.016);
    }, 0.05, -0.12, 0, 1, 0.47, 0.32);
    for (const [x, z, ry, c] of [[-0.085, 0.108, 0, VERT], [0.185, 0.108, 0, 0x3f7fc8], [0.36, 0.36, -PI / 2 + 0.5, VERT]].slice(0, 1 + n)) v.lieu('Camion ' + x, (T) => camion(T, c), x, z, ry, 1, 0.045, 0.12);
    // le dépôt de carburant : un muret qui retient les fuites, une ou deux cuves de plus à chaque niveau, l'auvent où l'on remplit les citernes
    v.lieu('Carburant', (T) => {
      T.box(0.2, 0.004, 0.27, 0xb9b3a6); for (const s of [-1, 1]) { T.box(0.206, 0.018, 0.006, BETON, { z: s * 0.135 }); T.box(0.006, 0.018, 0.276, BETON, { x: s * 0.1 }); } const L = [[-0.045, -0.075, 0.044, 0.09], [0.05, -0.07, 0.04, 0.075], [-0.045, 0.03, 0.044, 0.09], [0.05, 0.03, 0.04, 0.105], [0, 0.105, 0.024, 0.055]].slice(0, 1 + n + (n > 2));
      for (const [x, z, r, h] of L) cuve(at(T, x, z), r, h); for (const [x, z] of L) T.rod(x, 0.012, z, 0.09, 0.012, z, 0.0028, 0.0028, ORANGE, { seg: 6 }); T.rod(0.09, 0.012, -0.12, 0.09, 0.012, 0.12, 0.0032, 0.0032, ORANGE, { seg: 6 });
    }, -0.43, -0.13, 0, 1, 0.21, 0.29);
    v.lieu('Station', (T) => { T.box(0.1, 0.006, 0.075, ORANGE, { y: 0.06 }); T.box(0.094, 0.002, 0.07, BLANC, { y: 0.0585 }, 'winWarm'); for (const x of [-0.04, 0.04]) { T.cyl(0.0032, 0.0032, 0.06, 8, BLANC, { x }); T.box(0.012, 0.024, 0.008, 0xd8433a, { x, y: 0.003, z: 0.01 }); T.box(0.0124, 0.007, 0.0084, 0x2f3a48, { x, y: 0.017, z: 0.01 }); } }, -0.46, 0.12, 0, 1, 0.11, 0.09); if (n > 1) camion(v.T(-0.46, 0.12, 0), ORANGE, true);
    // niveau 2 : les silos à grain et leur élévateur ; niveau 3 : la chambre froide, l'aire de l'hélicoptère
    if (n > 1) v.lieu('Silos', (T) => { const S = n > 2 ? [-0.066, 0, 0.066] : [-0.035, 0.035]; for (const x of S) { T.cyl(0.03, 0.03, 0.15, 22, 0xe9e2cf, { x }); for (let i = 1; i < 7; i++) T.cyl(0.0307, 0.0307, 0.0016, 22, 0xc9c0a8, { x, y: i * 0.022 }); T.cone(0.032, 0.026, 22, 0xb8bec4, { x, y: 0.15 }); T.box(0.0012, 0.15, 0.007, FER, { x, z: 0.031 }); } T.box(S.length * 0.066 + 0.02, 0.006, 0.014, GRIS, { y: 0.184 }); T.box(0.026, 0.2, 0.026, 0xd8dee2, { x: S.at(-1) + 0.047 }); T.box(0.03, 0.008, 0.03, VERT, { x: S.at(-1) + 0.047, y: 0.2 }); T.box(0.02, 0.012, 0.004, VERRE, { x: S.at(-1) + 0.047, y: 0.17, z: 0.014 }, 'winWarm'); T.rod(S.at(-1) + 0.047, 0.03, 0.01, S.at(-1) + 0.047, 0.012, 0.05, 0.004, 0.004, GRIS); }, 0.02, -0.42, 0, 1, 0.28, 0.08);
    if (n > 2) {
      v.lieu('Chambre froide', (T) => { hall(T, 0.17, 0.085, 0.15, { mur: 0xf7fafc, bande: 0x4aa0d8, toit: 0xe6eef4, lanterneaux: 1 }); for (const x of [-0.05, 0.05]) { T.box(0.034, 0.014, 0.03, GRIS, { x, y: 0.096, z: -0.03 }); T.cyl(0.011, 0.011, 0.003, 14, FER, { x, y: 0.11, z: -0.03 }); } for (let k = 0; k < 3; k++) T.box(0.003, 0.03, 0.003, 0x4aa0d8, { y: 0.045, z: 0.079, rz: k * PI / 3 }); }, 0.42, -0.12, -PI / 2, 1, 0.19, 0.17);
      v.lieu('Hélicoptère', (T) => { T.cyl(0.075, 0.078, 0.006, 30, 0x5f676e); T.torus(0.064, 0.0016, 5, 30, BLANC, { y: 0.0065, rx: PI / 2 }); for (const x of [-0.016, 0.016]) T.box(0.006, 0.001, 0.05, BLANC, { x, y: 0.006 }); T.box(0.03, 0.001, 0.006, BLANC, { y: 0.006 }); T.ball(0.017, 0xd8433a, { y: 0.028, sz: 1.5 }); T.ball(0.0135, 0x2f3a48, { y: 0.03, z: 0.012 }); T.rod(0, 0.031, -0.018, 0, 0.036, -0.066, 0.006, 0.0025, 0xd8433a); T.box(0.002, 0.02, 0.01, BLANC, { y: 0.034, z: -0.066 }); T.cyl(0.002, 0.002, 0.012, 6, FER, { y: 0.042 }); for (const a of [0.4, 0.4 + PI / 2]) T.box(0.112, 0.0012, 0.006, 0x3a4048, { y: 0.053, ry: a }); for (const s of [-1, 1]) T.box(0.0025, 0.0025, 0.044, FER, { x: s * 0.013, y: 0.0075 }); }, 0.4, 0.17, 0, 1, 0.08);
    }
    { const T = v.T(0.02, 0.2, 0, 1, Y + 0.004); for (let i = 0; i < 9; i++) T.box(0.026, 0.0008, 0.004, 0xf0ece0, { x: (i - 4) * 0.075, z: -0.005 }); } // (l'allée des camions)
    foule(v, 6 + n * 3, -0.2, 0.3, 0.2, 0.22); v.reserver(rect(-0.02, 0.2, 1.02, 0.44)); v.remplir(() => null, {}, { arbres: 46 - n * 6 });
  },
};
/** Le repère T décalé de (x, z). */
const at = (T, x, z) => { const f = (nom, i) => (...a) => { const o = a[i] && typeof a[i] === 'object' ? { ...a[i] } : {}; o.x = (o.x || 0) + x; o.z = (o.z || 0) + z; a[i] = o; return T[nom](...a); }; return { cyl: f('cyl', 5), box: f('box', 4), torus: f('torus', 5), lathe: f('lathe', 3) }; };
export const creerEntrepot = (cat) => faire(cat, DESSINS, { entrepot: 0xb4bc9a });
