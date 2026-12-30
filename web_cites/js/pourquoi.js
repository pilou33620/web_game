// « Pourquoi ça baisse ? » : on touche un chiffre de la barre du haut, une carte dit ce qui l'a fait bouger depuis trois mois et ce qui pèse aujourd'hui (graphismes/ville/pourquoi.js).
import * as S from '../graphismes/ville/simulation.js';
import { $, esc, fmt } from './commun.js';
import { basculerCalque, j, m } from './jeu.js';
import { montrerOnglet } from './panneau.js';

const s = (n) => (n > 1 ? 's' : ''), dixieme = (x) => (x > 0 ? '+' : '−') + Math.abs(x).toLocaleString('fr-FR', { maximumFractionDigits: 1 }), entier = (x) => (x > 0 ? '+' : '−') + fmt(Math.abs(x)), euros = (x) => `${entier(x)} €`;
/** titre, comment écrire un écart, plus : est-ce mieux quand ça monte, l'onglet (ou le calque) où agir. */
const QUOI = {
  bonheur: { titre: 'Le bonheur', dit: dixieme, x: (x) => `${Math.round(x)} sur 100`, onglet: 'besoins' }, tresor: { titre: 'Votre argent, chaque mois', dit: euros, x: (x) => (Math.round(x) ? euros(x) : '0 €'), onglet: 'budget' }, pop: { titre: 'Les habitants', dit: entier, x: fmt, onglet: 'habitants' },
  elec: { titre: 'Le courant en trop', manque: 'Il manque du courant', dit: entier, x: fmt, onglet: 'besoins' }, eau: { titre: 'L’eau en trop', manque: 'Il manque de l’eau', dit: entier, x: fmt, onglet: 'besoins' }, dechets: { titre: 'La place pour les déchets', manque: 'Trop de déchets', dit: entier, x: fmt, onglet: 'besoins' },
  trafic: { titre: 'Les routes chargées', dit: (x) => `${entier(x)} %`, x: (x) => `${Math.round(x)} %`, mal: true, calque: 'trafic' }, touristes: { titre: 'Les touristes', dit: entier, x: fmt, onglet: 'commerce' },
};
const NOMS = { besoins: '🧭 Besoins', budget: '💶 Budget', habitants: '👪 Habitants', commerce: '🤝 Commerce' }, carte = document.createElement('div'); let quoi = null; carte.id = 'pourquoi'; carte.className = 'panneau'; carte.setAttribute('role', 'dialog'); $('#bulle').after(carte);

function dessiner() {
  const Q = QUOI[quoi], R = S.pourquoi(m, quoi), mot = (d) => (d > 0 !== !!Q.mal ? 'bon' : 'mal'), haut = (L) => Math.max(...L.map(c => Math.abs(c.d)), 1e-9);
  const lignes = (L, n) => `<ul>${L.slice(0, n).map(c => `<li><span>${esc(c.nom)}</span><i><b class="${mot(c.d)}" style="width:${Math.max(4, Math.abs(c.d) / haut(L) * 100)}%"></b></i><b class="${mot(c.d)}">${Q.dit(c.d)}</b></li>`).join('')}</ul>`;
  let h = `<button class="fermer" data-pq="fermer" aria-label="Fermer">✖</button><b>${R && R.x < 0 && Q.manque ? Q.manque : Q.titre}</b>`;
  if (!R) h += '<p>Laissez passer deux mois : le jeu compare un mois à l’autre.</p>';
  else {
    const d = Math.abs(R.d) >= (quoi === 'bonheur' ? 0.1 : 1), depuis = `en ${R.mois} mois`; h += `<p class="gros">${Q.x(R.x)} <span class="${d ? mot(R.d) : ''}">${d ? `${Q.dit(R.d)} ${depuis}` : `rien n’a bougé ${depuis}`}</span></p>`;
    if (quoi === 'pop') { const k = R.causes[0]; h += `<p>${k ? `Ce qui ${R.d > 0 ? 'les fait venir' : 'les fait partir'} : <b>${esc(k.nom.toLowerCase())}</b>. ` : ''}La ville va vers <b>${fmt(R.vers)} habitants</b>.</p>`; }
    else { if (R.causes.length) h += `<h3>Ce qui a changé</h3>${lignes(R.causes, 5)}`; if (R.poids.length) h += `<h3>Ce qui compte aujourd’hui</h3>${lignes(R.poids, 5)}`; }
  }
  carte.setAttribute('aria-label', Q.titre); carte.innerHTML = `${h}<div class="puces">${Q.calque ? '<button data-pq="calque">🗺️ Voir les rues bouchées</button><button data-pq="transports">🚋 Transports</button>' : `<button data-pq="${Q.onglet}">${NOMS[Q.onglet]}</button>`}</div>`; carte.classList.add('on');
}
export function fermerPourquoi() { quoi = null; carte.classList.remove('on'); for (const b of document.querySelectorAll('[data-pourquoi]')) b.setAttribute('aria-expanded', 'false'); }
/** Le mois a passé : la carte ouverte suit. */
export function majPourquoi() { if (quoi) if (m && j) dessiner(); else fermerPourquoi(); }
$('#barre').addEventListener('click', (ev) => { const b = ev.target.closest('[data-pourquoi]'); if (!b || !m || !j) return; const k = b.dataset.pourquoi, deja = quoi === k; fermerPourquoi(); if (deja) return; quoi = k; b.setAttribute('aria-expanded', 'true'); dessiner(); });
carte.onclick = (ev) => { const a = ev.target.closest('[data-pq]')?.dataset.pq, k = quoi; if (!a) return; fermerPourquoi(); if (a === 'calque') basculerCalque(QUOI[k].calque); else if (a !== 'fermer') montrerOnglet(a); };
document.addEventListener('pointerdown', (ev) => { if (quoi && !ev.target.closest('#pourquoi, [data-pourquoi]')) fermerPourquoi(); }); // (toucher ailleurs la ferme)
