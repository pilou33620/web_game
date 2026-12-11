// Le Trésorier : impôts, budget des services, emprunts, réparations (spécification des IA, § 5).
import { TYPES, PROFILS, VOISINAGE, RES } from '../donnees.js';
import { specialitesDe } from '../specialites.js';
import * as G from '../gestion.js';
import * as Env from '../environnement.js';
import * as Mil from '../militaire.js';
import { alea, cle, nom, modRel, noter, occupation, signer, port, distIles, dist, slots, EDUC, valeurs, choixSpecialites, specialiser, despecialiser, ameliorer, construire, coutAmelioration, poserRoute, poserArret, reconstruire, techsDispo, relation, embargo, transport, prixIA, ouvrirFerry, coutFerry, lignes } from '../simulation.js';

/** Les finances du mois ; true : l'île ne fait rien d'autre ce mois-ci. */
export function tresorier(m, ile) {
  const net = Object.values(ile.finances || {}).reduce((a, b) => a + b, 0);
  if ((ile.tresor < 0 || (net < 0 && ile.tresor < 20000 && ile.bonheur > 45)) && ile.taux < 15) ile.taux++; // (dans le rouge : on relève)
  else if (ile.bonheur > 70 && ile.taux < 14) ile.taux++;
  else if ((ile.bonheur < 50 || ile.tresor > 60000) && ile.taux > 5) ile.taux--; // (trop riche : on rend aux habitants)
  for (const q of ile.quartiers) if (q.etat === 'ruine' && ile.tresor > TYPES[q.type].cout) reconstruire(m, ile, q.c);
  return G.iaGestion(m, ile, net) || ile.tresor < 1500; // (budget, réparations ; en facile, un mois de pause sur quatre)
}
