// ─────────────────────────────────────────────────────────────
//  Cités de l'archipel : le moteur de rendu (graphismes/, la bibliothèque de web_engine_3D), l'interface, et le lien avec la simulation.
//  Le moteur ne pose que des quartiers (contenu 'quartiers') ; la simulation (simulation.js) décide, ce module reporte son état.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../graphismes/three/three.module.js';
import { QUALITY, EN_DIRECT } from '../graphismes/engine/Engine.js';
import { creerVille } from '../graphismes/engine/Ville.js';
import { ICONES } from '../graphismes/engine/QuartiersVie.js';
import { CORNERS } from '../graphismes/engine/hex.js';
import { makeRng } from '../graphismes/engine/noise.js';
import { setSaison } from '../graphismes/engine/Epoques.js';
import { SAISON } from '../graphismes/engine/shared.js';
import { carteArchipel, ILES } from '../graphismes/archipel/carte.js';
import { RES, TYPES, CATEGORIES, ROUTE, ARRETS, VOISINAGE, TECHS, PROFILS, OBJECTIFS, BONUS_ILE } from '../graphismes/ville/donnees.js';
import { specialitesDe } from '../graphismes/ville/specialites.js';
import * as S from '../graphismes/ville/simulation.js';
import * as P from '../graphismes/ville/politique.js'; // politique (lois, opinion, élections)
import { DIRIGEANTS, CLES, REGLAGES, attribuer } from '../graphismes/ville/ia/dirigeants.js'; // ia (le socle des dirigeants)
import * as Cons from '../graphismes/ville/ia/conseiller.js'; // ia
import { Tuto } from './tuto.js';
import { Roue } from './roue.js';
import * as Dip from '../graphismes/ville/ia/diplomate.js'; // ia (humeur : agenda et raisons, s'il l'expose)

const $ = (s) => document.querySelector(s), fmt = (n) => Math.round(n).toLocaleString('fr-FR'), signe = (n) => (n > 0 ? '+' : '') + fmt(n);
const CLE_TUTO = 'web_cites:tuto', CLE = 'web_cites:partie', EMPLACEMENTS = [1, 2, 3].map(k => 'web_cites:emplacement' + k), CLE_CONSEIL = 'web_cites:conseiller', CLE_STYLE = 'web_cites:conseiller-style';
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const DUREE_MOIS = 60; // secondes réelles d'une journée de jeu à la vitesse 1 ; une journée (24 h, un cycle jour/nuit) = un mois de simulation
const ANNULATIONS = 10; // niveaux d'annulation
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const icone = (type) => ICONES[type] || (type === 'militaire' ? '⚔️' : '◆');
/** Les couleurs des îles (mode militaire : bases, unités, défenses, missions). */
const COULEURS = [0x3a6ea5, 0xc0392b, 0x27ae60, 0xd68910, 0x8e44ad, 0x16a085, 0xd35400, 0x34495e, 0xc71585, 0x7f8c8d, 0x2e86c1, 0xb7950b];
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
addEventListener('error', (ev) => { // une erreur avant la fin du chargement : le dire, au lieu de rester sur « Préparation de l'archipel »
  const c = $('#chargement'); if (!c) return; c.style.flexDirection = 'column'; c.style.gap = '12px'; c.style.textAlign = 'center';
  c.innerHTML = `Le chargement a échoué : ${esc(ev.message || 'erreur inconnue')}<br><button id="chargementReessayer">Réessayer avec des graphismes plus légers</button>`;
  $('#chargementReessayer').onclick = () => location.reload();
});
const METEO = { clair: '☀️ Clair', nuageux: '☁️ Nuageux', pluie: '🌧️ Pluie', brume: '🌫️ Brume', neige: '🌨️ Neige', gel: '❄️ Gel', canicule: '🥵 Canicule', orage: '⛈️ Orage', tempete: '🌪️ Tempête' };
const VENTS = ['du nord', 'du nord-est', 'd’est', 'du sud-est', 'du sud', 'du sud-ouest', 'd’ouest', 'du nord-ouest'];
const dateTxt = (mois) => `${MOIS[mois % 12]} ${2030 + Math.floor(mois / 12)}`;
/** L'horloge unique : l'heure de la journée en cours (0-24), d'après l'avancement du mois. */
const heure = () => acc / DUREE_MOIS * 24;
/** La date de la barre : le mois et l'heure de l'horloge, par dix minutes. */
const dateHeure = () => { const h = heure(); return `📅 ${dateTxt(m.mois)} · 🕐 ${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 6) * 10).padStart(2, '0')}`; };

// ── Le moteur ────────────────────────────────────────────────
const grid = carteArchipel({ terrasses: true });
const e = creerVille($('#app'), grid, { ...(banc ? { quality: 'haute' } : { quality: G.preset, reglages: G.reglages }), graine: 'archipel' }); // (la scène de la ville : Ville.js du moteur)
window.hexa = e;
const carte = S.carteDepuisGrille(grid, ILES);
e.ambiance.setHour(10); e.ambiance.speed = 0;
const bulleCam = e.rig.bulle(); // bulle d'orientation à gauche du panneau (--sr) : glisser pour incliner, toucher pour la vue de dessus

// le curseur : le contour de la case visée
const pts = [...CORNERS, CORNERS[0]].map(([x, z]) => new THREE.Vector3(x * 0.93, 0, z * 0.93));
const anneau = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false }));
const remplissage = new THREE.Mesh(new THREE.CircleGeometry(0.92, 6).rotateX(-Math.PI / 2).rotateY(Math.PI / 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false }));
const curseur = new THREE.Group(); curseur.add(anneau, remplissage); curseur.visible = false; curseur.renderOrder = 20; e.scene.add(curseur);
const couleurCurseur = (c) => { anneau.material.color.setHex(c); remplissage.material.color.setHex(c); };
// la carte du voisinage : un hexagone coloré par case de l'île
const hexGeo = new THREE.CircleGeometry(0.9, 6).rotateX(-Math.PI / 2).rotateY(Math.PI / 6);
let calque = null, modeCalque = '';

// ── L'état ───────────────────────────────────────────────────
// j : l'île du joueur ; null en mode spectateur (m.joueur null : toutes les îles à l'IA, m.fin : le mois du podium)
let m = null, j = null, vitesse = 1, acc = 0, outil = { mode: 'inspecter', type: null }, sel = null, onglet = 'ville', charge = false, ferriesPoses = '', trainsPoses = '', militairePose = '';
const rngVue = makeRng('web_cites:vue'); // le hasard des visuels (arbres, voitures) : le moteur attend son générateur (pick, int…)
e.ville.rng = rngVue; // (les arbres qui repoussent tirent du même hasard)
const form = { ile: null, sens: 'acheter', res: 'elec', qte: 10, prix: 12, mois: 12, montant: 20000, duree: 60 };
const pile = [], refaits = []; // instantanés (S.sauver) pour annuler et refaire ; vidés quand un mois passe
let avantReglage = null; // l'instantané d'avant un réglage au curseur (impôts, budgets), empilé quand on le lâche

function message(texte, genre = '') {
  const d = document.createElement('div'); d.className = 'toast ' + genre; d.textContent = texte; $('#messages').appendChild(d);
  setTimeout(() => d.remove(), 4600); while ($('#messages').children.length > 4) $('#messages').firstChild.remove();
}
/** Une action du joueur : f() la fait et rend '' ou la raison du refus. Réussie, elle peut s'annuler. */
function agir(f, ok) {
  const avant = S.sauver(m), raison = f();
  if (raison) { message(raison, 'mal'); return false; }
  empiler(avant);
  if (ok) message(ok, 'bon');
  synchroniser(); majTout(); return true;
}
function revenir(de, vers, texte) {
  if (!m || !de.length) return;
  vers.push(S.sauver(m)); m = S.charger(de.pop(), carte); j = m.iles[m.joueur];
  synchroniser(); majTout(); message(texte);
}
function empiler(avant) { pile.push(avant); if (pile.length > ANNULATIONS) pile.shift(); refaits.length = 0; }
const annuler = () => revenir(pile, refaits, 'Action annulée'), refaire = () => revenir(refaits, pile, 'Action refaite');

// ── Le moteur suit la simulation ─────────────────────────────
const portDe = (ile) => ile.quartiers.find(q => q.type === 'port' && q.etat === 'actif').c;
function synchroniser() {
  const Vi = e.ville, vus = new Set();
  for (const ile of m.iles) {
    for (const q of ile.quartiers) {
      const cell = grid.cells[q.c]; vus.add(q.c);
      Vi.poser(cell, q.type, { specialites: q.specs.slice(0, S.slots(q)), etat: q.etat === 'actif' ? 'niveau' + Math.min(3, q.niveau) : q.etat, animer: charge }); // (la base militaire a 5 niveaux, son modèle 3)
      if (q.type === 'spatioport' && q.etat === 'actif' && !q.lance) { q.lance = true; if (charge) setTimeout(() => Vi.evenement('lancement', cell), 1500); }
    }
    for (const r of ile.routes) { vus.add(r); Vi.route(grid.cells[r]); }
  }
  for (const it of [...e.buildings.items.values()]) if (!vus.has(it.cell.i)) Vi.retirer(it.cell);
  for (const c of grid.cells) if (c.road && !vus.has(c.i)) Vi.route(c, false);
  Vi.refaire();
  const Ve = e.vehicles; Ve.charge = new Map(m.iles.flatMap(i => [...S.chargeRoutes(m, i)])); // (la circulation : plus de voitures, et plus lentes, là où ça bouchonne)
  const autos = Ve.cars.filter(c => !c.ligne), voulues = Math.round(grid.cells.filter(c => c.road).length / 4 + m.iles.reduce((s, i) => s + i.quartiers.length, 0) / 6 + [...Ve.charge.values()].reduce((s, x) => s + x, 0) / 6);
  if (autos.length < voulues - 4) Ve.addCars(voulues - autos.length, rngVue);
  else if (autos.length > voulues + 8) { const trop = new Set(autos.slice(voulues)); for (const c of trop) Ve.group.remove(c.g); Ve.cars = Ve.cars.filter(c => !trop.has(c)); }
  // la météo, la pollution et le vent, les ferries : l'état du mois (pas à chaque image)
  if (e.weather.current !== m.meteo) e.weather.set(m.meteo);
  const saison = S.SAISONS.indexOf(S.saison(m.mois % 12)); if (SAISON.v !== saison) setSaison(e, saison); // (quatre fois par an, et au chargement : feuillage, champs, terrain, décor des routes)
  e.pollution.set(S.pollutionCases(m)); if (m.vent) e.pollution.vent(m.vent.angle, m.vent.force);
  const f = S.lignes(m).filter(([a, b]) => S.ferry(m, a, b)).map(([a, b]) => [portDe(m.iles[a]), portDe(m.iles[b])]), k = JSON.stringify(f);
  if (k !== ferriesPoses) { ferriesPoses = k; e.ferries.set(f); }
  const tr = m.iles.flatMap(i => (i.trains || []).map(l => ({ ...l, genre: genreLigne(i, l) }))), trams = m.iles.flatMap(i => i._t.tram.map(l => l.cases)), bus = m.iles.flatMap(i => i._t.bus.map(l => l.cases));
  const kt = JSON.stringify([tr.map(l => [l.cases, l.genre]), trams, bus, trams.flat().map(c => [grid.cells[c].building?.variant, grid.cells[c].building?.liens])]); // (les rues des quartiers traversés par un tram changent avec leur modèle)
  if (kt !== trainsPoses) { trainsPoses = kt; poserTrains(tr, trams, bus); }
  synchroniserMilitaire();
  if (calque) dessinerCalque();
}
/** Le mode militaire à l'image : la vue (S.vueMilitaire) au système e.militaire du moteur, quand elle change ; les défenses défrichent leur case. */
function synchroniserMilitaire() {
  const vue = m.militaire ? S.vueMilitaire(m, COULEURS) : null, k = JSON.stringify(vue);
  if (k === militairePose) return;
  militairePose = k; e.militaire?.set(vue);
  let arbres = false;
  for (const d of vue?.defenses || []) { const c = grid.cells[d.cell]; if (e.vegetation.items.some(it => it.cell === c)) { e.vegetation.clearCell(c); arbres = true; } }
  if (arbres) e.vegetation.rebuild();
}

// ── La partie ────────────────────────────────────────────────
function demarrer(monde) {
  m = monde; j = m.iles[m.joueur]; form.ile = m.iles.find(i => i.ia).id; sel = null; pile.length = refaits.length = 0; avantReglage = null; compris = ''; vuePensees.ile = null;
  attribuer(m); // ia (une sauvegarde d'avant les dirigeants : tirés maintenant ; sinon rien)
  charge = false; synchroniser(); charge = true;
  tuto.arreter(false); // (une autre partie : sans le tutoriel)
  const c = grid.cells[(j || m.iles[0]).quartiers[0].c]; e.rig.tilt = e.rig.goalTilt = 0.45; e.rig.focus(c.x, c.z + 2, 40); // (vue plongeante sur le centre-ville et l'île autour)
  for (const x of document.querySelectorAll('.ecran')) x.classList.remove('on');
  document.body.classList.add('enjeu'); document.body.classList.toggle('spectateur', !j); document.body.classList.toggle('militaire', !!m.militaire); disposer();
  for (const o of $('#sCalque').options) if (o.value === 'defenses') o.hidden = !m.militaire;
  visite = !j; tVisite = 0; iVisite = -1; ileVue = 0; aVoir = []; cible = { x: c.x, z: c.z + 2 };
  acc = DUREE_MOIS / 3; // (on commence à 8 h du matin)
  creerNoms(); majTout(); vitesse = 1; majVitesse();
}
let pleinDit = false; // (le stockage plein n'est signalé qu'une fois, jusqu'à la prochaine sauvegarde réussie)
function sauvegarder() { if (m && !m.banc && j) try { localStorage.setItem(CLE, S.sauver(m)); pleinDit = false; } catch { if (!pleinDit) message('Sauvegarde automatique impossible : stockage plein', 'mal'); pleinDit = true; } }
addEventListener('beforeunload', sauvegarder); addEventListener('pagehide', sauvegarder); // (pagehide : les tablettes ne préviennent pas toujours par beforeunload)

function moisSuivant() {
  const avant = m.journal.length ? m.journal[0] : null;
  S.avancer(m); pile.length = refaits.length = 0; avantReglage = null; synchroniser(); majTout(); jouerCatastrophes();
  if (!j) { // spectateur : la visite va d'abord voir les événements du mois (catastrophes, grèves, élections, faillites) ; à la fin, le podium
    const ev = [...(m.combats || []).map(k => ({ ile: carte.cases[k.cell].ile, c: k.cell })), ...m.evenements.filter(x => x.type !== 'canicule'), ...m.journal.filter(x => x.mois === m.mois && /^(Élections|Faillite)/.test(x.texte))]; // (les batailles d'abord)
    aVoir = [...new Map(ev.filter(x => m.iles[x.ile]).map(x => [x.ile, { ile: x.ile, c: x.zone?.[0] ?? x.c }])).values()];
    if (aVoir.length) tVisite = Math.min(tVisite, 1);
    if (m.mois >= m.fin) podium();
    return;
  }
  for (const x of m.journal.slice(0, m.journal.indexOf(avant) < 0 ? 3 : Math.min(3, m.journal.indexOf(avant)))) message(x.texte, x.genre);
  if (m.mois % 3 === 0) sauvegarder();
  const gouv = j.quartiers.find(q => q.type === 'gouvernement' && q.etat === 'actif'); // (le cortège part de la place du gouvernement)
  if ((j.evts.greve || j.evts.manif) && gouv) e.quartiersVie.evenement('cortege', grid.cells[gouv.c]);
  else if (j.evts.match) e.quartiersVie.evenement('match'); // (le match de la simulation : politique.js)
  if (j.mandat.mois === m.mois) { onglet = 'politique'; basculer('sans-cote', false); majCote(); $('#contenu').scrollTop = 0; } // (le soir des élections : le résultat)
  if (m.victoire && !m.victoireVue) { m.victoireVue = true; fin(`<h2>🏆 Victoire !</h2><p>${esc(j.nom)} a atteint tous ses objectifs en ${Math.floor(m.mois / 12)} ans et ${m.mois % 12} mois. L'archipel vous regarde avec envie… et la partie continue si vous le voulez.</p>`); }
  if (m.faillite && !m.failliteVue) { m.failliteVue = true; fin(`<h2>💸 Faillite</h2><p>Le découvert de ${esc(j.nom)} a dépassé le seuil de faillite : les créanciers prennent le pouvoir, la partie est perdue. Vous pouvez continuer en bac à sable (sans victoire possible), charger une sauvegarde ou recommencer.</p>`); }
}
/** Les catastrophes du mois à l'image (m.evenements : la zone de chacune, les quartiers noyés ou secoués). */
function jouerCatastrophes() {
  const K = e.catastrophes, cell = (c) => grid.cells[c], noyes = m.evenements.filter(x => x.type === 'inondation').map(x => cell(x.c));
  for (const x of m.evenements) {
    if (x.zone?.length) { const z = x.zone.map(cell); if (x.type === 'eruption') K.eruption(z[0]); else if (x.type === 'grondement') K.eruption(z[0], { force: 0.4, duree: 8 }); else if (x.type === 'tornade') K.tornade(z); else if (x.type === 'razdemaree') K.vague(z); }
    else if (x.type === 'seisme') { const c = cell(x.c); for (let k = 0; k < 14; k++) e.particles.emit('dust', c.x + (Math.random() - 0.5), c.h + 0.1, c.z + (Math.random() - 0.5)); } // (un nuage de gravats)
  }
  if (noyes.length) K.vague(noyes);
}
function fin(html) { $('#finTexte').innerHTML = html; $('#fin').classList.add('on'); vitesse = 0; majVitesse(); }

// ── Le mode spectateur : la visite de la caméra, le podium ───
// La visite : toutes les VISITE secondes, la caméra glisse vers l'île suivante (tour à tour), sur un chantier s'il y en a ; les événements
// du mois passent devant. Toucher, glisser, zoomer (ou les touches de la caméra) la rend libre ; « Reprendre la visite » la relance.
const VISITE = 8;
let visite = false, tVisite = 0, iVisite = 0, ileVue = 0, aVoir = [], cible = { x: 0, z: 0 };
function viser() {
  tVisite = VISITE;
  const v = aVoir.shift() || { ile: (iVisite = (iVisite + 1) % m.iles.length) }, ile = m.iles[v.ile];
  const c = grid.cells[v.c ?? (ile.quartiers.find(q => q.etat === 'chantier') || ile.quartiers[0]).c];
  cible = { x: c.x, z: c.z + 2 }; e.rig.goalDist = 40; e.rig.goalTilt = 0.55; ileVue = v.ile; majCoteHorsSaisie(); // (vue plongeante : de près, la caméra du moteur est rasante)
}
e.on('frame', (dt) => {
  if (!m || j || !visite) return;
  if ((tVisite -= dt) <= 0) viser();
  const T = e.rig.target, k = 1 - Math.exp(-Math.min(dt, 0.25) * 1.5);
  T.x += (cible.x - T.x) * k; T.z += (cible.z - T.z) * k; e.rig.goalYaw += dt * 0.04; e.rig.apply(); // (un lent tour sur soi)
});
function libre() { if (!visite) return; visite = false; majCote(); }
for (const [el, t] of [[e.renderer.domElement, 'pointerdown'], [e.renderer.domElement, 'wheel'], [bulleCam, 'pointerdown']]) el.addEventListener(t, libre);
function allerA(id) { libre(); const c = grid.cells[carte.iles[id].centre]; e.rig.focus(c.x, c.z + 2, 40); ileVue = id; if (m && !j) majCote(); }
/** Une partie de spectateur : toutes les îles à l'IA, pendant mois mois. */
function regarder(graine, options, mois) { const monde = S.creerMonde(carte, null, graine, options); monde.graine = graine; monde.fin = mois; demarrer(monde); }
function podium() {
  const top = S.classement(m).slice(0, 3);
  fin(`<h2>🏆 Le podium de l'archipel</h2><p class="doux">${Math.floor(m.mois / 12)} ans de jeu entre les IA, jusqu'en ${dateTxt(m.mois)}.</p>
  <table><tr><th></th><th>Habitants</th><th>Trésor</th><th>Opinion</th><th>Quartiers</th><th>Découvertes</th>${m.militaire ? '<th>Puissance</th>' : ''}</tr>${top.map((i, k) => `<tr><td>${['🥇', '🥈', '🥉'][k]} <b>${esc(i.nom)}</b></td><td>${fmt(i.pop)}</td><td>${fmt(i.tresor)} €</td><td>${Math.round(i.opinion)} %</td><td>${i.quartiers.length}</td><td>${i.techs.length}</td>${m.militaire ? `<td>⚔️ ${fmt(i.armee.puissance)}</td>` : ''}</tr>`).join('')}</table>
  ${m.militaire ? `<p class="doux">${m.annales.guerres} guerre${m.annales.guerres > 1 ? 's' : ''}, ${m.annales.conquetes} quartier${m.annales.conquetes > 1 ? 's' : ''} conquis, ${m.annales.repoussees} attaque${m.annales.repoussees > 1 ? 's' : ''} de pirates ou d’envahisseurs repoussée${m.annales.repoussees > 1 ? 's' : ''}.</p>` : ''}
  <p><button id="pAccueil">🏠 Accueil</button> <button id="pRelancer" class="on">🔁 Relancer (nouvelle graine)</button></p>`);
  $('#pAccueil').onclick = () => { m = null; location.reload(); };
  $('#pRelancer').onclick = () => regarder(graineDe(''), { difficulte: m.difficulte, catastrophes: m.catastrophes, militaire: m.militaire }, m.fin);
}

