// Les messages des habitants (graphismes/ville/messages.js : ce qu'ils disent) : une bulle en haut à gauche de la carte, à l'heure où on l'écrit ; on la touche, la caméra y va. Le bouton 💬 garde les derniers.
import * as S from '../graphismes/ville/simulation.js';
import { $, esc, retenir } from './commun.js';
import { j, m, montrer } from './jeu.js';

const CLE = 'web_cites:messages', GARDES = 12, DUREE = 9000, boite = document.createElement('div'), depuis = (h) => (h + 14) % 24; // (depuis 10 h, l'heure où le mois commence)
let voir = localStorage.getItem(CLE) !== 'non', vus = {}, prets = [], derniers = [], ouverte = false, fin = 0, neufs = 0;
boite.id = 'dits'; boite.innerHTML = '<button id="bDits" class="panneau" aria-expanded="false"></button><div id="dit" role="status"></div><div id="ditsListe" class="panneau" role="dialog" aria-label="Les messages des habitants"></div>'; $('#noms').after(boite);
const carte = (d) => `<button class="dit ${d.bon ? 'bon' : 'mal'}" data-dit="${d.c}"><b>${d.bon ? '😊' : '😤'} ${esc(d.qui)}</b> <small>${d.h} h</small><br>${esc(d.texte)} <small>📍</small></button>`;
function dessiner() {
  boite.hidden = !voir || !m?.vie || !j; $('#bDits').innerHTML = `💬${neufs ? `<i>${neufs}</i>` : ''}`; $('#bDits').title = 'Ce que disent les habitants'; $('#bDits').setAttribute('aria-label', `Messages des habitants${neufs ? ` : ${neufs} à lire` : ''}`); $('#bDits').setAttribute('aria-expanded', ouverte);
  $('#ditsListe').hidden = !ouverte; if (ouverte) $('#ditsListe').innerHTML = `<b>💬 Ce que disent les habitants</b>${derniers.map(carte).join('') || '<p><small>Rien pour l’instant : ils écrivent quelques mots chaque mois.</small></p>'}`;
}
/** Un mois commence (ou une partie : neuve) : ce qu'on y dira. */
export function preparerMessages(neuve) {
  if (neuve) { vus = {}; derniers = []; neufs = 0; ouverte = false; fin = 0; $('#dit').innerHTML = ''; }
  prets = voir && j ? S.messages(m, j, vus).sort((a, b) => depuis(a.h) - depuis(b.h)) : []; dessiner();
}
/** À chaque image : le message dont c'est l'heure, l'un après l'autre. */
export function suivreMessages(heure) {
  if (fin && performance.now() > fin) { fin = 0; $('#dit').innerHTML = ''; }
  if (fin || !prets.length || depuis(heure) < depuis(prets[0].h)) return;
  const d = prets.shift(); derniers = [d, ...derniers].slice(0, GARDES); fin = performance.now() + DUREE; if (!ouverte) { neufs = Math.min(9, neufs + 1); $('#dit').innerHTML = carte(d); } dessiner();
}
boite.addEventListener('click', (ev) => {
  const b = ev.target.closest('button'); if (!b) return; if (b.id === 'bDits') { ouverte = !ouverte; neufs = 0; $('#dit').innerHTML = ''; return dessiner(); }
  ouverte = false; neufs = 0; $('#dit').innerHTML = ''; dessiner(); montrer(Number(b.dataset.dit), true);
});
document.addEventListener('pointerdown', (ev) => { if (ouverte && !ev.target.closest('#dits')) { ouverte = false; dessiner(); } });
$('#mMessages').checked = voir; $('#mMessages').onchange = (ev) => { voir = ev.target.checked; retenir(CLE, voir ? 'oui' : 'non'); if (m) preparerMessages(); };
