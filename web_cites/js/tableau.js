// En tête de la fiche d'un de ses quartiers : ce qu'il fait ce mois-ci, une ligne par information (compteQuartier, graphismes/ville/simulation.js).
import { RES, TYPES } from '../graphismes/ville/donnees.js';
import * as S from '../graphismes/ville/simulation.js';
import { fmt } from './commun.js';
import { j, m } from './jeu.js';

const part = (x, tout) => { const p = tout > 0 ? x / tout * 100 : 0; return p <= 0 ? '' : p < 1 ? 'moins de 1 %' : `${Math.round(Math.min(100, p))} %`; }, euros = (x) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${fmt(Math.abs(x))} €`;
/** Pourquoi il fait plus ou moins que prévu : [quand ça ôte, quand ça ajoute]. */
const CAUSES = {
  temps: (q) => (q.eteint ? ['courant coupé'] : q.degats > 0 ? ['encore abîmé'] : { solaire: ['temps gris', 'grand soleil'], eolien: ['peu de vent', 'bon vent'], vagues: ['mer calme', 'grosse mer'], geothermie: ['loin d’un volcan'], agricole: ['saison et temps', 'bonne saison'] }[q.type] || ['réglages et événements', 'équipements et réglages']),
  reseau: () => [j._courant?.perdu > 0 ? 'quartiers électriques pleins' : 'courant perdu dans les pylônes', 'réseau de la ville'], travailleurs: () => ['il manque des travailleurs'], livraisons: () => ['camions ralentis', 'livraisons rapides'],
  cadre: () => ['cadre de vie pénible', 'cadre de vie agréable'], matiere: () => ['il manque des matières premières'], bonus: () => ['eau polluée ou événements', 'bonus de la ville'],
};
const arret = (q) => ({ chantier: 'en travaux', friche: 'à l’abandon', ruine: 'en ruine' })[q.etat] || (j._t.serv.has(q.c) ? '' : 'aucune route ne le relie');

export function tableau(q) {
  const T = TYPES[q.type], t = j._t, v = S.valeurs(q, j), K = S.compteQuartier(m, j, q), L = [];
  const ligne = (nom, valeur, x = null, max = 1, cl = '') => L.push(`<tr><th scope="row">${nom}</th><td>${x == null ? '' : `<progress max="${Math.max(max, 1e-6)}" value="${Math.min(x, max)}" aria-hidden="true"></progress>`}</td><td class="${cl}">${valeur}</td></tr>`), ville = (x, tout) => { const p = part(x, tout); return p && ` <small>· ${p} de la ville</small>`; };
  for (const r in { ...K.max, ...K.prod }) { const x = K.prod[r] || 0, max = Math.max(K.max[r] || 0, x); if (max) ligne(`${RES[r].icone} ${r === 'dechets' ? 'Traite' : 'Produit'}`, `<b>${fmt(x)}</b> sur ${fmt(max)} possible${max >= 2 ? 's' : ''}${ville(x, j.bilan[r].prod)}`, x, max); }
  if (q.res && !q.vide) { const M = S.MATIERES[q.res], max = M.rend * q.niveau, x = t.faits.has(q) ? S.extraction(q) : 0; ligne(`${M.icone} Produit`, `<b>${fmt(x)}</b> sur ${fmt(max)} possibles`, x, max); } // (une mine : son métal ne passe pas par le bilan de la ville)
  for (const r in K.conso) if (K.conso[r] >= 0.5) ligne(`${RES[r].icone} ${r === 'dechets' ? 'Jette' : 'Consomme'}`, `<b>${fmt(K.conso[r])}</b>${ville(K.conso[r], j.bilan[r].conso)}`, K.conso[r], j.bilan[r].conso);
  for (const r in v.besoin) ligne(`${RES[r].icone} Utilise`, `<b>${fmt(v.besoin[r])}</b> ${RES[r].nom.toLowerCase()}`, v.besoin[r], Math.max(v.besoin[r], j.bilan[r].prod + j.bilan[r].imp));
  if (v.logement) ligne('👪 Habitants', `<b>${fmt(K.habitants)}</b> pour ${fmt(v.logement)} logements${ville(K.habitants, j.pop)}`, K.habitants, v.logement);
  if (v.emplois) ligne('💼 Emplois', `<b>${fmt(K.tenus)}</b> occupés sur ${fmt(v.emplois)}${ville(K.tenus, t.emplois * t.occupationEmplois)}`, K.tenus, v.emplois);
  if (v.hotel) ligne('🧳 Visiteurs', `<b>${fmt(K.touristes)}</b> pour ${fmt(v.hotel)} lits`, K.touristes, v.hotel);
  if (K.attrait > 0) ligne('📸 Attire', `<b>${part(K.attrait, t.attrait)}</b> de ce qui fait venir les touristes`, K.attrait, t.attrait);
  const gains = [['impôts', K.impots], ['ventes', K.ventes], ['touristes', K.tourisme]].filter(([, x]) => x > 0);
  if (gains.length) ligne('💶 Rapporte', `<b class="bon">${euros(K.impots + K.ventes + K.tourisme)}</b> <small>${gains.length > 1 ? gains.map(([n, x]) => `${n} ${fmt(x)}`).join(', ') : gains[0][0]}</small>`);
  ligne('🔧 Entretien', `<b class="${K.entretien ? 'mal' : ''}">${euros(-K.entretien)}</b>`); ligne('💰 Au total', `<b class="${K.total < 0 ? 'mal' : 'bon'}">${euros(K.total)}</b> par mois`);
  const a = arret(q), causes = a ? [`il ne fait rien : ${a}`] : K.ecarts.map(([c, r, x]) => { const M = CAUSES[c](q); return `${(x < 0 ? M[0] : M[1]) || M[0]} <b class="${x < 0 ? 'mal' : 'bon'}">${x < 0 ? '−' : '+'}${fmt(Math.abs(x))} ${RES[r].icone}</b>`; });
  return `<table id="infos" aria-label="${T.nom} : ce mois-ci"><tbody>${L.join('')}${causes.length ? `<tr><td colspan="3"><small>❓ Pourquoi : ${causes.join(' · ')}</small></td></tr>` : ''}</tbody></table>`;
}