e.on('frame', (dt) => {
  if (m) { const d = dateHeure(), el = $('#pDate'); if (el.textContent !== d) el.textContent = d; e.ambiance.setHour(S.lumiere(heure(), m.mois % 12 + acc / DUREE_MOIS)); } // (la lumière suit l'horloge)
  if (!m || !vitesse) return;
  acc += Math.min(dt, 0.25) * vitesse;
  if (acc >= DUREE_MOIS) { acc = 0; moisSuivant(); }
});
function majVitesse() { for (const b of document.querySelectorAll('#barre [data-v]')) b.classList.toggle('on', Number(b.dataset.v) === vitesse); } // (la lumière suit l'horloge du jeu : voir e.on('frame'))
for (const b of document.querySelectorAll('#barre [data-v]')) b.onclick = () => { vitesse = Number(b.dataset.v); majVitesse(); };

// ── Les noms des îles ────────────────────────────────────────
const noms = [];
function creerNoms() {
  $('#noms').innerHTML = ''; noms.length = 0;
  carte.iles.forEach((v, k) => { const el = document.createElement('div'); el.className = 'nomile'; el.onclick = () => allerA(k); $('#noms').appendChild(el); noms.push({ el, v, k }); });
  majNoms();
}
function majNoms() {
  for (const n of noms) {
    const i = m?.iles[n.k];
    n.el.innerHTML = i ? `<b>${esc(i.nom)}</b>${fmt(i.pop)} hab.${!j ? '' : i.ia ? ` · ${relationTxt(i)}` : ' · vous'}${m.militaire && (j ? S.enGuerre(m, i.id, j.id) : S.guerresDe(m, i.id).length) ? ' · ⚔️' : ''}` : `<b>${esc(n.v.nom)}</b>`;
    n.el.classList.toggle('moi', !!i && !i.ia); n.el.classList.toggle('embargo', !!j && !!i?.ia && S.embargo(m, i.id, j.id));
  }
}
const P3 = new THREE.Vector3();
let ventVu = '';
e.on('frame', () => {
  const k = Math.max(0.75, Math.min(1.2, 160 / e.rig.dist)), loin = e.rig.dist > 28;
  for (const n of noms) {
    P3.set(n.v.x, 0.3, n.v.z + 14).project(e.camera);
    const vue = loin && P3.z < 1 && Math.abs(P3.x) < 1.05 && Math.abs(P3.y) < 1.05;
    n.el.style.display = vue ? '' : 'none';
    if (vue) n.el.style.transform = `translate(-50%,0) translate(${(P3.x * 0.5 + 0.5) * innerWidth}px,${(-P3.y * 0.5 + 0.5) * innerHeight}px) scale(${k})`;
  }
  // la flèche du vent, tournée comme la caméra (comme la rose de la bulle d'orientation)
  const a = m?.vent ? ((m.vent.angle + e.rig.yaw) * 180 / Math.PI).toFixed(0) : '';
  if (a !== ventVu) { ventVu = a; $('#flecheVent').style.transform = `rotate(${a}deg)`; }
});
const relationTxt = (i) => { const r = Math.round(S.relation(m, i.id, j.id)); return `<span class="${r >= 20 ? 'bon' : r <= -20 ? 'mal' : ''}">${r >= 20 ? '🙂' : r <= -20 ? '😠' : '😐'} ${r}</span>`; };

// ── Survol, toucher et clics sur la carte ────────────────────
const niveau = (x) => (x < 0.05 ? 'sain' : x < 0.3 ? 'faible' : x < 0.6 ? 'moyen' : 'fort');
const classeNiveau = (x) => (x < 0.05 ? 'bon' : x < 0.3 ? '' : 'mal');
const envTxt = (env) => `<span class="voisin ${classeNiveau(env.air / 6)}" title="Pollution de l’air (stock)">🌫️ Air ${niveau(env.air / 6)}</span><span class="voisin ${classeNiveau(env.eau / 6)}" title="Pollution de l’eau au bord de la case">💧 Eau ${niveau(env.eau / 6)}</span><span class="voisin ${classeNiveau(env.sol)}" title="Pollution du sol">🟫 Sol ${Math.round(env.sol * 100)} %</span>`;
const raisonRoute = (C, o) => C.ile !== j.id ? 'Hors de votre île' : o ? 'Case occupée' : !(C.sol || C.fleuve) ? 'Impraticable' : '';
const raisonDemolir = (o) => o?.ile === j && o.q !== j.quartiers[0] ? '' : 'Rien à démolir chez vous';
let tBulle = 0;
function survol(p, mode = outil.mode) {
  const cell = m && e.pickCell(p.x, p.y), b = $('#bulle');
  if (!cell || $('.ecran.on')) { curseur.visible = false; b.style.display = 'none'; return; }
  curseur.position.set(cell.x, Math.max(cell.h, 0) + 0.03, cell.z); curseur.visible = true;
  const C = carte.cases[cell.i], chez = C.ile === j?.id, o = S.quartierEn(m, cell.i);
  let html = '', raison = '';
  if (mode === 'construire') {
    raison = S.peutConstruire(m, j, outil.type, cell.i);
    const v = chez ? S.voisinageEn(m, j, cell.i) : {}, cadre = chez ? S.cadreEn(m, j, cell.i, outil.type) : 0;
    html = `<b>${icone(outil.type)} ${esc(TYPES[outil.type].nom)}</b> · ${fmt(TYPES[outil.type].cout)} €<br>${raison ? `<span class="mal">${esc(raison)}</span>` : '<span class="bon">Toucher pour bâtir</span>'}`
      + (chez && !raison ? `<br>${voisinsTxt(v)}<br>Cadre de vie ici : <b class="${cadre >= 0 ? 'bon' : 'mal'}">${signe(cadre)}</b>` : '');
  } else if (mode === 'defense') { // militaire : une défense, sa portée à l'aperçu
    const D = S.DEFENSES[outil.type], p = S.porteeDefense(j), n = j.quartiers.filter(q => S.dist(carte.cases[q.c], C) <= p).length;
    raison = S.peutPoserDefense(m, j, outil.type, cell.i); e.militaire?.portees?.(true, cell.i);
    html = `<b>${D.icone} ${esc(D.nom)}</b> · ${fmt(D.cout)} €<br>Portée ${p} case${p > 1 ? 's' : ''} : protège ${n} quartier${n > 1 ? 's' : ''}<br>${raison ? `<span class="mal">${esc(raison)}</span>` : '<span class="bon">Toucher pour poser</span>'}`;
  } else if (mode === 'route') {
    raison = raisonRoute(C, o);
    html = `🛣️ Route · ${C.fleuve ? ROUTE.cout * 4 + ' € (pont)' : ROUTE.cout + ' €'}<br>${raison ? `<span class="mal">${raison}</span>` : ''}`;
  } else if (mode === 'demolir') {
    raison = raisonDemolir(o);
    html = raison ? `<span class="mal">${raison}</span>` : `🧨 Démolir ${o.q ? esc(TYPES[o.q.type].nom) : o.defense ? esc(S.DEFENSES[o.defense.type].nom) : 'la route'}`;
  } else if (o?.defense) {
    const D = S.DEFENSES[o.defense.type];
    html = `<b>${D.icone} ${esc(D.nom)}</b><br>${esc(o.ile.nom)} · niveau ${o.defense.niveau} · portée ${S.porteeDefense(o.ile)} case${S.porteeDefense(o.ile) > 1 ? 's' : ''}`;
  } else if (o?.q) {
    const ile = o.ile;
    html = `<b>${icone(o.q.type)} ${esc(TYPES[o.q.type].nom)}</b>${o.q.specs.length ? ' · ' + o.q.specs.map(id => specialitesDe(o.q.type).find(s => s.id === id)?.icone || '').join('') : ''}<br>${esc(ile.nom)} · ${etatTxt(o.q)}${o.q.degats > 0 ? ' · <span class="mal">endommagé</span>' : ''}${occupeTxt(o.q)}`;
  } else if (chez) {
    const env = S.environnementEn(m, cell.i);
    html = `${C.sol ? 'Terrain constructible' : C.fleuve ? 'Fleuve (route = pont)' : 'Relief : rien ne s’y bâtit'}<br>${voisinsTxt(S.voisinageEn(m, j, cell.i))}${env.air + env.eau + env.sol > 0.1 ? '<br>' + envTxt(env) : ''}`;
  }
  couleurCurseur(mode === 'inspecter' ? 0xffffff : raison ? 0xff6655 : mode === 'demolir' ? 0xffa040 : 0x66ff99);
  b.innerHTML = html; b.style.display = html ? 'block' : 'none';
  b.style.left = Math.max(8, Math.min(p.x + 16, innerWidth - 290)) + 'px'; b.style.top = Math.max(8, Math.min(p.y + 16, innerHeight - 140)) + 'px';
}
/** Au doigt, pas de survol : la bulle s'affiche au toucher, quelques secondes. */
function bulleBreve(p, mode) { survol(p, mode); clearTimeout(tBulle); tBulle = setTimeout(() => { $('#bulle').style.display = 'none'; }, 3500); }
function inspecter(p) {
  const cell = m && e.pickCell(p.x, p.y); if (!cell || $('.ecran.on') || !j) return; // (le spectateur n'ouvre pas de fiche : elle permet d'agir)
  sel = carte.cases[cell.i].ile >= 0 ? cell.i : null; majFiche();
}
e.on('hover', (p) => survol(p));
e.on('tap', (p) => {
  if (appuiLong || !j) return; // (l'appui long a déjà inspecté ; le spectateur ne bâtit pas)
  const cell = m && e.pickCell(p.x, p.y); if (!cell || $('.ecran.on')) return;
  if (outil.mode === 'inspecter') inspecter(p);
  else if (agirSur(cell, outil.mode, outil.type) && outil.mode === 'construire' && TYPES[outil.type].unique) choisirOutil('inspecter');
  if (p.pointerType !== 'mouse') bulleBreve(p, 'inspecter'); // (au doigt : ce qui est maintenant sur la case)
});
/** L'action d'un outil sur une case (le toucher, la roue) : vrai si elle a eu lieu. */
/** f, une dépense du joueur ; réussie, elle est notée au journal avec son prix (un clic de trop se voit, et s'annule avant la fin du mois). */
const depense = (f, texte) => () => { const avant = j.tresor, raison = f(); if (!raison) m.journal.unshift({ mois: m.mois + 1, texte: `${texte} (−${fmt(avant - j.tresor)} €)`, genre: 'info' }); return raison; }; // (mois + 1 : le journal date ses lignes du mois écoulé, noté au passage du mois)
function agirSur(cell, mode, t) {
  if (mode === 'construire') return agir(depense(() => S.construire(m, j, t, cell.i), `${TYPES[t].nom} : chantier lancé`), `${TYPES[t].nom} : chantier lancé`);
  if (mode === 'defense') return agir(depense(() => S.poserDefense(m, j, t, cell.i), `${S.DEFENSES[t].nom} posée`), `${S.DEFENSES[t].nom} posée`);
  if (mode === 'route') return agir(() => S.poserRoute(m, j, cell.i));
  if (mode === 'demolir') return agir(() => S.demolir(m, j, cell.i));
}
e.on('rightclick', () => choisirOutil('inspecter'));
// l'appui long (doigt ou stylet) : inspecter la case, quel que soit l'outil
let appui = null, appuiLong = false;
const toile = e.renderer.domElement;
toile.addEventListener('pointerdown', (ev) => {
  appuiLong = false; clearTimeout(appui?.t); appui = null;
  if (ev.pointerType === 'mouse' || !ev.isPrimary) return;
  const p = { x: ev.clientX, y: ev.clientY };
  appui = { ...p, t: setTimeout(() => { appuiLong = true; appui = null; navigator.vibrate?.(15); if (!ouvrirRoue(p, ev.pointerId)) { inspecter(p); bulleBreve(p); } /* (ailleurs : la fiche et la bulle de l'outil) */ }, 550) };
});
toile.addEventListener('pointermove', (ev) => { if (appui && Math.hypot(ev.clientX - appui.x, ev.clientY - appui.y) > 10) { clearTimeout(appui.t); appui = null; } });
for (const t of ['pointerup', 'pointercancel']) toile.addEventListener(t, () => { clearTimeout(appui?.t); appui = null; });
// le contexte WebGL perdu (pilote relancé, mémoire) : three.js demande sa restauration ; restauré, on sauvegarde et on recharge
toile.addEventListener('webglcontextlost', () => message('Affichage perdu : rechargement…', 'mal'));
toile.addEventListener('webglcontextrestored', () => { sauvegarder(); location.reload(); });

// la roue des constructions (roue.js) : à l'appui long sur une case de votre île ; elle agit sur la case sans changer l'outil de la palette
const roue = new Roue();
const FAMILLES = { zones: ['🏘️', '#3f8f55'], reseaux: ['⚡', '#b8862a'], transport: ['🚉', '#3a74b8'], services: ['🏥', '#b84a46'], loisirs: ['🎭', '#7f55b5'], special: ['✨', '#b5558c'] }, GRIS = '#4a5260';
function ouvrirRoue(p, doigt) {
  const cell = m && j && !$('.ecran.on') && e.pickCell(p.x, p.y); if (!cell || carte.cases[cell.i].ile !== j.id) return false;
  const C = carte.cases[cell.i], o = S.quartierEn(m, cell.i);
  e.rig.pointers.clear(); e.rig.vel.set(0, 0, 0); // (le doigt pilote la roue : la caméra ne le suit plus)
  survol(p, 'inspecter'); $('#bulle').style.display = 'none'; // (le contour de la case visée)
  const entrees = [
    { id: 'inspecter', icone: '🔍', nom: 'Inspecter', couleur: GRIS },
    { id: 'route', icone: '🛣️', nom: 'Route', info: (C.fleuve ? ROUTE.cout * 4 : ROUTE.cout) + ' €', raison: raisonRoute(C, o), couleur: GRIS },
    { id: 'demolir', icone: '🧨', nom: 'Démolir', raison: raisonDemolir(o), couleur: GRIS },
    ...Object.entries(CATEGORIES).map(([cat, nom]) => ({ id: cat, icone: FAMILLES[cat]?.[0] || '◆', nom, couleur: FAMILLES[cat]?.[1] || GRIS,
      sous: Object.entries(TYPES).filter(([, T]) => T.cat === cat).map(([k, T]) => ({ id: k, icone: icone(k), nom: T.nom, info: fmt(T.cout) + ' €', raison: S.peutConstruire(m, j, k, cell.i), couleur: FAMILLES[cat]?.[1] || GRIS })) })),
  ];
  roue.ouvrir(p.x, p.y, doigt, entrees, (x) => { if (x.id === 'inspecter') inspecter(p); else agirSur(cell, TYPES[x.id] ? 'construire' : x.id, x.id); });
  return true;
}
const occupeTxt = (q) => q.occupe ? `<br><span class="mal">🚩 Occupé par ${q.occupe.par < 0 ? 'les envahisseurs' : esc(m.iles[q.occupe.par].nom)}</span>` : ''; // militaire (graphismes/ville/militaire.js : q.occupe = { par })
const etatTxt = (q) => q.etat === 'actif' ? `niveau ${q.niveau}` : q.etat === 'chantier' ? `🏗️ chantier (${q.mois} mois)` : q.etat === 'friche' ? '<span class="mal">à l’abandon</span>' : '<span class="mal">en ruine</span>';
const voisinsTxt = (v) => { const l = Object.entries(v).filter(([, x]) => x >= 0.3).sort((a, b) => b[1] - a[1]); return l.length ? l.map(([g, x]) => `<span class="voisin ${VOISINAGE[g].mal ? 'mal' : 'bon'}" title="${VOISINAGE[g].desc}">${VOISINAGE[g].icone} ${VOISINAGE[g].nom} ${x.toFixed(1)}</span>`).join('') : '<small>Voisinage neutre</small>'; };

// ── La palette ───────────────────────────────────────────────
function choisirOutil(mode, type = null) { outil = { mode, type }; majPalette(); if (m?.militaire) e.militaire?.portees?.(mode === 'defense' || modeCalque === 'defenses'); }
function majPalette() {
  if (!m) return;
  let desc = ''; // (la description sans survol de l'outil choisi : en pied de palette, pour que les boutons ne bougent pas sous le doigt)
  let h = `<h3>Outils</h3>` + [['inspecter', '🔍', 'Inspecter', ''], ['route', '🛣️', 'Route', ROUTE.cout + ' €'], ['demolir', '🧨', 'Démolir', '']].map(([k, i, n, c]) => `<button class="outil ${outil.mode === k ? 'on' : ''}" data-outil="${k}"><i>${i}</i><span>${n}</span><b>${c}</b></button>`).join('');
  for (const [cat, titre] of Object.entries(CATEGORIES)) {
    h += `<h3>${titre}</h3>`;
    for (const [k, T] of Object.entries(TYPES)) if (T.cat === cat) {
      const verrou = T.tech && !j.techs.includes(T.tech), fait = T.unique && j.quartiers.some(q => q.type === k), trop = j.tresor < T.cout;
      const titreB = `${T.desc || ''}${T.cote ? ' Sur la côte.' : ''}${T.fleuve ? ' Au bord d’un fleuve.' : ''}${T.fertile ? ' Sur terre fertile (calque « Fertilité »).' : ''}${verrou ? ` Recherche : ${TECHS.find(x => x.id === T.tech).nom}.` : ''}${fait ? ' Déjà bâti.' : ''}${specialitesDe(k).length ? ` Spécialités : ${specialitesDe(k).map(s => s.nom).join(', ')}.` : ''}`;
      h += `<button class="outil ${outil.type === k ? 'on' : ''}" data-type="${k}" ${verrou || fait ? 'disabled' : ''} title="${esc(titreB)}"><i>${verrou ? '🔒' : icone(k)}</i><span>${esc(T.nom)}</span><b class="${trop ? 'mal' : ''}">${fmt(T.cout)}</b></button>`;
      if (outil.type === k) desc = titreB;
    }
  }
  if (m.militaire) { // militaire : la base et les défenses
    const T = TYPES.militaire, fait = !!S.baseDe(j);
    h += `<h3>⚔️ Défense</h3><button class="outil ${outil.type === 'militaire' ? 'on' : ''}" data-type="militaire" ${fait ? 'disabled' : ''} title="${esc(T.desc)}${fait ? ' Déjà bâtie.' : ''}"><i>⚔️</i><span>${esc(T.nom)}</span><b class="${j.tresor < T.cout ? 'mal' : ''}">${fmt(T.cout)}</b></button>`;
    if (outil.type === 'militaire') desc = T.desc;
    for (const [k, D] of Object.entries(S.DEFENSES)) {
      const verrou = D.tech && !j.techs.includes(D.tech), titre = `${D.desc} Portée ${S.porteeDefense(j)} case(s) ; entretien ${D.entretien} €/mois par niveau.${D.cote ? ' Sur la côte.' : ''}${verrou ? ` Recherche : ${TECHS.find(x => x.id === D.tech).nom}.` : ''}${fait ? '' : ' Il faut d’abord la base.'}`;
      h += `<button class="outil ${outil.mode === 'defense' && outil.type === k ? 'on' : ''}" data-def="${k}" ${verrou || !fait ? 'disabled' : ''} title="${esc(titre)}"><i>${verrou ? '🔒' : D.icone}</i><span>${esc(D.nom)}</span><b class="${j.tresor < D.cout ? 'mal' : ''}">${fmt(D.cout)}</b></button>`;
      if (outil.mode === 'defense' && outil.type === k) desc = titre;
    }
  }
  $('#palette').innerHTML = h + (desc ? `<small class="desc">${esc(desc)}</small>` : '');
}
$('#palette').onclick = (ev) => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.outil) choisirOutil(b.dataset.outil); else if (b.dataset.type) choisirOutil('construire', b.dataset.type); else if (b.dataset.def) choisirOutil('defense', b.dataset.def); };

