// ─────────────────────────────────────────────────────────────
//  Former aux bons métiers (option « vie ») : chaque campus enseigne ce qu'on lui demande (q.filiere ; sans choix, un peu de tout). Les diplômés s'ajoutent aux gens de métier de l'île (ile.metiers), dont
//  quelques-uns partent chaque mois. Sans soignants l'hôpital tourne à moitié ; sans ingénieurs, l'usine de pointe ; sans professeurs, les écoles forment moins d'employés qualifiés.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';
import { specialite } from './specialites.js';

export const FORMATION = { parNiveau: 2.5, venus: 40000, depart: 0.02, plancher: 0.5, premiers: 40 };
/** besoin(q) : combien de gens ce quartier emploie. */
export const METIERS = {
  soignants: { icone: '🩺', nom: 'Soignants', manque: 'l’hôpital tourne au ralenti', besoin: (q) => (q.type === 'hopital' ? 40 * q.niveau : 0) },
  ingenieurs: { icone: '🛠️', nom: 'Ingénieurs', manque: 'l’usine de pointe attend', besoin: (q) => (pointe(q) ? 40 : 0) },
  professeurs: { icone: '👩‍🏫', nom: 'Professeurs', manque: 'les écoles forment moins d’employés qualifiés', besoin: (q) => (q.type === 'residentiel' && actives(q).includes('ecole') ? 14 : 0) },
};
const IDS = Object.keys(METIERS), actives = (q) => (q.specs || []).slice(0, q.niveau >= 3 ? 2 : q.niveau >= 2 ? 1 : 0);
export const pointe = (q) => q.type === 'industrie' && !q.usine && (q.niveau >= 3 || actives(q).some(s => specialite('industrie', s)?.pointe));
const marche = (q) => q.etat === 'actif' || (q.etat === 'chantier' && q.apres);
/** { besoin, a, part } de chaque métier : combien il en faut, combien l'île en a (les `premiers` viennent du continent : le premier hôpital tourne sans campus), et la part des postes tenus (0 à 1). */
export function effectifs(ile) { const r = {}; for (const id of IDS) { let b = 0; for (const q of ile.quartiers) if (marche(q)) b += METIERS[id].besoin(q); const a = Math.max(FORMATION.premiers, Math.floor(ile.metiers?.[id] || 0)); r[id] = { besoin: b, a, part: b ? Math.min(1, a / b) : 1 }; } return r; }
/** Pose ile._metiers (lu par ajuster), avant les valeurs du mois. */
export function preparer(ile) { if (!ile.metiers) ile.metiers = Object.fromEntries(Object.entries(effectifs(ile)).map(([id, e]) => [id, e.besoin])); ile._metiers = effectifs(ile); } // (une ville d'avant a déjà ses gens de métier)
const rendement = (ile, id) => FORMATION.plancher + (1 - FORMATION.plancher) * (ile._metiers?.[id].part ?? 1);
export const qualifies = (ile) => rendement(ile, 'professeurs');
export const soins = (ile) => rendement(ile, 'soignants');
export function ajuster(v, q, ile) {
  if (q.type === 'hopital') { const k = rendement(ile, 'soignants'); for (const g of ['sante', 'securite']) if (v.voisinage[g]) v.voisinage[g] = [v.voisinage[g][0] * k, v.voisinage[g][1]]; }
  else if (pointe(q)) { const k = rendement(ile, 'ingenieurs'); for (const r in v.prod) v.prod[r] *= k; }
}
/** Ce qu'un campus forme chaque mois : { métier: diplômés }. */
export function promotion(q) { const n = FORMATION.parNiveau * q.niveau; return q.filiere ? { [q.filiere]: n } : Object.fromEntries(IDS.map(id => [id, n / IDS.length])); }
export function regler(q, id) { if (q?.type !== 'campus') return 'Seulement dans un campus'; if (id && !METIERS[id]) return 'Inconnu'; if (id) q.filiere = id; else delete q.filiere; return ''; }
export function mois(ile, dire) {
  const M = ile.metiers, plus = Object.fromEntries(IDS.map(id => [id, ile.pop / FORMATION.venus])); for (const q of ile.quartiers) if (q.type === 'campus' && q.etat === 'actif' && !q.eteint) for (const [id, n] of Object.entries(promotion(q))) plus[id] += n; // (quelques-uns arrivent d'eux-mêmes)
  for (const id of IDS) M[id] = Math.round((M[id] * (1 - FORMATION.depart) + plus[id]) * 10) / 10;
  const E = effectifs(ile), L = IDS.filter(id => E[id].besoin && E[id].part < 0.6); for (const id of L) if (!ile.penurie?.includes(id)) dire(`${METIERS[id].icone} Il manque des ${METIERS[id].nom.toLowerCase()} (${E[id].a} pour ${E[id].besoin} postes) : ${METIERS[id].manque}. Un campus peut en former`, 'mal'); if (L.length) ile.penurie = L; else delete ile.penurie;
}
