// ─────────────────────────────────────────────────────────────
//  Les mines (option « vie »), extensions de la zone industrielle : le sous-sol de chaque île a ses gisements (m.sousSol : { case: matière }), visibles tout de suite. Une mine (type 'mine') en sort sa matière
//  chaque mois ; le joueur en garde une part (q.garde, de 0 à 1) et vend le reste au prix du mois (m.metaux). Une fonderie (q.fonderie) vend trois fois plus cher. Ce qu'on garde va au stock (ile.stocks) :
//  les centrales le brûlent, les usines travaillent mieux avec. Au bout d'une vingtaine d'années, le gisement est vide : un lac, ou un champ de panneaux solaires.
//  (À ne pas confondre avec mines.js : la mine sous la mer, au large d'un port.)
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';
import { alea, dist, clamp } from './simulation.js';

export const GISEMENT = { reserve: 480, fin: 24, stock: 200, fonderie: 7000, elec: 12, emplois: 120, entretien: 60, continent: 1.25, boost: 0.15, cuivre: 0.3, lithium: 20, lac: 3000, soleil: 1500, prime: 1.3 };
/** prix : € l'unité, un mois ordinaire ; rend : unités par mois et par niveau ; x : ce que la fonderie multiplie ; sert : ce qu'on en fait quand on la garde. */
export const MATIERES = {
  charbon: { nom: 'Charbon', icone: '⚫', couleur: 0x2b2a30, prix: 8, rend: 14, x: 2, fini: 'Coke', atelier: 'Cokerie', sert: 'vos centrales thermiques le brûlent' },
  fer: { nom: 'Fer', icone: '🧲', couleur: 0xa8492e, prix: 12, rend: 12, x: 3, fini: 'Acier', atelier: 'Fonderie', sert: 'vos zones industrielles produisent plus' },
  aluminium: { nom: 'Aluminium', icone: '🥫', couleur: 0xc8623c, prix: 18, rend: 9, x: 3, fini: 'Tôles', atelier: 'Fonderie', sert: 'vos zones industrielles produisent plus' },
  petrole: { nom: 'Pétrole', icone: '🛢️', couleur: 0x1f1c22, prix: 16, rend: 11, x: 2.5, fini: 'Carburants', atelier: 'Raffinerie', sert: 'vos centrales thermiques le brûlent' },
  cuivre: { nom: 'Cuivre', icone: '🟠', couleur: 0xd9793a, prix: 26, rend: 7, x: 2.5, fini: 'Câbles', atelier: 'Fonderie', sert: 'vos usines d’électronique produisent plus' },
  lithium: { nom: 'Lithium', icone: '🔋', couleur: 0xe6e9ee, prix: 55, rend: 3.5, x: 2.5, fini: 'Cellules', atelier: 'Usine de cellules', sert: 'des batteries deux fois moins chères' },
  uranium: { nom: 'Uranium', icone: '☢️', couleur: 0xb9c832, prix: 90, rend: 2.2, x: 2, fini: 'Combustible', atelier: 'Enrichissement', sert: 'vos centrales nucléaires le brûlent' },
};
TYPES.mine = { nom: 'Zone minière', icone: '⛏️', cat: 'zones', genre: 'industrie', cout: 3500, entretien: 50, emplois: 250, conso: { elec: 5, eau: 4, dechets: 3 }, voisinage: { pollution: [1, 2], bruit: [2, 1], trafic: [1, 1] }, desc: 'Une extension de votre industrie, sur un gisement (calque « Sous-sol »). Vendez ce qui sort, gardez-le pour vos usines et vos centrales, ou transformez-le sur place.' };
TYPES.lac = { nom: 'Lac de l’ancienne mine', cat: null, sauvage: true, genre: 'loisir', cout: 0, entretien: 0, loisir: 3, attrait: 10, voisinage: { nature: [2, 2] }, desc: 'La mine vide s’est remplie d’eau : on y pêche, on s’y baigne, les oiseaux reviennent.' };
const IDS = Object.keys(MATIERES), r2 = (x) => Math.round(x * 100) / 100, propre = (m) => () => alea(m.aleaMines ??= { alea: (m.alea ^ 0x5bd1e995) >>> 0 });

