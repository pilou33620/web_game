// ─────────────────────────────────────────────────────────────
//  Les robots au travail (option « vie ») : usine par usine (q.robots), le joueur choisit. Deux fois plus de production, mais quatre emplois sur dix disparaissent. Il paie des formations
//  (les ouvriers deviennent des travailleurs qualifiés : ile.talents), ou les licenciés lui en veulent. La loi « Taxe sur les robots » (lois.js) fait payer les usines, qui produisent un peu moins.
// ─────────────────────────────────────────────────────────────
import { DEMANDES } from './vie.js';

export const ROBOTS = { cout: 5000, formation: 2500, gain: 2, gainTaxe: 1.7, emplois: 0.6, elec: 6, entretien: 40, taxe: 200, talents: 120, colere: -3 };
const taxes = (ile) => !!ile.lois?.includes('taxe_robots');
export function ajuster(v, q, ile) {
  if (!q.robots) return; const g = taxes(ile) ? ROBOTS.gainTaxe : ROBOTS.gain; for (const r in v.prod) v.prod[r] *= g;
  v.emplois *= ROBOTS.emplois; v.conso.elec = (v.conso.elec || 0) + ROBOTS.elec * q.niveau; v.entretien += ROBOTS.entretien * q.niveau;
}
export const coutRobots = (q, former) => (ROBOTS.cout + (former ? ROBOTS.formation : 0)) * q.niveau;
/** '' si l'usine peut passer aux robots, sinon la raison. */
export function refus(ile, q, former) {
  if (q?.type !== 'industrie') return 'Seulement une zone industrielle'; if (q.robots || q.specs.includes('robotique')) return 'Déjà robotisée'; if (q.occupe) return 'Occupé par l’ennemi'; if (!ile.techs.includes('automatisation')) return 'Recherche : Robotique et automatisation';
  return q.etat !== 'actif' ? 'Le quartier doit être en service' : ile.tresor < coutRobots(q, former) ? 'Pas assez d’argent' : '';
}
export function installer(m, ile, q, former) {
  const r = refus(ile, q, former); if (r) return r; ile.tresor -= coutRobots(q, former); q.robots = true;
  if (former) ile.talents = (ile.talents || 0) + ROBOTS.talents * q.niveau; else (ile.humeurs ??= []).push({ c: q.c, x: ROBOTS.colere, fin: m.mois + DEMANDES.duree });
  return '';
}
export function retirer(q) { if (!q?.robots) return 'Pas de robots ici'; delete q.robots; return ''; }
export const recette = (ile) => (taxes(ile) ? ile.quartiers.reduce((s, q) => s + (q.robots && q.etat === 'actif' ? ROBOTS.taxe * q.niveau : 0), 0) : 0);
