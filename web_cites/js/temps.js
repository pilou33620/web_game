// Le temps et la météo à l'image, comme dans City Skylines 2 : un mois est une journée entière (matin, midi, soir, nuit), et les réglages du joueur (fenêtre 🌗 de la barre).
// Hormis la longueur du mois (sa durée en secondes), rien ici ne change la partie : ni les récoltes, ni les ventes, ni la météo qu'il fait.
import { $, retenir } from './commun.js';

const CLE = 'web_cites:temps';
const DUREES = { court: ['Court', '30 s', 30], normal: ['Normal', '1 min', 60], long: ['Long', '3 min', 180] }; // secondes réelles d'un mois à la vitesse 1
const NUITS = { courte: ['Courte', '1/8 du mois', 1 / 8], normale: ['Normale', '1/4 du mois', 1 / 4], longue: ['Longue', '1/2 du mois', 1 / 2] };
const SAISONS = { auto: '🔄 Du jeu', hiver: '❄️ Hiver', printemps: '🌱 Printemps', ete: '☀️ Été', automne: '🍂 Automne' };
const DEBUT = 10; // l’heure du premier jour du mois : on bâtit et on fait pause en pleine lumière ; la nuit et l’aube viennent à la fin

/** heure : null (elle avance) ou l'heure où la ville reste ; saison : une de SAISONS ; meteo : dessiner la pluie, la neige, l'orage, le brouillard… */
const R = { heure: null, duree: 'normal', nuit: 'normale', saison: 'auto', meteo: true };
try { const lu = JSON.parse(localStorage.getItem(CLE)) || {}; if (lu.heure >= 0 && lu.heure <= 24 && lu.heure !== null) R.heure = +lu.heure; if (DUREES[lu.duree]) R.duree = lu.duree; if (NUITS[lu.nuit]) R.nuit = lu.nuit; if (SAISONS[lu.saison]) R.saison = lu.saison; R.meteo = lu.meteo !== false; } catch { /* réglages illisibles : ceux du début */ }

const dureeMois = () => DUREES[R.duree][2], meteoVue = () => R.meteo;
/** La saison à l'image (0 hiver … 3 automne) : celle du mois, ou celle que le joueur a choisie. */
const saisonVue = (duMois) => (R.saison === 'auto' ? duMois : Object.keys(SAISONS).indexOf(R.saison) - 1);
/** L'heure qu'il est à cette part du mois (0 à 1) : le jour va de 6 h à 18 h ; la nuit est un peu plus courte l'été, un peu plus longue l'hiver. */
function heureDuMois(mois, part) {
  const nuit = NUITS[R.nuit][2] * (1 - 0.24 * Math.cos(2 * Math.PI * (mois % 12 + part - 5.67) / 12)), jour = 1 - nuit, p = (part + jour * (DEBUT - 6) / 12) % 1;
  return p < jour ? 6 + 12 * p / jour : (18 + 12 * (p - jour) / nuit) % 24;
}
const heureFixe = () => R.heure !== null;
const heureVille = (mois, part) => R.heure === null ? heureDuMois(mois, part) : R.heure % 24;
/** « 🕑 14:30 », à dix minutes près ; 📌 quand la ville reste à cette heure. */
function heureTxt(h) { const n = Math.floor(h * 6 + 1e-6) % 144; return `${R.heure === null ? '🕑' : '📌'} ${Math.floor(n / 6)}:${n % 6}0`; }

