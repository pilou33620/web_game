// Les mines, l'électricité (centrales à part, quartier électrique, vagues, pylônes), les rues en travaux et les métiers à l'écran
// (graphismes/ville/gisements.js, centrales.js, chantiers.js, metiers.js) : leurs parties de la fiche et des onglets, le calque « Sous-sol », et ce que la carte en montre.
import * as THREE from '../graphismes/three/three.module.js';
import { TYPES } from '../graphismes/ville/donnees.js';
import * as S from '../graphismes/ville/simulation.js';
import { esc, fmt, icone } from './commun.js';
import { apercu, imgApercu } from './apercus.js';
import { agir, choisirOutil, depense, j, m, sel, voirCase } from './jeu.js';
import { nomQuartier } from './transports.js';

const M = S.MATIERES, enC = (c) => j.quartiers.find(q => q.c === c), pct = (x) => `${Math.round(x * 100)} %`, dit = (x) => x.toLocaleString('fr-FR', { maximumFractionDigits: 1 }), s = (n) => (n > 1 ? 's' : '');
const choix = (titre, plus, moins, bouton, raison = '', img = '') => `<div class="choix"><span>${img}<b>${titre}</b><br><small><span class="bon">+ ${plus}</span>${moins ? `<br><span class="mal">− ${moins}</span>` : ''}${raison ? `<br><i>${esc(raison)}</i>` : ''}</small></span>${bouton}</div>`;
const bascule = (attr, oui, texte) => `<button ${attr} class="${oui ? 'on' : ''}" aria-pressed="${!!oui}">${texte}</button>`;
const pente = (id) => { const t = S.tendanceMetal(m, id); return t > 0.05 ? '<span class="bon">▲</span>' : t < -0.05 ? '<span class="mal">▼</span>' : '<span class="doux">▬</span>'; };
const duree = (n) => (n >= 24 ? `${Math.round(n / 12)} ans` : `${n} mois`);

// ── La carte ──
/** Tout ce que le moteur dessine de ces nouveautés, pour toutes les îles : gisements libres, machines à vagues, rues usées ou en travaux. Rend les lignes de pylônes (elles partent avec les tuyaux). */
export function montrerSousSol(e) {
  const I = m.iles, h = S.houle(m);
  e.gisements.set(Object.entries(m.sousSol || {}).filter(([c]) => !S.quartierEn(m, +c)).map(([c, id]) => [+c, id]));
  e.houlomoteur.set(I.flatMap(i => i.quartiers.filter(q => q.type === 'vagues' && q.etat !== 'ruine').map(q => [q.c, Math.min(3, q.niveau), q.etat === 'chantier' && !q.apres ? 'chantier' : q.etat === 'actif' ? 'actif' : 'ferme', Math.min(1.4, h)])));
  e.travaux.set({ usees: I.flatMap(i => S.ruesUsees(i)), chantiers: I.flatMap(i => Object.keys(i.chantiers || {}).map(c => [+c, !!i.veilles?.includes(+c)])) });
  return I.flatMap(i => S.lignesElec(m, i));
}
const couleurs = Object.fromEntries(Object.entries(M).map(([id, X]) => [id, new THREE.Color(X.couleur)]));
/** Le calque « Sous-sol » : la couleur de chaque matière, blanc ailleurs. */
export const peindreSousSol = (c, col) => { const id = S.gisementEn(m, c); return id ? col.copy(couleurs[id]) : col.setRGB(1, 1, 1); };
/** Ce que dit une case vide gardée par une ligne électrique ('' sinon). */
export const sousLigne = (c) => { const k = S.couloirElec(j).get(c); return k === 'poste' ? '⚡ Un poste électrique : seule une route peut passer' : k ? '🗼 Sous une ligne électrique : des champs ou une route' : ''; };
/** Survol d'un outil : ce que donnerait la mine, ce que coûterait la ligne. */
export function bulleSousSol(type, c) {
  if (type === 'mine') { const id = S.gisementEn(m, c); return id ? `<br>${M[id].icone} <b>${M[id].nom}</b> : ${dit(M[id].rend)} par mois, vendu ${dit(S.prixMetal(m, id))} € l’unité` : ''; }
  if (!TYPES[type].centrale) return ''; const l = S.coutLigne(m, j, c); return `<br>${l ? `🗼 ${l / S.COURANT.pylone} case${s(l / S.COURANT.pylone)} de pylônes jusqu’au quartier électrique : <b>+${fmt(l)} €</b><br><small>Dessous : seulement des champs et des rues</small>` : '🔌 Collée au quartier électrique : pas de pylônes'}`;
}