/** La rame d'une ligne : du fret si ses gares desservent surtout de l'industrie, des voyageurs sinon. */
const genreLigne = (ile, l) => ile.quartiers.reduce((f, q) => f + ([l.a, l.b].some(g => S.dist(carte.cases[q.c], carte.cases[g]) <= 2) ? { industrie: 1, habitat: -1, loisir: -1 }[TYPES[q.type].genre] || 0 : 0), 0) > 0 ? 'fret' : 'voyageurs';
/** Repose toutes les voies ferrées et leurs trains (le moteur : Rails, Vehicles.addTrain) ; les cases de la voie sont défrichées.
 *  Puis les voies des trams (après les trains : elles s'écartent de la voie ferrée qui longe la même route), leurs rames, et les bus. */
function poserTrains(lignes, trams, bus) {
  const R = e.rails, Ve = e.vehicles, avant = new Set(R.lines.flatMap(l => l.cells));
  R.clear(); e.trams.clear(); for (const t of Ve.trains) for (const g of t.parts) Ve.group.remove(g); Ve.trains = [];
  let arbres = false;
  for (const l of lignes) {
    const cells = l.cases.map(c => grid.cells[c]);
    for (const c of cells) { avant.delete(c); if (!c.building && e.vegetation.items.some(it => it.cell === c)) { e.vegetation.clearCell(c); arbres = true; } }
    Ve.addTrain(R.add(cells), 3, l.genre);
  }
  for (const l of trams) Ve.addTrain(e.trams.add(l.map(c => grid.cells[c])), 1, 'tram'); // (deux voitures)
  Ve.setBus(bus.map(l => l.map(c => grid.cells[c])));
  for (const c of avant) if (!c.building && !c.road) { e.vegetation.populateCell(c, rngVue); arbres = true; } // (une voie retirée : la case reverdit)
  if (arbres) e.vegetation.rebuild();
}

// ── La barre du haut ─────────────────────────────────────────
function majBarre() {
  if (!j) { $('#pIle').innerHTML = `👀 Les IA jouent · podium en ${dateTxt(m.fin)}`; $('#meteoTxt').textContent = (METEO[m.meteo] || '☀️').split(' ')[0]; $('#forceVent').textContent = Math.round((m.vent?.force || 0) * 100) + ' %'; return; }
  const r = j.ratio, t = j._t, F = j.finances, solde = Object.values(F).reduce((s, x) => s + (x || 0), 0);
  const pill = (id, html, mal, moyen) => { const el = $(id); el.innerHTML = html; el.className = 'pill' + (mal ? ' mal' : moyen ? ' moyen' : ''); };
  pill('#pIle', `🏝️ ${esc(j.nom)}`);
  pill('#pDate', dateHeure());
  pill('#pTresor', `💰 ${fmt(j.tresor)} € <small>${signe(solde)}</small>`, j.tresor < 0, solde < 0);
  pill('#pPop', `👥 ${fmt(j.pop)}`);
  pill('#pBonheur', `${j.bonheur >= 70 ? '😄' : j.bonheur >= 45 ? '🙂' : j.bonheur >= 25 ? '😟' : '😡'} ${Math.round(j.bonheur)}`, j.bonheur < 30, j.bonheur < 50);
  for (const [id, res] of [['#pElec', 'elec'], ['#pEau', 'eau'], ['#pDechets', 'dechets']]) { const b = j.bilan[res]; pill(id, `${RES[res].icone} ${fmt(b.prod + b.imp)}/${fmt(b.conso + b.exp)}`, r[res] < 1, r[res] < 1.1); }
  pill('#pTrafic', `🚗 ${Math.round(t.congestion * 100)} %`, t.congestion > 1.1, t.congestion > 0.9);
  pill('#pTour', `🧳 ${fmt(j.touristes)}/${fmt(t.hotel)}`);
  $('#pRCI').innerHTML = jauges(S.demandeRCI(j));
  // la météo et le vent (la flèche tourne avec la caméra, voir la boucle des noms)
  const v = m.vent || { angle: 0, force: 0 }, d = VENTS[Math.round(((v.angle + Math.PI) % (2 * Math.PI)) / (Math.PI / 4)) % 8];
  $('#pMeteo').title = `${(METEO[m.meteo] || '').slice(3)} · vent ${d}, force ${Math.round(v.force * 100)} % : il pousse les fumées et la pollution de l’air${j._meteo.textes.map(x => '\n' + x).join('')}`;
  $('#meteoTxt').textContent = (METEO[m.meteo] || '☀️').split(' ')[0]; $('#forceVent').textContent = Math.round(v.force * 100) + ' %';
  // les alertes et les événements en cours
  const EV = { canicule: '🥵 Canicule', greve: '✊ Grève', manif: '📢 Manifestation', fete: '🎉 Fête', match: '⚽ Match', scandale: '📰 Scandale', opposition: '📣 Opposition', victoire: '🎖️ Victoire', defaite: '💔 Défaite' }; // (la guerre : pastille à part)
  $('#pAlertes').innerHTML = m.alertes.filter(a => a.iles.includes(j.id)).map(a => `<span class="pill mal" title="${ALERTE(a)[1]}">⚠️ ${ALERTE(a)[0]} dans ${a.mois - m.mois} mois</span>`).join('')
    + Object.entries(j.evts).filter(([k]) => EV[k]).map(([k, n]) => `<span class="pill moyen">${EV[k]} · ${n} mois</span>`).join('')
    + (m.militaire ? S.guerresDe(m, j.id).map(g => `<span class="pill mal" title="Onglet ⚔️ Armée">⚔️ Guerre : ${esc(m.iles[g.a === j.id ? g.b : g.a].nom)}</span>`).join('') + m.menaces.filter(x => x.ile === j.id).map(x => `<span class="pill mal">🏴‍☠️ ${x.type === 'pirates' ? 'Pirates' : 'Envahisseurs'}</span>`).join('') : '');
  $('#bAnnuler').disabled = !pile.length; $('#bRefaire').disabled = !refaits.length;
}
/** Une alerte : [son nom, ce qui protège]. */
const ALERTE = (a) => a.type === 'tempete' ? ['Tempête', 'Des garde-côtes (spécialité de Police et pompiers) protègent la côte'] : a.type === 'eruption' ? ['Éruption', 'Le volcan gronde : coulée au pied du volcan (3 cases), cendres jusqu’à 5 cases ; un hôpital soigne les blessés']
  : a.forte ? ['Grande crue', 'Une digue (spécialité d’un quartier du bord) protège son quartier et ses voisins'] : ['Crue', 'Un parc ou une réserve au bord du fleuve, ou une digue, protège les quartiers'];
/** Les trois jauges de la demande RCI : la barre monte au-dessus du trait si la demande est forte, descend dessous s'il y a trop de ce type. */
const RCI = [['r', 'R', 'var(--vert)', 'Résidentiel'], ['c', 'C', 'var(--bleu)', 'Commerce'], ['i', 'I', 'var(--or)', 'Industrie']];
const jauges = (d) => RCI.map(([k, l, coul, nom]) => { const v = d[k], h = Math.abs(v) * 50; return `<span class="l" style="color:${coul}">${l}</span><span class="j" title="${nom} : ${v > 0.15 ? 'demandé' : v < -0.15 ? 'en trop' : 'équilibré'}"><b style="background:${coul};height:${h}%;${v >= 0 ? 'bottom' : 'top'}:50%"></b></span>`; }).join('');
$('#pRCI').onclick = () => { onglet = 'besoins'; basculer('sans-cote', false); majCote(); };