// ── La fenêtre ──
const carte = document.createElement('div'); carte.id = 'temps'; carte.className = 'panneau'; carte.setAttribute('role', 'dialog'); carte.setAttribute('aria-label', 'Temps et météo'); $('#bulle').after(carte);
const choix = (nom, titre, L) => `<h3>${titre}</h3><div class="tr-choix" role="group" aria-label="${titre}">${Object.entries(L).map(([id, x]) => `<button data-temps-regle="${nom}" data-id="${id}" class="${String(R[nom]) === id ? 'on' : ''}" aria-pressed="${String(R[nom]) === id}">${Array.isArray(x) ? `${x[0]}<br><small>${x[1]}</small>` : x.replace(' ', '<br>')}</button>`).join('')}</div>`;
function dessiner() {
  const fixe = R.heure !== null;
  carte.innerHTML = `<button class="fermer" aria-label="Fermer">✖</button><b>🌗 Temps et météo</b><p><small>Un mois est une journée entière : le matin, le soir, la nuit, puis le mois suivant.</small></p>
  <h3>L’heure</h3><div class="tr-choix" role="group" aria-label="L’heure"><button data-temps-heure="auto" class="${fixe ? '' : 'on'}" aria-pressed="${!fixe}">▶ Elle avance</button><button data-temps-heure="fixe" class="${fixe ? 'on' : ''}" aria-pressed="${fixe}">📌 Rester à <span id="tempsLu"></span></button></div>
  <input type="range" id="tempsHeure" min="0" max="24" step="0.5" aria-label="Choisir l’heure"><div class="tr-graduation"><span>0 h</span><span>6 h</span><span>12 h</span><span>18 h</span><span>24 h</span></div>
  ${choix('duree', 'Longueur du mois, à la vitesse 1', DUREES)}${choix('nuit', 'Les nuits', NUITS)}${choix('saison', 'La saison à l’image', SAISONS)}
  <h3>La météo</h3><label class="ligne"><span>Dessiner la pluie, la neige, l’orage, le brouillard</span><input type="checkbox" id="tempsMeteo" ${R.meteo ? 'checked' : ''}></label>
  <small>${R.meteo ? '' : '<b>Pas dessinée, mais elle agit comme avant</b> : récoltes, courant, inondations, neige dans les rues. '}L’heure, les nuits, la saison choisie et ce dessin ne changent que l’image.</small>`;
  suivre();
}
const ouvert = () => carte.classList.contains('on');
let regler = () => {}, laVille = () => 12;
/** Le curseur suit l'heure de la ville tant qu'elle avance. */
function suivre() { const h = laVille(), c = $('#tempsHeure'); c.value = h; const t = heureTxt(h).slice(-5).trim(); if ($('#tempsLu').textContent !== t) $('#tempsLu').textContent = t; }
function changer(x, garder) { Object.assign(R, x); retenir(CLE, JSON.stringify(R)); regler(Object.keys(x)[0]); if (garder) { suivre(); for (const b of carte.querySelectorAll('[data-temps-heure]')) { const la = b.dataset.tempsHeure === 'fixe'; b.classList.toggle('on', la); b.setAttribute('aria-pressed', la); } } else dessiner(); }
function basculer(voir) { carte.classList.toggle('on', voir); for (const b of document.querySelectorAll('[data-temps]')) b.setAttribute('aria-expanded', voir); if (voir) dessiner(); }
carte.onclick = (ev) => {
  const b = ev.target.closest('button'); if (!b) return; if (b.className === 'fermer') return basculer(false);
  if (b.dataset.tempsHeure) changer({ heure: b.dataset.tempsHeure === 'fixe' ? R.heure ?? Math.round(laVille() * 2) / 2 : null }); else changer({ [b.dataset.tempsRegle]: b.dataset.id });
};
carte.oninput = (ev) => { if (ev.target.id === 'tempsHeure') changer({ heure: +ev.target.value }, true); }; // (sans tout redessiner : le doigt tient le curseur)
carte.onchange = (ev) => { if (ev.target.id === 'tempsMeteo') { changer({ meteo: ev.target.checked }); $('#tempsMeteo').focus(); } };
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && ouvert()) { ev.stopImmediatePropagation(); basculer(false); $('#bTemps').focus(); } }, true); // (même quand le curseur ou la case a le clavier)
$('#barre').addEventListener('click', (ev) => { if (ev.target.closest('[data-temps]')) basculer(!ouvert()); });
document.addEventListener('pointerdown', (ev) => { if (ouvert() && !ev.target.closest('#temps, [data-temps]')) basculer(false); }); // (toucher ailleurs la ferme)
/** `ville()` : l'heure de la ville ; `apres(reglage)` : ce que le jeu refait quand un réglage change. */
function installerTemps(ville, apres) { laVille = ville; regler = apres; }
export { dureeMois, heureFixe, heureTxt, heureVille, installerTemps, meteoVue, ouvert as tempsOuvert, saisonVue, suivre as suivreTemps };
