// ─────────────────────────────────────────────────────────────
//  La pêche (option « vie ») : des bateaux partent des ports de l'île et rapportent à manger, selon ce qu'il reste de poissons autour d'elle (ile.poisson, de 0 à 1).
//  Les bancs se refont plus vite à moitié pleins : quatre ou cinq bateaux rapportent toute l'année, dix les vident en deux ans, et il faut deux ans pour les revoir.
// ─────────────────────────────────────────────────────────────
import { MINES } from './mines.js';

export const PECHE = { places: [4, 7, 10], parBateau: 4, emplois: 25, entretien: 12, pousse: 0.14, prise: 0.0155, vide: 0.3, plein: 0.4, reste: 0.12 };
const r3 = (x) => Math.round(x * 1000) / 1000;
export const poisson = (ile) => ile.poisson ?? 1;
/** Combien de bateaux ce port peut armer. */
export const placesPeche = (q) => (q?.type === 'port' ? Math.max(0, PECHE.places[Math.min(3, q.niveau) - 1] - (q._vagues || 0)) : 0); // (q._vagues : les machines à vagues prennent de la place, centrales.js)
const enMer = (q) => (q.etat === 'actif' && !q.eteint && !q.inonde ? Math.min(q.bateaux || 0, placesPeche(q)) : 0);
export const bateaux = (ile) => ile.quartiers.reduce((s, q) => s + enMer(q), 0);
/** Une mine sous la mer (mines.js) fait fuir autant de poissons que quelques bateaux en prennent. */
const pression = (ile, nb) => nb + (!ile._fonds && ile.quartiers.some(q => q.mine && q.etat === 'actif') ? MINES.bateaux : 0);
/** Les bancs dans n mois si l'on garde ce nombre de bateaux. */
export function prevoir(ile, nb = bateaux(ile), n = 24) { let s = poisson(ile); for (let k = 0; k < n; k++) s = suivant(s, pression(ile, nb)); return s; }
const suivant = (s, nb) => Math.max(PECHE.reste, Math.min(1, s + PECHE.pousse * s * (1 - s) - PECHE.prise * nb * s)); // (jamais tout à fait vide : ils peuvent revenir)
export function ajuster(v, q, ile) {
  if (!q.bateaux) return; const n = Math.min(q.bateaux, placesPeche(q)); v.emplois += PECHE.emplois * n; v.entretien += PECHE.entretien * n;
  if (!q.eteint && !q.inonde) v.prod.alimentation = (v.prod.alimentation || 0) + n * PECHE.parBateau * poisson(ile);
}
export function regler(ile, q, n) {
  if (!placesPeche(q)) return 'Seulement dans un port'; if (!Number.isInteger(n) || n < 0) return 'Inconnu'; if (n > placesPeche(q)) return `Ce port abrite ${placesPeche(q)} bateaux au plus`;
  if (n) q.bateaux = n; else delete q.bateaux; return '';
}
/** Un mois : les bancs se refont, moins ce qu'on pêche ; la nouvelle, une fois par passage. */
export function mois(ile, noter) {
  const nb = ile.tempete ? 0 : bateaux(ile), p = pression(ile, nb); if (!p && ile.poisson == null) return; ile.poisson = r3(suivant(poisson(ile), p));
  if (!ile.filets && ile.poisson < PECHE.vide) { ile.filets = true; noter(`🎣 Les filets remontent presque vides : trop de bateaux (${nb}) pour ce qu’il reste de poissons`, 'mal'); }
  else if (ile.filets && ile.poisson > PECHE.plein) { delete ile.filets; noter('🐟 Les bancs de poissons sont revenus autour de l’île', 'bon'); }
  if (!p && ile.poisson >= 0.98) delete ile.poisson;
}