// ── Le panneau de droite ─────────────────────────────────────
const ONGLETS = { besoins: '🧭 Besoins', ville: '🏙️ Ville', budget: '💶 Budget', commerce: '🤝 Commerce', recherche: '🔬 Recherche', archipel: '🗺️ Archipel', objectifs: '🎯 Objectifs', journal: '📰 Journal', politique: '🏛️ Politique', armee: '⚔️ Armée' }; // (Armée : en mode militaire)
$('#onglets').innerHTML = Object.entries(ONGLETS).map(([k, n]) => `<button data-onglet="${k}">${n}</button>`).join('');
$('#onglets').onclick = (ev) => { const b = ev.target.closest('button'); if (b) { onglet = b.dataset.onglet; majCote(); } };
function majCote() {
  for (const b of document.querySelectorAll('#onglets button')) b.classList.toggle('on', b.dataset.onglet === onglet);
  if (onglet === 'armee' && !m.militaire) onglet = 'ville';
  const f = !j ? spectateur : { besoins, ville, budget, commerce, recherche, archipel, objectifs, journal, politique, armee }[onglet];
  const el = $('#contenu'), haut = el.scrollTop, actif = document.activeElement?.id; el.innerHTML = f(); el.scrollTop = haut; if (actif && $('#' + actif)) $('#' + actif).focus();
}
// Le panneau n'est pas reconstruit sous les doigts (le mois qui passe, la visite) : pendant une saisie, il attend que le focus quitte le panneau.
let coteEnAttente = false;
function majCoteHorsSaisie() { if (document.activeElement?.matches('#contenu input, #contenu select')) coteEnAttente = true; else majCote(); }
$('#contenu').addEventListener('focusout', (ev) => { if (coteEnAttente && !$('#contenu').contains(ev.relatedTarget)) { coteEnAttente = false; majCote(); } });
/** L'aide « besoins de la ville » : d'abord ce qui manque (le plus grave en tête, combien et quoi faire), ce qui va sur une ligne, puis la demande RCI et la météo. */
function besoins() {
  const t = j._t, r = j.ratio, d = S.demandeRCI(j), traite = j.traite ?? 1, mot = (v) => v > 0.15 ? '<b class="bon">demandé</b>' : v < -0.15 ? '<b class="mal">en trop</b>' : 'équilibré';
  const af = Object.fromEntries(aFaire().filter(([, ok]) => ok).map(([k, , txt]) => [k, txt])), pris = new Set();
  // un besoin : état (0 va, 1 juste, 2 manque), nom, valeur, aide par défaut, puis les clés de aFaire() qui le précisent (leur texte remplace l'aide ; les autres restent en cartes ⚠️)
  const B = (etat, nom, val, aide, ...cles) => { const k = cles.find(k => af[k]); if (k) etat ||= 1; cles.forEach(k => pris.add(k)); return { etat, nom, val, aide: k ? af[k] : aide }; };
  const res = (k, nom, aide, ...cles) => { const x = j.bilan[k], e = r[k] >= 1.1 ? 0 : r[k] >= 1 ? 1 : 2;
    return B(e, `${RES[k].icone} ${nom}`, e === 2 ? `il manque <b>${fmt(-x.solde)} ${RES[k].icone}</b> par mois <small>(produit ${fmt(x.prod + x.imp)}, consommé ${fmt(x.conso + x.exp)})</small>` : e ? `tout juste assez (marge ${fmt(x.solde)} par mois)` : '', aide, ...cles); };
  const e = t.educ, bloques = e.sansEcole + e.sansGrand, isoles = j.quartiers.filter(q => !t.serv.has(q.c)).length;
  const l = [
    res('elec', 'Électricité', 'Zone énergétique, amélioration ou achat de courant.', 'energie', 'elec'),
    res('eau', 'Eau', 'Château d’eau, dessalement ou contrat.', 'eau', 'eauP'),
    res('dechets', 'Déchets', 'Un pôle déchets de plus, loin des logements.', 'dechets', 'dechetsP'),
    B(t.chomage <= 0.08 ? 0 : t.chomage <= 0.15 ? 1 : 2, '💼 Emplois', `chômage à ${Math.round(t.chomage * 100)} %`, 'Zones commerciales ou industrielles.', 'emplois', 'chomage'),
    B(j.pop <= t.logement * 0.85 ? 0 : j.pop <= t.logement ? 1 : 2, '🏠 Logements', `${fmt(j.pop)} habitants pour ${fmt(t.logement)} places`, 'Quartiers résidentiels, loin des nuisances.', 'logements'),
    res('alimentation', 'Alimentation', `Quartiers agricoles (sur terre fertile : calque « Fertilité ») ; l’hiver, les champs ne donnent presque rien : irrigation et serres, silos, tours agricoles ou achats.${j._meteo.recolte !== 1 ? ` Récoltes du mois ×${j._meteo.recolte.toLocaleString('fr-FR')}.` : ''}${t.silos?.cap ? ` Silos : ${Math.round(j.stock || 0)} / ${t.silos.cap} 🥖 en stock (+${Math.round(t.silos.entree)} / −${Math.round(t.silos.sortie)} ce mois).` : ''}`, 'alimentation'),
    B(t.satisf >= 0.95 ? 0 : t.satisf >= 0.7 ? 1 : 2, '📦 Produits', `seulement ${Math.round(t.satisf * 100)} % des besoins couverts`, 'Industrie, quartiers agricoles, vignobles… ou achats aux autres îles.'),
    B(t.congestion <= 0.9 ? 0 : t.congestion <= 1.1 ? 1 : 2, '🚗 Transports', `routes chargées à ${Math.round(t.congestion * 100)} %`, 'Pôle de transports, port, routes ; arrêts de bus et stations de tram (fiche d’un quartier).', 'trafic'),
    B(traite >= 0.95 || j.pop < 2000 ? 0 : traite >= 0.8 ? 1 : 2, '🚽 Égouts', `seuls ${Math.round(traite * 100)} % traités`, 'Station d’épuration.', 'egouts'),
    B((j.malades || 0) <= j.pop * 0.01 ? 0 : (j.malades || 0) <= j.pop * 0.02 ? 1 : 2, '🏥 Santé', `${fmt(j.malades || 0)} malades`, 'Centre hospitalier, nature, moins de fumées.', 'malades'),
    B(bloques ? 2 : 0, '🎓 Éducation', `${bloques} quartier${bloques > 1 ? 's' : ''} bloqué${bloques > 1 ? 's' : ''} au niveau 2`,
      [e.sansEcole && `${e.sansEcole} faute d’école : spécialité « École » d’un quartier résidentiel (elle sert aussi ses voisins).`, e.sansGrand && `${e.sansGrand} faute de campus ou de centre hospitalier à 3 cases.`].filter(Boolean).join(' '), 'niveau3'),
    ...(e.bridees ? [B(2, '🔧 Industrie de pointe', 'tourne à 50 %', `Manque de travailleurs qualifiés : il faut ${100 * S.EDUC.qualifies} % des logements en éducation supérieure (école et campus à portée), ${Math.round(100 * e.sup)} % aujourd’hui.`)] : []),
    B(j.bonheur >= 60 ? 0 : j.bonheur >= 45 ? 1 : 2, '😊 Bonheur', `${Math.round(j.bonheur)} / 100`, 'Parcs et loisirs, impôts doux, moins de nuisances.', 'bonheur'),
    B(isoles ? 2 : 0, '🛣️ Desserte', `${isoles} quartier${isoles > 1 ? 's' : ''} non relié${isoles > 1 ? 's' : ''} au centre-ville`, 'Reliez-les au centre-ville avec l’outil Route (R).', 'route'),
  ];
  const manques = l.filter(x => x.etat).sort((a, b) => b.etat - a.etat), autres = Object.entries(af).filter(([k]) => !pris.has(k)).map(([, txt]) => txt);
  return `<h3>Ce qui manque${manques.length ? ` (${manques.length})` : ''}</h3>
  ${manques.map(x => `<div class="carte besoin${x.etat === 2 ? ' alerte' : ''}">${x.etat === 2 ? '❌' : '🟠'} <b>${x.nom}</b> : ${x.val}<br><small>→ ${esc(x.aide)}</small></div>`).join('')}
  ${autres.map(txt => `<div class="carte">⚠️ ${esc(txt)}</div>`).join('')}
  ${manques.length + autres.length ? '' : '<small class="bon">Rien ne manque : la ville tourne bien.</small>'}
  ${manques.length < l.length ? `<p><small>Ça va : ${l.filter(x => !x.etat).map(x => `<span class="besoin">✅ ${x.nom}</span>`).join(' · ')}</small></p>` : ''}
  <h3>Demande RCI</h3><div class="ligne"><span class="pill rci grand">${jauges(d)}</span><small>
    <b style="color:var(--vert)">R</b> logements : ${mot(d.r)}<br><b style="color:var(--bleu)">C</b> commerces : ${mot(d.c)}<br><b style="color:var(--or)">I</b> industries : ${mot(d.i)}</small></div>
  <small>Une barre au-dessus du trait : ce type de zone est demandé, il grandira vite. En dessous : il y en a trop, il restera vide.</small>
  <h3>Saison et météo du mois</h3>${j._meteo.textes.map(x => `<div class="carte">${esc(x)}</div>`).join('') || '<small>Rien de particulier ce mois-ci.</small>'}`;
}
function ville() {
  const t = j._t, b = j.bonus || {}, traite = j.traite ?? 1;
  const si = j._t.silos || { entree: 0, sortie: 0 }; // (les silos : comptés à part, pas comme des contrats)
  return `<h3>Ressources (par mois)</h3><table><tr><th></th><th>Prod.</th><th>Besoin</th><th>Imp.</th><th>Exp.</th><th>Solde</th></tr>${Object.entries(RES).map(([k, R]) => { const x = j.bilan[k]; return `<tr><td title="${R.nom}">${R.icone} ${R.nom.split(' ')[0]}</td><td>${fmt(x.prod)}</td><td>${fmt(x.conso)}</td><td>${fmt(x.imp - (k === 'alimentation' ? si.sortie : 0))}</td><td>${fmt(x.exp - (k === 'alimentation' ? si.entree : 0))}</td><td class="${x.solde < 0 ? 'mal' : x.solde > 0 ? 'bon' : ''}">${signe(x.solde)}</td></tr>`; }).join('')}</table>${si.cap ? `<small>🌾 Silos : ${fmt(j.stock || 0)} / ${fmt(si.cap)} 🥖 en stock ; ce mois ${si.entree ? `+${fmt(si.entree)} mis de côté` : `−${fmt(si.sortie)} rendus`} (compté dans le solde, pas dans Imp./Exp.).</small><br>` : ''}
  <small>Les produits en surplus se vendent au marché libre (40 % du prix avec un port, 15 % sans) ; les contrats rapportent le prix plein.</small>
  <h3>La ville</h3><table>
  <tr><td>Logements</td><td>${fmt(t.logement)}</td></tr><tr><td>Emplois</td><td>${fmt(t.emplois)} <small>(${fmt(t.actifsPop)} actifs)</small></td></tr>
  <tr><td>Chômage</td><td class="${t.chomage > 0.1 ? 'mal' : ''}">${Math.round(t.chomage * 100)} %</td></tr><tr><td>Transports</td><td class="${t.congestion > 1 ? 'mal' : ''}">${fmt(Math.max(0, j.pop + t.trafic * 250))} / ${fmt(t.transport)}</td></tr>
  <tr><td>Cadre de vie des logements</td><td class="${t.cadreHabitat < 0 ? 'mal' : 'bon'}">${signe(t.cadreHabitat)}</td></tr><tr><td>Produits disponibles</td><td>${Math.round(t.satisf * 100)} %</td></tr>
  <tr><td>Quartiers non desservis</td><td class="${j.quartiers.length - t.serv.size > 0 ? 'mal' : ''}">${j.quartiers.filter(q => !t.serv.has(q.c)).length}</td></tr></table>
  <h3>Environnement et santé</h3><table>
  <tr><td>CO₂ ce mois-ci</td><td class="${j.malVue ? 'mal' : ''}">${(j.co2 || 0).toLocaleString('fr-FR')} kt${j.malVue ? ' · 😠 mal vue' : ''}</td></tr>
  <tr><td>CO₂ cumulé</td><td>${fmt(j.co2Cumul || 0)} kt</td></tr>
  <tr><td>Malades</td><td class="${(j.malades || 0) > j.pop * 0.02 ? 'mal' : ''}">${fmt(j.malades || 0)}</td></tr>
  <tr><td>Égouts traités</td><td class="${traite < 0.8 ? 'mal' : 'bon'}">${Math.round(traite * 100)} %</td></tr></table>
  ${traite < 1 ? `<small${traite < 0.8 ? ' class="mal"' : ''}>Une station d’épuration traite les égouts de 12 000 habitants par niveau ; le reste salit fleuves, plages et pêche${traite < 0.8 ? ' : bâtissez-en une ou améliorez-la' : ''}.</small>` : ''}
  ${j.malVue ? '<p><small class="mal">Vos émissions dépassent 1,5 fois la moyenne de l’archipel : les autres îles vous en veulent. Énergies propres, pôle de transports, moins d’industrie lourde.</small></p>' : ''}
  ${Object.keys(b).length ? `<h3>Bonus de l'île</h3>${Object.entries(b).map(([k, v]) => `<div>${BONUS_ILE[k]} : <b>${k === 'bonheur' ? signe(v) : signe(v * 100) + ' %'}</b></div>`).join('')}` : ''}`;
}
const offreTxt = (o) => o.raison ? `<span class="mal">${esc(o.raison)}</span>` : `Taux <b>${o.taux.toLocaleString('fr-FR')} %</b> · <b>${fmt(o.mensualite)} €</b>/mois · total ${fmt(o.total)} €<br><small>Plafond de la banque : ${fmt(o.plafond)} €, dette comprise</small>`;
function budget() {
  const F = j.finances, o = S.offreEmprunt(m, j, form.montant, form.duree);
  const ligne = (n, v) => `<tr><td>${n}</td><td class="${v < 0 ? 'mal' : v > 0 ? 'bon' : ''}">${signe(v || 0)} €</td></tr>`;
  return `<h3>Impôts : ${j.taux} %</h3><input id="taux" type="range" min="0" max="25" value="${j.taux}" aria-label="Taux d'impôt"><small>Plus d'impôts : plus d'argent, mais moins de bonheur (au-delà de 8 %).</small>
  <h3>Finances du dernier mois</h3><table>${ligne('Impôts', F.impots)}${ligne('Tourisme', F.tourisme)}${ligne('Ventes au marché libre', F.ventes)}${ligne('Contrats', F.contrats)}${ligne('Entretien', F.entretien)}${ligne('Intérêts de la dette', F.interets)}${ligne('Emprunts (mensualités)', F.emprunts)}${ligne('Lois (onglet 🏛️ Politique)', F.lois)}${m.militaire ? ligne('Armée (unités et défenses)', F.armee) + ligne('Tributs', F.tribut) : ''}</table>
  <h3>Budget des services</h3><small>100 % : normal. En dessous, on économise sur l’entretien mais le service rend moins ; au-dessus, il rend plus (rendement décroissant) et coûte plus.</small>
  ${Object.entries(S.SERVICES).map(([k, n]) => `<div class="curseur"><label for="b_${k}">${n} <b>${Math.round(j.budget[k] * 100)} %</b></label><input id="b_${k}" data-budget="${k}" type="range" min="0.5" max="1.5" step="0.05" value="${j.budget[k]}"></div>`).join('')}
  <h3>Emprunter</h3><div class="carte">
  <label for="eMontant">Montant <b id="eMontantV">${fmt(form.montant)} €</b></label><input id="eMontant" type="range" min="5000" max="50000" step="1000" value="${form.montant}">
  <div class="ligne"><label>Durée <select id="eDuree">${[12, 24, 36, 60, 120].map(x => `<option value="${x}" ${x === form.duree ? 'selected' : ''}>${x} mois</option>`).join('')}</select></label><button id="eEmprunter" ${o.raison ? 'disabled' : ''}>🏦 Emprunter</button></div>
  <p id="offre">${offreTxt(o)}</p></div>
  <h3>Vos prêts</h3>${j.prets.length ? j.prets.map(p => `<div class="carte ligne"><span>${fmt(p.montant)} € à ${p.taux.toLocaleString('fr-FR')} %<br><small>reste ${fmt(p.reste)} € · ${fmt(p.mensualite)} €/mois · ${p.mois} mois</small></span><button data-rembourser="${p.id}" ${j.tresor < S.coutRemboursement(p) ? 'disabled' : ''} title="Le capital restant, plus 2 %">Rembourser ${fmt(S.coutRemboursement(p))} €</button></div>`).join('') : '<small>Aucun prêt.</small>'}`;
}
function commerce() {
  const ia = m.iles.filter(i => i.ia), cible = m.iles[form.ile], sol = (i) => i.bilan[form.res].solde;
  const de = form.sens === 'acheter' ? cible.id : j.id, vers = form.sens === 'acheter' ? j.id : cible.id, tr = S.transport(m, de, vers, form.res);
  const prop = m.propositions.map(p => { const vend = p.de === p.auteur, tr2 = S.transport(m, p.de, p.vers, p.res);
    return `<div class="carte"><b>${esc(m.iles[p.auteur].nom)}</b> ${vend ? 'vous vend' : 'vous achète'} <b>${p.qte} ${RES[p.res].icone}</b>/mois à <b>${p.prix} €</b> pendant ${p.mois} mois<br><small>${RES[p.res].nom} · expire dans ${p.expire - m.mois} mois${tr2.cout ? ` · ${(p.paye ?? p.auteur) === m.joueur ? `câble à vos frais (${tr2.cout} €)` : `${esc(m.iles[p.auteur].nom)} pose le câble`}` : ''}</small><div class="ligne"><span></span><span><button data-accepter="${p.id}">Accepter</button> <button data-refuser="${p.id}">Refuser</button></span></div></div>`; }).join('');
  const mes = m.contrats.filter(c => c.de === j.id || c.vers === j.id).map(c => { const vend = c.de === j.id, a = m.iles[vend ? c.vers : c.de];
    return `<div class="carte ligne"><span>${vend ? '➡️ Vente à' : '⬅️ Achat à'} <b>${esc(a.nom)}</b> : ${c.qte} ${RES[c.res].icone} × ${c.prix} € <small>(${c.mois} mois)</small></span><button data-rompre="${c.id}" title="Rompre (relations −10)">✖</button></div>`; }).join('');
  const ferries = S.lignes(m, j.id).map(([a, b]) => { const x = m.iles[a === j.id ? b : a];
    return `<div class="carte ligne"><span>⛴️ <b>${esc(x.nom)}</b><br><small>${S.ferry(m, a, b) ? 'en service' : '<span class="mal">à l’arrêt : un port est hors service</span>'} · entretien ${fmt(S.entretienFerry(m, a, b))} €/mois</small></span><button data-fermer-ferry="${x.id}">Fermer</button></div>`; }).join('');
  const dejaF = S.lignes(m, j.id).some(l => l.includes(cible.id));
  return `<h3>Propositions des autres îles</h3>${prop || '<small>Aucune pour l’instant.</small>'}
  <h3>Vos contrats</h3>${mes || '<small>Aucun contrat.</small>'}
  <h3>Proposer un contrat</h3><div class="carte">
  <div class="ligne"><select id="fIle" aria-label="Île">${ia.map(i => `<option value="${i.id}" ${i.id === form.ile ? 'selected' : ''}>${esc(i.nom)}</option>`).join('')}</select>
  <select id="fSens" aria-label="Sens"><option value="acheter" ${form.sens === 'acheter' ? 'selected' : ''}>J’achète</option><option value="vendre" ${form.sens === 'vendre' ? 'selected' : ''}>Je vends</option></select>
  <select id="fRes" aria-label="Ressource">${Object.entries(RES).map(([k, R]) => `<option value="${k}" ${k === form.res ? 'selected' : ''}>${R.icone} ${R.nom}</option>`).join('')}</select></div>
  <div class="ligne" style="margin-top:6px"><label>Quantité/mois <input id="fQte" type="number" min="1" value="${form.qte}" style="width:64px"></label><label>Prix € <input id="fPrix" type="number" min="0.1" step="0.5" value="${form.prix}" style="width:64px"></label>
  <label>Durée <select id="fMois">${[6, 12, 24].map(x => `<option ${x === form.mois ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
  <p><small>${esc(cible.nom)} : solde ${signe(sol(cible))} ${RES[form.res].icone} · vous : ${signe(sol(j))} · prix de référence ${RES[form.res].prix} € · relations ${relationTxt(cible)}${S.embargo(m, cible.id, j.id) ? ' · <span class="mal">embargo</span>' : ''}<br>
  ${tr.raison ? `<span class="mal">${tr.raison}</span>` : tr.cout ? `Il faut poser un ${form.res === 'eau' ? 'aqueduc sous-marin' : 'câble sous-marin'} : ${fmt(tr.cout)} €, payés par vous.` : RES[form.res].reseau ? 'Le câble existe déjà.' : 'Livraison par cargo.'}</small></p>
  <div class="ligne"><span class="doux">Total : ${fmt(form.qte * form.prix)} €/mois</span><button id="fProposer">Proposer</button></div></div>
  <h3>Lignes de ferry</h3><small>Entre deux ports en service : les touristes de chaque île viennent deux fois plus volontiers chez l’autre, et la ligne entretient les relations. Chaque île paie son entretien.</small>
  ${ferries}
  <div class="carte ligne"><span>Vers <b>${esc(cible.nom)}</b><br><small>${fmt(S.coutFerry(m, j.id, cible.id))} €, puis ${fmt(S.entretienFerry(m, j.id, cible.id))} €/mois</small></span><button id="fFerry" ${dejaF ? 'disabled' : ''}>⛴️ ${dejaF ? 'Ligne ouverte' : 'Ouvrir la ligne'}</button></div>
  <h3>Marché de ${esc(cible.nom)} <small>(${PROFILS[cible.profil]?.nom || ''})</small></h3><table><tr><th></th><th>Solde</th><th>Vend dès</th><th>Achète jusqu’à</th></tr>
  ${Object.entries(RES).map(([k, R]) => { const s = cible.bilan[k].solde, p = S.prixIA(m, cible, j, k); return `<tr><td>${R.icone} ${R.nom.split(' ')[0]}</td><td class="${s < 0 ? 'mal' : s > 0 ? 'bon' : ''}">${signe(s)}</td><td>${s > 0 ? '~' + Math.round(p.vend) + ' €' : '—'}</td><td>${s < 0 ? '~' + Math.round(p.achete) + ' €' : '—'}</td></tr>`; }).join('')}</table><small>Estimations : la rivalité et les relations les font varier.</small>
  ${dirigeants()}`; // ia
}
// ── Les dirigeants des îles IA et « ce que pense l'île » (graphismes/ville/ia/) ─ // ia
const DIR_ICONE = { conquerant: '⚔️', batisseuse: '🏛️', marchand: '⚖️', savante: '🔬', pionnier: '🧭', gardien: '🛡️' };
const AGENDA = { conquerant: 'Loi du plus fort', batisseuse: 'Cité parfaite', marchand: 'Routes de l’or', savante: 'Lumières', pionnier: 'Nouvelle frontière', gardien: 'Forteresse' };
const NOMS_IA = { crise: '🚨 Crise', tresorier: '💶 Trésorier', stratege: '🎯 Stratège', specialisation: '🔬 Spécialisations', recherche: '🔬 Recherche', batisseur: '🏗️ Bâtisseur', urbaniste: '📐 Urbaniste', negociant: '🤝 Négociant', diplomate: '🕊️ Diplomate', etatmajor: '⚔️ État-major', militaire: '⚔️ État-major' };
const dirIcone = (i) => (DIRIGEANTS[i.dirigeant?.cle] ? `<span data-dirigeant="${i.dirigeant.cle}" title="${esc(DIRIGEANTS[i.dirigeant.cle].nom)} : ${esc(DIRIGEANTS[i.dirigeant.cle].style)}">${DIR_ICONE[i.dirigeant.cle]}</span>` : '');
/** L'humeur de l'île envers le joueur : { agenda, raisons } du Diplomate s'il l'expose, sinon l'agenda du dirigeant et aucune raison. */
function humeurDe(i) {
  const D = DIRIGEANTS[i.dirigeant?.cle], h = (S.humeur ?? Dip.humeur)?.(m, i, j);
  return { agenda: h?.agenda || (D ? `« ${AGENDA[i.dirigeant.cle]} » : aime ${D.aime}, déteste ${D.deteste}.` : ''), raisons: (h?.raisons || []).slice(0, 2) };
}
const allies = (i) => (m.alliances || []).map(k => k.split('|').map(Number)).filter(l => l.includes(i.id)).map(l => m.iles[l[0] === i.id ? l[1] : l[0]]).filter(Boolean);
const vuePensees = { ile: null, ia: '' };
/** La trace des IA de l'île (ile.pensees : mois, ia, texte, refus en rouge), filtrable par IA. */
function penseesHtml(i) {
  const l = i.pensees || [], ias = [...new Set(l.map(p => p.ia))], f = l.filter(p => !vuePensees.ia || p.ia === vuePensees.ia);
  return `<div class="pensees" data-ile-pensees="${i.id}"><div class="ligne"><b>💭 Ce que pense ${esc(i.nom)}</b><select id="pFiltre" aria-label="Filtrer par IA"><option value="">Toutes les IA</option>${ias.map(k => `<option value="${esc(k)}" ${k === vuePensees.ia ? 'selected' : ''}>${NOMS_IA[k] || esc(k)}</option>`).join('')}</select></div>
  ${f.map(p => `<div class="${p.refus ? 'mal' : ''}"><small>${dateTxt(p.mois)}</small> <b>${NOMS_IA[p.ia] || esc(p.ia)}</b> · ${p.refus ? '✖ ' : ''}${esc(p.texte)}</div>`).join('') || '<small>Rien encore : l’île n’a pas encore noté ses choix.</small>'}</div>`;
}
const boutonPensees = (i) => `<button data-pensees="${i.id}" ${vuePensees.ile === i.id ? 'class="on"' : ''}>💭 Ce que pense l’île</button>`;
/** Les dirigeants de l'archipel (onglet Commerce) : dirigeant et style, agenda, 2 raisons d'humeur, alliances, ce que pense l'île. */
function dirigeants() {
  return `<h3>Les dirigeants de l’archipel</h3><small>Chaque île a son dirigeant, tiré au hasard en début de partie. Deux îles à plus de 60 de relations s’allient : 10 % de remise et refus commun des embargos.</small>
  ${m.iles.filter(i => i.ia).map(i => { const D = DIRIGEANTS[i.dirigeant?.cle], h = humeurDe(i), al = allies(i);
    return `<div class="carte" data-ile-dirigeant="${i.id}"><div class="ligne"><b>${esc(i.nom)}</b><span>${relationTxt(i)}${al.includes(j) ? ' <span class="bon">🤝 alliée</span>' : ''}</span></div>
    <small>${D ? `${dirIcone(i)} <b>${esc(D.nom)}</b> · ${esc(D.style)}` : 'Dirigeant inconnu'}${h.agenda ? `<br>🎯 ${esc(h.agenda)}` : ''}${h.raisons.map(r => `<br>• ${esc(r)}`).join('')}${al.filter(x => x !== j).length ? `<br>🤝 Alliée de ${al.filter(x => x !== j).map(x => esc(x.nom)).join(', ')}` : ''}</small>
    <div class="ligne"><span></span>${boutonPensees(i)}</div>${vuePensees.ile === i.id ? penseesHtml(i) : ''}</div>`; }).join('')}`;
}
function recherche() {
  const T = TECHS.find(x => x.id === j.recherche), dispo = S.techsDispo(j);
  const debloque = (id) => [...Object.entries(TYPES).filter(([, x]) => x.tech === id).map(([, x]) => x.nom), ...Object.keys(TYPES).flatMap(b => specialitesDe(b)).filter(s => s.tech === id).map(s => `${s.icone} ${s.nom}`)];
  return `<h3>Points de recherche : ${Math.floor(j.rp)} 🔬 <small>(+${fmt(j._t.recherche * (1 + (j.bonus?.recherche || 0)))} par mois)</small></h3>
  ${j._t.recherche ? '' : '<p class="mal">Aucun campus en service : bâtissez un campus et spécialisez-le pour chercher.</p>'}
  ${T ? `<div class="carte">En cours : <b>${T.nom}</b> — ${Math.floor(j.rp)} / ${T.cout}<br><progress value="${j.rp}" max="${T.cout}" style="width:100%"></progress></div>` : '<p class="doux">Choisissez une recherche : les points s’accumulent en attendant.</p>'}
  ${dispo.filter(x => !x.militaire).map(x => `<div class="carte"><div class="ligne"><b>${x.nom}</b><button data-tech="${x.id}" ${x.id === j.recherche ? 'disabled' : ''}>${x.id === j.recherche ? 'En cours' : 'Rechercher'} (${x.cout})</button></div><small>${x.desc}${debloque(x.id).length ? '<br>Débloque : ' + debloque(x.id).join(', ') : ''}</small></div>`).join('')}
  ${m.militaire ? arbreMilitaire() : ''}
  <h3>Découvertes</h3>${j.techs.length ? j.techs.map(id => `<div>✅ ${TECHS.find(x => x.id === id).nom}</div>`).join('') : '<small>Aucune.</small>'}
  ${TECHS.filter(x => !x.militaire && !j.techs.includes(x.id) && !dispo.includes(x)).map(x => `<div class="doux">🔒 ${x.nom} <small>(après ${(x.requiert || []).map(r => TECHS.find(y => y.id === r).nom).join(', ')})</small></div>`).join('')}`;
}
function archipel() {
  return `<h3>Classement</h3><table><tr><th>Île</th><th>Hab.</th><th>Trésor</th><th>☺</th>${m.militaire ? '<th title="Puissance militaire">⚔️</th>' : ''}<th>Rel.</th></tr>${S.classement(m).map((i, k) => `<tr${i === j ? ' style="color:var(--or)"' : ''}><td>${k + 1}. ${esc(i.nom)}</td><td>${fmt(i.pop)}</td><td>${fmt(i.tresor / 1000)} k€</td><td>${Math.round(i.bonheur)}</td>${m.militaire ? `<td>${fmt(i.armee.puissance)}</td>` : ''}<td>${i.ia ? relationTxt(i) : '—'}</td></tr>`).join('')}</table>
  <h3>Les îles rivales</h3>${m.iles.filter(i => i.ia).map(i => `<div class="carte"><div class="ligne"><b>${dirIcone(i)} ${esc(i.nom)}</b><span>${relationTxt(i)}${S.embargo(m, i.id, j.id) ? ' <span class="mal">⛔ embargo</span>' : ''}</span></div><small>${PROFILS[i.profil]?.nom} · ${i.quartiers.length} quartiers · ${fmt(i.touristes)} touristes · ${i.techs.length} découvertes · ${i.rivalite > 0.6 ? 'très rivale' : i.rivalite > 0.4 ? 'rivale' : 'conciliante'}<br>CO₂ ${(i.co2 || 0).toLocaleString('fr-FR')} kt/mois${i.malVue ? ' · <span class="mal">mal vue</span>' : ''} · égouts traités ${Math.round((i.traite ?? 1) * 100)} %${S.lignes(m, i.id).length ? ` · ⛴️ ${S.lignes(m, i.id).map(l => esc(m.iles[l[0] === i.id ? l[1] : l[0]].nom)).join(', ')}` : ''}</small>
  <div class="ligne"><span></span>${boutonPensees(i)}</div>${vuePensees.ile === i.id ? penseesHtml(i) : ''}</div>`).join('')}
  <small>Les relations montent avec les contrats, les ferries et le quartier diplomatique ; elles baissent si vous rompez, refusez souvent, polluez leurs côtes ou dominez l'archipel. Sous −50, une île peut décréter un embargo.</small>`;
}
function objectifs() { return `<h3>Objectifs</h3>${OBJECTIFS.map(o => `<div class="carte">${m.objectifs.includes(o.id) ? '✅' : '⬜'} ${o.nom}</div>`).join('')}${m.victoire ? '<p class="bon">🏆 Victoire ! Continuez à bâtir librement.</p>' : ''}${m.faillite ? '<p class="mal">💸 Faillite : partie perdue, vous jouez en bac à sable.</p>' : ''}`; }
function journal(titre = 'Journal') { return `<h3>${titre}</h3>${m.journal.map(x => `<div class="${esc(x.genre)}"><small>${MOIS[(x.mois - 1 + 12) % 12].slice(0, 4)}. ${2030 + Math.floor(Math.max(0, x.mois - 1) / 12)}</small> ${m.iles[x.ile] ? `<b>${esc(m.iles[x.ile].nom)}</b> · ` : ''}${esc(x.texte)}</div>`).join('') || '<small>Rien encore.</small>'}`; }
/** Le panneau du spectateur : la visite, le classement en direct (toucher une île y emmène la caméra), le journal de l'archipel. */
function spectateur() {
  return `<div class="ligne"><b>👀 Les IA jouent entre elles</b><button id="bVisite" ${visite ? 'disabled' : ''}>🎥 ${visite ? 'Visite en cours' : 'Reprendre la visite'}</button></div>
  <h3>Classement</h3><table${m.militaire ? ' style="font-size:12px"' : ''}><tr><th>Île</th><th>Hab.</th><th>Trésor</th><th title="Opinion">🗳️</th>${m.militaire ? '<th title="Puissance militaire (⚔️ rouge : en guerre)">Puiss.</th>' : ''}</tr>${S.classement(m).map((i, k) => `<tr${i.id === ileVue ? ' style="color:var(--or)"' : ''}><td><button data-aller="${i.id}" title="Aller voir ${esc(i.nom)}" style="padding:1px 6px">${k + 1}. ${esc(i.nom)}</button> ${dirIcone(i)}</td><td>${fmt(i.pop)}</td><td${m.militaire ? ' style="white-space:nowrap"' : ''}>${fmt(i.tresor / 1000)} k€</td><td>${Math.round(i.opinion)}</td>${m.militaire ? `<td class="${S.guerresDe(m, i.id).length ? 'mal' : ''}">${fmt(i.armee.puissance)}</td>` : ''}</tr>`).join('')}</table>
  ${m.militaire ? guerresArchipel() : ''}
  ${m.iles[ileVue] ? penseesHtml(m.iles[ileVue]) : ''}
  ${journal('Journal de l’archipel')}`; // ia (ce que pense l'île visitée ou touchée au classement)
}
function majOffre() { const o = S.offreEmprunt(m, j, form.montant, form.duree); $('#offre').innerHTML = offreTxt(o); $('#eEmprunter').disabled = !!o.raison; $('#eMontantV').textContent = fmt(form.montant) + ' €'; }
$('#contenu').oninput = (ev) => {
  const el = ev.target, id = el.id;
  if (id === 'taux' || el.dataset.budget) avantReglage ??= S.sauver(m);
  if (id === 'taux') { S.fixerImpots(j, el.value); el.previousElementSibling.textContent = `Impôts : ${j.taux} %`; majBarre(); return; }
  if (el.dataset.budget) { S.fixerBudget(j, el.dataset.budget, Number(el.value)); S.calculer(m, j); el.previousElementSibling.querySelector('b').textContent = Math.round(j.budget[el.dataset.budget] * 100) + ' %'; majBarre(); return; }
  if (id === 'eMontant') { form.montant = Number(el.value); majOffre(); return; }
  if (id === 'fQte') form.qte = Math.max(1, Number(el.value) || 1); if (id === 'fPrix') form.prix = Math.max(0.1, Number(el.value) || 0.1);
};
$('#contenu').onchange = (ev) => {
  const id = ev.target.id;
  if ((id === 'taux' || ev.target.dataset.budget) && avantReglage) { empiler(avantReglage); avantReglage = null; majBarre(); return; } // (le curseur lâché : annulable)
  if (id === 'eDuree') { form.duree = Number(ev.target.value); majOffre(); return; }
  if (id === 'pFiltre') { vuePensees.ia = ev.target.value; majCote(); return; } // ia
  if (id === 'fIle') form.ile = Number(ev.target.value); if (id === 'fSens') form.sens = ev.target.value; if (id === 'fMois') form.mois = Number(ev.target.value);
  if (id === 'fRes') { form.res = ev.target.value; form.prix = RES[form.res].prix; }
  if (['fIle', 'fSens', 'fRes', 'fMois', 'fQte', 'fPrix'].includes(id)) majCote();
};
$('#contenu').onclick = (ev) => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.dataset.aller) return allerA(Number(b.dataset.aller));
  if (b.dataset.pensees) { const id = Number(b.dataset.pensees); vuePensees.ile = vuePensees.ile === id ? null : id; vuePensees.ia = ''; return majCote(); } // ia
  if (b.id === 'bVisite') { visite = true; tVisite = 0; majCote(); return; }
  if (b.id === 'fProposer') { const de = form.sens === 'acheter' ? form.ile : j.id, vers = form.sens === 'acheter' ? j.id : form.ile; agir(() => { const r = S.proposer(m, { de, vers, res: form.res, qte: form.qte, prix: form.prix, mois: form.mois }); return r.ok ? '' : r.raison; }, 'Contrat accepté !'); }
  else if (b.id === 'fFerry') agir(() => S.ouvrirFerry(m, j, form.ile), 'Ligne de ferry ouverte');
  else if (b.dataset.fermerFerry) { if (confirm('Fermer cette ligne de ferry ? Rien n’est remboursé.')) agir(() => S.fermerFerry(m, j, Number(b.dataset.fermerFerry)), 'Ligne fermée'); }
  else if (b.id === 'eEmprunter') agir(() => S.emprunter(m, j, form.montant, form.duree), `Prêt accordé : ${fmt(form.montant)} €`);
  else if (b.dataset.rembourser) agir(() => S.rembourser(m, j, Number(b.dataset.rembourser)), 'Prêt remboursé');
  else if (b.dataset.accepter) { if (!agir(() => S.accepterProposition(m, Number(b.dataset.accepter)), 'Contrat signé')) majCote(); } // (refusée : la proposition est retirée)
  else if (b.dataset.refuser) { S.refuserProposition(m, Number(b.dataset.refuser)); majTout(); }
  else if (b.dataset.rompre) { if (confirm('Rompre ce contrat ? Vos relations avec cette île baisseront.')) agir(() => { S.annulerContrat(m, Number(b.dataset.rompre)); return ''; }); }
  else if (b.dataset.tech) agir(() => S.choisirRecherche(j, b.dataset.tech));
};

