// La mer qui monte, les coupures de courant et les vieilles usines à l'écran (graphismes/ville/littoral.js, coupures.js, friches.js) :
// les choix dans la fiche d'un quartier, et les listes des onglets Besoins et Archipel.
import { TYPES } from '../graphismes/ville/donnees.js';
import * as S from '../graphismes/ville/simulation.js';
import { esc, fmt, icone } from './commun.js';
import { apercu, imgApercu } from './apercus.js';
import { agir, depense, j, m, sel } from './jeu.js';
import { nomQuartier } from './transports.js';

const enC = (c) => j.quartiers.find(q => q.c === c), deg = (x) => `+${x.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} °C`;
/** Le nom et l'icône d'un quartier, ou ceux de l'usine transformée. */
export const nomVu = (q) => S.USINES[q.usine]?.nom || TYPES[q.type].nom, iconeVue = (q) => S.USINES[q.usine]?.icone || (q.type === 'mine' && q.res ? S.MATIERES[q.res].icone : q.type === 'lac' ? '🏞️' : TYPES[q.type].sauvage ? '🦆' : icone(q.type));
/** Le modèle (et la vignette) d'un quartier : une usine transformée, une mine selon sa matière et sa fonderie. */
export const typeVu = (q) => (q.usine ? 'usine_' + q.usine : q.type === 'mine' ? (q.vide || !q.res ? 'mine_vide' : `mine_${q.res}${q.fonderie ? '_fonte' : ''}`) : q.type);
const choix = (titre, plus, moins, bouton, img = '') => `<div class="choix"><span>${img}<b>${titre}</b><br><small><span class="bon">+ ${plus}</span> <span class="mal">− ${moins}</span></small></span>${bouton}</div>`;

