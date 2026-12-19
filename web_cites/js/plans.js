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
  // la Garonne monte du sud et passe en croissant à l'est du centre (le port de la Lune : rive gauche, le centre ; rive droite, la Bastide),
  // puis file au nord vers l'estuaire ; la rocade fait le tour des deux rives, le pont de pierre relie le centre à la rive droite
  Bordeaux: { fleuve: [[2.5, 5], [1.5, 2.5], [1, 0.7], [1, -0.7], [1.5, -2.5], [1, -4], [-0.5, -5]], large: 1.5, rocade: { centre: [1, 0], rayon: 4 }, avenues: [0, 3] },
};

const caseA = (g, c, [x, z]) => g.at(c.x + x * Math.sqrt(3), c.z + z * 1.5);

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
    for (const c of cases) if (c.h >= 0 && c !== v.cell) c.h = PALIERS[1]; // le fleuve coule d'un palier sous la ville (les quais), sans cascade
    const ch = [...cases.filter(c => c !== v.cell).map(c => c.i), ...(fin.h < 0 ? aval : [])]; ch.large = P.large;
    if (ancien < 0) g.chains.push(ch); else g.chains[ancien] = ch;
  }
}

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
