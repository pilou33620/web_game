// ─────────────────────────────────────────────────────────────
//  Les réserves de secours (option « vie ») : un entrepôt (type 'entrepot') garde de la nourriture et du carburant pour les mois où plus rien n'arrive par la mer : tempête, port fermé, blocus.
//  Il se remplit peu à peu au prix du marché, jusqu'où le veut le joueur (ile.consigne, de 0 à 1). Quand l'île est coupée, on y puise ; ce qui manque se paie le double, et la ville râle (ile.privations).
// ─────────────────────────────────────────────────────────────
import { RES, DEMANDE, TYPES } from './donnees.js';

/** mer : la part de ce qu'on mange qui arrive toujours par bateau, même quand les fermes suffisent ; carburant : ce que brûlent camions et ambulances pour 1 000 habitants, et une centrale thermique par niveau ; tiers : ce qu'on remplit par mois. */
export const VIVRES = { mer: 0.5, carburant: 0.5, centrale: 5, tiers: 0.34, double: 2, bonheur: { nourriture: 10, carburant: 4 }, transport: 0.35, courant: 0.8 };
export const RESERVES = { nourriture: { nom: 'Nourriture', icone: '🥫', cap: 40, prix: RES.alimentation.prix }, carburant: { nom: 'Carburant', icone: '⛽', cap: 20, prix: 16 } };
TYPES.entrepot = { nom: 'Entrepôt de secours', icone: '🥫', cat: 'reseaux', genre: 'equipement', cout: 3000, unique: true, entretien: 35, emplois: 40, conso: { elec: 2 }, voisinage: { trafic: [0.5, 1] }, desc: 'De la nourriture et du carburant pour tenir quand la tempête, une épidémie ou un blocus arrête les bateaux.' };
const r1 = (x) => Math.round(x * 10) / 10, brule = (q) => q.type === 'thermique';
/** Ce que l'île peut garder (un entrepôt en chantier ou abîmé garde ce qu'il a ; en ruine, tout est perdu). */
export const capacite = (ile, id) => RESERVES[id].cap * ile.quartiers.reduce((s, q) => s + (q.type === 'entrepot' && q.etat !== 'ruine' ? q.niveau : 0), 0);
export const reserve = (ile, id) => Math.min(ile.reserves?.[id] || 0, capacite(ile, id));
export const consigne = (ile, id) => ile.consigne?.[id] ?? 1;
/** Ce qu'il faudrait trouver ce mois-ci si plus aucun bateau ne passait. */
export function besoin(ile, id) {
  if (id === 'carburant') return r1(ile.pop / 1000 * VIVRES.carburant + Math.max(0, ile.quartiers.reduce((s, q) => s + (q.type === 'thermique' && q.etat === 'actif' ? VIVRES.centrale * q.niveau : 0), 0) - (ile.stocks?.charbon || 0) - (ile.stocks?.petrole || 0))); const b = ile.bilan?.alimentation, mange = ile.pop / 1000 * DEMANDE.alimentation; return r1(mange * VIVRES.mer + (b ? Math.max(0, Math.min(mange * (1 - VIVRES.mer), b.conso - b.prod)) : 0));
}
/** Combien de mois les réserves tiendraient (Infinity : rien à couvrir). */
export const tenir = (ile, id) => { const b = besoin(ile, id); return b > 0 ? r1(reserve(ile, id) / b) : Infinity; };
export function regler(ile, id, part) { if (!RESERVES[id] || !(part >= 0 && part <= 1)) return 'Inconnu'; ile.consigne = { ...ile.consigne, [id]: Math.round(part * 4) / 4 }; return ''; }
const remplir = (ile, id, argent) => { if (!ile.quartiers.some(q => q.type === 'entrepot' && q.etat === 'actif')) return 0; const X = RESERVES[id], cap = capacite(ile, id); return Math.max(0, Math.min(cap * VIVRES.tiers, cap * consigne(ile, id) - reserve(ile, id), Math.max(0, argent) / X.prix)); };
/** Ce que coûtera le remplissage du mois. */
export const frais = (ile) => Math.round(Object.keys(RESERVES).reduce((s, id) => s + remplir(ile, id, ile.tresor - s) * RESERVES[id].prix, 0));
/** Un mois : on puise (coupee : plus rien n'arrive par la mer), ou l'on remplit. noter(texte, genre). */
export function mois(m, ile, coupee, noter) {
  ile._coupee = coupee; const R = {}, avant = ile.privations; delete ile.privations; let cout = 0; const manques = [], tenus = [];
  for (const id in RESERVES) {
    const X = RESERVES[id], s = reserve(ile, id); let n = s;
    if (coupee) { const b = besoin(ile, id), pris = Math.min(s, b); n -= pris; if (pris) tenus.push(X.nom.toLowerCase()); if (b - pris > 0.05) { (ile.privations ??= {})[id] = Math.round((b - pris) / b * 100) / 100; cout += (b - pris) * X.prix * VIVRES.double; manques.push(X.nom.toLowerCase()); } }
    else { const plus = remplir(ile, id, ile.tresor - cout); n += plus; cout += plus * X.prix; }
    if (n > 0) R[id] = r1(n);
  }
  if (Object.keys(R).length) ile.reserves = R; else delete ile.reserves; cout = Math.round(cout); if (cout) { ile.finances.reserves = -cout; ile.tresor -= cout; }
  if (!coupee) return; if (manques.length && !avant) noter(`🧺 Plus rien n’arrive par la mer : ${manques.join(' et ')} au prix double. Un entrepôt de secours plein éviterait cela`, 'mal'); else if (!manques.length && tenus.length) noter(`🥫 Plus rien n’arrive par la mer, mais l’entrepôt de secours nourrit la ville`, 'bon');
}
/** Ce que la pénurie ôte au bonheur. */
export const gene = (ile) => Object.entries(ile.privations || {}).reduce((s, [id, p]) => s + VIVRES.bonheur[id] * p, 0);
export function ajuster(v, q, ile) {
  const p = ile.privations?.carburant; if (!p) return; v.transport *= 1 - VIVRES.transport * p; if (brule(q) && v.prod.elec) v.prod.elec *= 1 - (1 - VIVRES.courant) * p;
}
