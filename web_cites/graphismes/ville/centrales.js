// ─────────────────────────────────────────────────────────────
//  L'électricité (option « vie ») : les centrales sont sur leurs propres cases, comme des extensions ; le quartier électrique (type 'energie') transforme leur courant pour la ville, et le stocke.
//  Une centrale collée à un quartier électrique s'y branche seule ; plus loin, une ligne de pylônes la relie (COURANT.pylone € par case, un peu de courant perdu en route). Les quartiers électriques
//  de l'île mettent leurs places en commun : au-delà, le courant des centrales est perdu. Les anciennes centrales (spécialités d'une zone énergétique d'avant) marchent toujours, mais ne se bâtissent plus.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';
import { specialite } from './specialites.js';
import { auPied, duCratere } from './volcan.js';
import { dist } from './simulation.js';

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
/** Ce que coûte la ligne de pylônes d'une centrale posée en c (0 : collée à un quartier électrique). */
export const coutLigne = (m, ile, c) => Math.max(0, (posteProche(m, ile, c)?.d ?? 1) - 1) * COURANT.pylone;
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
  const M = []; for (const q of actifs) if (estCentrale(q)) { const v = V.get(q), d = L.length ? Math.max(0, posteProche(m, ile, q.c, L).d - 1) : 0; v.prod.elec = (v.prod.elec || 0) * (supra ? 1 : Math.max(0.5, 1 - COURANT.perte * d)); brut += v.prod.elec; M.push(v); }
  const k = brut > places ? places / brut : 1; if (k < 1) for (const v of M) v.prod.elec *= k; ile._courant = { places, brut: Math.round(brut), perdu: Math.round(brut * (1 - k)), centrales: M.length };
}
/** Les géothermies au pied du volcan (q._pied, lu par ajuster). Les pêcheurs ont moins de place : les machines à vagues à `poissons` cases d'un port lui prennent chacune un bateau par niveau (q._vagues, lu par peche.js). */
export function gener(m, ile) { ile._volcan = duCratere(m, ile, ile.quartiers[0].c) < Infinity; for (const q of ile.quartiers) if (q.type === 'geothermie') q._pied = auPied(m, ile, q.c); const K = m.carte.cases, L = ile.quartiers.filter(q => q.type === 'vagues' && q.etat === 'actif'); for (const q of ile.quartiers) if (q.type === 'port') q._vagues = L.reduce((s, x) => s + (dist(K[x.c], K[q.c]) <= COURANT.poissons ? x.niveau : 0), 0); }
/** Les lignes à haute tension à dessiner : [[centrale, quartier électrique]] ; rien quand ils se touchent. */
export function lignesElec(m, ile) { const L = ile.quartiers.filter(poste); return L.length ? ile.quartiers.filter(q => estCentrale(q) && q.etat !== 'ruine').map(q => [q.c, posteProche(m, ile, q.c, L)]).filter(([, p]) => p.d > 1).map(([c, p]) => [c, p.q.c]) : []; }
/** Ce qu'il faut bâtir quand le courant manque : un quartier électrique si les places manquent, sinon la centrale qui donne le plus pour son prix. ouvert(type) : l'île peut-elle la bâtir ? propre : sans fumée. */
export function choixElec(ile, ouvert, propre = false) {
  const { places = 0, brut = 0 } = ile._courant || {}; if (!places || brut > places * 0.75) return 'energie';
  const L = (ile.quartiers || []).filter(q => estCentrale(q)), temps = (t) => (t === 'vagues' ? ile._houle ?? 1 : t === 'geothermie' && !ile._volcan ? COURANT.forage : ile._meteo?.[C[t].meteo] ?? 1);
  const note = (t) => C[t].elec / C[t].cout * temps(t) / (1 + L.filter(q => q.type === t).length / Math.max(1, L.length)) * (t === 'thermique' ? (propre ? 0.2 : 0.75) : t === 'nucleaire' && propre ? 0.8 : 1); return Object.keys(C).filter(t => ouvert(t) && (C[t].elec < 100 || ile._t.conso.elec > 250)).sort((a, b) => note(b) - note(a))[0] || 'energie'; // (le temps du mois compte : l'hiver, le vent passe devant le soleil ; et jamais tout sur la même sorte de centrale)
}
