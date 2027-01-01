// Les graphismes de cet appareil (préréglage, surcharges, garde-fou du démarrage), le menu Graphismes et le test des performances.
// (Découpé de jeu.js : l'état de la partie (m, j…) y reste ; il est lu ici par ses exports, jamais réaffecté.)
import { QUALITY, EN_DIRECT } from '../graphismes/engine/Engine.js';
import { Diagnostic } from '../graphismes/engine/Diagnostic.js';
import { $ } from './commun.js';
import { e } from './jeu.js';

// Les graphismes de cet appareil (localStorage) : { preset, reglages (surcharges clé par clé), compteur } ; l'ancien choix de qualité vaut
// préréglage. Sans rien d'enregistré, le premier lancement fait le test des performances (sauf ?banc=non : les tests).
const CLE_GRAPHISMES = 'web_cites:graphismes', CLE_BANC = 'web_cites:banc';
let G = (() => { try { return JSON.parse(localStorage.getItem(CLE_GRAPHISMES)); } catch { return null; } })();
if (!G?.preset || !QUALITY[G.preset]) G = QUALITY[localStorage.getItem('web_cites:qualite')] ? { preset: localStorage.getItem('web_cites:qualite'), reglages: {} } : null;
// Carte graphique modeste (Raspberry Pi, rendu logiciel sous Linux) : pas de test des performances (il charge le contenu de Haute),
// Basse d'emblée. (SwiftShader, le rendu logiciel des tests, n'en fait pas partie : les tests font le test des performances.)
const modeste = () => /V3D|VideoCore|llvmpipe/i.test((() => { try {
  const gl = document.createElement('canvas').getContext('webgl2'), x = gl?.getExtension('WEBGL_debug_renderer_info');
  const nom = gl ? gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : ''; gl?.getExtension('WEBGL_lose_context')?.loseContext(); return nom;
} catch { return ''; } })());
if (!G && modeste()) { G = { preset: 'basse', reglages: {} }; try { localStorage.setItem(CLE_GRAPHISMES, JSON.stringify(G)); } catch { /* */ } }
const banc = sessionStorage.getItem(CLE_BANC) || (!G && new URLSearchParams(location.search).get('banc') !== 'non' ? 'premier' : '');
sessionStorage.removeItem(CLE_BANC); // (un test interrompu ne se relance pas en boucle)
if (!G) G = { preset: 'haute', reglages: {} }; else G.reglages ||= {};
// Garde-fou du démarrage : la clé reste posée tant que les premières images n'ont pas été dessinées. Si elle est encore là au lancement
// suivant (onglet tué faute de mémoire, comme Safari sur iPad avec Ultra, ou erreur), on redescend d'un préréglage.
const CLE_DEMARRAGE = 'web_cites:demarrage', ORDRE = Object.keys(QUALITY); // (de Ultra 2K à Basse)
let descendu = null;
try {
  if (!banc && localStorage.getItem(CLE_DEMARRAGE) === G.preset && G.preset !== 'basse') { descendu = G.preset; G = { preset: ORDRE[ORDRE.indexOf(G.preset) + 1], reglages: {} }; localStorage.setItem(CLE_GRAPHISMES, JSON.stringify(G)); }
  if (!banc) localStorage.setItem(CLE_DEMARRAGE, G.preset);
} catch { /* stockage indisponible : pas de garde-fou */ }
// ── Graphismes ───────────────────────────────────────────────
// Un préréglage et des surcharges ; les options de EN_DIRECT changent tout de suite (setReglages), les autres au prochain chargement.
const PRESETS = ['basse', 'moyenne', 'haute', 'ultra', 'ultra2k'], OUI_NON = [[false, 'Non'], [true, 'Oui']], NIV = (a, b, c) => [[0, a], [1, b], [2, c]];
const OPTIONS = [ // clé, nom, explication, coût, choix [valeur, texte]
  ['dpr', 'Résolution du rendu', 'Pixels calculés par pixel de l’écran (jamais plus que l’écran n’en a).', 'élevé', [[0.85, '×0,85'], [1.15, '×1,15'], [1.5, '×1,5'], [2, '×2']]],
  ['auto', 'Résolution qui s’adapte', 'Baisse un peu la netteté quand le jeu rame, et la remonte ensuite.', 'économise', OUI_NON],
  ['ssaa', 'Suréchantillonnage', 'Calcule l’image plus grande puis la réduit : des bords très lisses.', 'élevé', [[1, 'Non'], [1.5, '×1,5'], [2, '×2']]],
  ['msaa', 'Anticrénelage', 'Lisse le bord des objets.', 'moyen', [[0, 'Non'], [2, '×2'], [4, '×4']]],
  ['taa', 'Image stable', 'Câbles, clôtures et fenêtres ne scintillent plus quand la vue bouge.', 'faible', OUI_NON],
  ['textures', 'Textures', 'Matières des murs, toits et sols ; sinon des couleurs unies.', 'moyen', [[0, 'Unies'], [1024, '1K'], [2048, '2K']]],
  ['details', 'Détails des bâtiments', 'Balcons, corniches, toits, petits objets.', 'moyen', NIV('Simples', 'Normaux', 'Riches')],
  ['shadow', 'Ombres', 'Finesse des ombres du soleil.', 'moyen', [[1024, 'Basses'], [2048, 'Hautes'], [4096, 'Très hautes']]],
  ['eau', 'Eau', 'Reflets et vagues de la mer et des fleuves.', 'moyen', NIV('Simple', 'Normale', 'Riche')],
  ['ciel', 'Ciel', 'Ciel et nuages.', 'faible', NIV('Simple', 'Normal', 'Riche')],
  ['grass', 'Herbe', 'Touffes d’herbe, fleurs et épis des champs.', 'moyen', [[0.4, 'Rare'], [0.6, 'Moyenne'], [0.85, 'Dense'], [1, 'Très dense']]],
  ['ao', 'Occlusion ambiante', 'Ombre douce dans les recoins et au pied des murs.', 'élevé', OUI_NON],
  ['bloom', 'Éclat', 'Halo autour des lumières vives.', 'faible', OUI_NON],
  ['dof', 'Flou de profondeur', 'Effet maquette : net au centre, flou devant et derrière.', 'faible', OUI_NON],
  ['fpsMax', 'Limite d’images/s', 'Moins d’images : moins de chaleur, plus de batterie.', 'économise', [[0, 'Libre'], [60, '60'], [30, '30']]],
];
const voulu = () => ({ ...QUALITY[G.preset], ...G.reglages });
const perso = () => Object.keys(G.reglages).some(k => k !== 'fpsMax'); // (la limite d'images/s n'est pas une qualité : gardée d'un préréglage à l'autre)
const nomGraphismes = () => perso() ? `Personnalisé (base ${QUALITY[G.preset].name})` : QUALITY[G.preset].name;
function enregistrerGraphismes() { try { localStorage.setItem(CLE_GRAPHISMES, JSON.stringify(G)); } catch { /* stockage indisponible : vaut pour cette visite */ } }
/** Le préréglage choisi par le test des performances (la limite d'images/s est gardée). */
function choisirPreset(preset) { G = { ...G, preset, reglages: 'fpsMax' in G.reglages ? { fpsMax: G.reglages.fpsMax } : {} }; enregistrerGraphismes(); }
function majGraphismes() {
  const v = voulu(), btn = (k, x, t) => `<button data-k="${k}" data-v='${JSON.stringify(x)}' class="${v[k] === x ? 'on' : ''}">${t}</button>`;
  $('#gPresets').innerHTML = PRESETS.map(id => `<button data-preset="${id}" class="${G.preset === id && !perso() ? 'on' : ''}">${QUALITY[id].name}</button>`).join('') + `<button disabled class="${perso() ? 'on' : ''}">Personnalisé</button>`;
  $('#gOptions').innerHTML = OPTIONS.map(([k, nom, expl, cout, choix]) => `<div class="opt"><div><b>${nom}</b> <span class="cout ${cout}">${cout === 'économise' ? 'économise' : 'coût ' + cout}</span>${EN_DIRECT.includes(k) ? '' : ' <small class="doux">↻ au prochain chargement</small>'}<br><small>${expl}</small></div><div class="seg">${choix.map(([x, t]) => btn(k, x, t)).join('')}</div></div>`).join('');
  const attente = Object.keys(v).filter(k => k !== 'name' && v[k] !== e.q[k]);
  $('#gRecharger').hidden = !attente.length;
  $('#gCompteur').checked = !!G.compteur; $('#pFps').hidden = !G.compteur;
  $('#gMesures').checked = !!mesures?.ouvert;
  $('#mGraphInfo').textContent = nomGraphismes();
}
$('#gPresets').onclick = (ev) => {
  const id = ev.target.closest('[data-preset]')?.dataset.preset; if (!id) return;
  G = { ...G, preset: id, reglages: 'fpsMax' in G.reglages ? { fpsMax: G.reglages.fpsMax } : {} }; enregistrerGraphismes(); e.setReglages(voulu()); majGraphismes();
};
$('#gOptions').onclick = (ev) => {
  const b = ev.target.closest('[data-k]'); if (!b) return;
  const k = b.dataset.k, x = JSON.parse(b.dataset.v), r = { ...G.reglages, [k]: x };
  if (QUALITY[G.preset][k] === x) delete r[k]; // (revenu à la valeur du préréglage : plus une surcharge)
  G = { ...G, reglages: r }; enregistrerGraphismes(); e.setReglages({ [k]: x }); majGraphismes();
};
$('#gCompteur').onchange = (ev) => { G = { ...G, compteur: ev.target.checked }; enregistrerGraphismes(); majGraphismes(); };
let mesures; // (le panneau des mesures : sans touche, I est celle d'« inspecter »)
$('#gMesures').onchange = (ev) => (mesures ||= new Diagnostic(e, null)).basculer(ev.target.checked);
$('#mGraphismes').onclick = $('#aGraphismes').onclick = () => { majGraphismes(); $('#graphismes').classList.add('on'); };
$('#gFermer').onclick = () => $('#graphismes').classList.remove('on');
$('#gRechargerMaintenant').onclick = () => location.reload(); // (la partie en cours est sauvegardée à la fermeture de la page)
$('#gBanc').onclick = () => { sessionStorage.setItem(CLE_BANC, 'menu'); location.reload(); };
export { CLE_DEMARRAGE, G, PRESETS, banc, choisirPreset, descendu, enregistrerGraphismes, majGraphismes, nomGraphismes };