// ── La fiche ──
const parts = [[0, 'Tout vendre'], [0.25, '¼'], [0.5, '½'], [0.75, '¾'], [1, 'Tout garder']];
function ficheMine(q) {
  const X = M[q.res], G = S.GISEMENT; if (!X) return '';
  if (q.vide) return `<h3>⛏️ La mine est vide</h3><div id="mine">${[['lac', '🏞️ Un lac', 'nature, visiteurs et logements plus chers autour', 'lac_n1', 'Le lac se remplit : les oiseaux reviennent'], ['soleil', '☀️ Un champ de panneaux solaires', 'du courant propre, sans terrain à acheter', 'solaire_n2', 'Les panneaux arrivent dans la mine']].map(([id, n, plus, img]) => { const r = S.refusFin(j, q, id); return choix(n, plus, '', `<button data-sol="finir" data-id="${id}" ${r ? 'disabled' : ''}>${fmt(G[id])} €</button>`, r, imgApercu(`img/apercus/${img}.webp`, 'mini')); }).join('')}</div>`;
  const n = S.extraction(q), g = q.garde || 0, st = S.stockMine(j, q.res), mois = S.moisRestants(q), r = S.refusFonderie(j, q);
  return `<h3>${X.icone} Mine de ${X.nom.toLowerCase()}</h3><div class="carte" id="mine"><div class="ligne"><span><b>${dit(n)} ${X.icone}</b> par mois · prix <b>${dit(S.prixMetal(m, q.res))} €</b> ${pente(q.res)}</span><b class="bon">+${fmt(S.venteMine(m, q))} €</b></div>
  <small>Vendre ou garder ? Ce que vous gardez : ${esc(X.sert)}.</small><div class="puces">${parts.map(([x, t]) => bascule(`data-sol="garder" data-id="${x}"`, x === g, t)).join('')}</div>
  ${g || st ? `<div class="ligne"><small>Entrepôt</small><progress max="${G.stock}" value="${st}" aria-label="Entrepôt"></progress><small>${dit(st)} / ${G.stock}</small></div>` : ''}
  <div class="ligne"><small>Gisement</small><progress max="${G.reserve}" value="${q.reste}" aria-label="Ce qu’il reste sous terre"></progress><small class="${mois <= G.fin ? 'mal' : ''}">encore ${duree(mois)}</small></div></div>
  ${q.fonderie ? `<div class="carte" id="fonderie">🔥 <b>${esc(X.atelier)}</b> : ${esc(X.fini.toLowerCase())} vendus <b class="bon">${dit(X.x)} fois plus cher</b></div>` : choix(`🔥 ${esc(X.atelier)} sur place`, `${esc(X.fini.toLowerCase())} : ${dit(X.x)} fois plus cher à la vente, ${G.emplois * q.niveau} emplois`, `${G.elec * q.niveau} ⚡, ${G.entretien} € par mois, plus de fumée`, `<button data-sol="fondre" ${r ? 'disabled' : ''}>${fmt(G.fonderie)} €</button>`, r, imgApercu(apercu(`mine_${q.res}_fonte`, Math.max(2, q.niveau)), 'mini'))}`;
}
/** Une centrale : comment elle est reliée, ce qu'elle brûle ou ce qui la fait tourner. */
function ficheCentrale(q) {
  const P = S.posteProche(m, j, q.c), d = q.ligne?.length || 0, C = S.CENTRALES[q.type], K = j._courant, L = [];
  L.push(!P ? '<span class="mal">🔌 Plus de quartier électrique : son courant est perdu</span>' : d ? `🗼 Reliée au quartier électrique par ${d} case${s(d)} de pylônes : <span class="mal">−${pct(Math.min(0.5, d * S.COURANT.perte))}</span> en route. Dessous, seulement des champs et des rues : pour libérer ces cases, démolissez cette centrale` : '🔌 Collée au quartier électrique : rien ne se perd');
  if (K?.perdu > 0) L.push(`<span class="mal">⚠️ Les quartiers électriques sont pleins : ${fmt(K.perdu)} ⚡ perdus.</span> Améliorez-en un.`);
  if (q.type === 'thermique' || q.type === 'nucleaire') { const ids = q.type === 'nucleaire' ? ['uranium'] : ['charbon', 'petrole'], st = ids.reduce((t, id) => t + S.stockMine(j, id), 0); L.push(st ? `${ids.map(id => M[id].icone).join('')} <span class="bon">Elle brûle ce que vos mines gardent (${dit(st)} en stock)</span>` : `${M[ids[0]].icone} <span class="mal">Son combustible est acheté au continent, un quart plus cher</span> : gardez du ${q.type === 'nucleaire' ? 'minerai d’uranium' : 'charbon ou du pétrole'} de vos mines`); }
  if (q.type === 'geothermie') L.push(q._pied ? '🌋 <span class="bon">Au pied du volcan : deux fois plus de courant</span>, mais la prochaine éruption peut la détruire' : `♨️ Un puits très profond : ${pct(S.COURANT.forage)} de ce qu’elle donnerait au pied d’un volcan, été comme hiver`);
  if (q.type === 'vagues') { const h = S.houle(m); L.push(h ? `🌊 Mer ${h > 1.2 ? 'forte' : h > 0.6 ? 'agitée' : 'peu agitée'} ce mois-ci : <b class="${h >= 1 ? 'bon' : ''}">${pct(h)}</b> de son courant ordinaire` : '🌊 <span class="mal">Mer calme : elles ne donnent rien ce mois-ci</span>'); if (q.niveau && j.quartiers.some(x => x.type === 'port' && x._vagues)) L.push('🎣 Le port voisin arme moins de bateaux de pêche'); }
  else { const k = { solaire: 'solaire', eolien: 'eolien' }[q.type], x = k && j._meteo?.[k]; if (x != null) L.push(`${C.icone} ${k === 'solaire' ? 'Soleil' : 'Vent'} du mois : <b class="${x >= 1 ? 'bon' : 'mal'}">${pct(x)}</b> de son courant ordinaire`); }
  return `<div class="carte" id="centrale">${L.map(x => `<div>${x}</div>`).join('')}</div>`;
}
const aBatir = () => Object.entries(S.CENTRALES).filter(([t]) => !S.verrou(j, t));
function fichePoste() {
  const K = j._courant || { places: 0, brut: 0, perdu: 0, centrales: 0 }, plein = K.brut > K.places;
  return `<h3>🔌 Transformer le courant</h3><div class="carte${plein ? ' alerte' : ''}" id="poste"><div class="ligne"><span><b>${fmt(Math.min(K.brut, K.places))} ⚡</b> sur ${fmt(K.places)}</span><small>${K.centrales} centrale${s(K.centrales)} branchée${s(K.centrales)}</small></div><progress max="${K.places || 1}" value="${Math.min(K.brut, K.places)}" aria-label="Places de transformation"></progress>
  <small>${plein ? `<b class="mal">${fmt(K.perdu)} ⚡ perdus : </b>améliorez ce quartier, ou bâtissez-en un autre.` : 'Il transforme pour la ville le courant des centrales de l’île, et le stocke avec des batteries.'} Collées ici, elles se branchent seules ; plus loin, des pylônes (${S.COURANT.pylone} € la case), qui contournent les quartiers.</small>
  <div class="puces">${aBatir().map(([t, C]) => { const v = C.tech && !j.techs.includes(C.tech); return `<button data-sol="batir" data-id="${t}" ${v ? 'disabled title="À découvrir dans l’onglet Recherche"' : ''}>${v ? '🔒' : C.icone} ${esc(C.nom.replace(/^(Champ de|Parc d’|Centrale à|Centrale|Machines à) ?/, '').replace(/^./, x => x.toUpperCase()))}</button>`; }).join('')}</div></div>`;
}
/** Le campus : quels métiers il enseigne. */
function ficheFiliere(q) {
  const E = S.effectifs(j), n = S.FORMATION.parNiveau * q.niveau;
  return `<h3>🎓 Il forme…</h3><div class="carte" id="filiere"><div class="puces">${bascule('data-sol="filiere" data-id=""', !q.filiere, '🎲 Un peu de tout')}${Object.entries(S.METIERS).map(([id, X]) => bascule(`data-sol="filiere" data-id="${id}"`, q.filiere === id, `${X.icone} ${X.nom}`)).join('')}</div>${barres(E)}<small>${dit(n)} diplômés par mois${q.filiere ? '' : ', répartis entre les trois'}.</small></div>`;
}
const barres = (E) => Object.entries(S.METIERS).map(([id, X]) => { const e = E[id], bas = e.part < 0.95; return `<div class="ligne"><small>${X.icone} ${X.nom}</small><progress max="1" value="${e.part}" aria-label="${X.nom}"></progress><small class="${bas ? 'mal' : 'bon'}">${e.besoin ? `${fmt(e.a)} pour ${fmt(e.besoin)}` : 'aucun poste'}</small></div>${bas ? `<div><small class="mal">${esc(X.manque)}</small></div>` : ''}`; }).join('');
/** Les métiers qui manquent à ce quartier : l'hôpital, l'usine de pointe, le quartier avec école. */
function manqueIci(q) {
  if (q.etat !== 'actif') return ''; for (const [id, X] of Object.entries(S.METIERS)) { const e = X.besoin(q) && S.effectifs(j)[id]; if (e && e.part < 0.95) return `<div class="carte alerte" id="metier">${X.icone} <b>${pct(e.part)} des postes tenus</b> : il manque des ${X.nom.toLowerCase()}<br><small>${esc(X.manque.replace(/^./, x => x.toUpperCase()))}. Un campus peut en former : réglez-le dans sa fiche.</small></div>`; }
  return '';
}
/** La fiche d'un de ses quartiers. */
export function ficheSousSol(q) {
  if (!m.vie || q.etat === 'ruine') return ''; const pret = q.etat !== 'chantier' || q.apres;
  return (q.type === 'mine' && pret ? ficheMine(q) : '') + (S.estCentrale(q) && pret ? ficheCentrale(q) : '') + (q.type === 'energie' && pret ? fichePoste() : '') + (q.type === 'campus' && pret ? ficheFiliere(q) : '') + manqueIci(q);
}
/** Un terrain libre : ce qu'il cache. */
export function ficheGisement(c, o) {
  const id = S.gisementEn(m, c), X = M[id]; if (!X || o) return ''; const r = m.carte.cases[c].ile === j.id ? S.peutConstruire(m, j, 'mine', c) : 'Hors de votre île';
  return `<h3>${X.icone} ${X.nom} sous terre</h3>${choix('⛏️ Ouvrir une mine', `${dit(X.rend)} ${X.icone} par mois, soit ${fmt(X.rend * S.prixMetal(m, id))} € au prix du jour ; gardé, ${esc(X.sert)}`, 'bruit, poussière et camions pour les voisins', `<button data-sol="creuser" ${r ? 'disabled' : ''}>${fmt(TYPES.mine.cout)} €</button>`, r, imgApercu(apercu('mine_' + id, 1), 'mini')).replace('<div', '<div id="gisement"')}`;
}
/** Une rue : son usure, et la refaire de jour ou jour et nuit. */
export function ficheRue(c) {
  if (!m.vie) return ''; const u = Math.min(1, j.usures?.[c] || 0), n = j.chantiers?.[c], V = S.VOIRIE, r = (nuit) => S.refusRue(j, c, nuit);
  if (n) return `<div class="carte" id="rue">🚧 <b>Rue en travaux</b> : encore ${n} mois${j.veilles?.includes(c) ? '. <span class="mal">Les équipes de nuit réveillent les voisins</span>' : ''}</div>`;
  return `<div class="carte${u >= 1 ? ' alerte' : ''}" id="rue"><div class="ligne"><span>🛣️ <b>${u >= 1 ? 'Pleine de trous' : u >= 0.4 ? 'Elle s’abîme' : 'En bon état'}</b>${u >= 1 ? '<br><small class="mal">moitié moins de voitures passent</small>' : ''}</span><progress max="1" value="${1 - u}" aria-label="État de la rue"></progress></div>
  ${u >= 0.4 ? choix('☀️ Refaire le jour', 'les voisins dorment', `${V.jour} mois de travaux`, `<button data-sol="jour" ${r(false) ? 'disabled' : ''}>${fmt(S.coutRue(j, c, false))} €</button>`, r(false)) + choix('🌙 Refaire jour et nuit', `finie en ${V.nuit} mois`, 'réveille les voisins', `<button data-sol="nuit" ${r(true) ? 'disabled' : ''}>${fmt(S.coutRue(j, c, true))} €</button>`, r(true)) : ''}</div>`;
}

