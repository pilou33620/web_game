// ─────────────────────────────────────────────────────────────
//  Les lignes aériennes (option « vie ») : une île qui a un aéroport ouvre des vols vers les îles de son choix. Les vols de vacances partent d'avril à septembre et amènent des touristes ;
//  les vols d'affaires volent toute l'année et rapportent aux deux îles, à la mesure de leurs habitants. État : ile.vols = [{ vers, genre }].
// ─────────────────────────────────────────────────────────────
import { portsFermes } from './epidemies.js';
import { calculer, embargo, modRel, noter, relation } from './simulation.js';
import { genes, penser, reserve } from './ia/dirigeants.js';

/** mois : ceux où l'on vole (0 : janvier) ; envie : combien de fois plus de touristes entre les deux îles ; recette : € par mois et par habitant de la plus petite des deux ; retour : la part de l'autre île ; co2 : kt par mois de vol. */
export const VOLS = {
  vacances: { nom: 'Vols de vacances', icone: '🏖️', cout: 2000, entretien: 90, mois: [3, 8], envie: 3, recette: 0, co2: 0.6 },
  affaires: { nom: 'Vols d’affaires', icone: '💼', cout: 3000, entretien: 160, mois: [0, 11], envie: 1.3, recette: 0.02, retour: 0.5, co2: 0.8 },
};
export const PAR_NIVEAU = 2, piste = 1.3; // (lignes par niveau d'aéroport ; une piste aussi de l'autre côté : le vol rapporte et attire plus)
const aeroport = (ile) => ile.quartiers.find(q => q.type === 'aerodrome' && q.etat === 'actif');
export const volsMax = (ile) => (aeroport(ile)?.niveau || 0) * PAR_NIVEAU;
export const enSaison = (m, genre) => { const k = ((m.mois % 12) + 12) % 12, [a, b] = VOLS[genre].mois; return k >= a && k <= b; };
/** La ligne vole ce mois-ci, ou ce qui la cloue au sol. */
export function auSol(m, ile, v) {
  const b = m.iles[v.vers], k = ile.vols.indexOf(v); return !aeroport(ile) ? 'aéroport à l’arrêt' : k >= volsMax(ile) ? 'aéroport trop petit' : !enSaison(m, v.genre) ? 'hors saison' : embargo(m, ile.id, b.id) || relation(m, ile.id, b.id) < -30 ? `${b.nom} refuse l’atterrissage` : portsFermes(ile) || portsFermes(b) ? 'épidémie' : m.guerres?.some(g => [g.a, g.b].includes(ile.id) || [g.a, g.b].includes(b.id)) ? 'guerre' : '';
}
export function refusVol(m, ile, vers, genre) {
  const b = m.iles[vers]; return !b || b === ile || !VOLS[genre] ? 'Île inconnue' : !aeroport(ile) ? 'Il faut un aéroport en service' : ile.vols?.some(v => v.vers === vers) ? 'Vous y volez déjà' : (ile.vols?.length || 0) >= volsMax(ile) ? 'Aéroport trop petit : améliorez-le' : embargo(m, ile.id, vers) || relation(m, ile.id, vers) < -30 ? `${b.nom} refuse la ligne` : ile.tresor < VOLS[genre].cout ? 'Pas assez d’argent' : '';
}
export function ouvrirVol(m, ile, vers, genre) {
  const r = refusVol(m, ile, vers, genre); if (r) return r; const b = m.iles[vers]; ile.tresor -= VOLS[genre].cout; (ile.vols ??= []).push({ vers, genre }); modRel(m, ile.id, vers, 2);
  if ([ile.id, vers].includes(m.joueur)) noter(m, `✈️ ${VOLS[genre].nom} de ${ile.nom} vers ${b.nom}`, 'bon'); calculer(m, ile); return '';
}
export function fermerVol(m, ile, vers) { if (!ile.vols?.some(v => v.vers === vers)) return 'Pas de vol'; ile.vols = ile.vols.filter(v => v.vers !== vers); calculer(m, ile); return ''; }
const mieux = (b) => (aeroport(b) ? piste : 1);
/** Ce que la ligne v rapporte à l'île qui l'a ouverte, un mois où elle vole. */
export const recetteVol = (m, ile, v) => Math.round(Math.min(ile.pop, m.iles[v.vers].pop) * VOLS[v.genre].recette * mieux(m.iles[v.vers]));
/** Combien de fois plus volontiers les touristes vont de l'île a à l'île b, et de b à a. */
export function envie(m, a, b) { let x = 1; for (const [i, k] of [[a, b], [b, a]]) for (const v of i.vols || []) if (v.vers === k.id && !auSol(m, i, v)) x = Math.max(x, VOLS[v.genre].envie * mieux(k)); return x; }
export const entretien = (ile) => (ile.vols || []).reduce((s, v) => s + VOLS[v.genre].entretien, 0);
/** Le CO₂ des avions du mois. */
export const co2 = (m, ile) => (ile.vols || []).reduce((s, v) => s + (auSol(m, ile, v) ? 0 : VOLS[v.genre].co2), 0);
/** Ce que les vols rapportent à l'île ce mois-ci : les siens, et sa part de ceux des autres vers elle. */
export function recettes(m, ile) {
  let n = 0; for (const i of m.iles) for (const v of i.vols || []) if ((i === ile || v.vers === ile.id) && !auSol(m, i, v)) n += recetteVol(m, i, v) * (i === ile ? 1 : VOLS[v.genre].retour || 0); return Math.round(n);
}
/** Une île de l'IA, deux fois par an : une ligne de plus vers l'île amie la plus peuplée ; pour les touristes si elle a des lits, sinon pour les affaires. */
export function volsIA(m, ile) {
  if (m.mois % 6 !== ile.id % 6 || (ile.vols?.length || 0) >= volsMax(ile) || ile.tresor < reserve(m, ile) + 3 * VOLS.affaires.cout) return;
  const genre = ile._t.hotel > 400 && genes(m, ile).commerce > 0.4 ? 'vacances' : 'affaires', b = m.iles.filter(b => !refusVol(m, ile, b.id, genre) && (genre === 'vacances' || recetteVol(m, ile, { vers: b.id, genre }) > VOLS.affaires.entretien)).sort((x, y) => y.pop - x.pop || x.id - y.id)[0];
  if (b && !ouvrirVol(m, ile, b.id, genre)) penser(m, ile, 'Négociant', `Des vols vers ${b.nom}`);
}
