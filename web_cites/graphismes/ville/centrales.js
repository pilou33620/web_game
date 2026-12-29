// ─────────────────────────────────────────────────────────────
//  L'électricité (option « vie ») : les centrales sont sur leurs propres cases, comme des extensions ; le quartier électrique (type 'energie') transforme leur courant pour la ville, et le stocke.
//  Une centrale collée à un quartier électrique s'y branche seule ; plus loin, une ligne de pylônes la relie (COURANT.pylone € par case, un peu de courant perdu en route). Les quartiers électriques
//  La ligne contourne les quartiers ; sous ses fils on ne bâtit plus que des champs et des rues, et à ses deux bouts un petit poste garde sa case (q.ligne : les cases qu'elle suit). Les quartiers électriques
//  de l'île mettent leurs places en commun : au-delà, le courant des centrales est perdu. Les anciennes centrales (spécialités d'une zone énergétique d'avant) marchent toujours, mais ne se bâtissent plus.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';
import { specialite } from './specialites.js';
import { auPied, duCratere } from './volcan.js';
import { dist, occupation, quartierEn } from './simulation.js';

export const COURANT = { places: [100, 220, 400], intelligent: 1.4, supra: 2, perte: 0.01, pylone: 150, large: 2, calme: 0.35, poissons: 3, forage: 0.5 }; // (forage : la géothermie loin d'un volcan, par un puits profond)
/** elec : par niveau ; meteo : le multiplicateur du mois (gestion.js, effetsMeteo) qui la fait varier. */
const C = {
  solaire: { nom: 'Champ de panneaux solaires', icone: '☀️', cout: 2300, entretien: 25, elec: 18, emplois: 20, meteo: 'solaire', desc: 'Propre et pas cher. Beaucoup l’été, peu l’hiver ou par temps gris.' },
  eolien: { nom: 'Parc d’éoliennes', icone: '🌬️', cout: 4500, entretien: 50, elec: 30, emplois: 30, meteo: 'eolien', tech: 'ecologie', voisinage: { bruit: [1, 1] }, desc: 'Propre. Tourne avec le vent du mois.' },
  thermique: { nom: 'Centrale thermique', icone: '🏭', cout: 4000, entretien: 80, elec: 50, emplois: 120, voisinage: { pollution: [3, 3], bruit: [1, 1], trafic: [1, 1] }, desc: 'Brûle du charbon ou du pétrole, de vos mines ou acheté chaque mois. Pollue beaucoup.' },
  geothermie: { nom: 'Centrale géothermique', icone: '♨️', cout: 5500, entretien: 50, elec: 75, emplois: 60, desc: 'La chaleur de la terre : propre, été comme hiver. Deux fois plus de courant à 3 cases d’un volcan.' },
  vagues: { nom: 'Machines à vagues', icone: '🌊', cout: 6000, entretien: 55, elec: 38, emplois: 30, mer: true, desc: 'En mer, près de la côte : beaucoup quand la mer est forte, rien par temps calme. Les pêcheurs ont moins de place.' },
  nucleaire: { nom: 'Centrale nucléaire', icone: '⚛️', cout: 15000, entretien: 140, elec: 160, emplois: 250, tech: 'energie_av', voisinage: { risque: [2, 3], bruit: [1, 1] }, desc: 'Énormément de courant sans fumée. Brûle un peu d’uranium ; fait peur aux voisins.' },
  fusion: { nom: 'Centrale à fusion', icone: '🌟', cout: 17000, entretien: 270, elec: 300, emplois: 200, tech: 'fusion', desc: 'L’énergie des étoiles : propre et sans danger.' },
};
export const CENTRALES = C;
for (const [id, c] of Object.entries(C)) TYPES[id] = { nom: c.nom, icone: c.icone, cat: 'reseaux', genre: 'equipement', centrale: true, cout: c.cout, entretien: c.entretien, emplois: c.emplois, prod: { elec: c.elec }, tech: c.tech, mer: c.mer, voisinage: c.voisinage, desc: c.desc };
export const estCentrale = (q) => !!TYPES[q.type]?.centrale;
/** Les spécialités d'énergie devenues des cases à part (elles ne se choisissent plus). */
export const deplacee = (base, id) => base === 'energie' && id in C;
const poste = (q) => q.type === 'energie' && q.etat !== 'ruine' && !(q.etat === 'chantier' && !q.apres);
const specs = (q) => (q.specs || []).slice(0, q.niveau >= 3 ? 2 : q.niveau >= 2 ? 1 : 0);

