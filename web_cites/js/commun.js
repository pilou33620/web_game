// Les petits outils partagés : sélecteur, nombres, échappement, mois, clés du stockage, couleurs des îles.
// (Découpé de jeu.js : l'état de la partie (m, j…) y reste ; il est lu ici par ses exports, jamais réaffecté.)
import { ICONES } from '../graphismes/engine/QuartiersVie.js';
import { TYPES } from '../graphismes/ville/donnees.js';

const $ = (s) => document.querySelector(s), fmt = (n) => Math.round(n).toLocaleString('fr-FR'), signe = (n) => (n > 0 ? '+' : '') + fmt(n);
const CLE_TUTO = 'web_cites:tuto', CLE = 'web_cites:partie', CLE_LUMIERE = 'web_cites:lumiere', EMPLACEMENTS = [1, 2, 3].map(k => 'web_cites:emplacement' + k), CLE_CONSEIL = 'web_cites:conseiller', CLE_STYLE = 'web_cites:conseiller-style';
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const DUREE_MOIS = 60; // secondes réelles d'un mois de jeu à la vitesse 1
const CYCLE_JOUR = 240; // celles d'un jour et d'une nuit à l'écran : la lumière a son propre rythme, comme dans City Skylines
const ANNULATIONS = 10; // niveaux d'annulation
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Retient un réglage ; stockage plein ou indisponible : il vaut quand même jusqu'à la fermeture. */
const retenir = (cle, x) => { try { localStorage.setItem(cle, x); } catch { /* stockage plein ou indisponible */ } };
const icone = (type) => ICONES[type] || TYPES[type]?.icone || (type === 'militaire' ? '⚔️' : '◆');
/** Les couleurs des îles (mode militaire : bases, unités, défenses, missions). */
const COULEURS = [0x3a6ea5, 0xc0392b, 0x27ae60, 0xd68910, 0x8e44ad, 0x16a085, 0xd35400, 0x34495e, 0xc71585, 0x7f8c8d, 0x2e86c1, 0xb7950b];
const METEO = { clair: '☀️ Clair', nuageux: '☁️ Nuageux', pluie: '🌧️ Pluie', brume: '🌫️ Brume', neige: '🌨️ Neige', gel: '❄️ Gel', canicule: '🥵 Canicule', orage: '⛈️ Orage', tempete: '🌪️ Tempête' };
const VENTS = ['du nord', 'du nord-est', 'd’est', 'du sud-est', 'du sud', 'du sud-ouest', 'd’ouest', 'du nord-ouest'];
const dateTxt = (mois) => `${MOIS[mois % 12]} ${2030 + Math.floor(mois / 12)}`;
export { $, ANNULATIONS, CLE, CLE_CONSEIL, CLE_LUMIERE, CLE_STYLE, CLE_TUTO, COULEURS, CYCLE_JOUR, DUREE_MOIS, EMPLACEMENTS, METEO, MOIS, VENTS, dateTxt, esc, fmt, icone, retenir, signe };
