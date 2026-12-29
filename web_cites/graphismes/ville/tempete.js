// ─────────────────────────────────────────────────────────────
//  La tempête qu'on voit venir (option « vie ») : entre l'annonce (gestion.js) et son arrivée, on a le temps de trois préparatifs parmi quatre (ile.abri). Ce qu'on n'a pas fait se paie quand elle frappe.
//  Le mois de la tempête (ile.tempete), plus aucun bateau ne passe : ni ferries, ni touristes, ni cargos (epidemies.js, portsFermes) ; l'île vit sur ses réserves (vivres.js).
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';

export const TEMPETE = { max: 3, renfort: 1500, courant: 0.6, barques: 0.5, recherche: 0.4, enfants: 4, naufrage: 4, noyes: 0.001 };
const actif = (ile, f) => ile.quartiers.some(q => q.etat === 'actif' && f(q)), port = (q) => q.type === 'port', centrale = (q) => q.type === 'energie' || !!TYPES[q.type].centrale;
const ecole = (q) => q.type === 'campus' || (q.specs || []).includes('ecole');
/** Chaque préparatif : ce qu'il coûte (dit), ce qui arrive sans lui (sans), et si l'île est concernée (si). */
export const PREPARER = {
  bateaux: { icone: '⛵', nom: 'Rentrer les bateaux', dit: 'pas de pêche ce mois-là', sans: 'la moitié des bateaux coulés, port et plage abîmés', si: (ile) => actif(ile, q => port(q) || q.type === 'tourisme') },
  ferries: { icone: '⛴️', nom: 'Arrêter les ferries', dit: 'personne en mer', sans: 'un ferry pris dans les vagues', si: (ile, m) => actif(ile, port) && m.ferries.some(k => k.split('|').includes(`${ile.id}`)) },
  ecoles: { icone: '🏫', nom: 'Fermer les écoles', dit: 'recherche −60 % ce mois-là', sans: 'des enfants blessés', si: (ile) => actif(ile, ecole) },
  centrales: { icone: '⚡', nom: 'Protéger les centrales', dit: `${TEMPETE.renfort.toLocaleString('fr-FR')} €`, sans: 'courant −40 % ce mois-là', cout: TEMPETE.renfort, si: (ile) => actif(ile, centrale) },
};
/** La tempête annoncée sur l'île, ou undefined. */
export const alerte = (m, ile) => (m.vie ? m.alertes?.find(a => a.type === 'tempete' && a.mois > m.mois && a.iles.includes(ile.id)) : undefined);
export const proposes = (m, ile) => Object.keys(PREPARER).filter(id => PREPARER[id].si(ile, m));
/** Fait (oui) ou défait un préparatif ; '' ou la raison du refus. */
export function preparer(m, ile, id, oui) {
  const P = PREPARER[id], L = (ile.abri || []).filter(x => x !== id), avait = ile.abri?.includes(id); if (!P) return 'Inconnu'; if (!alerte(m, ile)) return 'Aucune tempête annoncée'; if (!!oui === !!avait) return '';
  if (oui) { if (!P.si(ile, m)) return 'Votre île n’est pas concernée'; if (L.length >= TEMPETE.max) return `${TEMPETE.max} préparatifs au plus : le temps manque`; if (P.cout && ile.tresor < P.cout) return 'Pas assez d’argent'; L.push(id); }
  if (P.cout) ile.tresor += oui ? -P.cout : P.cout; if (L.length) ile.abri = L; else delete ile.abri; return '';
}
/** Le port et les hôtels de la plage sont-ils à l'abri ? (gestion.js : le quartier que la tempête allait abîmer) */
export const abrite = (ile, q) => !!ile.abri?.includes('bateaux') && (port(q) || q.type === 'tourisme');
/** Le début du mois : la tempête d'hier est passée. */
export function passer(m, N) { for (const ile of m.iles) if (ile.tempete) { delete ile.tempete; N('🌤️ La tempête est passée : les bateaux repartent', 'bon', ile.id); } }
/** Elle épargne l'île (garde-côtes, grand phare) : les préparatifs n'auront pas servi. */
export const manquer = (ile) => { delete ile.abri; };
/** Elle frappe l'île : ce qui n'était pas prêt en souffre. */
export function frapper(m, ile, N) {
  const L = ile.abri || [], hopital = actif(ile, q => q.type === 'hopital'), rates = proposes(m, ile).filter(id => !L.includes(id)), mal = []; delete ile.abri; ile.tempete = { L };
  const perdre = (n) => { const p = Math.min(ile.bonheur, hopital ? n / 2 : n); ile.bonheur -= p; };
  if (rates.includes('bateaux')) { let n = 0; for (const q of ile.quartiers) if (q.bateaux) { const k = Math.ceil(q.bateaux * TEMPETE.barques); n += k; if (!(q.bateaux -= k)) delete q.bateaux; } if (n) mal.push(`${n} bateau${n > 1 ? 'x' : ''} coulé${n > 1 ? 's' : ''}`); }
  if (rates.includes('ferries')) { perdre(TEMPETE.naufrage); const n = Math.round(ile.pop * TEMPETE.noyes); ile.pop -= n; mal.push(`un ferry en détresse${n ? ` (${n} victime${n > 1 ? 's' : ''})` : ''}`); }
  if (rates.includes('ecoles')) { perdre(TEMPETE.enfants); mal.push('des enfants blessés'); }
  if (rates.includes('centrales')) mal.push('des lignes électriques arrachées');
  m.evenements.push({ type: 'tempetefrappe', ile: ile.id, rates });
  N(mal.length ? `🌪️ La tempête frappe : ${mal.join(', ')}. Plus aucun bateau ne passe ce mois-ci` : '🌪️ La tempête frappe, mais tout était prêt. Plus aucun bateau ne passe ce mois-ci', mal.length ? 'mal' : 'bon', ile.id);
}
export function ajuster(v, q, ile) {
  const T = ile.tempete; if (!T) return; if (port(q)) delete v.prod.alimentation; // (rentrés ou non, personne ne pêche)
  if (centrale(q) && v.prod.elec && !T.L.includes('centrales')) v.prod.elec *= TEMPETE.courant; if (T.L.includes('ecoles') && v.recherche) v.recherche *= TEMPETE.recherche;
}
