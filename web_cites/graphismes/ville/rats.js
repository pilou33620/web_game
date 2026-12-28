// ─────────────────────────────────────────────────────────────
//  Les rats (option « vie ») : quand les poubelles débordent trois mois de suite (ile.sacs), ils s'installent dans un quartier où l'on vit serré (q.rats : depuis combien de mois), puis passent
//  chez les voisins. Moins de clients, plus de malades (environnement.js). On paie un nettoyage (q.propre : le mois où ils peuvent revenir), et ils s'en vont si les déchets sont traités.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';
import { alea } from './simulation.js';

export const RATS = { manque: 0.95, sacs: 3, arrivee: 0.5, voisins: 0.2, depart: 0.25, ventes: 0.75, attrait: 0.6, cadre: 5, malades: 0.02, cout: 400, repit: 12 };
const attire = (q) => ['habitat', 'commerce'].includes(TYPES[q.type].genre);
export function ajuster(v, q) { if (!q.rats) return; v.impots *= RATS.ventes; v.attrait *= RATS.attrait; v.hotel *= RATS.attrait; v.bonheur -= RATS.cadre; }
export const coutRats = (q) => RATS.cout * Math.min(3, q.niveau);
export function deratiser(m, ile, q) {
  if (!q?.rats) return 'Pas de rats ici'; if (ile.tresor < coutRats(q)) return 'Pas assez d’argent'; ile.tresor -= coutRats(q); delete q.rats; q.propre = m.mois + RATS.repit; return '';
}
/** Un mois. Son propre hasard : le reste de la partie n'en est pas décalé. */
export function mois(m, ile, noter) {
  const A = () => alea(m.aleaRats ??= { alea: m.alea }), C = m.carte.cases, avant = ile.quartiers.filter(q => q.rats).length, sales = ile.ratio.dechets < RATS.manque; ile.sacs = sales ? Math.min(6, (ile.sacs || 0) + 1) : Math.max(0, (ile.sacs || 0) - 1);
  for (const q of ile.quartiers) { if (q.propre && q.propre <= m.mois) delete q.propre; if (q.rats && (!attire(q) || q.etat === 'ruine' || (!ile.sacs && A() < RATS.depart))) delete q.rats; else if (q.rats) q.rats++; }
  if (ile.sacs >= RATS.sacs && sales) {
    const L = ile.quartiers.filter(q => q.etat === 'actif' && attire(q) && !q.rats && !q.propre), chez = ile.quartiers.filter(q => q.rats), neufs = L.filter(q => chez.some(x => C[x.c].v.includes(q.c)) && A() < RATS.voisins);
    if (!chez.length && L.length && A() < RATS.arrivee) neufs.push([...L].sort((a, b) => b.niveau - a.niveau || a.c - b.c)[Math.floor(A() * Math.min(4, L.length))]); for (const q of neufs) q.rats = 1;
  }
  const n = ile.quartiers.filter(q => q.rats).length; if (!ile.sacs) delete ile.sacs;
  if (n && !avant) noter('🐀 Les poubelles débordent : des rats envahissent un quartier. Nettoyez-le, et ajoutez un pôle déchets', 'mal'); else if (!n && avant) noter('🐀 Les rats sont partis', 'bon'); else if (n >= 4 && avant < 4) noter(`🐀 Les rats sont dans ${n} quartiers : les clients fuient, des habitants tombent malades`, 'mal');
}