// ── La fiche de la case choisie (quartier, route ou terrain) ──
function ficheQuartier({ q, ile }) {
  const T = TYPES[q.type], v = S.valeurs(q, ile), moi = ile === j, serv = ile._t.serv.has(q.c), specs = specialitesDe(q.type);
  const ress = (obj, s = '') => Object.entries(obj).filter(([, x]) => x).map(([r, x]) => `${RES[r].icone} ${s}${fmt(x)}`).join(' ');
  let h = `<h2>${icone(q.type)} ${esc(T.nom)} <small>${esc(ile.nom)} · ${etatTxt(q)}${moi && !serv ? ' · <span class="mal">non desservi : reliez-le par une route</span>' : ''}${occupeTxt(q)}</small></h2>
  ${q.degats > 0 ? `<div class="carte ligne alerte"><span>⚠️ <b>Endommagé</b> : production réduite encore ${q.degats} mois</span>${moi ? `<button data-f="reparer" ${j.tresor < S.coutReparation(q) ? 'disabled' : ''}>🔧 Réparer (${fmt(S.coutReparation(q))} €)</button>` : ''}</div>` : ''}
  <div>${[v.logement && `🏠 ${fmt(v.logement)} logements`, v.emplois && `💼 ${fmt(v.emplois)} emplois`, v.hotel && `🛏️ ${fmt(v.hotel)} lits`, v.attrait && `📸 attrait ${fmt(v.attrait)}`, v.loisir && `🎉 loisir ${fmt(v.loisir)}`, v.recherche && `🔬 ${fmt(v.recherche)}/mois`, v.transport && `🚗 ${fmt(v.transport)}`].filter(Boolean).join(' · ')}</div>
  ${q._eq ? `<div>🎓 Éducation <b>${S.NIVEAUX_EDUC[S.niveauEducation(q)]}</b> <small>(à portée : école ${q._eq.ecole ? '✔' : '✘'} · campus ${q._eq.campus ? '✔' : '✘'} · hôpital ${q._eq.hopital ? '✔' : '✘'})</small>${S.raisonNiveau3(q) ? `<br><span class="mal">Niveau 3 bloqué : ${S.raisonNiveau3(q)}.</span>` : ''}</div>` : ''}
  ${q.type === 'agricole' ? ficheAgricole(q, ile, v) : ''}
  ${S.pointeBridee(q, ile) ? `<div class="mal">⚠️ Industrie de pointe à 50 % : manque de travailleurs qualifiés (${Math.round(100 * ile._qualifies)} % des logements en éducation supérieure, ${100 * S.EDUC.qualifies} % voulus).</div>` : ''}
  <div>${ress(v.prod) ? 'Produit ' + ress(v.prod, '+') : ''} ${ress(v.conso) ? ' · Consomme ' + ress(v.conso) : ''} ${ress(v.besoin) ? ' · A besoin de ' + ress(v.besoin) : ''} · Entretien ${fmt(v.entretien)} €/mois</div>
  <h3>Voisinage reçu · cadre <span class="${q.cadre >= 0 ? 'bon' : 'mal'}">${signe(q.cadre || 0)}</span></h3><div>${voisinsTxt(q.recu || {})}</div><div>${envTxt(S.environnementEn(m, q.c))}</div>
  ${Object.keys(v.voisinage).length ? `<div><small>Répand : ${Object.entries(v.voisinage).map(([g, [I, R]]) => `${VOISINAGE[g].icone} ${VOISINAGE[g].nom} ${Math.round(I * 10) / 10} (${R} case${R > 1 ? 's' : ''})`).join(', ')}</small></div>` : ''}`;
  if (specs.length) {
    h += `<h3>Spécialités</h3>`;
    const choix = moi ? S.choixSpecialites(m, j, q.c) : [];
    for (let k = 0; k < 2; k++) {
      const id = q.specs[k], s = id && specs.find(x => x.id === id);
      if (s) h += `<div class="slot"><div class="ligne"><b>${s.icone} ${esc(s.nom)}</b>${moi ? `<button data-f="retirer" data-id="${s.id}" title="Retirer (sans remboursement)">Retirer</button>` : ''}</div><small><span class="bon">+ ${esc(s.plus)}</span><br><span class="mal">− ${esc(s.moins)}</span></small></div>`;
      else if (S.slots(q) > k) h += `<div class="slot"><b>Emplacement libre</b>${moi ? choix.filter(c => !q.specs.includes(c.s.id)).map(({ s, raison }) => `<div class="choix"><span><b>${s.icone} ${esc(s.nom)}</b> · ${fmt(s.cout)} €${s.entretien ? ` · ${fmt(s.entretien)} €/mois` : ''}<br><small><span class="bon">+ ${esc(s.plus)}</span> <span class="mal">− ${esc(s.moins)}</span>${raison ? `<br><i>${esc(raison)}</i>` : ''}</small></span><button data-f="specialiser" data-id="${s.id}" ${raison ? 'disabled' : ''}>Choisir</button></div>`).join('') : ''}</div>`;
      else h += `<div class="slot doux">Emplacement ${k + 1} : ouvert au niveau ${k + 2}${T.croit ? ' (le quartier grandit quand la ville va bien)' : ''}</div>`;
    }
  }
  if (moi && q.etat !== 'ruine') h += ficheArret(q);
  if (moi && q.type === 'gare') h += ficheGare(q);
  if (q.type === 'militaire') h += ficheBase(q, ile);
  if (moi && q.type !== 'centre') {
    h += `<div class="ligne" style="margin-top:8px"><span></span><span>`;
    if (!T.croit && q.niveau < (T.niveaux?.length || 3)) h += `<button data-f="ameliorer" ${q.etat !== 'actif' || j.tresor < S.coutAmelioration(q) ? 'disabled' : ''}>⬆️ Améliorer (${fmt(S.coutAmelioration(q))} €)</button> `;
    if (q.etat === 'ruine') h += `<button data-f="reconstruire">🏗️ Reconstruire (${fmt(T.cout * 0.4)} €)</button> `;
    h += `<button data-f="demolir">🧨 Démolir</button></span></div>`;
  }
  return h;
}
/** Un quartier agricole : la récolte du mois, l'effet de la saison et de la météo, les engrais, la recherche qui manque pour grandir. */
function ficheAgricole(q, ile, v) {
  const f = S.recolte(ile._meteo, v.specs), ids = v.specs.map(s => s.id), sol = S.environnementEn(m, q.c).sol, bloque = S.raisonTech(q, ile);
  return `<div>🌾 Récolte du mois : <b>${fmt(v.prod.alimentation || 0)} 🥖</b>${v.prod.vin ? ` et ${fmt(v.prod.vin)} 🍷` : ''} · ${q.niveau >= 3 ? 'tours agricoles : à l’abri des saisons et de la météo' : `<span class="${f < 0.95 ? 'mal' : f > 1.05 ? 'bon' : ''}">saison et météo ×${f.toLocaleString('fr-FR')}</span>${ids.includes('irrigation') ? ' (irrigation et serres : pertes réduites)' : ''}`}</div>
  ${S.engrais(q, ids) ? `<div class="mal">🧪 Engrais : le sol de la case s’encrasse (${Math.round(sol * 100)} %) et les rejets gagnent le fleuve ; l’agriculture biologique les supprime.</div>` : ''}
  ${bloque ? `<div class="mal">Niveau ${q.niveau + 1} bloqué : ${bloque}.</div>` : ''}`;
}
/** Les transports en commun d'un quartier du joueur : l'arrêt posé (Retirer) ou les offres, et ce que la desserte lui apporte. */
function ficheArret(q) {
  const t = j._t, pres = (L) => L.some(l => l.cases.some(c => c === q.c || carte.cases[q.c].v.includes(c))), d = pres(t.tram) ? 'tram' : pres(t.bus) ? 'bus' : '';
  let h = `<h3>🚏 Transports en commun</h3>`;
  if (q.arret) h += `<div class="carte ligne"><span>${ARRETS[q.arret].icone} <b>${ARRETS[q.arret].nom}</b><br><small>entretien ${fmt(ARRETS[q.arret].entretien)} €/mois</small></span><button data-f="retirerArret" title="Retirer (sans remboursement)">Retirer</button></div>`;
  for (const [g, A] of Object.entries(ARRETS)) if (g !== q.arret && q.arret !== 'tram') {
    const raison = S.peutPoserArret(m, j, q.c, g);
    h += `<div class="choix"><span><b>${A.icone} ${A.nom}</b> · ${fmt(A.cout)} € · ${fmt(A.entretien)} €/mois${q.arret ? ' (remplace le bus)' : ''}<br><small><span class="bon">+ ${fmt(A.transport)} de capacité de transport par niveau et ${String(A.trafic).replace('.', ',')} camion de moins pour chaque quartier à 1 case de ${g === 'tram' ? 'la ligne de tram' : 'la ligne'}</span>${raison ? `<br><i>${esc(raison)}</i>` : ''}</small></span><button data-f="poserArret" data-id="${g}" ${raison ? 'disabled' : ''}>Poser</button></div>`;
  }
  return h + `<small>${d ? `<b class="bon">Desservi par une ligne de ${d}</b> : +${fmt(ARRETS[d].transport * q.niveau)} de capacité de transport, moins de trafic. ` : 'Aucune ligne ne passe ici. '}Les lignes se tracent toutes seules par les routes, de chaque arrêt aux plus proches : les bus passent par tous les arrêts, les trams d’une station de tram à l’autre (il en faut deux).</small>`;
}
/** Les lignes de train d'une gare du joueur : celles qui partent d'ici (Fermer), et l'offre vers chaque autre gare (tracé, coût). */
function ficheGare(q) {
  const gares = j.quartiers.filter(x => x.type === 'gare'), nom = (c) => `gare n° ${gares.findIndex(x => x.c === c) + 1}`, relie = (c) => j.trains.find(l => (l.a === q.c && l.b === c) || (l.b === q.c && l.a === c));
  let h = `<h3>🚆 Lignes de train <small>(${nom(q.c)})</small></h3>`;
  for (const g of gares) {
    if (g.c === q.c) continue;
    const l = relie(g.c), v = l ? l.cases : S.voieTrain(m, j, q.c, g.c), cout = v && S.coutTrain(m, v);
    h += l ? `<div class="carte ligne"><span>Vers la ${nom(g.c)}<br><small>${l.cases.length} cases · entretien ${fmt(S.entretienTrain(l))} €/mois</small></span><button data-f="fermerTrain" data-c="${g.c}">Fermer</button></div>`
      : `<div class="carte ligne"><span>Vers la ${nom(g.c)}<br><small>${v ? `${v.length} cases · ${fmt(cout)} €, puis ${fmt(v.length * S.TRAIN.entretienCase)} €/mois` : '<span class="mal">pas de passage (ni quartier ni mer sur la voie)</span>'}</small></span><button data-f="ouvrirTrain" data-c="${g.c}" ${!v || j.tresor < cout ? 'disabled' : ''}>🚆 Ouvrir</button></div>`;
  }
  if (gares.length < 2) h += '<p><small>Bâtissez une seconde gare sur votre île pour ouvrir une ligne.</small></p>';
  return h + '<small>La voie se trace toute seule : elle contourne les quartiers et peut longer les routes. Autour d’une gare desservie (2 cases) : l’industrie produit plus, le tourisme attire plus, les habitants vont plus vite au travail.</small>';
}
function ficheCase(c, o) {
  const C = carte.cases[c], ile = m.iles[C.ile], moi = ile === j, env = S.environnementEn(m, c), dp = S.coutDepollution(m, j, c);
  let h = `<h2>${o?.route ? '🛣️ Route' : C.sol ? '🟩 Terrain' : C.fleuve ? '🌊 Fleuve' : '⛰️ Relief'} <small>${esc(ile.nom)}${C.cote ? ' · sur la côte' : ''}${C.bordFleuve ? ' · au bord du fleuve' : ''}</small></h2>
  <div>${envTxt(env)}</div>${moi ? `<div>${voisinsTxt(S.voisinageEn(m, j, c))}</div>` : ''}`;
  if (env.sol > 0.3) h += `<p class="mal"><small>Sol trop pollué pour des logements, des écoles ou des hôpitaux.</small></p>`;
  if (moi && env.depollution) h += `<p>🚧 Dépollution en cours : encore ${env.depollution} mois.</p>`;
  else if (moi && dp.cout) h += `<div class="ligne"><small>${o ? 'Démolissez d’abord ce qui est bâti.' : 'Le terrain sera inconstructible pendant les travaux.'}</small><button data-f="depolluer" ${o || j.tresor < dp.cout ? 'disabled' : ''}>🧽 Dépolluer (${fmt(dp.cout)} €, ${dp.mois} mois)</button></div>`;
  if (moi && o?.route) h += `<div class="ligne" style="margin-top:8px"><span></span><button data-f="demolir">🧨 Démolir la route</button></div>`;
  return h;
}
function majFiche() {
  const f = $('#fiche'), o = sel != null && m && S.quartierEn(m, sel);
  if (sel == null || !m) { f.classList.remove('on'); disposer(); return; }
  f.innerHTML = `<button class="fermer" data-f="fermer" aria-label="Fermer">✖</button>` + (o?.q ? ficheQuartier(o) : o?.defense ? ficheDefense(o) : ficheCase(sel, o)); f.classList.add('on'); disposer();
}
$('#fiche').onclick = (ev) => {
  const b = ev.target.closest('button'); if (!b) return; const a = b.dataset.f;
  if (a === 'fermer') { sel = null; majFiche(); }
  else if (a === 'ameliorer') agir(depense(() => S.ameliorer(m, j, sel), `${TYPES[j.quartiers.find(q => q.c === sel)?.type]?.nom} : amélioration lancée`), 'Amélioration lancée');
  else if (a === 'reconstruire') agir(() => S.reconstruire(m, j, sel), 'Reconstruction lancée');
  else if (a === 'reparer') agir(() => S.reparer(m, j, sel), 'Quartier réparé');
  else if (a === 'depolluer') agir(() => S.depolluer(m, j, sel), 'Dépollution lancée');
  else if (a === 'specialiser') agir(() => S.specialiser(m, j, sel, b.dataset.id), 'Spécialité en travaux');
  else if (a === 'retirer') agir(() => S.despecialiser(m, j, sel, b.dataset.id));
  else if (a === 'poserArret') agir(() => S.poserArret(m, j, sel, b.dataset.id), `${ARRETS[b.dataset.id].nom} : le réseau se redessine`);
  else if (a === 'retirerArret') agir(() => S.retirerArret(m, j, sel));
  else if (a === 'ouvrirTrain') agir(() => S.ouvrirTrain(m, j, sel, Number(b.dataset.c)), 'Ligne de train ouverte');
  else if (a === 'fermerTrain' && confirm('Fermer la ligne ? La voie n’est pas remboursée.')) agir(() => S.fermerTrain(m, j, sel, Number(b.dataset.c)));
  else if (a === 'ameliorerDefense') agir(() => S.ameliorerDefense(m, j, sel), 'Défense améliorée');
  else if (a === 'armee') { onglet = 'armee'; basculer('sans-cote', false); majCote(); }
  else if (a === 'demolir' && confirm('Démolir ? Rien n’est remboursé (Ctrl+Z pour annuler).')) agir(() => S.demolir(m, j, sel));
};