// ── Les onglets ──
/** Onglet Transports : qui refait les rues, et quand. */
export function voirie() {
  if (!m.vie) return ''; const U = S.ruesUsees(j), C = Object.keys(j.chantiers || {}).length, v = S.voirie(j);
  return `<h3>🚧 Refaire les rues</h3><div class="carte${U.length > 2 ? ' alerte' : ''}" id="voirie"><small>Les voitures et le gel usent les rues. Quand les refaire ?</small><div class="puces">${Object.entries(S.EQUIPES).map(([id, E]) => bascule(`data-sol="voirie" data-id="${id}"`, v === id, `${E.icone} ${E.nom}`)).join('')}</div><small>${esc(S.EQUIPES[v].dit.replace(/^./, x => x.toUpperCase()))}.</small>
  <div><b class="${U.length ? 'mal' : 'bon'}">${U.length ? `${U.length} rue${s(U.length)} pleine${s(U.length)} de trous` : 'Aucune rue abîmée'}</b> · ${C} en travaux sur ${S.chantiersMax(j)} possible${s(S.chantiersMax(j))}</div>${U.length ? `<div class="puces">${U.slice(0, 6).map((c, k) => `<button data-sol="voir" data-id="${c}">📍 Rue ${k + 1}</button>`).join('')}${U.length > 6 ? `<small>et ${U.length - 6} autres</small>` : ''}</div>` : ''}</div>`;
}
/** Onglet Habitants : les gens de métier. */
export const metiers = () => (m.vie ? `<h3>🎓 Les métiers</h3><div class="carte" id="metiers">${barres(S.effectifs(j))}<small style="display:block;margin-top:6px">Vos campus les forment : choisissez lesquels dans la fiche d’un campus.</small></div>` : '');
/** Onglet Commerce : ce que l'île a sous terre, en stock, et les prix du mois. */
export function sousSol() {
  if (!m.vie || !m.sousSol) return ''; const ici = {}; for (const [c, id] of Object.entries(m.sousSol)) if (m.carte.cases[c].ile === j.id) (ici[id] ??= []).push(+c); const L = Object.keys(M).filter(id => ici[id] || S.stockMine(j, id)), K = S.compteMines(m, j), E = j.quartiers.filter(q => q.type === 'mine' && !q.vide);
  return `<h3>⛏️ Votre sous-sol</h3><div class="carte" id="sousSol">${L.length ? `<table>${L.map(id => { const mine = E.filter(q => q.res === id).length, n = (ici[id] || []).length; return `<tr><td>${M[id].icone} ${M[id].nom}<br><small>${mine ? `${mine} mine${s(mine)}` : 'pas de mine'} · ${n} gisement${s(n)}${S.stockMine(j, id) ? ` · ${dit(S.stockMine(j, id))} en stock` : ''}</small></td><td>${dit(S.prixMetal(m, id))} € ${pente(id)}</td></tr>`; }).join('')}</table>` : '<small>Rien d’exploitable sur votre île.</small>'}
  ${K.ventes ? `<div>Ventes : <b class="bon">+${fmt(K.ventes)} €</b> par mois</div>` : ''}${K.achats ? `<div>Combustible acheté : <b class="mal">−${fmt(K.achats)} €</b> par mois</div>` : ''}<button data-besoin-calque="soussol">🗺️ Voir sur la carte</button></div>`;
}
/** Ce qu'il faut bâtir quand le courant manque : un quartier électrique, ou la centrale qui rend le mieux. */
export const outilElec = () => S.choixElec(j, t => !S.verrou(j, t) && (!TYPES[t].tech || j.techs.includes(TYPES[t].tech)));
/** Les alertes de l'onglet Besoins : [clé, vrai si à dire, le texte]. */
export function alertesSousSol() {
  if (!m.vie) return []; const K = j._courant, E = S.effectifs(j), U = S.ruesUsees(j).length, bas = Object.entries(S.METIERS).filter(([id]) => E[id].part < 0.6);
  return [['places', K?.perdu > 5, `Vos centrales donnent plus que vos quartiers électriques ne transforment : ${fmt(K?.perdu || 0)} ⚡ perdus. Améliorez-en un, ou bâtissez-en un autre.`],
    ['trous', U > 2 && U > j.routes.length / 5, `${U} rues pleines de trous : les refaire se règle dans l’onglet Transports.`],
    ...bas.map(([id, X]) => ['metier_' + id, true, `Il manque des ${X.nom.toLowerCase()} : ${X.manque}. Réglez un campus pour en former.`]),
    ...j.quartiers.filter(q => q.vide).slice(0, 1).map(q => ['minevide', true, `La mine « ${nomQuartier(q.c)} » est vide : un lac ou des panneaux solaires, dans sa fiche.`])];
}

