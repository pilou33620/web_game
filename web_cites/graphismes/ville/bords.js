// ─────────────────────────────────────────────────────────────
//  La mer inutile : la carte s'arrête à quelques cases des dernières terres. Les îles, leurs fleuves et la mer entre elles ne changent pas ; seuls les numéros des cases changent,
//  et une partie sauvegardée sur la grande carte les reçoit au chargement (renumeroter).
// ─────────────────────────────────────────────────────────────

/** Ôte de la grille g (avant creerVille et carteDepuisGrille) la mer du bord à plus de `marge` cases de toute terre. g.anciennes : ancien numéro de case → nouveau (-1 : ôtée). */
export function rogner(g, marge) {
  const loin = new Map(), file = g.cells.filter(c => c.h >= 0), hors = new Set(); for (const c of file) loin.set(c, 0);
  for (const c of file) for (const n of c.n) if (n && !loin.has(n)) { loin.set(n, loin.get(c) + 1); file.push(n); }
  for (const c of g.cells) if (c.n.includes(null) && loin.get(c) > marge) hors.add(c);
  for (const c of hors) for (const n of c.n) if (n && loin.get(n) > marge) hors.add(n); // (de proche en proche depuis le bord : un creux au milieu des îles reste)
  g.anciennes = new Array(g.cells.length).fill(-1); for (const [k, c] of g.map) if (hors.has(c)) g.map.delete(k);
  g.cells = g.cells.filter(c => !hors.has(c)); g.cells.forEach((c, i) => { g.anciennes[c.i] = i; c.i = i; c.n = c.n.map(n => (hors.has(n) ? null : n)); });
  g.chains = (g.chains || []).map(ch => ch.map(i => g.anciennes[i]).filter(i => i >= 0));
  const milieu = (k) => { let a = Infinity, b = -Infinity; for (const c of g.cells) { a = Math.min(a, c[k]); b = Math.max(b, c[k]); } return [(a + b) / 2, (b - a) / 2]; }, [cx, l] = milieu('x'), [cz, h] = milieu('z');
  g.cx = cx; g.cz = cz; g.extent = Math.max(l, h) + 2; return g;
}

// Ce qui, dans une partie, désigne des cases : par ces champs (un numéro, ou des listes de numéros), et par les clés de ces objets.
const CASES = new Set(['c', 'cell', 'de', 'vers', 'a', 'b', 'zone', 'cases', 'cible', 'base', 'degats', 'epaves', 'helico', 'ligne', 'routes', 'avenues', 'pietonnes', 'cyclables', 'feux', 'radars', 'accidents', 'avenue', 'voie', 'merveille', 'veilles']);
const CLES = new Set(['brulees', 'air', 'eau', 'sol', 'depollution', 'sousSol', 'chantiers', 'usures', 'pertes', 'bannis']); // (pertes, bannis : « case~spécialité »)
/** Une partie (lue, pas encore chargée) sauvegardée sur la grande carte passe sur la carte rognée ; sinon, rien. (Les numéros d'île, tout petits, sont ceux de cases ôtées : ils restent.) */
export function renumeroter(m, carte) {
  const N = carte.anciennes; if (!N || m.grille === carte.cases.length) return m; m.grille = carte.cases.length;
  const neuf = (x) => (typeof x === 'number' ? (N[x] >= 0 ? N[x] : x) : Array.isArray(x) ? x.map(neuf) : passer(x));
  function passer(o, nom) {
    if (Array.isArray(o)) return o.map(x => passer(x, nom)); if (!o || typeof o !== 'object') return o; if (nom === 'course') return o; // (la découverte : sa cible est un nombre de points)
    const r = {}; for (const [k, x] of Object.entries(o)) if (CLES.has(nom) && /^\d+(~|$)/.test(k)) { const [c, ...id] = k.split('~'); if (N[c] >= 0) r[[N[c], ...id].join('~')] = passer(x); } else r[k] = CASES.has(k) ? neuf(x) : k === 'postes' && typeof x === 'string' ? x.split(',').map(c => (N[c] >= 0 ? N[c] : c)).join() : passer(x, k);
    return r;
  }
  return Object.assign(m, passer(m));
}
