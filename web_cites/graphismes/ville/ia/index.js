// ─────────────────────────────────────────────────────────────
//  Les IA des îles (spécification des IA du City Builder) : chaque île IA a un dirigeant (dirigeants.js) et 8 IA spécialisées.
//  Le mois d'une île IA, dans l'ordre : crise → trésorier → stratège → spécialisations et recherche → bâtisseur (+ urbaniste) ;
//  puis, pour tout l'archipel : négociant, diplomate. L'état-major militaire est dans militaire.js (mode militaire).
// ─────────────────────────────────────────────────────────────
import { crise } from './crise.js';
import { tresorier } from './tresorier.js';
import { stratege } from './stratege.js';
import { specialisations, choixTechIA } from './specialisation.js';
import { batisseur } from './batisseur.js';
import { commerceIA } from './negociant.js';
import { relations } from './diplomate.js';
import { transportsIA } from '../transports.js'; // transports
import { fermerNuit, genesNuit, ouvrirNuit, veille } from '../simulation.js';
import { genes, penser, reserve } from './dirigeants.js';

/** Le mois des IA (après moisIle de chaque île, avant le mode militaire). */
export function mois(m) {
  for (const ile of m.iles) {
    if (!ile.ia) continue;
    crise(m, ile);
    if (tresorier(m, ile)) continue;
    stratege(m, ile);
    if (!specialisations(m, ile)) continue;
    batisseur(m, ile);
    transportsIA(m, ile); // transports (un réglage par trimestre au plus)
    if (m.vie) nuitIA(m, ile);
  }
  commerceIA(m);
  relations(m);
}
/** La ville la nuit, une fois par an : un quartier de plus reste ouvert loin des logements (plus volontiers chez un commerçant) ; il referme si la délinquance s'y installe. */
function nuitIA(m, ile) {
  if (m.mois % 12 !== ile.id % 12) return; const Q = ile.quartiers.filter(q => q.etat === 'actif' && veille(q)), mal = Q.find(q => q.nuit && q.delits > 60);
  if (mal) { fermerNuit(m, ile, mal.c); return penser(m, ile, 'Urbaniste', 'Trop de vols la nuit : un quartier referme plus tôt'); }
  if (ile.pop < 6000 || ile.tresor < reserve(m, ile) + 3000 || Q.filter(q => q.nuit).length >= Math.round(ile.pop / 15000 + 2 * genes(m, ile).commerce)) return;
  const c = Q.filter(q => !q.nuit).map(q => ({ c: q.c, n: genesNuit(m, ile, q.c) })).sort((a, b) => a.n - b.n || a.c - b.c)[0]; if (c && c.n <= 2 && !ouvrirNuit(m, ile, c.c)) penser(m, ile, 'Urbaniste', 'Bars et enseignes : un quartier reste ouvert la nuit');
}
/** La prochaine technologie d'une île IA (id, ou null). */
export const recherche = (m, ile) => choixTechIA(m, ile);