// ── La carte du voisinage (et de l'environnement) ────────────
const CALQUES = { '': '🗺️ Calques', cadre: '🏠 Cadre de vie', ...Object.fromEntries(Object.entries(VOISINAGE).map(([k, g]) => [k, `${g.icone} ${g.nom}`])), education: '🎓 Éducation (écoles, campus)', defenses: '🛡️ Défenses (portée)', sante: '⚕️ Santé (hôpitaux)', fertile: '🌾 Fertilité (quartiers agricoles)', opinion: '🗳️ Opinion des quartiers', eau: '💧 Eau polluée', sol: '🟫 Sol pollué' };
$('#sCalque').innerHTML = Object.entries(CALQUES).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
function dessinerCalque() {
  if (calque) { e.scene.remove(calque); calque.dispose?.(); }
  const cases = carte.iles[j.id].cases, mal = modeCalque === 'eau' || modeCalque === 'sol' || VOISINAGE[modeCalque]?.mal;
  calque = new THREE.InstancedMesh(hexGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false }), cases.length);
  const M4 = new THREE.Matrix4(), col = new THREE.Color();
  cases.forEach((c, k) => {
    const cell = grid.cells[c];
    M4.makeTranslation(cell.x, Math.max(cell.h, 0) + 0.05, cell.z); calque.setMatrixAt(k, M4);
    if (modeCalque === 'education' || modeCalque === 'sante') { const q = S.equipementsEn(m, j, c), x = modeCalque === 'sante' ? +q.hopital : q.ecole ? (q.campus ? 1 : 0.5) : q.campus ? 0.15 : 0; col.setRGB(1 - x, 1, 1 - x * 0.6); } // (portée des écoles, campus et hôpitaux)
    else if (modeCalque === 'fertile') { const x = carte.cases[c].fertile ? (S.quartierEn(m, c) ? 0.4 : 1) : 0; col.setRGB(1 - x * 0.7, 1, 1 - x); } // (terre fertile : vert vif si libre)
    else if (modeCalque === 'opinion') { const q = S.quartierEn(m, c)?.q, o = j._t.actifs.includes(q) ? q._opinion : null, x = o == null ? 0 : Math.max(-1, Math.min(1, (o - 50) / 30)); col.setRGB(x < 0 ? 1 : 1 - x, x < 0 ? 1 + x : 1, x < 0 ? 1 + x : 1 - x * 0.5); } // (rouge : mécontent, vert : content ; politique)
    else if (modeCalque === 'defenses') { const p = S.porteeDefense(j), x = Math.min(1, (j.armee?.defenses || []).filter(d => S.dist(carte.cases[d.c], carte.cases[c]) <= p).length / 3); col.setRGB(1 - x, 1 - x * 0.4, 1); } // (militaire : couvert par 1, 2, 3 défenses)
    else if (modeCalque === 'cadre') { const x = Math.max(-1, Math.min(1, S.cadreEn(m, j, c, 'residentiel') / 10)); col.setRGB(x < 0 ? 1 : 1 - x, x < 0 ? 1 + x : 1, x < 0 ? 1 + x : 1 - x * 0.5); }
    else {
      const env = (modeCalque === 'eau' || modeCalque === 'sol') && S.environnementEn(m, c);
      const x = env ? Math.min(1, modeCalque === 'eau' ? env.eau / 6 : env.sol) : Math.min(1, (S.voisinageEn(m, j, c)[modeCalque] || 0) / 4);
      col.setRGB(...(mal ? [1, 1 - x * 0.8, 1 - x] : [1 - x, 1, 1 - x * 0.6]));
    }
    calque.setColorAt(k, carte.cases[c].sol || modeCalque === 'eau' ? col : col.setRGB(0.4, 0.4, 0.45));
  });
  calque.renderOrder = 15; e.scene.add(calque);
}
/** Montre le calque mode ('' : aucun) ; sans argument, le suivant. */
function basculerCalque(mode) {
  const l = Object.keys(CALQUES).filter(k => k !== 'defenses' || m?.militaire); modeCalque = mode ?? l[(l.indexOf(modeCalque) + 1) % l.length]; $('#sCalque').value = modeCalque;
  if (!modeCalque) { if (calque) { e.scene.remove(calque); calque = null; } }
  else dessinerCalque();
  $('#sCalque').classList.toggle('on', !!calque);
  if (m?.militaire) e.militaire?.portees?.(modeCalque === 'defenses' || outil.mode === 'defense');
}
$('#sCalque').onchange = (ev) => { basculerCalque(ev.target.value); ev.target.blur(); };

// ── Les premiers pas et les manques (onglet Besoins, « Ce qui manque ») ─
function aFaire() {
  const t = j._t, r = j.ratio, a = (...types) => j.quartiers.some(q => types.includes(q.type)), solde = Object.values(j.finances).reduce((s, x) => s + (x || 0), 0);
  const alerte = m.alertes.find(x => x.iles.includes(j.id)), E = S.environnement(m);
  return [
    ['energie', !a('energie'), 'Commencez par l’électricité : choisissez « Zone énergétique » dans la palette, puis une case tout près du centre-ville.'],
    ['eau', !a('aqueduc', 'dessalement'), 'Il faut de l’eau : un « Château d’eau et réseau », ou une usine de dessalement sur la côte.'],
    ['dechets', !a('dechets'), 'Les déchets s’entassent : un « Pôle déchets », un peu à l’écart des futurs logements (odeurs, camions).'],
    ['logements', !a('residentiel'), 'Des habitants : posez des quartiers résidentiels, loin des usines et des déchets.'],
    ['emplois', !a('commerce', 'industrie'), 'Des emplois : une zone commerciale (propre) ou industrielle (plus d’emplois, mais polluante).'],
    ['route', j.quartiers.some(q => !t.serv.has(q.c)), 'Un quartier n’est pas relié au centre-ville : prenez l’outil Route (R) et touchez les cases qui les séparent.'],
    ['alerte', !!alerte, alerte && `${ALERTE(alerte)[0]} dans ${alerte.mois - m.mois} mois : ${ALERTE(alerte)[1].replace(/^./, x => x.toLowerCase())}. Les dégâts se réparent depuis la fiche du quartier.`],
    ['elec', r.elec < 1, 'Pénurie d’électricité : améliorez et spécialisez la zone énergétique, ou achetez du courant (onglet Commerce).'],
    ['eauP', r.eau < 1, 'Pénurie d’eau : un second château d’eau, du dessalement, ou un contrat avec une île voisine.'],
    ['dechetsP', r.dechets < 1, 'Les déchets débordent : un pôle déchets de plus, ou achetez du traitement à une autre île.'],
    ['deficit', solde < 0 && j.tresor < 15000, 'Vous perdez de l’argent chaque mois : relevez un peu les impôts, baissez des budgets (onglet Budget), ou empruntez pour passer le cap.'],
    ['chomage', t.chomage > 0.12, `Chômage à ${Math.round(t.chomage * 100)} % : des zones commerciales ou industrielles créeront des emplois.`],
    ['egouts', j.pop > 2000 && (j.traite ?? 1) < 0.8, `Seuls ${Math.round((j.traite ?? 1) * 100)} % des égouts sont traités : une station d’épuration protège les fleuves, les plages et la santé.`],
    ['sol', Object.keys(E.sol).some(c => carte.cases[c].ile === j.id && E.sol[c] > 0.3 && !E.depol[c]), 'Un terrain pollué interdit logements, écoles et hôpitaux : inspectez-le (calque « Sol pollué ») puis « Dépolluer ».'],
    ['malades', j.pop > 1000 && (j.malades || 0) > j.pop * 0.02, `${fmt(j.malades || 0)} malades : un centre hospitalier, de la nature près des logements, moins de fumées.`],
    ['niveau3', !!(t.educ.sansEcole || t.educ.sansGrand), `${t.educ.sansEcole + t.educ.sansGrand} quartier(s) résidentiel(s) bloqué(s) au niveau 2 : il leur faut une école (spécialité d’un quartier résidentiel, elle sert ses voisins) et un campus ou un centre hospitalier à 3 cases (calque « Éducation »).`],
    ['alimentation', j.pop > 3000 && r.alimentation < 1 && !a('agricole'), 'L’alimentation manque : un quartier agricole sur terre fertile (calque « Fertilité ») en donne beaucoup, surtout l’été et l’automne.'],
    ['engrais', j.quartiers.some(q => S.engrais(q, q.specs.slice(0, S.slots(q)))), 'Les engrais de vos quartiers agricoles au niveau 2 encrassent leur sol et le fleuve : l’amélioration « Agriculture biologique » les supprime.'],
    ['malVue', !!j.malVue, 'Vos émissions de CO₂ indignent l’archipel : énergies propres, pôle de transports, moins d’industrie lourde.'],
    ['bonheur', j.bonheur < 45, 'Les habitants sont mécontents : parcs et loisirs, impôts plus doux, moins de nuisances près des logements.'],
    ['trafic', t.congestion > 1, 'Les routes saturent : un pôle de transports, un port, des routes, ou des arrêts de bus et de tram (fiche d’un quartier).'],
  ];
}
// ── Le conseiller (graphismes/ville/ia/conseiller.js) ─────── // ia
// Le cerveau des IA tourne sur votre île sans agir : les 3 meilleures actions, leur raison, les dépenses risquées, dans le style choisi.
// « Compris » cache ces conseils jusqu'à ce qu'ils changent ; coupé et style : mémorisés (localStorage).
let conseiller = localStorage.getItem(CLE_CONSEIL) !== 'non', compris = '', style = DIRIGEANTS[localStorage.getItem(CLE_STYLE)] ? localStorage.getItem(CLE_STYLE) : 'batisseuse';
function majConseil() {
  const l = conseiller ? Cons.conseils?.(m, j, style) || [] : [], cle = l.map(c => c.texte).join('|'), el = $('#conseil');
  el.classList.toggle('on', !!l.length && cle !== compris); el.dataset.id = cle;
  $('#conseilTxt').innerHTML = l.map(c => `<li><b>${esc(c.texte)}</b><br><small>${esc(c.raison)}</small>${c.risque ? `<br><small class="mal">⚠️ ${esc(c.risque)}</small>` : ''}</li>`).join('');
}
$('#conseil').onclick = (ev) => {
  const a = ev.target.closest('button')?.dataset.c; if (!a) return;
  if (a === 'compris') compris = $('#conseil').dataset.id;
  else { conseiller = false; localStorage.setItem(CLE_CONSEIL, 'non'); $('#mConseiller').checked = false; message('Conseiller coupé (il se rallume dans le menu)'); }
  majConseil();
};
$('#mConseiller').checked = conseiller;
$('#mConseiller').onchange = (ev) => { conseiller = ev.target.checked; localStorage.setItem(CLE_CONSEIL, conseiller ? 'oui' : 'non'); compris = ''; if (m) majConseil(); };
for (const el of [$('#conseilStyle'), $('#mStyle')]) {
  el.innerHTML = CLES.map(k => `<option value="${k}" title="${esc(DIRIGEANTS[k].style)}">${DIR_ICONE[k]} ${DIRIGEANTS[k].nom.replace(/^(Le|La) /, '')}</option>`).join(''); el.value = style;
  el.onchange = (ev) => { style = ev.target.value; localStorage.setItem(CLE_STYLE, style); $('#conseilStyle').value = $('#mStyle').value = style; compris = ''; if (m && j) majConseil(); };
}

// ── Tout rafraîchir ──────────────────────────────────────────
// ── Le tutoriel (tuto.js) ────────────────────────────────────
const tuto = new Tuto({ get m() { return m; }, get j() { return j; }, get outil() { return outil; }, get onglet() { return onglet; }, get vitesse() { return vitesse; }, rig: e.rig,
  pause: () => { vitesse = 0; majVitesse(); }, montrerPalette: () => basculer('sans-palette', false), montrerCote: () => basculer('sans-cote', false),
  fin: () => { try { localStorage.setItem(CLE_TUTO, 'fait'); } catch { /* stockage indisponible */ } compris = ''; majConseil(); } });
function majTout() { majBarre(); majCoteHorsSaisie(); majNoms(); if (!j) return; majPalette(); majFiche(); majConseil(); } // (le spectateur : ni palette, ni fiche, ni conseiller)

// ── La mise en page : barre qui passe à la ligne, panneaux repliables ─
function disposer() {
  const r = document.documentElement.style, b = document.body.classList;
  r.setProperty('--haut', $('#barre').offsetHeight + 16 + 'px');
  r.setProperty('--sr', (b.contains('sans-cote') ? 0 : $('#cote').offsetWidth + 16) + 'px'); // (la bulle de caméra reste à gauche du panneau)
  r.setProperty('--sl', (b.contains('sans-palette') ? 8 : $('#palette').offsetWidth + 16) + 'px');
  for (const [id, c, ouvert, ferme, nom] of [['#tPalette', 'sans-palette', '‹', '›', 'la palette'], ['#tCote', 'sans-cote', '›', '‹', 'le panneau']]) {
    const t = $(id), replie = b.contains(c); t.textContent = replie ? ferme : ouvert; t.title = (replie ? 'Déplier ' : 'Replier ') + nom; t.setAttribute('aria-label', t.title);
  }
  const f = $('#fiche'), fb = f.getBoundingClientRect(); // (une fiche ouverte sous la bulle de caméra la fait monter au-dessus)
  r.setProperty('--sb', (f.classList.contains('on') && fb.right > innerWidth - $('#cote').offsetWidth - 120 ? Math.max(0, innerHeight - fb.top - 142) : 0) + 'px');
}
/** Replie ou déplie un panneau ; sur écran étroit, en ouvrir un replie l'autre. */
function basculer(c, replier) {
  const b = document.body.classList; b.toggle(c, replier);
  if (innerWidth < 900 && !b.contains(c)) b.add(c === 'sans-cote' ? 'sans-palette' : 'sans-cote');
  disposer();
}
if (innerWidth < 900) document.body.classList.add('sans-cote');
$('#bPalette').onclick = $('#tPalette').onclick = () => basculer('sans-palette'); $('#bCote').onclick = $('#tCote').onclick = () => basculer('sans-cote');
new ResizeObserver(disposer).observe($('#barre')); addEventListener('resize', disposer); disposer();

// ── Clavier, menu, écrans ────────────────────────────────────
addEventListener('keydown', (ev) => {
  if (!m || ev.target.matches('input, select') || $('.ecran.on')) return; // (rien derrière le menu, l'écran de fin ou le test des performances)
  const k = ev.key.toLowerCase();
  if ((ev.ctrlKey || ev.metaKey) && (k === 'z' || k === 'y')) { ev.preventDefault(); if (k === 'y' || ev.shiftKey) refaire(); else annuler(); return; }
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (!j) { if (/^(arrow|[zqsdwae+=-]$)/.test(k)) libre(); if (!/^[ 123]$/.test(ev.key)) return; } // (spectateur : la caméra et les vitesses seulement)
  if (ev.key === ' ') { ev.preventDefault(); vitesse = vitesse ? 0 : 1; majVitesse(); }
  else if (ev.key === '1' || ev.key === '2' || ev.key === '3') { vitesse = Number(ev.key); majVitesse(); }
  else if (ev.key === 'Escape') { choisirOutil('inspecter'); sel = null; majFiche(); }
  else if (k === 'v') basculerCalque();
  else if (k === 'r') choisirOutil('route');
  else if (k === 'i') choisirOutil('inspecter');
});
$('#bAnnuler').onclick = annuler; $('#bRefaire').onclick = refaire;
$('#bMenu').onclick = () => { $('#menu').classList.add('on'); vitesse = 0; majVitesse(); majSauvegardes(); $('#mInfo').innerHTML = `${j ? esc(j.nom) : '👀 Les IA jouent'} · difficulté ${S.DIFFICULTES[m.difficulte]?.nom} · catastrophes ${S.CATASTROPHES[m.catastrophes]?.nom.toLowerCase()}${m.militaire ? ' · ⚔️ mode militaire' : ''} · graine <b>${esc(m.graine ?? '—')}</b> <small>(à reprendre à l’accueil pour rejouer la même partie)</small>`; };
$('#mReprendre').onclick = () => $('#menu').classList.remove('on');
const nouvelle = () => { if (confirm('Abandonner la partie en cours ? (Les emplacements de sauvegarde sont gardés.)')) { if (j) localStorage.removeItem(CLE); /* (le spectateur laisse la sauvegarde de la partie normale) */ m = null; removeEventListener('beforeunload', sauvegarder); location.reload(); } };
$('#mNouvelle').onclick = nouvelle; $('#fRecommencer').onclick = nouvelle;
$('#fContinuer').onclick = () => { $('#fin').classList.remove('on'); vitesse = 1; majVitesse(); };
$('#fCharger').onclick = () => { $('#fin').classList.remove('on'); $('#bMenu').onclick(); }; // (le menu et ses sauvegardes)