/** La houle du mois (0 : mer d'huile ; 1 : un mois ordinaire ; 2 : grosse mer). */
export const houle = (m) => { const f = m.vent?.force ?? 0.5, t = { tempete: 0.7, orage: 0.3, pluie: 0.1 }[m.meteo] || 0; return f < COURANT.calme && !t ? 0 : Math.round(Math.min(2, Math.max(0, (f - 0.15) * 2 + t)) * 100) / 100; };
/** Le quartier électrique le plus proche de la case c : { q, d } ou null. */
export function posteProche(m, ile, c, L = ile.quartiers.filter(poste)) { const K = m.carte.cases; let r = null; for (const q of L) { const d = dist(K[q.c], K[c]); if (!r || d < r.d || (d === r.d && q.c < r.q.c)) r = { q, d }; } return r; }
// ── Le tracé des lignes
/** Les quartiers électriques où une ligne arrive (même en ruine : les pylônes, eux, tiennent debout). */
const arrivees = (ile) => ile.quartiers.filter(q => q.type === 'energie' && !(q.etat === 'chantier' && !q.apres));
/** Ce que coûte à une ligne de l'île le passage par la case c (0 : elle n'y passe pas). bout : son poste s'y pose ; force : par-dessus les quartiers, faute de mieux. */
function passage(m, ile, c, bout, force) {
  const C = m.carte.cases[c], o = occupation(m).get(c); if (C.volcan || (C.mer ? !large(m, ile).has(c) : C.ile !== ile.id)) return 0;
  const k = (C.mer ? 15 : C.sol || C.fleuve ? 10 : 20) + (m.sousSol?.[c] ? 4 : 0); // (elle préfère la plaine, et laisse les gisements aux mines)
  return !o || o.route ? k : o.q?.type === 'agricole' && !bout ? k + 3 : force ? 300 : 0;
}
const mers = new WeakMap(); /** La mer près des côtes de l'île : l'ensemble de ses cases (il ne change jamais). */
function large(m, ile) { let L = mers.get(m.carte); if (!L) mers.set(m.carte, L = []); const C = m.carte.cases; return (L[ile.id] ||= new Set(m.carte.iles[ile.id].cases.flatMap(i => C[i].v).flatMap(i => [i, ...C[i].v]).filter(i => auLarge(m, ile, i)))); }
const champs = new WeakMap(); // (ile.quartiers → les derniers calculs, tant que la carte ne change pas)
/** De chaque case, ce qu'il reste à payer jusqu'au quartier électrique le plus proche : Map case → coût. */
function champ(m, ile, force) {
  const P = arrivees(ile).map(q => q.c), occ = occupation(m), cle = P.join(); let g = champs.get(ile.quartiers); if (g?.occ !== occ || g.cle !== cle) champs.set(ile.quartiers, g = { occ, cle }); if (g[force]) return g[force];
  const C = m.carte.cases, D = new Map(), file = []; const noter = (n, d) => { if (d < (D.get(n) ?? Infinity)) { D.set(n, d); (file[d] ||= []).push(n); } };
  for (const p of P) for (const n of C[p].v) { const k = passage(m, ile, n, true, force); if (k) noter(n, k); }
  for (let d = 0; d < file.length; d++) for (const c of file[d] || []) if (D.get(c) === d) for (const n of C[c].v) { const k = passage(m, ile, n, false, force); if (k) noter(n, d + k); }
  return (g[force] = D);
}
/** À peu près combien de cases compterait la ligne d'une centrale posée en c (0 : collée ; Infinity : aucun passage), sans la tracer. */
export function longueurLigne(m, ile, c) {
  const V = m.carte.cases[c].v, P = arrivees(ile); if (!P.length || P.some(q => V.includes(q.c))) return 0; const D = champ(m, ile, false); return Math.min(...V.map(n => (D.has(n) && quartierEn(m, n)?.q == null ? D.get(n) / 10 : Infinity)));
}
/** Les cases que suit la ligne d'une centrale posée en c, de la centrale au quartier électrique ([] : ils se touchent ; null : aucun passage). */
export function cheminLigne(m, ile, c, force = false) {
  const C = m.carte.cases, P = arrivees(ile).map(q => q.c).sort((a, b) => dist(C[a], C[c]) - dist(C[b], C[c]) || a - b); if (!P.length || C[c].v.includes(P[0])) return [];
  const D = champ(m, ile, force), sous = couloir(ile), A = C[c], B = C[P[0]], l = Math.hypot(B.x - A.x, B.z - A.z), arrive = (n) => C[n].v.some(v => P.includes(v)) && D.get(n) === passage(m, ile, n, true, force);
  const mieux = (L) => L.map(n => [n, Math.abs((C[n].x - A.x) * (B.z - A.z) - (C[n].z - A.z) * (B.x - A.x)) / l - (sous.has(n) ? 0.8 : 0)]).sort((a, b) => a[1] - b[1] || a[0] - b[0])[0]?.[0]; // (à prix égal : une ligne déjà là, sinon au plus droit)
  const V = A.v.filter(n => D.has(n) && passage(m, ile, n, true, force)), min = Math.min(...V.map(n => D.get(n))), L = []; let n = mieux(V.filter(v => D.get(v) === min));
  while (n != null) { L.push(n); if (arrive(n)) return L; const d = D.get(n) - passage(m, ile, n, false, force); n = mieux(C[n].v.filter(v => D.get(v) === d && !L.includes(v))); }
  return null;
}
/** Les cases gardées par les lignes de l'île : Map case → 'poste' (à ses deux bouts) ou 'fils'. */
export function couloir(ile) { const S = new Map(); for (const q of ile.quartiers) q.ligne?.forEach((c, k, L) => { if (k === 0 || k === L.length - 1) S.set(c, 'poste'); else if (!S.has(c)) S.set(c, 'fils'); }); return S; }
/** '' si un quartier de ce type peut se poser en c malgré les lignes électriques, sinon la raison. */
export function refusLigne(m, ile, type, c) {
  let r = ''; for (const i of m.carte.cases[c].mer ? m.iles : [ile]) for (const q of i.quartiers) if (q.ligne) { const k = q.ligne.indexOf(c); if (k < 0) continue; if (k === 0 || k === q.ligne.length - 1) return 'Un poste électrique est ici, au bout de la ligne : seule une route peut passer'; if (type !== 'agricole') r = 'Sous une ligne électrique : seulement des champs ou une route'; }
  return r;
}
/** Suit les lignes de l'île : chacune garde son tracé tant qu'il tient, et le refait quand un quartier électrique est né ou parti. */
function tracer(m, ile) {
  const L = ile.quartiers.filter(estCentrale); if (!L.length) return; const C = m.carte.cases, P = arrivees(ile).map(q => q.c), cle = P.join(), neuf = ile.postes !== cle; ile.postes = cle;
  const tient = (q) => q.ligne && C[q.c].v.includes(q.ligne[0]) && q.ligne.every((c, k, T) => passage(m, ile, c, k === 0 || k === T.length - 1, false)) && C[q.ligne.at(-1)].v.some(c => P.includes(c));
  for (const q of L) { if (P.length && !neuf && (tient(q) || C[q.c].v.some(c => P.includes(c)) && !q.ligne)) continue; delete q.ligne; const T = P.length ? cheminLigne(m, ile, q.c) || cheminLigne(m, ile, q.c, true) : null; if (T?.length) q.ligne = T; }
}
/** Ce que coûte la ligne de pylônes d'une centrale posée en c (0 : collée à un quartier électrique). */
export const coutLigne = (m, ile, c) => (cheminLigne(m, ile, c)?.length || 0) * COURANT.pylone;
/** La case c est-elle en mer, à `large` cases au plus de la côte de l'île ? */
export const auLarge = (m, ile, c) => { const K = m.carte.cases, a = (i) => K[i].ile === ile.id; return !!K[c]?.mer && !K[c].fleuve && (K[c].v.some(a) || K[c].v.some(i => K[i].v.some(a))); };
/** '' si une centrale de ce type peut se poser en c, sinon la raison (le reste : peutConstruire). */
export function refusCentrale(m, ile) {
  if (!m.vie) return 'Inconnu'; return ile.quartiers.some(poste) ? '' : 'Il faut d’abord un quartier électrique : il transforme le courant des centrales';
}
/** Une centrale reliée par ses pylônes n'a pas besoin de rue (desservis : `vu`, les cases déjà reliées au centre). */
export function brancher(m, ile, vu) { const L = ile.quartiers.filter(q => poste(q) && vu.has(q.c)); if (L.length) for (const q of ile.quartiers) if (estCentrale(q)) vu.add(q.c); }