document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-sol]'); if (!b) return; const a = b.dataset.sol, id = b.dataset.id, q = enC(sel);
  if (a === 'voirie') agir(() => S.reglerVoirie(m, j, id)); else if (a === 'voir') voirCase(+id); else if (a === 'batir') choisirOutil('construire', id);
  else if (a === 'jour' || a === 'nuit') agir(depense(() => S.refaireRue(m, j, sel, a === 'nuit'), 'Rue refaite'), a === 'nuit' ? 'Les équipes travaillent jour et nuit' : 'Les travaux commencent');
  else if (a === 'creuser') agir(depense(() => S.construire(m, j, 'mine', sel), 'Zone minière : chantier lancé'), 'La mine se creuse');
  else if (!q) return; else if (a === 'garder') agir(() => S.reglerMine(m, j, sel, +id)); else if (a === 'fondre') agir(depense(() => S.fondre(m, j, sel), M[q.res].atelier), `${M[q.res].atelier} : les fours s’allument`);
  else if (a === 'finir') agir(depense(() => S.finirMine(m, j, sel, id), 'Ancienne mine'), id === 'lac' ? 'L’eau monte dans la mine' : 'Les panneaux arrivent dans la mine'); else if (a === 'filiere') agir(() => S.reglerFiliere(m, j, sel, id));
});