// ── Graphismes ───────────────────────────────────────────────
// Un préréglage et des surcharges ; les options de EN_DIRECT changent tout de suite (setReglages), les autres au prochain chargement.
const PRESETS = ['basse', 'moyenne', 'haute', 'ultra', 'ultra2k'], OUI_NON = [[false, 'Non'], [true, 'Oui']], NIV = (a, b, c) => [[0, a], [1, b], [2, c]];
const OPTIONS = [ // clé, nom, explication, coût, choix [valeur, texte]
  ['dpr', 'Résolution du rendu', 'Pixels calculés par pixel de l’écran (jamais plus que l’écran n’en a).', 'élevé', [[0.85, '×0,85'], [1.15, '×1,15'], [1.5, '×1,5'], [2, '×2']]],
  ['ssaa', 'Suréchantillonnage', 'Calcule l’image plus grande puis la réduit : des bords très lisses.', 'élevé', [[1, 'Non'], [1.5, '×1,5'], [2, '×2']]],
  ['msaa', 'Anticrénelage', 'Lisse le bord des objets.', 'moyen', [[0, 'Non'], [2, '×2'], [4, '×4']]],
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
function majGraphismes() {
  const v = voulu(), btn = (k, x, t) => `<button data-k="${k}" data-v='${JSON.stringify(x)}' class="${v[k] === x ? 'on' : ''}">${t}</button>`;
  $('#gPresets').innerHTML = PRESETS.map(id => `<button data-preset="${id}" class="${G.preset === id && !perso() ? 'on' : ''}">${QUALITY[id].name}</button>`).join('') + `<button disabled class="${perso() ? 'on' : ''}">Personnalisé</button>`;
  $('#gOptions').innerHTML = OPTIONS.map(([k, nom, expl, cout, choix]) => `<div class="opt"><div><b>${nom}</b> <span class="cout ${cout}">${cout === 'économise' ? 'économise' : 'coût ' + cout}</span>${EN_DIRECT.includes(k) ? '' : ' <small class="doux">↻ au prochain chargement</small>'}<br><small>${expl}</small></div><div class="seg">${choix.map(([x, t]) => btn(k, x, t)).join('')}</div></div>`).join('');
  const attente = Object.keys(v).filter(k => k !== 'name' && v[k] !== e.q[k]);
  $('#gRecharger').hidden = !attente.length;
  $('#gCompteur').checked = !!G.compteur; $('#pFps').hidden = !G.compteur;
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
$('#mGraphismes').onclick = $('#aGraphismes').onclick = () => { majGraphismes(); $('#graphismes').classList.add('on'); };
$('#gFermer').onclick = () => $('#graphismes').classList.remove('on');
$('#gRechargerMaintenant').onclick = () => location.reload(); // (la partie en cours est sauvegardée à la fermeture de la page)
$('#gBanc').onclick = () => { sessionStorage.setItem(CLE_BANC, 'menu'); location.reload(); };
majGraphismes();
let fpsVu = 0;
e.on('frame', (dt) => { if (G.compteur && (fpsVu += dt) > 0.5) { fpsVu = 0; $('#pFps').textContent = `🎞️ ${Math.round(e.fps)} i/s`; } });

// ── Le test des performances ─────────────────────────────────
// Une seule page, sans rechargement entre les mesures : l'archipel, avec une grande ville dense sur la plus grande île, l'eau, le ciel
// nuageux et la caméra qui tourne et zoome, est chargé avec le contenu de Haute (textures, détails, eau, ciel : ce qui ne change qu'au
// chargement) ; chaque préréglage, de Basse à Ultra 2K, y règle ses options en direct (setReglages) pendant 3 s : 0,6 s de mise en route,
// 1 s à mesurer le coût d'une image (systèmes, rendu puis gl.finish : le travail de la carte graphique compris, sans la limite de l'écran
// à 60 Hz ; la médiane), puis 1,4 s à compter les images vraiment affichées (sans gl.finish, qui empêche le processeur et la carte de
// travailler en même temps). Les images/s retenues : les affichées, bornées par le coût (ce qui reste de marge au-dessus de l'écran).
// Basse et Moyenne sont mesurées avec plus de contenu qu'elles n'en auront : jugées avec prudence. Retenu : le plus beau préréglage qui
// tient 60 i/s (55 mesurées : le rythme de l'écran n'est pas pile), sinon 30 (28), sinon Basse. Garde-fous : chaque palier dure un temps
// fixe (l'horloge, pas un nombre d'images), arrêt dès qu'un palier ne tient pas 30 i/s, 25 s au plus, et « Passer » à tout moment.
// shortcut: Ultra et Ultra 2K ont plus de contenu que Haute (textures 2K, détails, eau et ciel riches) : leur coût est estimé à +30 % ; le mesurer quand ce contenu sera fini.
const CONTENU_EN_PLUS = { ultra: 1.3, ultra2k: 1.3 };
const choixBanc = (ips) => [55, 28].map(f => PRESETS.filter(id => ips[id] >= f).pop()).find(Boolean) || 'basse';
async function testerPerformances() {
  if (banc === 'premier') enregistrerGraphismes(); // (Haute en attendant : un test interrompu ne revient pas à chaque lancement)
  $('#banc').classList.add('on');
  $('#bPasser').onclick = () => location.reload(); // premier lancement : Haute, déjà enregistré ; depuis le menu : les réglages restent
  // la ville : des quartiers au niveau 3 sur toutes les cases constructibles à 7 cases du centre de la plus grande île, une route sur cinq
  const k = carte.iles.reduce((b, v, i) => (v.cases.length > carte.iles[b].cases.length ? i : b), 0), C = carte.cases;
  m = S.creerMonde(carte, k, 1); m.banc = true; m.meteo = 'nuageux'; j = m.iles[k]; vitesse = 0; acc = DUREE_MOIS * 16 / 24;
  const centre = C[j.quartiers[0].c], TY = ['residentiel', 'commerce', 'residentiel', 'industrie', 'residentiel', 'commerce', 'campus', 'tourisme', 'hopital', 'parc'];
  carte.iles[k].cases.map(c => C[c]).filter(c => c.sol && c.i !== centre.i && S.dist(c, centre) <= 7).forEach((c, n) => {
    if (n % 5 === 4) j.routes.push(c.i); else j.quartiers.push({ type: TY[n % TY.length], c: c.i, niveau: 3, etat: 'actif', specs: [], bon: 0, malus: 0 });
  });
  m._occ = null; S.calculer(m, j); synchroniser();
  const cell = grid.cells[centre.i]; e.rig.focus(cell.x, cell.z, 36);
  const gl = e.renderer.getContext(), ips = {}, attendre = (ms) => new Promise(f => setTimeout(f, ms)), debut = performance.now();
  let t0 = 0, couts = null, t = 0, images = 0;
  e.systems.unshift({ update() { t0 = performance.now(); } });
  e.on('frame', (dt) => {
    t += dt; e.rig.goalYaw += dt * 0.3; e.rig.goalDist = 34 + 16 * Math.sin(t * 0.7); // (la caméra tourne et zoome : tout le décor défile)
    images++; if (couts) { gl.finish(); couts.push(performance.now() - t0); }
  });
  const ligne = (id, fini) => `<tr><td>${QUALITY[id].name}</td><td>${id in ips ? `≈ ${Math.round(ips[id])} i/s` : fini ? '— <small>(non mesuré)</small>' : '…'}</td><td>${!(id in ips) ? '' : ips[id] >= 55 ? '<span class="bon">60 ✓</span>' : ips[id] >= 28 ? '30 ✓' : '<span class="mal">✗</span>'}</td></tr>`;
  const afficher = (id) => { $('#bancTable').innerHTML = PRESETS.map(x => ligne(x, !id)).join(''); $('#bancEtat').textContent = id ? `Mesure : ${QUALITY[id].name}…` : ''; };
  for (const [n, id] of PRESETS.entries()) {
    if (performance.now() - debut > 25000) break;
    afficher(id); $('#bancBarre').value = n / PRESETS.length;
    e.setReglages({ ...QUALITY[id], fpsMax: 0 });
    await attendre(600); couts = []; await attendre(1000);
    const c = couts.sort((a, b) => a - b)[couts.length >> 1] ?? 1e9; couts = null; // (aucune image en 1 s : bien trop lent)
    const n0 = images, d0 = performance.now(); await attendre(1400);
    ips[id] = Math.min((images - n0) * 1000 / (performance.now() - d0), 1000 / (c * (CONTENU_EN_PLUS[id] || 1)));
    if (ips[id] < 28) break;
  }
  const choix = choixBanc(ips); m = null; // (la ville du test n'est pas une partie : rien à sauvegarder)
  afficher(); $('#bancBarre').value = 1; $('#bPasser').hidden = true; $('#bancFin').hidden = false;
  $('#bancChoix').innerHTML = `Recommandé pour cet appareil : <b>${QUALITY[choix].name}</b>` + (ips[choix] >= 55 ? ' (60 images/s)' : ips[choix] >= 28 ? ' (30 images/s)' : '') + (banc === 'menu' ? `. Vos réglages : ${esc(nomGraphismes())}.` : '. Enregistré : modifiable dans Menu → Graphismes.');
  const appliquer = () => { G = { ...G, preset: choix, reglages: 'fpsMax' in G.reglages ? { fpsMax: G.reglages.fpsMax } : {} }; enregistrerGraphismes(); };
  if (banc === 'premier') { appliquer(); $('#bGarder').hidden = true; $('#bAppliquer').textContent = 'Continuer'; }
  $('#bAppliquer').onclick = () => { appliquer(); location.reload(); };
  $('#bGarder').onclick = () => location.reload();
  window.banc = { choix, ips };
}

// ── Le panneau Politique : lois, opinion, élections (graphismes/ville/politique.js) ─
const pctOp = (x) => `${Math.round(x * 100)} %`, ptsOp = (x) => `<b class="${x > 0.5 ? 'bon' : x < -0.5 ? 'mal' : ''}">${x > 0 ? '+' : ''}${x.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}</b>`;
const genresTxt = (avis, signe) => Object.entries(avis).filter(([, x]) => x * signe > 0).map(([g, x]) => `${P.GENRES[g]} ${x > 0 ? '+' : ''}${x}`).join(', ') || 'personne';
function politique() {
  const O = j._opinion, f = O.f, c = O.causes, bloque = j.mandat.bloque, n = P.avantElection(m.mois), M = f.manques;
  const manque = [['⚡ électricité', M.elec], ['💧 eau', M.eau], ['🏥 soins', M.soins], ['🎓 écoles', M.ecoles], ['🚗 bouchons', f.bouchons]].filter(([, x]) => x > 0.02).map(([nom, x]) => `${nom} ${pctOp(x)}`).join(', ');
  const EVTS = { greve: '✊ grève', manif: '📢 manifestation', scandale: '📰 scandale', fete: '🎉 fête', match: '⚽ match', guerre: '⚔️ guerre', opposition: '📣 l’opposition dénonce la guerre', victoire: '🎖️ victoire', defaite: '💔 défaite' };
  const loi = (id, L) => { const vote = j.lois.includes(id), pop = P.popularite(id, O.poids);
    return `<div class="carte loi${vote ? ' vote' : ''}"><div class="ligne"><b>${L.icone} ${esc(L.nom)}</b><span>${fmt(P.coutLoi(id, j.pop))} €/mois</span></div>
    <small>${esc(L.desc)}<br>👍 ${genresTxt(L.avis, 1)} · 👎 ${genresTxt(L.avis, -1)} · chez vous ${ptsOp(pop)}</small>
    <div class="ligne"><span>${vote ? '<b class="bon">✔ En vigueur</b>' : ''}</span>${vote ? `<button data-abroger="${id}">Abroger</button>` : `<button data-voter="${id}" ${bloque ? 'disabled title="Mandat bloqué jusqu’aux prochaines élections"' : ''}>🗳️ Voter</button>`}</div></div>`; };
  return `<h3>Opinion de l'île : ${Math.round(j.opinion)} %</h3>
  <div class="jaugeOp" role="meter" aria-valuenow="${Math.round(j.opinion)}" aria-valuemin="0" aria-valuemax="100" aria-label="Opinion"><b style="width:${j.opinion}%;background:${j.opinion >= P.MANDAT.majorite ? 'var(--vert)' : 'var(--rouge)'}"></b><i style="left:${P.MANDAT.majorite}%"></i></div>
  <small>Ce mois-ci, les habitants penchent vers <b>${Math.round(O.cible)} %</b> : l’opinion s’en rapproche d’un quart chaque mois. Calque « 🗳️ Opinion des quartiers » : quartier par quartier.</small>
  <table class="causes">
  <tr><td>💼 Services et emplois</td><td>${ptsOp(c.services)}</td></tr><tr><td colspan="2"><small>chômage ${pctOp(f.chomage)}${manque ? ` · manque : ${manque}` : ' · rien ne manque'}</small></td></tr>
  <tr><td>🧾 Impôts et lois</td><td>${ptsOp(c.lois)}</td></tr><tr><td colspan="2"><small>impôts à ${j.taux} % (jugé normal : 9 %) · ${j.lois.length ? j.lois.map(id => P.LOIS[id].icone).join(' ') + ' en vigueur' : 'aucune loi'}</small></td></tr>
  <tr><td>🌳 Cadre de vie</td><td>${ptsOp(c.cadre)}</td></tr><tr><td colspan="2"><small>pollution et nature du voisinage, loisirs ${pctOp(f.loisirs)}${f.sinistres ? `, ${pctOp(f.sinistres)} des quartiers sinistrés` : ''}, vue sur la mer</small></td></tr>
  <tr><td>🎉 Événements</td><td>${ptsOp(c.evenements)}</td></tr><tr><td colspan="2"><small>${Object.keys(f.evts).filter(k => EVTS[k]).map(k => EVTS[k]).join(', ') || 'rien en ce moment'}</small></td></tr></table>
  <h3>Élections</h3>
  <div class="carte${bloque ? ' alerte' : ''}">🗳️ Prochaine élection dans <b>${n} mois</b> (${dateTxt(m.mois + n)}) : il faut ${P.MANDAT.majorite} % des voix.
  ${j.mandat.score != null ? `<br>Dernière élection (${dateTxt(j.mandat.mois)}) : <b class="${bloque ? 'mal' : 'bon'}">${j.mandat.score} %</b>, ${bloque ? 'battu' : 'réélu'}.` : ''}
  ${bloque ? `<br><b class="mal">Mandat bloqué jusqu’en ${dateTxt(m.mois + n)}</b> : aucune nouvelle loi, impôts encaissés −${P.MANDAT.impots * 100} %. Les lois en vigueur restent (abrogeables).` : ''}</div>
  <h3>Lois en vigueur : ${fmt(P.coutLois(j.lois, j.pop))} €/mois</h3><small>Chaque loi coûte chaque mois (selon la population) et plaît à certains quartiers, déplaît à d’autres.</small>
  ${Object.entries(P.FAMILLES).filter(([k]) => k !== 'defense' || m.militaire).map(([k, nom]) => `<h3>${nom}</h3>${Object.entries(P.LOIS).filter(([, L]) => L.famille === k).map(([id, L]) => loi(id, L)).join('')}`).join('')}`;
}
$('#contenu').addEventListener('click', (ev) => {
  const b = ev.target.closest('button[data-voter], button[data-abroger]'); if (!b) return;
  if (b.dataset.voter) agir(() => P.voter(j, b.dataset.voter) || (S.calculer(m, j), ''), `Loi votée : ${P.LOIS[b.dataset.voter].nom}`);
  else agir(() => P.abroger(j, b.dataset.abroger) || (S.calculer(m, j), ''), `Loi abrogée : ${P.LOIS[b.dataset.abroger].nom}`);
});

// ── Le mode militaire : l'onglet Armée, l'arbre militaire, les fiches de la base et des défenses (graphismes/ville/militaire.js) ─
const formMil = { type: 'raid', cible: null, unites: null, guerre: null };
const nomIle = (id) => (id < 0 ? 'pirates' : esc(m.iles[id].nom));
const PHASES = { aller: 'en route', combat: 'au combat', retour: 'sur le retour' };
const UNITE_TXT = (u) => `${S.UNITES[u.modele].icone} <b>${esc(S.UNITES[u.modele].nom)}</b> ×${u.n}`;
/** Ce qu'une technologie militaire débloque : unités, niveau de base, défenses, améliorations. */
const debloqueMil = (id) => [...Object.values(S.UNITES).filter(U => U.tech === id).map(U => `${U.icone} ${U.nom}`), ...TYPES.militaire.niveaux.map((N, k) => N.tech === id && `⚔️ base niveau ${k + 1} (${N.nom})`).filter(Boolean),
  ...Object.values(S.DEFENSES).filter(D => D.tech === id).map(D => `${D.icone} ${D.nom}`)];
/** La branche militaire de la recherche, en arbre : rang 1 (sans prérequis), rang 2… ; toucher une technologie disponible la lance. */
function arbreMilitaire() {
  const MIL = TECHS.filter(x => x.militaire), rang = {}, r = (t) => rang[t.id] ??= 1 + Math.max(0, ...(t.requiert || []).map(id => r(TECHS.find(x => x.id === id))));
  MIL.forEach(r); const dispo = S.techsDispo(j), n = Math.max(...Object.values(rang));
  return `<h3>⚔️ Branche militaire <small>(${MIL.filter(x => j.techs.includes(x.id)).length} / ${MIL.length})</small></h3><div class="arbre">${Array.from({ length: n }, (_, k) => `<div class="rang" data-rang="Rang ${k + 1}">${MIL.filter(x => rang[x.id] === k + 1).map(x => {
    const fait = j.techs.includes(x.id), ok = dispo.includes(x), d = debloqueMil(x.id);
    return `<button class="tech ${fait ? 'fait' : ''} ${x.id === j.recherche ? 'encours' : ''}" data-tech="${x.id}" ${fait || !ok || x.id === j.recherche ? 'disabled' : ''} title="${esc(x.desc + (x.requiert ? ` Après : ${x.requiert.map(id => TECHS.find(y => y.id === id).nom).join(', ')}.` : ''))}">${fait ? '✅' : ok ? '🔬' : '🔒'} <b>${esc(x.nom)}</b> <small>${fait ? 'découverte' : x.id === j.recherche ? 'en cours' : `${x.cout} 🔬`}${d.length ? ' · ' + esc(d.join(', ')) : ''}</small></button>`; }).join('')}</div>`).join('')}</div>`;
}
/** Les guerres en cours et les menaces de l'archipel (spectateur). */
function guerresArchipel() {
  const g = m.guerres.filter(x => x.paix == null), men = m.menaces;
  return `<h3>⚔️ Guerres et menaces</h3>${g.map(x => `<div>⚔️ ${nomIle(x.a)} contre ${nomIle(x.b)} <small>depuis ${m.mois - x.debut} mois</small></div>`).join('') || '<small>L’archipel est en paix.</small>'}${men.map(x => `<div>🏴‍☠️ ${x.type === 'pirates' ? 'Pirates' : 'Envahisseurs'} sur ${nomIle(x.ile)}</div>`).join('')}`;
}
function armee() {
  const A = j.armee, b = S.baseDe(j), N = b && TYPES.militaire.niveaux[b.niveau - 1], suiv = b && TYPES.militaire.niveaux[b.niveau], guerres = S.guerresDe(m, j.id);
  const ennemis = guerres.map(g => (g.a === j.id ? g.b : g.a)), autres = m.iles.filter(i => i !== j);
  if (formMil.cible == null || !ennemis.includes(formMil.cible)) formMil.cible = ennemis[0] ?? null;
  if (formMil.guerre == null || formMil.guerre === j.id) formMil.guerre = autres[0].id;
  const eligibles = formMil.type === 'escorte' || formMil.cible != null ? S.unitesPour(j, formMil.type) : [];
  const coches = formMil.unites ?? new Set(eligibles.map(u => u.id)); // (null : toutes les unités disponibles)
  const choisies = eligibles.filter(u => coches.has(u.id)).map(u => u.id), cible = formMil.type === 'escorte' ? j.id : formMil.cible;
  const raisonM = cible == null ? 'Aucune guerre en cours' : S.peutLancer(m, j, formMil.type, cible, choisies);
  let h = `<h3>⚔️ Base militaire</h3>`;
  h += !b ? '<div class="carte">Pas encore de base : bâtissez-la depuis la palette (rubrique ⚔️ Défense), une par île. Elle emploie, consomme de l’électricité et fait du bruit.</div>'
    : `<div class="carte"><div class="ligne"><span><b>Niveau ${b.niveau} : ${esc(N.nom)}</b>${b.etat !== 'actif' ? ` · ${etatTxt(b)}` : ''}<br><small>${suiv ? `Niveau ${b.niveau + 1} : ${esc(suiv.nom)}${suiv.tech && !j.techs.includes(suiv.tech) ? ` (recherche : ${TECHS.find(x => x.id === suiv.tech).nom})` : ''}` : 'Niveau maximum'}</small></span>${suiv ? `<button data-mil="ameliorerBase" ${b.etat !== 'actif' || j.tresor < S.coutAmelioration(b) || (suiv.tech && !j.techs.includes(suiv.tech)) ? 'disabled' : ''}>⬆️ ${fmt(S.coutAmelioration(b))} €</button>` : ''}</div></div>`;
  h += `<table><tr><td>Puissance</td><td><b>${fmt(A.puissance)}</b></td></tr><tr><td>Unités</td><td>${A.unites.length} / ${S.maxUnites(j)}</td></tr><tr><td>Soldats (pris aux actifs)</td><td>${fmt(S.soldats(j))}</td></tr><tr><td>Entretien des unités et défenses</td><td class="mal">${fmt(S.entretienArmee(j))} €/mois</td></tr></table>
  <small>Les lois de défense (service militaire, budget de défense, pacifisme, défense civile) sont dans l’onglet 🏛️ Politique.</small>`;
  // les guerres
  h += `<h3>⚔️ Guerres</h3>${guerres.map(g => { const e = g.a === j.id ? g.b : g.a; return `<div class="carte ligne alerte"><span>En guerre contre <b>${esc(m.iles[e].nom)}</b><br><small>depuis ${m.mois - g.debut} mois · sa puissance ${fmt(m.iles[e].armee.puissance)}${g.offre === e ? ' · <b class="bon">elle propose la paix</b>' : ''}</small></span><button data-paix="${e}">🕊️ ${g.offre === e ? 'Accepter la paix' : 'Proposer la paix'}</button></div>`; }).join('') || '<small>Aucune guerre.</small>'}
  <div class="carte"><div class="ligne"><select id="mGuerre" aria-label="Île">${autres.map(i => `<option value="${i.id}" ${i.id === formMil.guerre ? 'selected' : ''}>${esc(i.nom)} (⚔️ ${fmt(i.armee.puissance)})</option>`).join('')}</select><button data-mil="declarer" ${S.peutDeclarer(m, j.id, formMil.guerre) ? 'disabled' : ''}>⚔️ Déclarer la guerre</button></div>
  <small>${esc(S.peutDeclarer(m, j.id, formMil.guerre)) || 'La guerre coupe le commerce et les ferries avec elle, inquiète l’archipel et pèse sur l’opinion (l’opposition s’en sert).'}</small></div>`;
  // les missions
  h += `<h3>🎯 Missions</h3>${m.missions.filter(x => x.camp === j.id).map(x => `<div class="carte ligne"><span>${S.MISSIONS[x.type]?.icone || '🛡️'} <b>${S.MISSIONS[x.type]?.nom || 'Défense'}</b> ${x.cible !== j.id ? `sur ${nomIle(x.cible)}` : ''}<br><small>${PHASES[x.phase]} · ${x.unites.length} unité${x.unites.length > 1 ? 's' : ''}</small></span>${x.phase !== 'retour' && x.type !== 'defense' ? `<button data-rappeler="${x.id}">Rappeler</button>` : ''}</div>`).join('')}
  <div class="carte"><div class="ligne"><select id="mType" aria-label="Mission">${Object.entries(S.MISSIONS).map(([k, x]) => `<option value="${k}" ${k === formMil.type ? 'selected' : ''}>${x.icone} ${x.nom}</option>`).join('')}</select>
  ${formMil.type === 'escorte' ? '<span class="doux">vos ferries</span>' : `<select id="mCible" aria-label="Cible">${ennemis.map(id => `<option value="${id}" ${id === formMil.cible ? 'selected' : ''}>${esc(m.iles[id].nom)}</option>`).join('') || '<option>— aucune guerre —</option>'}</select>`}</div>
  <small>${esc(S.MISSIONS[formMil.type].desc)}</small>
  ${eligibles.map(u => `<div><label><input type="checkbox" data-u="${u.id}" ${coches.has(u.id) ? 'checked' : ''}> ${UNITE_TXT(u)}</label></div>`).join('') || '<p><small>Aucune unité disponible pour cette mission.</small></p>'}
  <div class="ligne"><small class="${raisonM ? 'mal' : 'bon'}">${esc(raisonM || 'Prêt au départ')}</small><button data-mil="lancer" ${raisonM ? 'disabled' : ''}>🚀 Lancer</button></div></div>`;
  // les unités, le recrutement
  h += `<h3>🪖 Unités</h3>${A.unites.map(u => `<div class="carte unite"><span>${UNITE_TXT(u)} <small>${u.ou === 'mission' ? 'en mission' : u.ou === 'port' ? 'au port' : 'à la base'}${S.ameliorations(j, u.type).length ? ' · ' + S.ameliorations(j, u.type).join(', ') : ''}</small></span>${u.ou !== 'mission' ? `<button data-licencier="${u.id}" title="Dissoudre (sans remboursement)">✖</button>` : ''}</div>`).join('') || '<small>Aucune unité.</small>'}
  <h3>Recruter</h3>${Object.entries(S.TYPES_UNITE).map(([t, nomT]) => `<b>${nomT}</b>${Object.entries(S.UNITES).filter(([, U]) => U.type === t).map(([k, U]) => { const r = S.peutRecruter(m, j, k);
    return `<div class="choix"><span>${U.icone} <b>${esc(U.nom)}</b> · ${fmt(S.coutUnite(j, k))} € · ${U.entretien} €/mois<br><small>force ${U.force} · défense ${U.def} · ×${U.n}${U.equipage ? ` · ${U.equipage} soldats` : ' · sans soldat'}${U.capacite ? ` · emporte ${U.capacite} unités` : ''}${r ? `<br><i>${esc(r)}</i>` : ''}</small></span><button data-recruter="${k}" ${r ? 'disabled' : ''}>Recruter</button></div>`; }).join('')}`).join('')}`;
  // les défenses et les menaces
  h += `<h3>🛡️ Défenses</h3>${A.defenses.map(d => `<div>${S.DEFENSES[d.type].icone} ${esc(S.DEFENSES[d.type].nom)} · niveau ${d.niveau}</div>`).join('') || '<small>Aucune : posez-en depuis la palette (portée ' + S.porteeDefense(j) + ' case(s) avec vos recherches).</small>'}
  <h3>🏴‍☠️ Menaces</h3>${m.menaces.filter(x => x.ile === j.id).map(x => `<div class="carte alerte">${x.type === 'pirates' ? '🏴‍☠️ Des pirates' : '🏴 Des envahisseurs'} attaquent votre île : vos unités à la base, vos défenses et vos escortes les combattent.</div>`).join('') || '<small>Aucune menace sur votre île.</small>'}`;
  return h;
}
function ficheBase(q, ile) {
  const N = TYPES.militaire.niveaux;
  return `<h3>⚔️ ${esc(N[q.niveau - 1].nom)}</h3><small>${N.map((x, k) => `${k + 1 <= q.niveau ? '✅' : '⬜'} ${k + 1}. ${esc(x.nom)}${x.tech ? ` <i>(${TECHS.find(t => t.id === x.tech).nom})</i>` : ''}`).join('<br>')}</small>
  <p>Puissance de ${esc(ile.nom)} : <b>${fmt(ile.armee?.puissance || 0)}</b> · ${ile.armee?.unites.length || 0} unité(s)${ile === j ? ' <button data-f="armee">⚔️ Onglet Armée</button>' : ''}</p>`;
}
function ficheDefense({ defense: d, ile }) {
  const D = S.DEFENSES[d.type], p = S.porteeDefense(ile), moi = ile === j, robot = d.niveau >= 3 && ile.techs.includes('robotique_mil');
  return `<h2>${D.icone} ${esc(D.nom)} <small>${esc(ile.nom)} · niveau ${d.niveau}${robot ? ' · robotisée' : ''}</small></h2><div>${esc(D.desc)}</div>
  <div>🎯 Portée <b>${p} case${p > 1 ? 's' : ''}</b> · force ${fmt(S.forceDefense(ile, d))} · entretien ${fmt(D.entretien * d.niveau)} €/mois</div>
  <small>La portée grandit avec l’artillerie, le radar et les missiles ; au niveau 3, la robotique militaire la robotise (+50 %). Calque « 🛡️ Défenses » : ce qu’elles couvrent.</small>
  ${moi ? `<div class="ligne" style="margin-top:8px"><span></span><span>${d.niveau < 3 ? `<button data-f="ameliorerDefense" ${j.tresor < S.coutAmeliorationDefense(d) ? 'disabled' : ''}>⬆️ Améliorer (${fmt(S.coutAmeliorationDefense(d))} €)</button> ` : ''}<button data-f="demolir">🧨 Démolir</button></span></div>` : ''}`;
}
$('#contenu').addEventListener('click', (ev) => {
  const b = ev.target.closest('button[data-mil], button[data-recruter], button[data-licencier], button[data-paix], button[data-rappeler]'); if (!b) return;
  const d = b.dataset;
  if (d.recruter) agir(() => S.recruter(m, j, d.recruter), `${S.UNITES[d.recruter].nom} : recrutés`);
  else if (d.licencier) agir(() => S.licencier(m, j, d.licencier), 'Unité dissoute');
  else if (d.paix) agir(() => S.faireLaPaix(m, j, Number(d.paix)), 'La paix est signée');
  else if (d.rappeler) agir(() => S.rappeler(m, j, d.rappeler), 'Mission rappelée');
  else if (d.mil === 'ameliorerBase') agir(depense(() => S.ameliorer(m, j, S.baseDe(j).c), 'Base : amélioration lancée'), 'Base : amélioration lancée');
  else if (d.mil === 'declarer' && confirm(`Déclarer la guerre à ${m.iles[formMil.guerre].nom} ?`)) agir(() => S.declarerGuerre(m, j, formMil.guerre), `Guerre déclarée à ${m.iles[formMil.guerre].nom}`);
  else if (d.mil === 'lancer') { const ids = S.unitesPour(j, formMil.type).filter(u => !formMil.unites || formMil.unites.has(u.id)).map(u => u.id); if (agir(() => S.lancerMission(m, j, formMil.type, formMil.type === 'escorte' ? j.id : formMil.cible, ids), `${S.MISSIONS[formMil.type].nom} : les unités partent`)) formMil.unites = null; }
});
$('#contenu').addEventListener('change', (ev) => {
  const el = ev.target;
  if (el.id === 'mType') { formMil.type = el.value; formMil.unites = null; }
  else if (el.id === 'mCible') { formMil.cible = Number(el.value); formMil.unites = null; }
  else if (el.id === 'mGuerre') formMil.guerre = Number(el.value);
  else if (el.dataset.u) { formMil.unites ??= new Set(S.unitesPour(j, formMil.type).map(u => u.id)); if (el.checked) formMil.unites.add(el.dataset.u); else formMil.unites.delete(el.dataset.u); }
  else return;
  majCote();
});

// ── Les sauvegardes : l'automatique (CLE, l'ancienne clé) et trois emplacements ─
function resume(cle) {
  try { const x = JSON.parse(localStorage.getItem(cle)); return x ? `${x.iles[x.joueur].nom}, ${dateTxt(x.mois)} · ${S.DIFFICULTES[x.difficulte]?.nom || 'Normal'}${x.militaire ? ' · ⚔️' : ''}` : ''; }
  catch { return ''; }
}
function sauvegardesHtml(enJeu) {
  return [[CLE, 'Sauvegarde automatique'], ...EMPLACEMENTS.map((k, n) => [k, `Emplacement ${n + 1}`])].map(([k, nom]) => {
    const r = resume(k);
    return `<div class="carte ligne"><span><b>${nom}</b><br><small>${r ? esc(r) : 'vide'}</small></span><span>${enJeu && k !== CLE ? `<button data-sauver="${k}">💾 Sauver</button> ` : ''}<button data-charger="${k}" ${r ? '' : 'disabled'}>📂 Charger</button> <button data-supprimer="${k}" ${r ? '' : 'disabled'} aria-label="Supprimer">🗑️</button></span></div>`;
  }).join('');
}
function majSauvegardes() { $('#mSauvegardes').innerHTML = sauvegardesHtml(!!j); $('#aSauvegardes').innerHTML = sauvegardesHtml(false); }
function clicSauvegarde(ev) {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.dataset.sauver) { if (localStorage.getItem(b.dataset.sauver) && !confirm('Écraser cette sauvegarde ?')) return; try { localStorage.setItem(b.dataset.sauver, S.sauver(m)); message('Partie sauvegardée', 'bon'); } catch { message('Stockage plein : supprimez une sauvegarde', 'mal'); } }
  else if (b.dataset.charger) { const x = localStorage.getItem(b.dataset.charger); if (x && (!m || confirm('Charger cette sauvegarde ? Ce qui n’est pas sauvegardé sera perdu.'))) try { demarrer(S.charger(x, carte)); } catch { message('Sauvegarde illisible', 'mal'); } return; }
  else if (b.dataset.supprimer && confirm('Supprimer cette sauvegarde ?')) localStorage.removeItem(b.dataset.supprimer);
  majSauvegardes();
}
$('#mSauvegardes').onclick = clicSauvegarde; $('#aSauvegardes').onclick = clicSauvegarde;

// l'accueil : reprendre, ou choisir la difficulté, la graine et son île
const graineDe = (v) => (!v ? (Math.random() * 2 ** 31) | 0 : /^\d+$/.test(v) ? Number(v) % 2 ** 31 : [...v].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7) % 2 ** 31); // (un mot donne aussi une graine)
/** Ce que change la difficulté (graphismes/ville/ia/dirigeants.js, REGLAGES) : vos aides, et l'organisation des IA, sans bonus caché. */ // ia
const ACTIONS_TXT = { facile: '1 action par mois', normal: '1 action par mois, +1 par 20 000 € de trésor', difficile: '2 actions par mois, +1 par 15 000 € de trésor' };
const diffTxt = (k) => { const R = REGLAGES[k] || REGLAGES.normal, D = S.DIFFICULTES[k];
  return `Vous : ${fmt(D.tresor)} € au départ. Les IA, sans aucun bonus caché : hasard ±${Math.round(R.hasard * 100)} % sur leurs choix, prévision sur ${R.horizon} mois, ${ACTIONS_TXT[k] || ''}, agressivité ×${R.agressivite.toLocaleString('fr-FR')}, ${R.adaptation ? `adaptation aux voisins${R.adaptation > 1 ? ' ×' + R.adaptation.toLocaleString('fr-FR') : ''}` : 'sans adaptation aux voisins'}${R.pause ? `, un mois de pause sur ${R.pause}` : ''}.`; };
