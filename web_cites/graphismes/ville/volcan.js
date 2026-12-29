// ─────────────────────────────────────────────────────────────
//  Vivre avec le volcan : à VOLCAN.pied cases du cratère, une centrale géothermique (centrales.js) donne deux fois plus de courant qu'ailleurs, mais elle est sur le chemin de la
//  prochaine coulée (catastrophes.js). Après une éruption, les cendres rendent la terre plus riche pendant cinq ans (option « vie » ; ile.cendres : le mois où cela s'arrête).
// ─────────────────────────────────────────────────────────────
import { volcanDe } from './catastrophes.js';

export const VOLCAN = { pied: 3, cendres: 5, mois: 60, recolte: 0.4 };
const dist = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.q + a.r - b.q - b.r) + Math.abs(a.r - b.r)) / 2;
/** La distance de la case c au cratère de l'île ; Infinity sans volcan. */
export const duCratere = (m, ile, c) => { const v = volcanDe(m, ile.id); return v == null ? Infinity : dist(m.carte.cases[v], m.carte.cases[c]); };
export const auPied = (m, ile, c) => duCratere(m, ile, c) <= VOLCAN.pied;
/** La terre de la case c est-elle enrichie par les cendres ? */
export const fertile = (m, ile, c) => (ile.cendres || 0) > m.mois && duCratere(m, ile, c) <= VOLCAN.cendres;
/** L'éruption vient d'avoir lieu. */
export function cendrer(m, ile, noter) { if (!m.vie) return; ile.cendres = m.mois + VOLCAN.mois; noter(`🌋 Les cendres enrichissent la terre : récoltes +${VOLCAN.recolte * 100} % à ${VOLCAN.cendres} cases du volcan pendant 5 ans`, 'bon', ile.id); }
/** q._cendres : posé par calculer. */
export function ajuster(v, q) { if (q._cendres && q.type === 'agricole' && q.niveau < 3 && v.prod.alimentation) v.prod.alimentation *= 1 + VOLCAN.recolte; }
