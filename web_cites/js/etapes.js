// Les étapes de la ville (graphismes/ville/stades.js) à l'écran : la pastille des habitants, la carte de l'onglet Ville, l'annonce quand on en franchit une.
// L'état de la partie (m, j) est lu dans jeu.js, jamais réaffecté.
import * as S from '../graphismes/ville/simulation.js';
import { TYPES } from '../graphismes/ville/donnees.js';
import { $, esc, fmt, icone } from './commun.js';
import { carte, e, grid, j, m } from './jeu.js';

const AUTRES = { bus: '🚌 Arrêts de bus', tram: '🚋 Stations de tram', merveilles: '🏛️ Merveilles' };
/** Ce que débloque l'étape n, en clair. */
const ouvre = (n) => {
  const s = S.STADES[n - 1], C = s.centre, A = S.STADES[n - 2]?.centre;
  return [...s.ouvre.filter(k => m.militaire || !TYPES[k]?.militaire).map(k => AUTRES[k] || `${icone(k)} ${TYPES[k].nom}`), ...(A && s.niveau > S.STADES[n - 2].niveau ? [`⬆️ Quartiers de niveau ${s.niveau}`] : []),
    ...(A ? [`🏙️ Centre-ville : +${fmt(C.logement - A.logement)} logements, +${fmt(C.emplois - A.emplois)} emplois`] : [])];
};
const puces = (n) => `<div class="puces">${ouvre(n).map(x => `<span>${esc(x)}</span>`).join('')}</div>`;
export const nomEtape = (ile) => (ile?.stade ? S.STADES[ile.stade - 1].nom : '');
/** L'avancement vers l'étape suivante, de 0 à 1 (1 : métropole), ou null sans étapes. */
export function progres(ile) {
  if (!ile?.stade) return null; const s = S.STADES[ile.stade], p = S.STADES[ile.stade - 1].pop;
  return s ? Math.max(0, Math.min(1, (ile.pop - p) / (s.pop - p))) : 1;
}
/** La carte de l'onglet Ville : l'étape, la barre, ce que la suivante apportera. */
export function carteEtape() {
  if (!j.stade) return ''; const n = j.stade, s = S.STADES[n];
  return `<div class="carte" id="etape"><div class="ligne"><b>🏘️ ${nomEtape(j)}</b><small>étape ${n} sur ${S.STADES.length}</small></div>${!s ? '<small>La plus haute étape : tout est débloqué.</small>'
    : `<progress value="${progres(j)}" aria-label="Avancement vers l’étape suivante"></progress><small>${fmt(j.pop)} / ${fmt(s.pop)} habitants avant <b>${s.nom}</b>, qui débloquera (prime : ${fmt(s.prime)} €) :</small>${puces(n + 1)}`}</div>`;
}
/** Une étape franchie : une carte en haut de l'écran, sans arrêter le jeu. */
export function annoncer(n) {
  document.getElementById('annonce')?.remove();
  const s = S.STADES[n - 1], d = document.createElement('div'); d.id = 'annonce'; d.className = 'panneau'; d.setAttribute('role', 'status');
  d.innerHTML = `<h2>🎉 ${esc(j.nom)} devient ${s.un} ${esc(s.nom.toLowerCase())} !</h2><p>Prime : <b class="bon">+${fmt(s.prime)} €</b>. Voici ce que vous débloquez :</p>${puces(n)}<p><button data-voir>👀 Voir le centre-ville</button> <button class="on" data-fermer>Continuer</button></p>`;
  d.onclick = (ev) => { if (ev.target.dataset.voir !== undefined) { const c = grid.cells[carte.iles[j.id].centre]; e.rig.focus(c.x, c.z, 6); } if (ev.target.closest('button')) d.remove(); };
  d.style.top = $('#barre').getBoundingClientRect().bottom + 8 + 'px'; document.body.append(d); setTimeout(() => d.remove(), 20000);
}
