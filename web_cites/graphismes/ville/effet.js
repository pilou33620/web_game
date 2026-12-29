// ─────────────────────────────────────────────────────────────
//  L'effet avant de bâtir : ce qu'un nouveau quartier changera pour la ville, essayé sur une copie de l'île (celle du journal de l'année), une fois les travaux finis et les logements remplis.
// ─────────────────────────────────────────────────────────────
import { SENSIBILITE, TYPES } from './donnees.js';
import { mesureur } from './annee.js';
import { etat } from './environnement.js';
import { ouvrir } from './gisements.js';
import { attendu, calculer } from './simulation.js';

const RESEAUX = ['elec', 'eau', 'dechets'];
/** L'île telle qu'elle est aujourd'hui : rend essai(type, c) → { relie (une rue ou un quartier de la ville le touche : sinon il ne sert à rien), bonheur, argent (par mois), habitants, emplois, elec, eau, dechets, bouchons, genes et aides : combien de voisins y perdent ou y gagnent, gene : ce qui les gêne le plus },
 *  chaque fois en plus ou en moins ; null pour une merveille. À refaire quand la ville change : la copie ne suit pas. */
export function effets(m, ile) {
  const mesurer = mesureur(m, ile), finir = (i) => { for (const q of i.quartiers) if (q.etat === 'chantier' && !TYPES[q.type].merveille) q.etat = 'actif'; };
  const voir = (a) => { const i = mesurer.ile(), t = i._t; return { ...a, emplois: t.emplois, bouchons: t.congestion, ...Object.fromEntries(RESEAUX.map(r => [r, i.bilan[r].solde])), cadres: new Map(i.quartiers.map(q => [q.c, { type: q.type, cadre: q.cadre, recu: q.recu }])) }; };
  const w = mesurer.monde, durer = (plus) => { const i = mesurer.ile(), E = etat(w); for (const q of i.quartiers) E.air[q.c] = i._air.get(q.c) || 0; i.pop = Math.max(0, i.pop + plus); calculer(w, i); return attendu(w, i); }; // (l'air se salit peu à peu : ici, tel qu'il sera ; les nouveaux logements se remplissent)
  mesurer(finir); const avant = voir(durer(0));
  return (type, c) => {
    if (TYPES[type].merveille) return null;
    mesurer(i => { finir(i); const q = { type, c, niveau: 1, etat: 'actif', specs: [], bon: 0, malus: 0 }; i.quartiers.push(q); if (type === 'mine') ouvrir(w, q); });
    const i = mesurer.ile(); let a = durer(0); const plus = a.habitants - avant.habitants; if (plus) a = durer(plus);
    const apres = voir(a), d = (k) => apres[k] - avant[k], torts = {}; let genes = 0, aides = 0;
    for (const [k, x] of avant.cadres) { const y = apres.cadres.get(k), e = y.cadre - x.cadre; if (e > 0.5) aides++; if (e >= -0.5) continue; genes++; for (const [g, s] of Object.entries(SENSIBILITE[TYPES[x.type].genre] || {})) torts[g] = (torts[g] || 0) + s * ((y.recu[g] || 0) - (x.recu[g] || 0)); }
    return { relie: i._t.serv.has(c), bonheur: Math.round(d('bonheur') * 10) / 10, argent: Math.round(d('argent')), habitants: Math.round(plus), emplois: Math.round(d('emplois')), elec: d('elec'), eau: d('eau'), dechets: d('dechets'), bouchons: Math.round(d('bouchons') * 100) / 100, genes, aides, gene: genes ? Object.entries(torts).sort((p, q) => p[1] - q[1])[0]?.[0] : null };
  };
}
