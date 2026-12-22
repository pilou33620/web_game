// ─────────────────────────────────────────────────────────────
//  Maquette de l'archipel : la scène du jeu de base (creerVille du moteur : terrain en terrasses, mer, fleuves, ciel, jour et nuit,
//  saisons, météo, post-traitement) sur la carte du jeu avec Brest, les villes du jeu (villesArchipel : avenues, ponts, quartiers le
//  long des rues, voitures), et le rendu des modèles du jeu (graphismes/modeles, le même que dans le jeu), avec en plus chaque
//  autre modèle de quartier posé une fois hors des villes.
// ─────────────────────────────────────────────────────────────
import { creerVille } from '../../graphismes/engine/Ville.js';
import { QUALITY } from '../../graphismes/engine/Engine.js';
import { WEATHERS } from '../../graphismes/engine/Weather.js';
import { setSaison } from '../../graphismes/engine/Epoques.js';
import { villesArchipel } from '../../graphismes/archipel/carte.js';
import { installerModeles } from '../../graphismes/modeles/index.js';
import { raccorderEaux } from '../../graphismes/archipel/fleuves.js';
import { carteMaquette } from './carte.js';

const $ = (s) => document.querySelector(s);
const CLE_QUALITE = 'maquette:qualite';
const qualite = QUALITY[localStorage.getItem(CLE_QUALITE)] ? localStorage.getItem(CLE_QUALITE) : 'haute';

const { g, iles } = carteMaquette();
const e = creerVille($('#app'), g, { quality: qualite, graine: 'maquette' });
window.hexa = e; raccorderEaux(e);
e.ambiance.setHour(10);
villesArchipel(e, g);
const modeles = installerModeles(e, iles, { graine: 'maquette', tousLesModeles: true, theatre: new URL('../../js/modeles/monuments/lieuGrandTheatre.glb', import.meta.url).href });

// ── Le panneau : îles, heure, défilement, saison, météo, graphismes
const SAISONS = ['Hiver', 'Printemps', 'Été', 'Automne'];
const opts = (sel, liste, val) => { sel.innerHTML = liste.map(([k, l]) => `<option value="${k}"${k === val ? ' selected' : ''}>${l}</option>`).join(''); };
opts($('#saison'), SAISONS.map((l, i) => [String(i), l]), '2');
opts($('#meteo'), Object.entries(WEATHERS).map(([k, w]) => [k, w.name || k]), e.weather.current);
opts($('#qualite'), Object.entries(QUALITY).map(([k, q]) => [k, q.name]), qualite);
$('#iles').innerHTML = iles.map((v, i) => `<button data-i="${i}">${v.nom}</button>`).join('');
$('#iles').addEventListener('click', (ev) => { const v = iles[ev.target.dataset.i]; if (v) { const c = v.cell || v; e.rig.focus(c.x, c.z, 30, c.h ?? 0.3); } });
$('#vue').addEventListener('click', () => e.rig.focus(-10, 5, 330));
$('#heure').addEventListener('input', (ev) => { e.ambiance.speed = 0; $('#defile').checked = false; e.ambiance.setHour(+ev.target.value); });
$('#defile').addEventListener('change', (ev) => { e.ambiance.speed = ev.target.checked ? 0.4 : 0; });
$('#saison').addEventListener('change', (ev) => setSaison(e, +ev.target.value)); // (les modèles suivent la saison d'eux-mêmes)
$('#meteo').addEventListener('change', (ev) => e.weather.set(ev.target.value));
e.on('weather', (id) => { $('#meteo').value = id; });
$('#qualite').addEventListener('change', (ev) => { localStorage.setItem(CLE_QUALITE, ev.target.value); location.reload(); }); // (textures, eau, ciel, herbe : au chargement)
let dernier = 0;
e.add({
  update() {
    const now = performance.now(); if (now - dernier < 500) return; dernier = now;
    const h = e.ambiance.hour; $('#h').textContent = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`;
    if (e.ambiance.speed) $('#heure').value = h;
    $('#fps').textContent = Math.round(e.fps);
    $('#poses').textContent = modeles.poses().toLocaleString('fr-FR');
    $('#modeles').textContent = modeles.types();
  },
});
const bordeaux = iles.find(v => v.nom === 'Bordeaux');
if (bordeaux?.cell) e.rig.focus(bordeaux.cell.x, bordeaux.cell.z, 34, bordeaux.cell.h);
$('#chargement').remove();
