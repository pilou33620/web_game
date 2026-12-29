// ─────────────────────────────────────────────────────────────
//  La foudre (option « vie ») : les mois d'orage, des éclairs frappent les villes. Une ligne électrique touchée coupe sa centrale tout le mois (q.foudroye) ; un quartier touché est endommagé, comme après une
//  tempête. Un paratonnerre (q.paratonnerre) attire l'éclair et protège tout ce qui est à FOUDRE.rayon cases. Rien ne tombe quand les catastrophes sont coupées.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';
import { CATASTROPHES, endommager } from './gestion.js';
import { alea, dist } from './simulation.js';

export const FOUDRE = { nom: 'Paratonnerre', icone: '⚡', cout: 600, entretien: 4, rayon: 2, parQuartiers: 12, max: 3, ligne: 3 }; // (parQuartiers : un éclair par orage pour tant de quartiers ; ligne : une ligne électrique attire trois fois plus)
const debout = (q) => q.etat !== 'ruine' && !TYPES[q.type].sauvage && !TYPES[q.type].merveille;
/** Le quartier dont le paratonnerre protège la case c, ou undefined. */
export const abri = (m, ile, c) => { const C = m.carte.cases; return ile.quartiers.find(q => q.paratonnerre && q.etat !== 'ruine' && dist(C[q.c], C[c]) <= FOUDRE.rayon); };
/** Ce que la foudre peut toucher : [{ c, q, ligne }], les lignes électriques comprises. */
const cibles = (ile) => ile.quartiers.filter(q => q.etat === 'actif' && debout(q)).flatMap(q => [...(q.type === 'centre' ? [] : [{ c: q.c, q }]), ...(q.ligne ? Array(FOUDRE.ligne).fill({ q, ligne: true }) : [])]);
/** Les quartiers et les lignes de l'île, et combien sont à l'abri : { quartiers, lignes, abrites, lignesAbritees }. */
export function protection(m, ile) {
  const Q = ile.quartiers.filter(q => debout(q) && q.type !== 'centre'), L = ile.quartiers.filter(q => q.ligne); return { quartiers: Q.length, abrites: Q.filter(q => abri(m, ile, q.c)).length, lignes: L.length, lignesAbritees: L.filter(q => q.ligne.every(c => abri(m, ile, c))).length };
}
/** Ce qu'un paratonnerre posé en c mettrait à l'abri de plus : { quartiers, lignes (cases de lignes électriques) }. */
export function gagne(m, ile, c) {
  const C = m.carte.cases, neuf = (x) => dist(C[x], C[c]) <= FOUDRE.rayon && !abri(m, ile, x); return { quartiers: ile.quartiers.filter(q => debout(q) && q.type !== 'centre' && neuf(q.c)).length, lignes: new Set(ile.quartiers.flatMap(q => q.ligne || []).filter(neuf)).size };
}
export function refus(ile, q) { return !q || !debout(q) || TYPES[q.type].mer ? 'Il faut un quartier debout, à terre' : q.occupe ? 'Occupé par l’ennemi' : q.paratonnerre ? 'Déjà là' : ile.tresor < FOUDRE.cout ? 'Pas assez d’argent' : ''; }
export function poser(ile, q) { const r = refus(ile, q); if (r) return r; ile.tresor -= FOUDRE.cout; q.paratonnerre = true; return ''; }
/** La meilleure case où en poser un, ou null quand il n'y a plus rien à protéger. */
export function meilleur(m, ile) {
  const L = ile.quartiers.filter(q => debout(q) && !q.paratonnerre && !q.occupe && !TYPES[q.type].mer).map(q => { const g = gagne(m, ile, q.c); return { c: q.c, n: g.quartiers + g.lignes, ...g }; }).filter(x => x.n).sort((a, b) => b.n - a.n || a.c - b.c); return L[0] || null;
}
export function ajuster(v, q) { if (q.foudroye) v.prod.elec = 0; if (q.paratonnerre) v.entretien += FOUDRE.entretien; }
/** Le mois commence : le courant de la dernière fois est revenu, et s'il y a de l'orage la foudre tombe. noter(texte, genre, île). */
export function mois(m, noter) {
  for (const ile of m.iles) for (const q of ile.quartiers) delete q.foudroye;
  const K = CATASTROPHES[m.catastrophes]?.freq ?? 1; if (m.meteo !== 'orage' || !K) return;
  const A = () => alea(m.aleaFoudre ??= { alea: (m.alea ^ 0x5bd1e995) >>> 0 }), tirer = (L) => L[Math.floor(A() * L.length)];
  for (const ile of m.iles) for (let n = Math.min(FOUDRE.max, Math.floor(ile.quartiers.length / FOUDRE.parQuartiers * K + A())); n > 0; n--) {
    const L = cibles(ile).filter(x => !x.q.foudroye && !x.q.degats); if (!L.length) break; const { q, ligne } = tirer(L), c = ligne ? tirer(q.ligne) : q.c, a = abri(m, ile, c), nom = TYPES[q.type].nom;
    if (a) { m.evenements.push({ type: 'foudre', ile: ile.id, c: a.c, abri: true }); noter(`⚡ La foudre tombe sur le paratonnerre : ${ligne ? 'la ligne électrique est sauvée' : `${nom} épargné`}`, 'bon', ile.id); }
    else if (ligne) { q.foudroye = true; m.evenements.push({ type: 'foudre', ile: ile.id, c, ligne: true }); noter(`⚡ La foudre coupe une ligne électrique : ${nom}, plus de courant ce mois-ci`, 'mal', ile.id); }
    else endommager(m, A, noter, ile, q, 'foudre', 0, 1 + A());
  }
}
