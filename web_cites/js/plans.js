// ─────────────────────────────────────────────────────────────
//  Les plans des villes : le fleuve et la rocade comme dans la vraie ville, posés sur la grille de l'archipel avant le moteur
//  (le fleuve passe alors par Rivers.build, la simulation le voit par carteDepuisGrille), puis les routes au début d'une partie.
//  Les points sont en cases depuis le centre-ville : [x en largeurs de case (+ : est), z en rangées (+ : sud)].
//  Pour l'instant : Bordeaux seulement (aperçu).
// ─────────────────────────────────────────────────────────────
import { hexDistance } from '../graphismes/engine/hex.js';
import { PALIERS } from '../graphismes/archipel/carte.js';
import { calculer } from '../graphismes/ville/simulation.js';

const PLANS = {
  // la Garonne monte du sud-est et traverse le centre-ville (le port de la Lune : rive gauche, la place de la Bourse face à l'eau ; rive droite,
  // la Bastide), puis file au nord vers l'estuaire ; la rocade fait le tour des deux rives (traverse : le centre-ville enjambe le fleuve, monuments.js)
  Bordeaux: { fleuve: [[2.5, 5], [1.5, 2.5], [0.5, 1], [0, 0], [-0.5, -1], [-0.5, -3], [-0.5, -5]], large: 0.85, traverse: true, rocade: { centre: [0, 0], rayon: 4 }, avenues: [0, 3] },
};

const caseA = (g, c, [x, z]) => g.at(c.x + x * Math.sqrt(3), c.z + z * 1.5);
/** Le hasard stable de Rivers.js (copie : le moteur ne l'exporte pas), pour retrouver le tracé du fleuve dans la case du centre. */
function hache(a, b = 0, c = 0) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Le centre-ville de cette ville enjambe-t-il son fleuve ? */
export const traverse = (nom) => !!PLANS[nom]?.traverse;
const TRAVERSEES = {};
/** Le fleuve dans la case du centre-ville (repère de la case) : A, l'entrée, M, le point de la courbe (comme Rivers.js), B, la sortie ;
 *  berge, la demi-largeur de l'eau et de son sable. null avant planterFleuves. */
export const traversee = (nom) => TRAVERSEES[nom] || null;

/** Refait le fleuve des villes qui ont un plan : à appeler sur la grille de carteArchipel, avant creerVille. */
export function planterFleuves(g, ILES) {
  for (const v of ILES) {
    const P = PLANS[v.nom]; if (!P?.fleuve || !v.cell) continue;
    const cases = [];
    for (let k = 0; k + 1 < P.fleuve.length; k++) {
      const a = P.fleuve[k], b = P.fleuve[k + 1], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 6);
      for (let i = 0; i <= n; i++) { const c = caseA(g, v.cell, [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); if (c && c !== cases.at(-1)) cases.push(c); }
    }
    const fin = cases.at(-1), ancien = g.chains.findIndex(ch => ch.some(i => g.cells[i].owner === v)); // (le premier fleuve de l'île : le grand, dans l'ordre de FLEUVES)
    const aval = ancien < 0 ? [] : g.chains[ancien].slice(g.chains[ancien].indexOf(fin.i) + 1); // (l'estuaire au-delà, s'il y passait)
    // le fleuve coule d'un palier sous la ville (les quais), sans cascade ; s'il traverse le centre, à sa hauteur
    for (const c of cases) if (c.h >= 0 && c !== v.cell) c.h = P.traverse ? v.cell.h : PALIERS[1];
    const lit = P.traverse ? cases : cases.filter(c => c !== v.cell), ch = [...lit.map(c => c.i), ...(fin.h < 0 ? aval : [])]; ch.large = P.large;
    if (ancien < 0) g.chains.push(ch); else g.chains[ancien] = ch;
    const k = cases.indexOf(v.cell), c = v.cell;
    if (P.traverse && k > 0 && cases[k + 1]) {
      const mi = (o) => [(o.x - c.x) / 2, (o.z - c.z) / 2], w = 0.19 * P.large; // (comme Rivers.build : du milieu du bord d'amont au milieu du bord d'aval)
      TRAVERSEES[v.nom] = { A: mi(cases[k - 1]), B: mi(cases[k + 1]), M: [(hache(c.col ?? c.q, c.row ?? c.r, 5) - 0.5) * 0.4, (hache(c.col ?? c.q, c.row ?? c.r, 6) - 0.5) * 0.4], berge: w + 0.11 };
    }
  }
}
/** Après Rivers.build : le centre-ville qui enjambe le fleuve reste une case de terre pour la simulation. */
export function centresSurLeFleuve(ILES) { for (const v of ILES) if (TRAVERSEES[v.nom]) v.cell.river = false; }

/** Les routes du plan (rocade, avenues) au début d'une partie : ajoutées aux routes des îles, sur les cases praticables et libres. */
export function poserPlans(m, grid) {
  if (m.mois !== 0) return; // (une partie en cours garde ses routes)
  for (const ile of m.iles) {
    const P = PLANS[ile.nom], C = m.carte.cases, centre = grid.cells[m.carte.iles[ile.id].centre]; if (!P) continue;
    const pris = new Set([...ile.routes, ...ile.quartiers.map(q => q.c)]), voies = [];
    if (P.rocade) { const o = caseA(grid, centre, P.rocade.centre); voies.push(...grid.within(o, P.rocade.rayon).filter(c => hexDistance(c, o) === P.rocade.rayon)); }
    for (const d of P.avenues || []) for (let c = centre.n[d], k = 0; c && k < 8 && !voies.includes(c); c = c.n[d], k++) voies.push(c); // jusqu'à la rocade
    for (const c of voies) { const x = C[c.i]; if (x.ile === ile.id && (x.sol || x.fleuve) && !pris.has(c.i)) { ile.routes.push(c.i); pris.add(c.i); } }
    calculer(m, ile);
  }
}
