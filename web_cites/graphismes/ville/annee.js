// ─────────────────────────────────────────────────────────────
//  Le journal de l'année (option « vie », l'île du joueur) : chaque 1er janvier, une page compare la ville à ce qu'elle était un an plus tôt (ile.debutAn) : ses grands moments, puis la
//  meilleure et la pire décision. Pour les juger, on défait chacune d'elles, une par une, sur une copie de l'île, et on regarde ce que la ville y perd ou y gagne. ile.annees : les pages.
// ─────────────────────────────────────────────────────────────
import { TYPES, TECHS } from './donnees.js';
import { specialite } from './specialites.js';
import { LOIS } from './lois.js';
import { SERVICES } from './gestion.js';
import { STADES } from './stades.js';
import { ESPECES } from './faune.js';
import { USINES } from './friches.js';
import { CARACTERES } from './caractere.js';
import { MISSIONS_ESPACE } from './espace.js';
import { CHOIX } from './choix.js';
import { BOUCLES, boucleDe } from './boucles.js';
import { DECOUVERTES } from './decouvertes.js';
import { MARQUES } from './historique.js';
import { calculer, changer, charger, attendu, sauver } from './simulation.js';

export const ANNEE = { pages: 20, faits: 6, decisions: 30, seuil: 0.5 };
const GARDE = ['type', 'c', 'niveau', 'etat', 'specs', 'arret', 'nuit', 'relais', 'bateaux', 'usine', 'digue', 'sureleve', 'caractere', 'inonde', 'blanc', 'robots', 'mine', 'rats', 'boucle', 'rabais', 'moderne', 'filiere', 'inondable', 'res', 'reste', 'garde', 'fonderie', 'vide', 'paratonnerre', 'isole', 'toit'];
/** Ce qu'on retient de la ville au 1er janvier. */
export const releve = (m, ile) => JSON.parse(JSON.stringify({ mois: m.mois, pop: ile.pop, bonheur: ile.bonheur, tresor: ile.tresor, taux: ile.taux, budget: ile.budget, stade: ile.stade, lois: ile.lois, techs: ile.techs, especes: ile.especes || [], trains: ile.trains.length,
  suites: (ile.suites || []).map(s => s.id), pietonnes: ile.pietonnes || [], cyclables: ile.cyclables || [], feux: ile.feux || [], radars: ile.radars || [], vols: (ile.vols || []).map(v => v.vers), filets: ile.filets, merveilles: (m.merveilles || []).filter(x => x.ile === ile.id).map(x => x.type), quartiers: ile.quartiers.map(q => Object.fromEntries(GARDE.filter(k => q[k] != null).map(k => [k, q[k]]))) }));

