// ─────────────────────────────────────────────────────────────
//  Les immeubles qu'on améliore (option « vie ») : des logements isolés (q.isole) se chauffent avec un tiers de courant en moins et se louent un peu plus cher ;
//  les toits d'un quartier (q.toit) portent des potagers, qui nourrissent la ville et la rafraîchissent, ou des terrasses, qui attirent les visiteurs mais font du bruit le soir.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';

export const ISOLER = { nom: 'Logements isolés', icone: '🧱', cout: 1200, hiver: 0.67, loyer: 8 };
/** alimentation, attrait et loisir : par niveau du quartier ; frais : degrés de chaleur en moins ; bruit : pour lui-même. */
export const TOITS = {
  potager: { nom: 'Des potagers', icone: '🥬', cout: 900, entretien: 6, alimentation: 2, frais: 1.5, bonheur: 0.5 },
  terrasse: { nom: 'Des terrasses', icone: '⛱️', cout: 1100, entretien: 8, attrait: 3, loisir: 0.5, bruit: 0.7 },
};
const GENRES = ['habitat', 'commerce', 'savoir'], taille = (q) => Math.min(3, q.niveau);
const refus = (ile, q, cout) => (q.occupe ? 'Occupé par l’ennemi' : q.etat !== 'actif' ? 'Le quartier doit être en service' : ile.tresor < cout ? 'Pas assez d’argent' : '');

export const coutIsoler = (q) => ISOLER.cout * taille(q);
export const refusIsoler = (ile, q) => (!q || TYPES[q.type].genre !== 'habitat' ? 'Seulement des logements' : q.isole ? 'Déjà fait' : refus(ile, q, coutIsoler(q)));
export function isoler(ile, q) { const r = refusIsoler(ile, q); if (r) return r; ile.tresor -= coutIsoler(q); q.isole = true; return ''; }

export const coutToit = (q, id) => TOITS[id].cout * taille(q);
export const refusToit = (ile, q, id) => (!TOITS[id] ? 'Inconnu' : !q || q.type === 'centre' || TYPES[q.type].merveille || !GENRES.includes(TYPES[q.type].genre) ? 'Seulement des logements, des commerces et des écoles' : q.toit === id ? 'Déjà fait' : refus(ile, q, coutToit(q, id)));
export function amenager(ile, q, id) { const r = refusToit(ile, q, id); if (r) return r; ile.tresor -= coutToit(q, id); q.toit = id; return ''; }
export function vider(q) { if (!q?.toit) return 'Rien sur ces toits'; delete q.toit; return ''; }

export function ajuster(v, q, ile) {
  if (q.isole && ile._meteo?.chauffage > 1 && v.conso.elec) v.conso.elec *= ISOLER.hiver;
  const T = TOITS[q.toit]; if (!T) return; const n = taille(q); v.entretien += T.entretien * n; v.bonheur += T.bonheur || 0;
  if (T.alimentation) v.prod.alimentation = (v.prod.alimentation || 0) + T.alimentation * n; // (des bacs bien tenus : toute l'année)
  if (T.attrait) { v.attrait += T.attrait * n; v.loisir += T.loisir * n; const o = v.voisinage.bruit || [0, 0]; v.voisinage.bruit = [o[0] + T.bruit, o[1]]; }
}
/** Ce que les toits ôtent à la chaleur du quartier (chaleur.js). */
export const frais = (q) => TOITS[q.toit]?.frais || 0;