/** Le sous-sol de l'archipel, tiré une fois : chaque île a deux matières principales, et un peu du reste ; le pétrole près de la côte, l'uranium au pied des montagnes, le lithium près d'un volcan. */
export function sonder(m) {
  if (!m.vie || m.sousSol) return; const A = propre(m), K = m.carte.cases, pris = new Set(m.iles.flatMap(i => i.quartiers.map(q => q.c))), S = {};
  for (const ile of m.iles) {
    const o = K[ile.quartiers[0].c], libres = m.carte.iles[ile.id].cases.filter(c => K[c].sol && !pris.has(c) && dist(K[c], o) > 2), volcans = (m.carte.iles[ile.id].volcans || []).map(i => K[i]), n = clamp(Math.round(libres.length / 11), Math.min(3, libres.length), 9), poses = [];
    const va = (id, c) => (id === 'petrole' ? K[c].cote : id === 'uranium' ? K[c].piedMont : id === 'lithium' ? volcans.some(v => dist(v, K[c]) <= 4) || K[c].piedMont : true), sac = [...IDS]; for (let k = sac.length - 1; k > 0; k--) { const j = Math.floor(A() * (k + 1)); [sac[k], sac[j]] = [sac[j], sac[k]]; }
    for (let k = 0; k < n; k++) {
      const voulu = k === 0 ? sac[0] : k === 1 ? sac[1] : A() < 0.35 ? sac[Math.floor(A() * 2)] : sac[2 + Math.floor(A() * (sac.length - 2))], loin = libres.filter(c => poses.every(p => dist(K[p], K[c]) > 1)); if (!loin.length) break;
      const bon = loin.filter(c => va(voulu, c)), id = bon.length ? voulu : ['charbon', 'fer', 'aluminium', 'cuivre'][Math.floor(A() * 4)], L = bon.length ? bon : loin, c = L[Math.floor(A() * L.length)]; poses.push(c); S[c] = id;
    }
  }
  m.sousSol = S;
}
/** La matière du sous-sol en c (son id), ou undefined. */
export const gisementEn = (m, c) => m.sousSol?.[c];
export function refusMine(m, ile, c) { return !m.vie ? 'Inconnu' : !gisementEn(m, c) ? 'Pas de gisement ici : voyez le calque « Sous-sol »' : ile.quartiers.some(q => q.type === 'industrie' && q.etat !== 'ruine') ? '' : 'Il faut d’abord une zone industrielle sur l’île'; }
/** Ce que la mine sait d'elle-même : posé quand elle ouvre. */
export const ouvrir = (m, q) => { q.res = gisementEn(m, q.c); q.reste = m.restes?.[q.c] ?? GISEMENT.reserve; q.garde = 0; };

export const facteurMetal = (m, id) => m.metaux?.[id]?.at(-1) ?? 1;
/** Le prix du mois d'une unité de matière, et ce qu'il a gagné ou perdu en six mois. */
export const prixMetal = (m, id) => Math.round(MATIERES[id].prix * facteurMetal(m, id) * 10) / 10;
export const tendanceMetal = (m, id) => { const v = m.metaux?.[id]; return v ? r2(v.at(-1) - v[0]) : 0; };
export const enMarche = (q, serv) => q.type === 'mine' && q.etat === 'actif' && !q.vide && !q.eteint && !q.inonde && serv?.has(q.c) !== false;
/** Unités qui sortent par mois ; et les mois qu'il reste au gisement. */
export const extraction = (q) => MATIERES[q.res].rend * q.niveau * (q.degats > 0 ? 0.5 : 1);
export const moisRestants = (q) => Math.ceil(q.reste / q.niveau);
/** Ce que rapporte par mois la part vendue. */
export const vente = (m, q) => Math.round(extraction(q) * (1 - (q.garde || 0)) * prixMetal(m, q.res) * (q.fonderie ? MATIERES[q.res].x : 1));