/** Les décisions du joueur depuis A : [{ icone, texte, c, type, defaire(ile) }]. Un quartier qui a grandi tout seul n'en est pas une. */
export function decisions(A, ile) {
  const D = [], avant = new Map(A.quartiers.map(q => [q.c, q])), la = new Map(ile.quartiers.map(q => [q.c, q])), en = (i, c) => i.quartiers.find(q => q.c === c), dire = (icone, texte, defaire, c = null, type = null) => D.push({ icone, texte, defaire, c, type });
  for (const q of ile.quartiers) {
    const a = avant.get(q.c), T = TYPES[q.type], nom = T.nom; if (q.type === 'centre' || T.sauvage) continue;
    if (!a) { if (q.etat === 'actif') dire('🏗️', `${nom} : construire ce quartier`, i => { i.quartiers = i.quartiers.filter(x => x.c !== q.c); }, q.c, q.type); continue; }
    if (a.type !== q.type) { if (q.usine) dire(USINES[q.usine].icone, `Changer une vieille usine en ${USINES[q.usine].nom.toLowerCase()}`, i => { Object.assign(en(i, q.c), { usine: undefined, type: a.type, niveau: a.niveau, etat: a.etat, specs: a.specs || [] }); }, q.c, 'usine_' + q.usine); continue; }
    if (!T.croit && !T.merveille && q.niveau > a.niveau) dire('⬆️', `${nom} : passer au niveau ${q.niveau}`, i => { en(i, q.c).niveau = a.niveau; }, q.c, q.type);
    for (const s of q.specs || []) if (!(a.specs || []).includes(s)) dire('✨', `${nom} : ajouter « ${specialite(q.type, s)?.nom || s} »`, i => { en(i, q.c).specs = q.specs.filter(x => x !== s); }, q.c, q.type);
    if (q.nuit && !a.nuit) dire('🌃', `${nom} : l’ouvrir la nuit`, i => { delete en(i, q.c).nuit; }, q.c, q.type);
    if (q.robots && !a.robots) dire('🤖', `${nom} : la confier aux robots`, i => { delete en(i, q.c).robots; }, q.c, q.type);
    if (q.rabais && !a.rabais) dire('💶', 'Baisser les impôts d’une usine qui voulait partir', i => { delete en(i, q.c).rabais; }, q.c, q.type); if (q.moderne && !a.moderne) dire('🏭', 'Moderniser une usine avec elle', i => { delete en(i, q.c).moderne; }, q.c, q.type);
    if (q.mine && !a.mine) dire('🌊', 'Ouvrir une mine sous la mer', i => { delete en(i, q.c).mine; }, q.c, 'port');
    if (q.boucle && !a.boucle && boucleDe(q)) dire(BOUCLES[boucleDe(q)].icone, `${nom} : ${BOUCLES[boucleDe(q)].nom.toLowerCase()}`, i => { delete en(i, q.c).boucle; }, q.c, q.type);
    if ((q.bateaux || 0) !== (a.bateaux || 0)) dire('🎣', `La pêche : passer de ${a.bateaux || 0} à ${q.bateaux || 0} bateaux`, i => { en(i, q.c).bateaux = a.bateaux || 0; }, q.c, 'port');
  }
  for (const a of A.quartiers) if (!la.has(a.c) && a.etat === 'actif' && !TYPES[a.type].sauvage && (a.type !== 'mine' || a.res)) /* (un relevé d'avant ne dit pas ce que la mine sortait) */ dire('🧨', `${TYPES[a.type].nom} : démolir ce quartier`, i => { if (!i.routes.includes(a.c)) i.quartiers.push({ bon: 0, malus: 0, specs: [], ...a }); }, a.c, a.type);
  for (const [g, icone, texte] of [['tram', '🚊', 'Ouvrir des stations de tram'], ['bus', '🚌', 'Ouvrir des arrêts de bus']]) { const L = ile.quartiers.filter(q => q.arret === g && avant.get(q.c)?.arret !== g).map(q => q.c); if (L.length) dire(icone, texte, i => { for (const c of L) { const x = en(i, c), o = avant.get(c)?.arret; if (o) x.arret = o; else delete x.arret; } }, L[0]); }
  if (ile.trains.length > A.trains) dire('🚆', 'Ouvrir une ligne de train', i => { i.trains = i.trains.slice(0, A.trains); }, ile.trains.at(-1).a, 'gare');
  { const N = (ile.pietonnes || []).filter(c => !A.pietonnes.includes(c)); if (N.length) dire('🚶', 'Rendre des rues aux piétons', i => { i.pietonnes = A.pietonnes; }, N[0]); }
  { const V = A.cyclables || [], N = (ile.cyclables || []).filter(c => !V.includes(c)); if (N.length) dire('🚲', 'Tracer des pistes cyclables', i => { i.cyclables = V; }, N[0]); }
  { const L = ile.quartiers.filter(q => q.blanc && avant.has(q.c) && !avant.get(q.c).blanc).map(q => q.c); if (L.length) dire('🌡️', 'Peindre des toits en blanc', i => { for (const c of L) delete en(i, c).blanc; }, L[0]); }
  for (const [k, icone, texte] of [['isole', '🧱', 'Isoler des logements'], ['toit', '🥬', 'Donner vie à des toits']]) { const L = ile.quartiers.filter(q => q[k] && avant.has(q.c) && !avant.get(q.c)[k]).map(q => q.c); if (L.length) dire(icone, texte, i => { for (const c of L) delete en(i, c)[k]; }, L[0]); }
  if (A.vols && (ile.vols || []).some(v => !A.vols.includes(v.vers))) dire('✈️', 'Ouvrir des lignes aériennes', i => { i.vols = i.vols.filter(v => A.vols.includes(v.vers)); });
  if (A.feux) { const N = (ile.feux || []).filter(c => !A.feux.includes(c)); if (N.length) dire('🚦', 'Poser des feux intelligents', i => { i.feux = A.feux; }, N[0]); }
  if (A.radars) { const N = (ile.radars || []).filter(c => !A.radars.includes(c)); if (N.length) dire('📸', 'Poser des radars', i => { i.radars = A.radars; }, N[0]); }
  for (const id of ile.lois) if (!A.lois.includes(id)) dire(LOIS[id].icone || '📜', `Voter la loi « ${LOIS[id].nom} »`, i => { i.lois = ile.lois.filter(x => x !== id); });
  for (const id of A.lois) if (!ile.lois.includes(id) && LOIS[id]) dire('📜', `Supprimer la loi « ${LOIS[id].nom} »`, i => { i.lois = [...ile.lois, id]; });
  if (ile.taux !== A.taux) dire('💶', `${ile.taux > A.taux ? 'Monter' : 'Baisser'} les impôts de ${A.taux} à ${ile.taux} %`, i => { i.taux = A.taux; });
  for (const s in ile.budget) if (Math.abs(ile.budget[s] - (A.budget?.[s] ?? 1)) > 0.01) dire('💼', `Budget « ${SERVICES[s]?.nom || s} » à ${Math.round(ile.budget[s] * 100)} %`, i => { i.budget[s] = A.budget?.[s] ?? 1; });
  for (const s of ile.suites || []) if (!A.suites.includes(s.id)) dire(CHOIX[s.id].icone, `${CHOIX[s.id].titre} : « ${CHOIX[s.id].reponses[s.r].nom} »`, i => { i.suites = i.suites.filter(x => x.id !== s.id); }, s.c);
  return D;
}
/** Une copie de l'île à essayer : mesurer(changement) y fait le changement et dit où va la ville (attendu) ; mesurer.ile() : cette copie, juste après. */
export function mesureur(m, ile) {
  const w = charger(sauver(m), m.carte), texte = JSON.stringify(w.iles[ile.id], (k, v) => (k.startsWith('_') ? undefined : v)), mesurer = (f) => { const i = (w.iles[ile.id] = JSON.parse(texte)); f?.(i, w); changer(w); calculer(w, i); return attendu(w, i); };
  mesurer.monde = w; mesurer.ile = () => w.iles[ile.id]; return mesurer;
}
/** Ce que vaut chaque décision : ce que la ville a de plus qu'une ville qui ne l'aurait pas prise, en bonheur, en euros par mois et en habitants ; note : le tout en un nombre. */
export function juger(m, ile, D) {
  const mesurer = mesureur(m, ile);
  const ici = mesurer(), poids = { argent: 50 / Math.max(1000, ici.recettes), habitants: 50 / Math.max(500, ici.habitants) };
  return D.map(({ defaire, ...d }) => { const s = mesurer(defaire), e = { bonheur: Math.round((ici.bonheur - s.bonheur) * 10) / 10, argent: Math.round(ici.argent - s.argent), habitants: Math.round(ici.habitants - s.habitants) }; return { ...d, ...e, note: e.bonheur + e.argent * poids.argent + e.habitants * poids.habitants }; });
}
const nb = (n, un, des) => (n > 1 ? `${n} ${des}` : un), tranche = (p) => { const u = p >= 20000 ? 10000 : p >= 5000 ? 5000 : 1000; return Math.floor(p / u) * u; };
/** Les grands moments depuis A, du plus marquant au moins : [{ icone, texte, type (l'image), c }]. */
export function faits(m, A, ile) {
  const L = [], dire = (poids, icone, texte, type = null, c = null) => L.push({ poids, icone, texte, type, c }), avant = new Map(A.quartiers.map(q => [q.c, q])), Q = ile.quartiers.filter(q => q.type !== 'centre');
  if ((ile.stade || 0) > (A.stade || 0)) { const S = STADES[ile.stade - 1]; dire(100, '🎉', `la ville devient ${S.un} ${S.nom.toLowerCase()}`, 'centre', ile.quartiers[0].c); }
  for (const x of m.merveilles || []) if (x.ile === ile.id && !A.merveilles.includes(x.type)) dire(97, TYPES[x.type].icone || '🏛️', `${TYPES[x.type].nom} est achevé`, x.type, x.c);
  for (const [t, x] of m.histo?.marques[ile.id] || []) if (t > A.mois && !['elu', 'battu'].includes(x)) dire(90, MARQUES[x][0], MARQUES[x][1].toLowerCase()); else if (t > A.mois) dire(66, '🗳️', x === 'elu' ? 'le maire est réélu' : 'le maire est battu aux élections', 'gouvernement');
  { const d = ile.espace?.dernier; if (d && d.mois > A.mois) dire(86, d.ok ? '🚀' : '💥', d.ok ? `une fusée décolle : ${MISSIONS_ESPACE[d.id].nom.toLowerCase()}` : 'une fusée explose au décollage', 'spatioport'); }
  for (const x of m.science?.trouves || []) if (x.mois > A.mois && x.ile === ile.id) dire(95, DECOUVERTES[x.id].icone, `vos chercheurs trouvent les premiers : ${DECOUVERTES[x.id].nom.toLowerCase()}`, 'campus');
  const tram = (q) => q.arret === 'tram'; if (Q.some(tram) && !A.quartiers.some(tram)) dire(82, '🚊', 'le tram arrive', null, Q.find(tram).c); if (ile.trains.length && !A.trains) dire(80, '🚆', 'le premier train entre en gare', 'gare', ile.trains[0].a);
  for (const id of ile.especes || []) if (!A.especes.includes(id)) dire(78, ESPECES[id].icone, `${ESPECES[id].nom.toLowerCase()} revient`, 'reserve'); for (const id of A.especes) if (!(ile.especes || []).includes(id)) dire(64, ESPECES[id].icone, `${ESPECES[id].nom.toLowerCase()} disparaît`);
  { const n = Q.filter(q => q.rats).length; if (n && !A.quartiers.some(q => q.rats)) dire(74, '🐀', n > 1 ? `les rats envahissent ${n} quartiers` : 'les rats envahissent un quartier'); const p = Q.find(q => q.mine && !avant.get(q.c)?.mine); if (p) dire(79, '🌊', 'une mine s’ouvre sous la mer', 'port', p.c); const r = Q.find(q => q.robots); if (r && !A.quartiers.some(q => q.robots)) dire(73, '🤖', 'les robots arrivent à l’usine', 'industrie', r.c); }
  { const n = Q.filter(q => q.inonde && !avant.get(q.c)?.inonde).length; if (n) dire(76, '🌊', `la mer entre dans ${nb(n, 'un quartier', 'quartiers')}`); } if (ile.filets && !A.filets) dire(72, '🎣', 'plus de poissons dans les filets', 'port');
  for (const q of Q) { const a = avant.get(q.c); if (q.caractere && q.caractere !== a?.caractere) dire(70, CARACTERES[q.caractere].icone, `un quartier devient « ${CARACTERES[q.caractere].nom} »`, q.type, q.c); if (q.usine && !a?.usine) dire(68, USINES[q.usine].icone, `une vieille usine devient : ${USINES[q.usine].nom.toLowerCase()}`, 'usine_' + q.usine, q.c); }
  if (tranche(ile.pop) > tranche(A.pop)) dire(67, '👥', `la ville passe ${tranche(ile.pop).toLocaleString('fr-FR')} habitants`, 'residentiel');
  { const N = ile.techs.filter(id => !A.techs.includes(id)).map(id => TECHS.find(t => t.id === id).nom.toLowerCase()); if (N.length) dire(50, '🔬', `${N.length > 1 ? 'découvertes' : 'découverte'} : ${N.slice(0, 2).join(', ')}${N.length > 2 ? '…' : ''}`, 'campus'); }
  { const N = Q.filter(q => !avant.has(q.c)), n = N.length; if (n) dire(45, '🏗️', nb(n, `un nouveau quartier : ${TYPES[N[0].type].nom.toLowerCase()}`, 'nouveaux quartiers'), N[0].type, N[0].c); }
  const vus = new Set(); return L.sort((a, b) => b.poids - a.poids).filter(x => !vus.has(x.texte) && vus.add(x.texte)).slice(0, ANNEE.faits).map(({ poids, ...x }) => x);
}
/** Le mois : en janvier, la page de l'année passée ; la première fois, on commence à prendre des notes. */
export function mois(m, ile) {
  const A = ile.debutAn; if (A && m.mois % 12) return; if (!A) { ile.debutAn = releve(m, ile); return; }
  const D = decisions(A, ile).slice(-ANNEE.decisions), J = D.length ? juger(m, ile, D).sort((a, b) => b.note - a.note) : [], garde = (d, bon) => (d && (bon ? d.note > ANNEE.seuil : d.note < -ANNEE.seuil) ? d : null), chiffres = (x) => ({ pop: x.pop, bonheur: Math.round(x.bonheur), tresor: Math.round(x.tresor), quartiers: x.quartiers.length });
  const page = { an: Math.floor(m.mois / 12) - 1, avant: chiffres(A), apres: chiffres(ile), faits: faits(m, A, ile), mieux: garde(J[0], true), pire: garde(J.at(-1), false) };
  ile.annees = [...(ile.annees || []), page].slice(-ANNEE.pages); ile.debutAn = releve(m, ile); m.evenements.push({ type: 'annee', ile: ile.id });
}
