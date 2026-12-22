// ─────────────────────────────────────────────────────────────
//  L'introduction : un film de 34 s (img/intro/intro.mp4, et sa fin seule, fin.mp4 ; tourné dans web_engine_3D : outils/film.mjs) joué pendant que le jeu se charge,
//  avec par-dessus les textes, la carte du quartier qu'on bâtit et les compteurs, calés sur l'instant du film.
//  - première visite : en entier ; ensuite, à chaque nouvelle visite, seulement la fin (la ville la nuit, le titre) ; pas au simple
//    rechargement de la page, ni avec ?banc=non (tests), ni pour qui a demandé moins d'animations ;
//  - « Passer », Échap, Entrée ou Espace l'arrêtent ; « Revoir l'introduction », à l'accueil, la rejoue (revoirIntro).
//  introFinie : la promesse de sa fin (tout de suite s'il n'y en a pas). Chargé avant jeu.js, et sans lui : léger.
// ─────────────────────────────────────────────────────────────
import { TYPES } from '../graphismes/ville/donnees.js';

const $ = (s) => document.querySelector(s), CLE = 'web_cites:intro', FIN = 30, fmt = (n) => Math.round(n).toLocaleString('fr-FR');
// les textes : [de, à, le texte] ; la carte : [instant, quartier, niveau] ; les compteurs : [instant, habitants, trésor]
const TEXTES = [[0.7, 4.1, 'Une île presque vierge. Elle est à vous.'], [4.9, 8.6, 'Tracez vos routes'], [9.1, 14.2, 'Bâtissez vos quartiers'], [14.7, 17.9, 'Faites-les grandir'],
  [18.3, 26.3, 'Reliez toute l’île : tram, train, port'], [26.9, 29.8, 'Tenez bon quand le ciel se fâche']];
const CARTES = [[8.95, 'residentiel', 1], [9.55, 'commerce', 1], [10.15, 'theatre', 2], [10.75, 'residentiel', 2], [11.35, 'commerce', 2], [11.95, 'residentiel', 2], [12.55, 'hopital', 3], [13.15, 'gare', 3], [14.5, 'residentiel', 1], [15.3, 'residentiel', 2], [16.6, 'residentiel', 3]];
const COMPTEURS = [[0, 800, 25000], [4.8, 800, 25000], [8.4, 800, 23800], [9.3, 800, 23800], [13.6, 14200, 6300], [14.4, 15000, 7200], [18, 38600, 21400], [26.6, 57300, 51800], [28.4, 56100, 46200], [30, 56800, 48900], [34, 66500, 77000]];
const entre = (t) => { const i = Math.max(1, COMPTEURS.findIndex(c => c[0] > t)), [a, p, q] = COMPTEURS[i - 1], [b, r, s] = COMPTEURS[i] || COMPTEURS[i - 1], u = Math.min(1, Math.max(0, (t - a) / (b - a || 1))); return [p + (r - p) * u, q + (s - q) * u]; };

/** Joue le film à partir de `depuis` (0, ou FIN) ; rend une promesse, tenue quand il est fini, passé, ou impossible à lire. */
function jouer(depuis) {
  return new Promise((ok) => {
    const o = $('#intro'), film = $('#introFilm'), avant = document.activeElement; let fini = false, carte = null, texte = null;
    const finir = () => {
      if (fini) return; fini = true; clearTimeout(garde); removeEventListener('keydown', touche, true); film.pause(); o.classList.add('part');
      setTimeout(() => { o.hidden = true; o.classList.remove('part', 'titre'); film.removeAttribute('src'); film.load(); avant?.focus?.(); }, 600); ok();
    };
    const touche = (ev) => { ev.stopPropagation(); if (['Escape', 'Enter', ' '].includes(ev.key)) { ev.preventDefault(); finir(); } }; // (les raccourcis du jeu dorment)
    const garde = setTimeout(() => { if (film.currentTime < 0.05) finir(); }, 6000); // (le film ne vient pas : on n'attend pas)
    const suivre = () => {
      if (fini) return; requestAnimationFrame(suivre); const t = depuis + film.currentTime;
      const x = TEXTES.find(([a, b]) => t >= a && t < b)?.[2] || ''; if (x !== texte) { texte = x; const p = $('#introTexte'); p.textContent = x; p.classList.remove('on'); void p.offsetWidth; p.classList.toggle('on', !!x); }
      const c = t > 8.9 && t < 17.9 ? CARTES.filter(c => c[0] <= t).at(-1) : null; if (c !== carte) { carte = c; const d = $('#introCarte'); d.classList.remove('on'); if (c) { const [, type, n] = c, T = TYPES[type]; $('#introVue').src = `img/apercus/${type}_n${n}.webp`; $('#introNom').textContent = T.nom; $('#introPrix').textContent = t < 14.4 ? `−${fmt(T.cout)} €` : `Niveau ${n} ${'★'.repeat(n)}`; void d.offsetWidth; d.classList.add('on'); } }
      const [h, e] = entre(t); $('#introHab').textContent = `👥 ${fmt(h)}`; $('#introTresor').textContent = `💰 ${fmt(Math.round(e / 100) * 100)} €`; o.classList.toggle('titre', t >= FIN + 0.5); o.classList.toggle('compte', t > 4.6 && t < FIN);
    };
    o.hidden = false; film.src = depuis ? 'img/intro/fin.mp4' : 'img/intro/intro.mp4'; film.onended = film.onerror = finir; $('#introPasser').onclick = finir; addEventListener('keydown', touche, true);
    film.play().catch(finir); requestAnimationFrame(suivre);
  });
}
const lire = (S, k) => { try { return S.getItem(k); } catch { return null; } }, ecrire = (S, k) => { try { S.setItem(k, '1'); } catch { /* stockage indisponible : elle reviendra */ } };
const q = new URLSearchParams(location.search), sans = q.get('banc') === 'non' && q.get('intro') !== 'oui' || matchMedia('(prefers-reduced-motion: reduce)').matches || lire(sessionStorage, CLE);
ecrire(sessionStorage, CLE);
export const introFinie = sans ? Promise.resolve() : jouer(lire(localStorage, CLE) ? FIN : 0);
export const introEnCours = !sans;
introFinie.then(() => ecrire(localStorage, CLE));
/** L'introduction en entier, à la demande. */
export const revoirIntro = () => jouer(0);