/** Au bord de l'eau : inondé ou menacé, les trois réponses. */
export function ficheMer(q) {
  if (!m.vie || TYPES[q.type].sauvage) return ''; const X = S.menacesMer(m, j).find(x => x.q === q), regate = S.regate(m, j) && ['tourisme', 'port'].includes(q.type) && !q.inonde ? `<div class="carte">⛵ <b>Régate de l’été</b> au large : touristes <b class="bon">+${Math.round(S.LITTORAL.regate * 100)} %</b> jusqu’en août</div>` : '';
  if (q.digue) return `${regate}<div class="carte">🧱 <b>Derrière sa digue</b> : lui et ses voisins sont au sec</div>`;
  if (q.sureleve) return `${regate}<div class="carte">🏗️ <b>Surélevé</b> : la mer ne l’atteindra plus</div>`; if (!q.inonde && !X) return regate;
  const d = S.refusDigue(m, j, q), r = S.refusSurelever(m, j, q);
  return `${regate}<div id="mer" class="carte${q.inonde ? ' alerte' : ''}">🌊 <b>${q.inonde ? 'Les pieds dans l’eau' : `La mer l’atteindra à ${deg(X.seuil)}`}</b> <small>(aujourd’hui ${deg(m.climat?.deg || 0)})</small><br><small>${q.inonde ? 'Logements, emplois et production divisés par deux. À vous de choisir :' : 'Vous pouvez encore le protéger :'}</small>
  ${choix('🧱 Bâtir une digue', 'au sec tout de suite, et les quartiers voisins aussi', `${fmt(S.LITTORAL.garde)} €/mois d’entretien${d ? ` · <b>${esc(d)}</b>` : ''}`, `<button data-mer="digue" ${d ? 'disabled' : ''}>${fmt(S.LITTORAL.digue)} €</button>`)}
  ${choix('🏗️ Le surélever', 'au sec pour toujours', `${q.type === 'centre' ? 'cher' : `${S.LITTORAL.travaux} mois de travaux`}${r ? ` · <b>${esc(r)}</b>` : ''}`, `<button data-mer="surelever" ${r ? 'disabled' : ''}>${fmt(S.coutSurelever(q))} €</button>`)}
  ${q.inonde && q.type !== 'centre' ? choix('🦆 Le laisser à la mer', 'gratuit : un marais, de la nature et des visiteurs', 'le quartier est perdu, ses habitants vous en veulent un an', '<button data-mer="laisser">Laisser</button>') : ''}</div>`;
}
const RANGS = [['premier', 'En premier'], ['', 'Normal'], ['dernier', 'En dernier']];
/** S'il manque du courant : quand couper ce quartier. */
export function ficheCourant(q) {
  if (!m.vie || q.etat !== 'actif') return ''; const L = S.ordreCoupures(j), k = L.indexOf(q); if (k < 0) return '';
  return `<h3>🔌 S’il manque du courant</h3>${q.eteint ? '<div class="carte alerte"><b>Coupé en ce moment</b> : plus rien n’y marche.</div>' : ''}<div class="tr-choix" role="group" aria-label="Quand couper ce quartier">${RANGS.map(([r, n]) => `<button data-courant="${r}" class="${(q.courant || '') === r ? 'on' : ''}" aria-pressed="${(q.courant || '') === r}">${n}</button>`).join('')}</div><small>Il serait coupé en ${k ? `${k + 1}ᵉ` : '1ᵉʳ'} sur ${L.length}.</small>`;
}
/** Une vieille usine : ce qu'elle peut devenir. */
export function ficheUsine(q) {
  if (!m.vie || !S.vieilleUsine(q)) return '';
  return `<h3>🏭 Lui donner une nouvelle vie</h3><small>On garde les murs de brique et la cheminée ; le sol est dépollué.</small>${Object.entries(S.USINES).map(([id, X]) => { const r = S.refusUsine(j, q, id); return `<div class="choix"><span>${imgApercu(apercu('usine_' + id, 3), 'mini')}<b>${X.icone} ${esc(X.nom)}</b> · ${fmt(X.cout)} €<br><small>${esc(X.dit)}${r ? `<br><i>${esc(r)}</i>` : ''}</small></span><button data-usine="${id}" ${r ? 'disabled' : ''}>Transformer</button></div>`; }).join('')}`;
}
const puces = (L) => `<div class="puces">${L.slice(0, 8).map(q => `<button data-besoin-voir="${q.c}">📍 ${esc(nomQuartier(q.c))}</button>`).join('')}${L.length > 8 ? `<small>et ${L.length - 8} autres</small>` : ''}</div>`;
/** Onglet Besoins : qui est dans le noir, et qui le sera ensuite. */
export function courant() {
  if (!m.vie) return ''; const L = S.ordreCoupures(j), noirs = L.filter(q => q.eteint), suite = L.filter(q => !q.eteint).slice(0, 3); if (!noirs.length) return '';
  return `<h3>🔌 Coupures de courant</h3><div class="carte alerte" id="coupures"><b>${noirs.length} quartier${noirs.length > 1 ? 's' : ''} dans le noir</b> <small>pour que le reste de la ville tienne</small>${puces(noirs)}${suite.length ? `<small>Ensuite : ${suite.map(q => esc(nomQuartier(q.c))).join(', ')}.</small><br>` : ''}<small>Touchez un quartier pour choisir s’il est coupé en premier ou en dernier. Le vrai remède : une centrale ou un quartier électrique de plus.</small></div>`;
}
/** Onglet Archipel : ce que la mer a pris, et ce qu'elle prendra. */
export function mer() {
  const L = S.menacesMer(m, j), eau = L.filter(x => x.q.inonde).map(x => x.q), bientot = L.filter(x => !x.q.inonde).map(x => x.q), d = m.climat?.deg || 0;
  return `<h3>🌊 La mer qui monte</h3><div class="carte" id="merMonte">${d < S.LITTORAL.debut ? `<small>À ${deg(S.LITTORAL.debut)}, elle atteindra les quartiers les plus avancés dans l’eau. Aujourd’hui : ${deg(d)}.</small>` : ''}
  ${eau.length ? `<div><b class="mal">${eau.length} inondé${eau.length > 1 ? 's' : ''}</b></div>${puces(eau)}` : ''}${bientot.length ? `<div><b class="moyen">${bientot.length} menacé${bientot.length > 1 ? 's' : ''}</b> <small>à un demi-degré de plus</small></div>${puces(bientot)}` : ''}
  ${L.length ? '<small>Touchez un quartier : digue, surélever, ou le laisser à la mer.</small>' : d >= S.LITTORAL.debut - S.LITTORAL.alerte ? '<b class="bon">Aucun de vos quartiers n’est menacé.</b>' : ''}</div>`;
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-mer], [data-courant], [data-usine]'), q = b && enC(sel); if (!q) return; const { mer: x, courant: r, usine } = b.dataset, nom = TYPES[q.type].nom;
  if (x === 'digue') agir(depense(() => S.endiguer(m, j, sel), 'Digue'), 'La digue tient : le quartier est au sec');
  else if (x === 'surelever') agir(depense(() => S.surelever(m, j, sel), `${nom} surélevé`), 'Le quartier est surélevé');
  else if (x === 'laisser') { if (confirm(`${nom} : le laisser à la mer ? Il devient un marais.`)) agir(() => S.laisserMer(m, j, sel), 'Rendu à la mer : les oiseaux arrivent'); }
  else if (r != null) agir(() => S.reglerCourant(m, j, sel, r));
  else agir(depense(() => S.transformer(m, j, sel, usine), S.USINES[usine].nom), `${S.USINES[usine].nom} : les travaux commencent`);
});
