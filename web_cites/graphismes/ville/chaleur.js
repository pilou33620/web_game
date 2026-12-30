// ─────────────────────────────────────────────────────────────
//  La chaleur en ville (option « vie ») : l'été, et surtout pendant une canicule, les quartiers serrés et sans arbres étouffent. La nature, l'eau et les toits blancs (q.blanc) les rafraîchissent.
//  q._chaud : sa chaleur de 0 à 10, calculée toute l'année pour que le joueur prévoie ; au-delà de CHALEUR.seuil, ses habitants en souffrent.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';
import { degres } from './climat.js';
import { frais } from './toits.js';
import { frais as ombre } from './arbres.js';
import { occupation } from './simulation.js';

export const CHALEUR = { seuil: 5, niveau: 1.4, mur: 0.5, nature: 1.5, eau: 1.5, blanc: 2.5, climat: 0.5, canicule: 1, secheresse: 0.7, ete: 0.35, cadre: 2.2, max: 7, clim: 0.08, cout: 500 };
const VERT = ['reserve', 'parc', 'agricole', 'marais', 'bassin'];
const peuple = (q) => ['habitat', 'commerce'].includes(TYPES[q.type].genre);
/** La chaleur du quartier q (0 à 10). */
export function chaleur(m, ile, q) {
  if (VERT.includes(q.type)) return 0; const c = m.carte.cases[q.c], occ = occupation(m); let murs = 0; for (const n of c.v) { const x = occ.get(n)?.q; if (x && !VERT.includes(x.type)) murs++; }
  const x = CHALEUR.niveau * Math.min(3, q.niveau) + CHALEUR.mur * murs + CHALEUR.climat * Math.max(0, degres(m) - 1) - CHALEUR.nature * Math.min(3, q.recu?.nature || 0) - (c.cote || c.bordFleuve ? CHALEUR.eau : 0) - (q.blanc ? CHALEUR.blanc : 0) - frais(q) - ombre(q);
  return Math.round(Math.max(0, Math.min(10, x)) * 10) / 10;
}
/** À quel point il fait chaud ce mois-ci : 0 hors de l'été, 1 en pleine canicule. */
export const force = (ile) => (ile.evts?.canicule ? CHALEUR.canicule : ile.secheresse ? CHALEUR.secheresse : ile._meteo?.saison === 'ete' ? CHALEUR.ete : 0);
/** Ce que la chaleur ôte au cadre de vie du quartier (points), et la climatisation ajoutée à ses valeurs v. cadre : le sien sans elle (elle ne fait jamais abandonner un quartier). */
export function souffrir(m, ile, q, v, cadre) {
  q._chaud = chaleur(m, ile, q); const trop = peuple(q) ? (q._chaud - CHALEUR.seuil) * force(ile) : 0; if (trop <= 0) return 0;
  if (v.conso.elec) v.conso.elec *= 1 + CHALEUR.clim * trop; return Math.max(0, Math.min(CHALEUR.max, CHALEUR.cadre * trop, cadre + 13));
}
/** Les quartiers où l'on étouffe (ou étouffera l'été venu), les plus chauds d'abord. */
export const etouffants = (ile) => ile.quartiers.filter(q => q.etat === 'actif' && peuple(q) && q._chaud > CHALEUR.seuil).sort((a, b) => b._chaud - a._chaud || a.c - b.c);
export const coutBlanc = (q) => CHALEUR.cout * Math.min(3, q.niveau);
export function refusBlanc(ile, q) { return !q || !peuple(q) ? 'Seulement des logements et des commerces' : q.blanc ? 'Déjà fait' : q.occupe ? 'Occupé par l’ennemi' : q.etat !== 'actif' ? 'Le quartier doit être en service' : ile.tresor < coutBlanc(q) ? 'Pas assez d’argent' : ''; }
export function blanchir(ile, q) { const r = refusBlanc(ile, q); if (r) return r; ile.tresor -= coutBlanc(q); q.blanc = true; return ''; }
/** La nouvelle de l'été, une fois par canicule. */
export function mois(ile, noter) {
  if (!ile.evts?.canicule) return; const n = etouffants(ile).length;
  if (n) noter(`🌡️ On étouffe dans ${n} quartier${n > 1 ? 's' : ''} : un parc ou une réserve à côté, ou des toits blancs, les rafraîchissent`, 'mal');
}
