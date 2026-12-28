// ─────────────────────────────────────────────────────────────
//  Trop de touristes (option « vie ») : au-delà de TOURISTES.debut visiteurs par habitant, les loyers montent et les habitants râlent. Deux lois y répondent (lois.js) :
//  la taxe de séjour (elle rapporte, et décourage un peu) et les locations de vacances limitées (les logements restent aux habitants).
// ─────────────────────────────────────────────────────────────
export const TOURISTES = { debut: 0.06, plein: 0.18, pop: 2000, bonheur: 8, loyer: 35, taxe: 2, locations: 0.45 };
const locations = (ile) => (ile.lois?.includes('locations_limitees') ? TOURISTES.locations : 1);
/** À quel point la ville déborde de visiteurs : de 0 à 1. */
export const foule = (ile) => Math.max(0, Math.min(1, ((ile.touristes || 0) / Math.max(TOURISTES.pop, ile.pop) - TOURISTES.debut) / (TOURISTES.plein - TOURISTES.debut)));
export const gene = (ile) => TOURISTES.bonheur * foule(ile) * locations(ile);
export const loyers = (ile) => TOURISTES.loyer * foule(ile) * locations(ile);
/** Ce que rapporte la taxe de séjour ce mois-ci. */
export const taxe = (ile, n = ile.touristes || 0) => (ile.lois?.includes('taxe_sejour') ? Math.round(n * TOURISTES.taxe) : 0);
export function mois(ile, noter) {
  const f = foule(ile);
  if (!ile.bondee && f > 0.25) { ile.bondee = true; noter('🧳 Trop de touristes : les loyers montent et les habitants râlent. Taxe de séjour ou locations limitées ? (onglet Lois)', 'mal'); }
  else if (ile.bondee && f < 0.05) { delete ile.bondee; noter('🧳 La ville respire : les habitants retrouvent leurs rues', 'bon'); }
}