export function ajuster(v, q, ile) { const c = C[q.type]; if (!c || !v.prod.elec) return; v.prod.elec *= q.type === 'vagues' ? ile._houle ?? 1 : q.type === 'geothermie' ? (q._pied ? 1 : COURANT.forage) : c.meteo ? ile._meteo?.[c.meteo] ?? 1 : 1; }
/** Ce que les quartiers électriques savent transformer, et ce que les centrales y envoient : pose ile._courant et réduit la production des centrales (V) à ce qui passe. */
export function transformer(m, ile, actifs, V) {
  const L = actifs.filter(q => poste(q)), supra = L.some(q => specs(q).includes('supra')); let places = 0, brut = 0; for (const q of L) places += COURANT.places[Math.min(q.niveau, 3) - 1] * (specs(q).includes('intelligent') ? COURANT.intelligent : 1) * (specs(q).includes('supra') ? COURANT.supra : 1) * (q.degats > 0 ? 0.5 : 1); places = Math.round(places);
  const M = []; for (const q of actifs) if (estCentrale(q)) { const v = V.get(q), d = q.ligne?.length || 0; v.prod.elec = (v.prod.elec || 0) * (supra ? 1 : Math.max(0.5, 1 - COURANT.perte * d)); brut += v.prod.elec; M.push(v); }
  const k = brut > places ? places / brut : 1; if (k < 1) for (const v of M) v.prod.elec *= k; ile._courant = { places, brut: Math.round(brut), perdu: Math.round(brut * (1 - k)), centrales: M.length };
}
/** Les géothermies au pied du volcan (q._pied, lu par ajuster). Les pêcheurs ont moins de place : les machines à vagues à `poissons` cases d'un port lui prennent chacune un bateau par niveau (q._vagues, lu par peche.js). */
export function gener(m, ile) { tracer(m, ile); ile._volcan = duCratere(m, ile, ile.quartiers[0].c) < Infinity; for (const q of ile.quartiers) if (q.type === 'geothermie') q._pied = auPied(m, ile, q.c); const K = m.carte.cases, L = ile.quartiers.filter(q => q.type === 'vagues' && q.etat === 'actif'); for (const q of ile.quartiers) if (q.type === 'port') q._vagues = L.reduce((s, x) => s + (dist(K[x.c], K[q.c]) <= COURANT.poissons ? x.niveau : 0), 0); }
/** Les lignes à haute tension à dessiner : [[centrale, les cases suivies, quartier électrique]] ; rien quand ils se touchent. */
export function lignesElec(m, ile) { const P = arrivees(ile).map(q => q.c); return ile.quartiers.filter(q => q.ligne).map(q => [q.c, ...q.ligne, P.find(c => m.carte.cases[c].v.includes(q.ligne.at(-1)))]).filter(L => L.at(-1) != null); }
/** Ce qu'il faut bâtir quand le courant manque : un quartier électrique si les places manquent, sinon la centrale qui donne le plus pour son prix. ouvert(type) : l'île peut-elle la bâtir ? propre : sans fumée. */
export function choixElec(ile, ouvert, propre = false) {
  const { places = 0, brut = 0 } = ile._courant || {}; if (!places || brut > places * 0.75) return 'energie';
  const L = (ile.quartiers || []).filter(q => estCentrale(q)), temps = (t) => (t === 'vagues' ? ile._houle ?? 1 : t === 'geothermie' && !ile._volcan ? COURANT.forage : ile._meteo?.[C[t].meteo] ?? 1);
  const note = (t) => C[t].elec / C[t].cout * temps(t) / (1 + L.filter(q => q.type === t).length / Math.max(1, L.length)) * (t === 'thermique' ? (propre ? 0.2 : 0.75) : t === 'nucleaire' && propre ? 0.8 : 1); return Object.keys(C).filter(t => ouvert(t) && (C[t].elec < 100 || ile._t.conso.elec > 250)).sort((a, b) => note(b) - note(a))[0] || 'energie'; // (le temps du mois compte : l'hiver, le vent passe devant le soleil ; et jamais tout sur la même sorte de centrale)
}