function accueil() {
  const sauve = localStorage.getItem(CLE);
  if (sauve && resume(CLE)) { $('#reprendre').innerHTML = `<p><button id="bReprendre" class="on">▶ Reprendre la partie : ${esc(resume(CLE))}</button></p>`; $('#bReprendre').onclick = () => { try { demarrer(S.charger(sauve, carte)); } catch { message('Sauvegarde illisible', 'mal'); } }; }
  else if (sauve) message('Sauvegarde automatique illisible', 'mal'); // (gardée telle quelle : la prochaine partie la remplacera)
  majSauvegardes();
  $('#aDifficulte').innerHTML = Object.entries(S.DIFFICULTES).map(([k, D]) => `<option value="${k}" ${k === 'normal' ? 'selected' : ''}>${D.nom} (${fmt(D.tresor)} € au départ)</option>`).join('');
  $('#aDiffTxt').textContent = diffTxt('normal'); $('#aDifficulte').onchange = (ev) => { $('#aDiffTxt').textContent = diffTxt(ev.target.value); }; // ia
  $('#aCatastrophes').innerHTML = Object.entries(S.CATASTROPHES).map(([k, K]) => `<option value="${k}" ${k === 'normales' ? 'selected' : ''}>${K.nom}</option>`).join('');
  $('#choixIles').innerHTML = carte.iles.map((v, k) => {
    const cases = v.cases.map(c => carte.cases[c]), sol = cases.filter(c => c.sol).length, cote = cases.filter(c => c.sol && c.cote).length, fleuve = cases.some(c => c.bordFleuve);
    return `<button data-ile="${k}"><b>${esc(v.nom)}</b><br><small>${sol} cases constructibles · ${cote} sur la côte${fleuve ? ' · un fleuve (barrage possible… et des ponts)' : ''}${v.volcans.length ? ' · un volcan endormi' : ''}${sol < 150 ? ' · petite île' : sol > 220 ? ' · grande île' : ''}</small></button>`;
  }).join('');
  $('#choixIles').onclick = (ev) => {
    const b = ev.target.closest('button'); if (!b || (resume(CLE) && !confirm('Une partie est en cours : la remplacer ?'))) return;
    const graine = graineDe($('#aGraine').value.trim()), monde = S.creerMonde(carte, Number(b.dataset.ile), graine, { difficulte: $('#aDifficulte').value, catastrophes: $('#aCatastrophes').value, militaire: $('#aMilitaire').checked });
    monde.graine = graine; demarrer(monde);
  };
  const premier = !localStorage.getItem(CLE_TUTO) && !sauve; $('#aTuto').classList.toggle('on', premier); // (première visite : le tutoriel en avant)
  $('#aTuto').onclick = () => {
    if (resume(CLE) && !confirm('Une partie est en cours : la remplacer par le tutoriel ?')) return;
    const ile = carte.iles.findIndex(v => v.nom === 'Bordeaux'), graine = graineDe('tutoriel');
    const monde = S.creerMonde(carte, ile, graine, { difficulte: 'facile', catastrophes: 'aucune', militaire: false }); monde.graine = graine; demarrer(monde); tuto.lancer();
  };
  $('#aSpectateur').onclick = () => regarder(graineDe($('#aGraine').value.trim()), { difficulte: $('#aDifficulte').value, catastrophes: $('#aCatastrophes').value, militaire: $('#aMilitaire').checked }, 12 * Number($('#aDuree').value));
  $('#accueil').classList.add('on');
  const c = grid.cells[Math.floor(grid.cells.length / 2)]; e.rig.focus(c.x, c.z, 300);
}
try { await e.precompiler?.(); } catch { /* sans précompilation : la 1re image compilera les programmes */ } // (pendant l'écran de chargement : compilés en parallèle quand le navigateur le permet)
$('#chargement').remove();
{ let n = 0; e.on('frame', () => { if (++n === 10) try { localStorage.removeItem(CLE_DEMARRAGE); } catch { /* */ } }); } // (10 images dessinées : les cibles de rendu sont allouées, ce préréglage tient)
if (banc) testerPerformances(); else { creerNoms(); accueil(); }
if (descendu) message(`Le chargement précédent en ${QUALITY[descendu].name} n'a pas abouti : graphismes passés en ${QUALITY[G.preset].name}`, 'mal');
window.cites = { get monde() { return m; }, demarrer, get visite() { return visite; }, get ileVue() { return ileVue; }, S, P, moisSuivant, annuler, refaire, get annulables() { return pile.length; }, get refaisables() { return refaits.length; }, get calque() { return calque ? modeCalque : ''; }, tuto, roue };
