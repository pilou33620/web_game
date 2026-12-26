// ─────────────────────────────────────────────────────────────
//  La rue qui entre dans un quartier sans rue, et le parking à son entrée : un couloir du milieu de chaque côté à la rue qui fait le tour de la place centrale, ou jusqu'au premier grand bâtiment.
//  Ce qui s'y trouve (arbres, voitures, petits bâtiments) est mis à part, par côtés : index.js ne le montre que si aucune route n'y entre (raccords.js trace la rue).
// ─────────────────────────────────────────────────────────────
import { lire, commun, extraire } from './fusion.js';
import { demiLargeurRoute, BORDURE_ROUTE } from '../engine/Buildings.js';

/** Le sol des modèles de bord de mer, plus haut que les autres. */
export const SOL_MER = 0.0312;
const N = 128, PAS = 2 / N, PI3 = Math.PI / 3, PLACE = 0.2, BORD = 0.87, HAUTE = 0.0275; // (HAUTE : une dalle qui recouvrirait la rue ; la grille de fusion.js ; le bord de la place centrale)
/** L'apothème de la rue autour de la place centrale. */
export const RONDE = 0.236;
/** Au-delà, la rue s'arrête dès l'entrée : ce côté est fermé. */
export const ENTREE = 0.5;
/** Le parking le long de la rue : sa longueur, sa profondeur. */
export const PARC = [0.18, 0.09];
/** La rue du côté k va-t-elle jusqu'à la place centrale ? */
export const libre = (fin, k) => fin[k] === PLACE;
/** Une couleur au sol où l'on ne roule pas : l'eau, une piste d'avions (longue et noire). */
export const interdit = (r, g, b, long) => (b > r * 2.5 && b > 0.25 && long > 0.2) || (Math.max(r, g, b) < 0.075 && long > 0.9);
const milieu = (c) => [(c % N + 0.5) * PAS - 1, (Math.floor(c / N) + 0.5) * PAS - 1];
/** Le côté du modèle (0 à 5) dans la direction [dx, dz] ; au bord de l'eau, les modèles sont tournés d'un demi-côté. */
export const coteVers = (dx, dz, eau) => ((Math.round((Math.atan2(dz, dx) - (eau ? PI3 / 2 : 0)) / PI3) % 6) + 6) % 6;
/** parts : [{ geo, mat, petit }] ; place : a-t-il une place centrale ? ; rend { parts : les mêmes, coupées par masque (bit k : ôtée quand une rue entre par le côté k ; bit 6 : par n'importe lequel ; bit 7 + k : pour le parking de ce côté), parcs : par côté, [r, s], le milieu du parking et sa rive (1 : à droite en sortant), ou null, ronde : une rue peut-elle faire le tour de la place ? , fin : où s'arrête la rue de chaque côté, masque(x, z) : celui d'un point }. */
export function couloirs(parts, eau, place, entier, mer) { // (entier : rien ne s'enlève, un parking ne va que sur du vide ; mer : un modèle de bord de mer, son plus gros bâtiment reste)
  const haute = mer ? SOL_MER + 0.003 : HAUTE;
  const D = demiLargeurRoute() + BORDURE_ROUTE + 0.01, L = lire(parts.map(({ geo, mat, petit }) => ({ geo, cle: mat, petit }))), bruts = new Map(), M = new Map();
  const K = [0, 1, 2, 3, 4, 5].map((k) => { const a = k * PI3 + (eau ? PI3 / 2 : 0), dx = Math.cos(a), dz = Math.sin(a), S = new Map(); for (let c = 0; c < N * N; c++) { const [x, z] = milieu(c), r = x * dx + z * dz; if (r > PLACE && r < BORD && Math.abs(z * dx - x * dz) < D) S.set(c, r); } return S; });
  const gros = mer && L.bat.reduce((v, b) => (b.aire * b.h > (v ? v.aire * v.h : 0) ? b : v), null), grand = (b) => entier || b === gros || b.aire > 0.05 || b.h > 0.42; for (const b of L.bat) if (grand(b)) b.cells = new Set(b.ms.filter((m) => m.y0 < 0.14).flatMap((m) => [...m.cells])); // (son pied : la rue passe sous la flèche d'une grue)
  const touche = (b, k) => { let r = 0, n = 0; for (const c of b.cells) if (K[k].has(c)) { n++; r = Math.max(r, K[k].get(c)); } return n > 2 ? r : 0; };
  const murs = [...L.bat.filter(grand), ...[...L.plats, ...L.sol].filter((m) => { const C = m.geo.attributes.color, i = m.tri[0]; return C && interdit(C.getX(i), C.getY(i), C.getZ(i), m.et) && (m.cells.size < N * N * 0.18 || C.getZ(i) > 0.1); })];
  const dalles = [...L.plats.filter((m) => m.et >= 0.45 && m.y1 > haute), ...L.sol.filter((m) => m.y1 > haute && m.cells.size < N * N * 0.25)]; // (plus hautes que la rue : elle s'arrête à leur bord)
  // un bâtiment qui barrerait l'entrée dès le bord s'efface de ce côté ; jamais le plus gros du quartier, ni s'il ne fait qu'en découvrir un autre
  const vedette = murs.reduce((v, b) => (b.ms && b.aire * b.h > (v ? v.aire * v.h : 0) ? b : v), null), cedes = K.map((_, k) => {
    const loin = [...murs, ...dalles].filter((b) => touche(b, k) > ENTREE); return !entier && loin.every((b) => b.ms && b !== vedette) ? new Set(loin) : new Set(); });
  if (place) { const S = new Map(); for (let c = 0; c < N * N; c++) { const [x, z] = milieu(c), r = Math.max(...[0, 1, 2, 3, 4, 5].map((k) => x * Math.cos(k * PI3) + z * Math.sin(k * PI3))); if (Math.abs(r - RONDE) < D - 0.01) S.set(c, r); } K.push(S); }
  const fin = K.map((_, k) => Math.min(0.71, Math.max(k < 6 ? PLACE : 0, ...[...murs, ...dalles.filter((m) => k < 6 || m.cells.size >= 900)].filter((b) => !cedes[k]?.has(b)).map((b) => { const r = touche(b, k); return r && r + 0.012; })))), ronde = !!place && !fin[6]; if (!ronde) K.length = 6;
  const libres = K.map((S, k) => new Set([...S].filter(([, r]) => r > fin[k]).map(([c]) => c))), otes = K.map(() => new Set()), marque = (ms, k) => { for (const m of ms) M.set(m, (M.get(m) || 0) | 1 << k); };
  // le parking : le plus près de l'entrée possible, où il gêne le moins, loin des grands bâtiments, des autres rues et de l'eau
  const zones = new Map(libres.entries()), occupe = new Set([...K.flatMap((S) => [...S.keys()]), ...[...murs, ...dalles].flatMap((b) => [...b.cells])]), menus = new Set(L.bat.filter((b) => b.aire > 0.004).flatMap((b) => [...b.cells]));
  const parcs = [0, 1, 2, 3, 4, 5].map((k) => {
    const a = k * PI3 + (eau ? PI3 / 2 : 0), dx = Math.cos(a), dz = Math.sin(a); let choix = null;
    for (let r = 0.67; r > fin[k] + PARC[0] / 2 + 0.02; r -= 0.03) for (const s of [1, -1]) {
      const S = new Set(); for (let u = -PARC[0] / 2; u <= PARC[0] / 2; u += PAS / 2) for (let w = D + 0.01; w <= D + PARC[1] - 0.01; w += PAS / 2) S.add(Math.floor((dx * (r + u) - dz * w * s + 1) / PAS) + N * Math.floor((dz * (r + u) + dx * w * s + 1) / PAS));
      if (commun(S, occupe)) continue; const n = commun(S, menus); if (entier && n) continue; const note = n + (0.67 - r) * 60; if (!choix || note < choix.note) choix = { note, r, s, S };
    }
    if (!choix) return null; zones.set(7 + k, choix.S); otes[7 + k] = new Set(); for (const c of choix.S) occupe.add(c); return [choix.r, choix.s];
  });
  for (const [k, libre] of zones) {
    const O = otes[k], reste = L.bat.filter((b) => { if (!cedes[k]?.has(b) && (grand(b) || commun(b.cells, libre) < 2)) return true; marque(b.ms, k); for (const c of b.cells) O.add(c); return false; });
    for (const m of L.plats) if ((m.et < 0.45 && commun(m.cells, libre) > (m.y1 > haute ? 1 : m.cells.size * 0.12)) || (k === 6 && m.y1 > haute && m.cells.size < 900 && commun(m.cells, libre) > 3)) { marque([m], k); for (const c of m.cells) O.add(c); } // (un parking, une pelouse : avec ce qui est dessus ; une allée qui barrerait la rue de la place)
    for (const b of reste) if (b.aire < 0.02 && commun(b.cells, O) > b.cells.size * 0.45) marque(b.ms, k);
    for (const m of L.plats) if (m.et < 0.2 && commun(m.cells, O) > m.cells.size * 0.4) marque([m], k);
  }
  for (const m of [...L.sol, ...L.plats, ...L.bat.flatMap((b) => b.ms)]) { const q = M.get(m) || 0, p = bruts.get(m.geo) || bruts.set(m.geo, new Map()).get(m.geo); (p.get(q) || p.set(q, []).get(q)).push(...m.tri); }
  return { fin, ronde, parcs, masque: (x, z) => { const c = Math.floor((x + 1) / PAS) + N * Math.floor((z + 1) / PAS); return otes.reduce((s, O, k) => s | (O?.has(c) ? 1 << k : 0), 0); },
    parts: parts.flatMap(({ geo, mat, petit }) => [...(bruts.get(geo) || [])].map(([masque, tri]) => ({ mat, petit, masque, geo: extraire({ geo, tri }) }))) };
}
