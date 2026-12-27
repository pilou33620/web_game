// Les choix difficiles à l'écran (graphismes/ville/choix.js) : la carte à plusieurs réponses, sa pastille, et les suites en cours dans l'onglet Habitants.
// L'état de la partie (m, j) est lu dans jeu.js, jamais réaffecté.
import * as S from '../graphismes/ville/simulation.js';
import { $, esc, signe, fmt } from './commun.js';
import { agir, j, m, voirCase } from './jeu.js';
import { nomQuartier } from './transports.js';

const carteDe = () => (j?.choix ? S.CHOIX[j.choix.id] : null), reste = () => j.choix.fin - m.mois;
const pauvre = (R) => (R.effet.argent || 0) < 0 && j.tresor < -R.effet.argent;
/** La carte ouverte : ce qui se passe, où, et les réponses avec ce qu'elles entraînent. */
function contenu(titre) {
  const X = carteDe();
  return `<${titre}>${X.icone} ${esc(X.titre)}</${titre}><p>${esc(X.texte)}<br><small>📍 ${esc(nomQuartier(j.choix.c))} · répondez avant ${reste()} mois, sinon : « ${esc(X.reponses.at(-1).nom)} ».</small></p>
  <div class="choix-rep">${X.reponses.map((R, k) => `<button data-choix="${k}" ${pauvre(R) ? 'disabled' : ''}><b>${esc(R.nom)}</b><small>${esc(R.dit)}${pauvre(R) ? ' · <span class="mal">pas assez d’argent</span>' : ''}</small></button>`).join('')}</div>`;
}
/** La carte en haut de l'écran, sans arrêter le jeu ; elle attend dans l'onglet Habitants si on la ferme. */
export function ouvrirChoix() {
  $('#choix')?.remove(); if (!carteDe()) return;
  const d = document.createElement('div'); d.id = 'choix'; d.className = 'panneau'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Un choix à faire');
  d.innerHTML = `${contenu('h2')}<p><button data-choix-voir>👀 Voir le quartier</button> <button data-choix-tard>Plus tard</button></p>`; document.body.append(d);
  const haut = Math.max(8, Math.min($('#barre').getBoundingClientRect().bottom + 8, innerHeight - d.scrollHeight - 10)); d.style.top = haut + 'px'; d.style.maxHeight = innerHeight - haut - 8 + 'px'; // (petit écran : par-dessus la barre plutôt que coupée)
}
/** Dans l'onglet Habitants : le choix à faire, puis ce que les choix passés changent encore. */
export function choixEtSuites() {
  const L = S.suitesDe(j);
  return (carteDe() ? `<div class="carte alerte" id="choixOnglet">${contenu('b')}</div>` : '')
    + (L.length ? `<h3>⚖️ Vos choix passés</h3><div class="carte"><small>${L.map(s => `${s.icone} <b>${esc(s.reponse)}</b> : ${esc(s.texte)}${s.effet.mensuel ? ` <b class="${s.effet.mensuel < 0 ? 'mal' : 'bon'}">(${signe(s.effet.mensuel)} €/mois)</b>` : ''} · encore ${fmt(s.fin - m.mois)} mois`).join('<br>')}</small></div>` : '');
}
export const pastilleChoix = () => (carteDe() ? `<button class="pill moyen" id="pChoix" title="Un choix vous attend">⚖️ À vous de décider · ${reste()} mois</button>` : '');
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.id === 'pChoix') ouvrirChoix();
  else if (b.dataset.choix) { const R = carteDe()?.reponses[Number(b.dataset.choix)]; if (R && agir(() => S.choisir(m, j, Number(b.dataset.choix)), `« ${R.nom} » : ${R.dit}`)) $('#choix')?.remove(); }
  else if (b.dataset.choixVoir !== undefined) { voirCase(j.choix.c); $('#choix')?.remove(); } else if (b.dataset.choixTard !== undefined) $('#choix')?.remove();
});
