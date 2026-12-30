// ─────────────────────────────────────────────────────────────
//  Le grand froid (option « vie ») : un mois de neige ou de verglas bloque les rues. Des équipes déneigent un quartier et ses voisins, dans l'ordre que choisit le joueur (ile.deneiger), ou d'abord
//  celui qu'il montre (q.sel). Les autres attendent (q.enneige) : moins de travail, moins de clients, l'ambulance n'arrive pas. On peut acheter des chasse-neige (ile.engins). L'eau et le courant passent toujours.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';
import { dist } from './simulation.js';

export const FROID = { equipes: 1, parQuartiers: 10, cout: 2500, entretien: 30, max: 8, prod: 0.6, impots: 0.7, visites: 0.6, soins: 0.3, cadre: 4 };
const SECOURS = ['hopital', 'securite', 'campus'];
/** Par où passent les chasse-neige d'abord. */
export const DENEIGER = {
  secours: { icone: '🚑', nom: 'Hôpitaux et secours', qui: (q) => SECOURS.includes(q.type) },
  travail: { icone: '🏭', nom: 'Commerces et usines', qui: (q) => ['commerce', 'industrie'].includes(TYPES[q.type].genre) },
  logements: { icone: '🏠', nom: 'Logements', qui: (q) => TYPES[q.type].genre === 'habitat' },
};
/** Les rues sont-elles prises par la neige ou le verglas ce mois-ci ? */
export const gele = (m) => !!m.vie && ['neige', 'gel'].includes(m.meteo);
export const bloquable = (q) => q.type !== 'centre' && TYPES[q.type].cat !== 'reseaux' && !['reserve', 'agricole'].includes(q.type) && !TYPES[q.type].merveille && !TYPES[q.type].sauvage && q.etat !== 'ruine';
export const equipes = (ile) => FROID.equipes + Math.ceil(ile.quartiers.length / FROID.parQuartiers) + (ile.engins || 0);
/** Les quartiers L dans l'ordre où passent les équipes (id : une clé de DENEIGER) : celui que le joueur a montré, son choix, les secours, puis du centre vers les bords. */
export function trier(m, ile, L, id) {
  const C = m.carte.cases, o = C[ile.quartiers[0].c], P = DENEIGER[id] || DENEIGER.secours, rang = (q) => (q.sel ? 0 : P.qui(q) ? 1 : SECOURS.includes(q.type) ? 2 : 3);
  return L.sort((a, b) => rang(a) - rang(b) || dist(C[a.c], o) - dist(C[b.c], o) || a.c - b.c);
}
/** Dit quels quartiers restent sous la neige (lu par calculer, avant les valeurs). */
export function deblayer(m, ile) {
  for (const q of ile.quartiers) if (q.enneige) delete q.enneige; if (!gele(m)) return;
  const C = m.carte.cases, L = trier(m, ile, ile.quartiers.filter(bloquable), ile.deneiger), faits = new Set(); let n = equipes(ile);
  for (const q of L) { if (faits.has(q)) continue; if (!n--) break; faits.add(q); for (const x of L) if (C[q.c].v.includes(x.c)) faits.add(x); }
  for (const q of L) if (!faits.has(q)) q.enneige = true;
}
export function ajuster(v, q) {
  if (!q.enneige) return; for (const r in v.prod) v.prod[r] *= FROID.prod; for (const r in v.besoin) v.besoin[r] *= FROID.prod; v.impots *= FROID.impots; v.attrait *= FROID.visites; v.loisir *= FROID.visites; v.transport *= FROID.visites; v.bonheur -= FROID.cadre;
  for (const g of ['sante', 'securite']) if (v.voisinage[g]) v.voisinage[g] = [v.voisinage[g][0] * FROID.soins, v.voisinage[g][1]];
}
export function regler(ile, id) { if (!DENEIGER[id]) return 'Inconnu'; ile.deneiger = id; return ''; }
export function saler(q, oui) { if (!q || !bloquable(q)) return 'Rien à déneiger ici'; if (oui) q.sel = true; else delete q.sel; return ''; }
export function acheter(ile) { if ((ile.engins || 0) >= FROID.max) return `${FROID.max} chasse-neige au plus`; if (ile.tresor < FROID.cout) return 'Pas assez d’argent'; ile.tresor -= FROID.cout; ile.engins = (ile.engins || 0) + 1; return ''; }
export const frais = (ile) => FROID.entretien * (ile.engins || 0);
/** Un mois : la neige arrive, ou fond. */
export function mois(m, ile, noter) {
  const n = ile.quartiers.filter(q => q.enneige).length;
  if (gele(m) && !ile.givre) { ile.givre = true; m.evenements.push({ type: 'grandfroid', ile: ile.id, bloques: n }); noter(n ? `❄️ Grand froid : ${n} quartier${n > 1 ? 's' : ''} sous la neige. Choisissez par où passent les chasse-neige (onglet Besoins)` : '❄️ Grand froid, mais toutes les rues sont déneigées', n ? 'mal' : 'bon'); }
  else if (!gele(m) && ile.givre) { delete ile.givre; noter('🌤️ La neige a fondu : toutes les rues sont libres', 'bon'); }
}