export function ajuster(v, q, ile) {
  if (q.type === 'mine') { if (q.vide) { v.emplois = 0; v.conso = {}; v.voisinage = {}; v.entretien = 0; return; } if (q.fonderie) { v.conso.elec = (v.conso.elec || 0) + GISEMENT.elec * q.niveau; v.emplois += GISEMENT.emplois * q.niveau; v.entretien += GISEMENT.entretien; v.voisinage.pollution = [2, 2]; } return; }
  const s = ile.servis; if (!s) return; if (q.type === 'industrie' && v.prod.biens) v.prod.biens *= 1 + GISEMENT.boost * ((s.fer || 0) + (s.aluminium || 0)); if (v.prod.electronique) v.prod.electronique *= 1 + GISEMENT.cuivre * (s.cuivre || 0);
}
/** Ce que l'île peut consommer chaque mois : { matière: unités } ; combustible : ce que brûlent les centrales (thermique : charbon ou pétrole). */
export function besoinsMines(ile) {
  const L = ile._t.actifs, n = (t) => L.reduce((s, q) => s + (q.type === t ? q.niveau : 0), 0), elec = L.filter(q => q.type === 'industrie' && q.specs.includes('electronique')).length;
  const coupe = ile.smog && ile.freins?.includes('charbon'); return { thermique: coupe ? 0 : 5 * n('thermique'), uranium: n('nucleaire'), fer: 2 * n('industrie'), aluminium: 2 * n('industrie'), cuivre: 3 * elec };
}
export const stock = (ile, id) => ile.stocks?.[id] || 0;
/** Ce que les mines rapportent et ce que les centrales coûtent en combustible, ce mois-ci, sans rien changer : { ventes, achats }. */
export function compteMines(m, ile) { const E = ile.quartiers.filter(q => enMarche(q, ile._t.serv)), B = besoinsMines(ile), g = {}; for (const q of E) g[q.res] = (g[q.res] || 0) + extraction(q) * (q.garde || 0); const dispo = (id) => stock(ile, id) + (g[id] || 0);
  return { ventes: E.reduce((s, q) => s + vente(m, q), 0), achats: Math.round((Math.max(0, B.thermique - dispo('charbon') - dispo('petrole')) * prixMetal(m, 'charbon') + Math.max(0, B.uranium - dispo('uranium')) * prixMetal(m, 'uranium')) * GISEMENT.continent) }; }
