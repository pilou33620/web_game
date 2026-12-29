// ─────────────────────────────────────────────────────────────
//  Les champs inondables (option « vie ») : le joueur choisit où le fleuve déborde. Une ferme au bord de l'eau (q.inondable) ouvre ses vannes pendant la crue et prend l'eau à la place de deux quartiers proches.
//  Ses récoltes de la saison sont perdues (q.noye : mois restants) et la ville dédommage les fermiers ; le limon laissé par le fleuve donne ensuite une meilleure récolte pendant un an (q.limon : le mois où il s'épuise).
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';

export const INONDABLE = { cout: 800, portee: 4, sauves: 2, noye: 3, limon: 12, gain: 1.35, dedommage: 900, colere: -3, rancune: 12 };
const dist = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.q + a.r - b.q - b.r) + Math.abs(a.r - b.r)) / 2;
export const refus = (m, ile, q) => (q?.type !== 'agricole' ? 'Seulement un quartier agricole' : !m.carte.cases[q.c].bordFleuve ? 'Seulement au bord du fleuve' : q.etat === 'ruine' || q.etat === 'friche' ? 'Le quartier doit être en service' : !q.inondable && ile.tresor < INONDABLE.cout ? 'Pas assez d’argent' : '');
export function amenager(m, ile, q, oui) { if (!!q?.inondable === !!oui) return ''; const r = refus(m, ile, q); if (r) return r; if (oui) { ile.tresor -= INONDABLE.cout; q.inondable = true; } else delete q.inondable; return ''; }
const pret = (q) => q.inondable && q.etat === 'actif';
/** Les quartiers du bord de l'eau que ce champ peut sauver. */
export const proteges = (m, ile, q) => { const C = m.carte.cases; return ile.quartiers.filter(x => x !== q && x.type !== 'centre' && !x.inondable && !TYPES[x.type].fleuve && x.etat === 'actif' && C[x.c].bordFleuve && dist(C[x.c], C[q.c]) <= INONDABLE.portee); };
/** La crue allait noyer q : le champ inondable le plus proche prend l'eau à sa place. bus : ce que chaque champ a déjà bu pendant cette crue. Rend ce champ, ou null. */
export function absorber(m, ile, q, bus) {
  const C = m.carte.cases, f = ile.quartiers.filter(x => x !== q && pret(x) && (bus.get(x) || 0) < INONDABLE.sauves && dist(C[x.c], C[q.c]) <= INONDABLE.portee).sort((a, b) => (bus.get(b) || 0) - (bus.get(a) || 0) || dist(C[a.c], C[q.c]) - dist(C[b.c], C[q.c]) || a.c - b.c)[0]; // (finir de remplir un champ avant d'en noyer un autre)
  if (!f) return null; bus.set(f, (bus.get(f) || 0) + 1); f.noye = INONDABLE.noye; delete f.limon; return f;
}
/** La crue atteint un champ inondable : c'est fait pour ça. */
export const boire = (q, bus) => { if (!pret(q)) return false; if (!bus.has(q)) bus.set(q, 0); q.noye = INONDABLE.noye; delete q.limon; return true; };
/** Après la crue : on dédommage les fermiers, ou ils se fâchent. */
export function dedommager(m, ile, bus, N) {
  if (!bus.size) return; let du = 0, sauves = 0; for (const [q, n] of bus) { du += INONDABLE.dedommage * q.niveau; sauves += n; m.evenements.push({ type: 'champnoye', ile: ile.id, c: q.c }); }
  const n = bus.size, debut = `🌾 Le fleuve déborde dans ${n > 1 ? `vos ${n} champs inondables` : 'votre champ inondable'}${sauves ? ` : ${sauves} quartier${sauves > 1 ? 's' : ''} au sec` : ''}`;
  if (ile.tresor >= du) { ile.tresor -= du; ile._fermiers = du; N(`${debut}. Les fermiers reçoivent ${du.toLocaleString('fr-FR')} €`, 'bon', ile.id); }
  else { for (const q of bus.keys()) (ile.humeurs ??= []).push({ c: q.c, x: INONDABLE.colere, fin: m.mois + INONDABLE.rancune }); N(`${debut}. Mais pas d’argent pour dédommager les fermiers : ils sont furieux`, 'mal', ile.id); }
}
export function ajuster(v, q) { if (q.noye) { delete v.prod.alimentation; delete v.prod.vin; } else if (q.limon) for (const r of ['alimentation', 'vin']) if (v.prod[r]) v.prod[r] *= INONDABLE.gain; }
export function mois(m, ile, noter) {
  for (const q of ile.quartiers) { if (q.noye && --q.noye <= 0) { delete q.noye; q.limon = m.mois + INONDABLE.limon; noter('🌱 L’eau s’est retirée du champ : la terre y donnera un tiers de plus pendant un an', 'bon'); } else if (q.limon && q.limon <= m.mois) delete q.limon; }
}