/** Un mois de l'île : on creuse, on vend, on range, on consomme. Rend { ventes, achats } ; dire(texte, genre). */
export function mois(m, ile, dire) {
  const E = ile.quartiers.filter(q => enMarche(q, ile._t.serv)), B = besoinsMines(ile), S = (ile.stocks ??= {}), r = { ventes: 0, achats: 0 };
  for (const q of E) {
    const id = q.res, n = extraction(q) * (q.garde || 0), place = Math.max(0, GISEMENT.stock - stock(ile, id)), garde = Math.min(n, place); r.ventes += vente(m, q) + Math.round((n - garde) * prixMetal(m, id)); if (garde) S[id] = r2(stock(ile, id) + garde); // (l'entrepôt plein : le reste est vendu)
    q.reste -= q.niveau; if (q.reste <= 0) { q.reste = 0; q.vide = true; dire(`⛏️ Le gisement (${MATIERES[id].nom.toLowerCase()}) est vide : la mine peut devenir un lac ou un champ de panneaux solaires`, 'info'); m.evenements.push({ type: 'minevide', ile: ile.id, c: q.c }); } else if (!q.averti && moisRestants(q) <= GISEMENT.fin) { q.averti = true; dire(`⛏️ ${MATIERES[id].icone} ${MATIERES[id].nom} : il reste deux ans de minerai`, 'info'); }
  }
  const prendre = (id, n) => { const x = Math.min(n, stock(ile, id)); if (x) S[id] = r2(stock(ile, id) - x); if (!S[id]) delete S[id]; return x; };
  let manque = B.thermique - prendre('charbon', B.thermique); manque -= prendre('petrole', manque); r.achats += (ile._coupee ? 0 : manque) * prixMetal(m, 'charbon'); /* (coupée du monde : vivres.js l'a déjà pris ou payé) */ r.achats += (B.uranium - prendre('uranium', B.uranium)) * prixMetal(m, 'uranium'); r.achats = Math.round(r.achats * GISEMENT.continent); // (une centrale ne s'arrête jamais : ce qui manque vient du continent, plus cher)
  const servis = {}; for (const id of ['fer', 'aluminium', 'cuivre']) if (B[id]) { const x = prendre(id, B[id]) / B[id]; if (x > 0) servis[id] = r2(x); } if (Object.keys(servis).length) ile.servis = servis; else delete ile.servis; if (!Object.keys(S).length) delete ile.stocks;
  return r;
}
/** Les prix du mois : chacun glisse au hasard, et revient peu à peu vers son prix ordinaire ; noter(texte, genre). */
export function moisPrix(m, noter) {
  const A = propre(m); m.metaux ??= {};
  for (const id of IDS) { const v = (m.metaux[id] ??= [1]), a = v.at(-1), n = r2(clamp(a + (1 - a) * 0.08 + (A() - 0.5) * 0.24, 0.55, 1.9)); v.push(n); if (v.length > 7) v.shift(); const M = MATIERES[id]; if (a <= 1.45 && n > 1.45) noter(`📈 ${M.icone} ${M.nom} : le prix s’envole (${prixMetal(m, id)} €), c’est le moment de vendre`, 'info'); else if (a >= 0.7 && n < 0.7) noter(`📉 ${M.icone} ${M.nom} : le prix s’effondre (${prixMetal(m, id)} €), mieux vaut le garder`, 'info'); }
}
export function regler(q, part) { if (q?.type !== 'mine' || q.vide) return 'Pas de mine en marche ici'; if (!(part >= 0 && part <= 1)) return 'Inconnu'; q.garde = Math.round(part * 4) / 4; return ''; }
export function refusFonderie(ile, q) { return q?.type !== 'mine' || q.vide ? 'Pas de mine en marche ici' : q.fonderie ? 'Déjà en place' : q.occupe ? 'Occupé par l’ennemi' : q.etat !== 'actif' ? 'Le quartier doit être en service' : q.niveau < 2 ? 'Mine de niveau 2 nécessaire' : ile.tresor < GISEMENT.fonderie ? 'Pas assez d’argent' : ''; }
export function fondre(ile, q) { const r = refusFonderie(ile, q); if (r) return r; ile.tresor -= GISEMENT.fonderie; q.fonderie = true; return ''; }
/** La mine vide devient un lac ('lac') ou un champ de panneaux solaires ('soleil'). */
export function refusFin(ile, q, id) { return !q?.vide ? 'Seulement quand la mine est vide' : q.occupe ? 'Occupé par l’ennemi' : !['lac', 'soleil'].includes(id) ? 'Inconnu' : ile.tresor < GISEMENT[id] ? 'Pas assez d’argent' : ''; }
export function convertir(m, ile, q, id) {
  const r = refusFin(ile, q, id); if (r) return r; ile.tresor -= GISEMENT[id]; delete m.sousSol[q.c]; for (const k of ['res', 'reste', 'garde', 'fonderie', 'vide', 'averti']) delete q[k];
  q.type = id === 'lac' ? 'lac' : 'solaire'; q.niveau = id === 'lac' ? 1 : 2; q.specs = []; q.etat = id === 'lac' ? 'actif' : 'chantier'; q.mois = 2; q.apres = null; return '';
}
/** Une mine démolie : son gisement garde ce qu'il reste ; vide, il a disparu. */
export function quitter(m, q) { if (q.vide) delete m.sousSol[q.c]; else (m.restes ??= {})[q.c] = q.reste; }
/** Le prix des batteries géantes : le double sans lithium en stock (il en prend `lithium`). */
export const surcout = (m, ile, base, id) => (m.vie && base === 'energie' && id === 'batteries' && stock(ile, 'lithium') < GISEMENT.lithium ? 2 : 1);
export function payerLithium(ile, base, id) { if (base === 'energie' && id === 'batteries' && stock(ile, 'lithium') >= GISEMENT.lithium) { ile.stocks.lithium = r2(ile.stocks.lithium - GISEMENT.lithium); if (!ile.stocks.lithium) delete ile.stocks.lithium; if (!Object.keys(ile.stocks).length) delete ile.stocks; } }
