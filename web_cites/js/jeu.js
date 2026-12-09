// ─────────────────────────────────────────────────────────────
//  Cités de l'archipel : le moteur de rendu (graphismes/, la bibliothèque de web_engine_3D), l'interface, et le lien avec la simulation.
//  Le moteur ne pose que des quartiers (contenu 'quartiers') ; la simulation (simulation.js) décide, ce module reporte son état.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../graphismes/three/three.module.js';
import { Engine } from '../graphismes/engine/Engine.js';
import { Terrain } from '../graphismes/engine/Terrain.js';
import { Vegetation } from '../graphismes/engine/Vegetation.js';
import { Buildings, Roads, Rails, PowerLines, CATALOG } from '../graphismes/engine/Buildings.js';
import { Ambiance } from '../graphismes/engine/Ambiance.js';
import { Weather } from '../graphismes/engine/Weather.js';
import { Particles } from '../graphismes/engine/Particles.js';
import { Clouds } from '../graphismes/engine/Clouds.js';
import { Vehicles } from '../graphismes/engine/Vehicles.js';
import { LightPools } from '../graphismes/engine/Lights.js';
import { Horizon } from '../graphismes/engine/Horizon.js';
import { Ambient } from '../graphismes/engine/Ambient.js';
import { Liaisons } from '../graphismes/engine/Liaisons.js';
import { QuartiersVie, ICONES } from '../graphismes/engine/QuartiersVie.js';
import { Rivers } from '../graphismes/engine/Rivers.js';
import { STYLE } from '../graphismes/engine/models.js';
import { CORNERS } from '../graphismes/engine/hex.js';
import { makeRng } from '../graphismes/engine/noise.js';
import { ETATS } from '../graphismes/engine/Quartiers.js';
import { typeSpecialise } from '../graphismes/engine/Specialites.js'; // (inscrit les spécialités au catalogue, avant Buildings)
import { carteArchipel, ILES } from '../graphismes/archipel/carte.js';
import { RES, TYPES, CATEGORIES, ROUTE, VOISINAGE, TECHS, PROFILS, OBJECTIFS, BONUS_ILE } from './donnees.js';
import { specialitesDe } from './specialites/index.js';
import * as S from './simulation.js';

const $ = (s) => document.querySelector(s), fmt = (n) => Math.round(n).toLocaleString('fr-FR'), signe = (n) => (n > 0 ? '+' : '') + fmt(n);
const CLE = 'web_cites:partie', MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const DUREE_MOIS = 8; // secondes par mois à la vitesse 1
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const icone = (type) => ICONES[type] || '◆';
const qualite = localStorage.getItem('web_cites:qualite') || 'haute';

// ── Le moteur ────────────────────────────────────────────────
const e = new Engine($('#app'), { quality: qualite, contenu: 'quartiers' });
e.weather = e.add(new Weather(e));
e.ambiance = e.add(new Ambiance(e)); e.ambiance.setShadowSize?.(e.q.shadow);
e.terrain = e.add(new Terrain(e));
e.vegetation = new Vegetation(e);
e.buildings = e.add(new Buildings(e));
e.roads = new Roads(e, e.buildings.neonMat, e.buildings.winMat);
e.rails = new Rails(e);
e.power = e.add(new PowerLines(e, e.buildings.bodyMat));
e.vehicles = e.add(new Vehicles(e, e.buildings.bodyMat, e.buildings.winMat));
e.particles = e.add(new Particles(e));
e.clouds = e.add(new Clouds(e));
e.props = new THREE.Group(); e.scene.add(e.props);
e.lights = e.add(new LightPools(e));
e.horizon = new Horizon(e);
e.ambient = e.add(new Ambient(e));
e.liaisons = e.add(new Liaisons(e));
e.quartiersVie = e.add(new QuartiersVie(e));
e.rivers = e.add(new Rivers(e));
e.buildings.setPlotStyle('herbe'); e.buildings.setHouseStyle?.('moderne');
STYLE.roads = 'goudron';
e.rig.maxDist = 520;
window.hexa = e;

const grid = carteArchipel();
e.grid = grid; e.terrain.build(grid); e.rivers.build(grid.chains); e.liaisons.dirty = true;
e.vegetation.populate(grid, 'archipel'); e.clouds.layout(grid, 'archipel'); e.horizon.build(grid, 'archipel');
e.roads.rebuild(); e.rig.bounds = grid.extent * 0.85;
const carte = S.carteDepuisGrille(grid, ILES);
e.ambiance.setHour(10); e.ambiance.speed = 0;
document.documentElement.style.setProperty('--sr', '366px'); e.rig.bulle(); // bulle d'orientation à gauche du panneau : glisser pour incliner, toucher pour la vue de dessus
e.start();

// le curseur : le contour de la case visée
const pts = [...CORNERS, CORNERS[0]].map(([x, z]) => new THREE.Vector3(x * 0.93, 0, z * 0.93));
const anneau = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false }));
const remplissage = new THREE.Mesh(new THREE.CircleGeometry(0.92, 6).rotateX(-Math.PI / 2).rotateY(Math.PI / 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false }));
const curseur = new THREE.Group(); curseur.add(anneau, remplissage); curseur.visible = false; curseur.renderOrder = 20; e.scene.add(curseur);
const couleurCurseur = (c) => { anneau.material.color.setHex(c); remplissage.material.color.setHex(c); };
// la carte du voisinage : un hexagone coloré par case de l'île
const hexGeo = new THREE.CircleGeometry(0.9, 6).rotateX(-Math.PI / 2).rotateY(Math.PI / 6);
let calque = null, genreCalque = null;

// ── L'état ───────────────────────────────────────────────────
let m = null, j = null, vitesse = 1, acc = 0, outil = { mode: 'inspecter', type: null }, sel = null, onglet = 'ville', charge = false;
const rngVue = makeRng('web_cites:vue'); // le hasard des visuels (arbres, voitures) : le moteur attend son générateur (pick, int…)
const appliques = new Map(); // case → { type, etat } posé dans le moteur
const form = { ile: null, sens: 'acheter', res: 'elec', qte: 10, prix: 12, mois: 12 };

function message(texte, genre = '') {
  const d = document.createElement('div'); d.className = 'toast ' + genre; d.textContent = texte; $('#messages').appendChild(d);
  setTimeout(() => d.remove(), 4600); while ($('#messages').children.length > 4) $('#messages').firstChild.remove();
}
const agir = (raison, ok) => { if (raison) message(raison, 'mal'); else { ok && message(ok, 'bon'); synchroniser(); majTout(); } return !raison; };

// ── Le moteur suit la simulation ─────────────────────────────
function synchroniser() {
  const B = e.buildings, V = e.vegetation, vus = new Set(); let routes = false, arbres = false;
  const defricher = (cell) => { if (V.items.some(it => it.cell === cell)) { V.clearCell(cell); arbres = true; } };
  for (const ile of m.iles) {
    for (const q of ile.quartiers) {
      const cell = grid.cells[q.c]; vus.add(q.c);
      let type = typeSpecialise(q.type, q.specs.slice(0, S.slots(q))); if (!CATALOG[type]) type = `moderne_q_${q.type}`; // (une spécialité sans visuel : le quartier de base)
      const etat = q.etat === 'actif' ? 'niveau' + q.niveau : q.etat, a = appliques.get(q.c);
      if (!a || a.type !== type) {
        if (cell.building) B.remove(cell);
        if (cell.road) { cell.road = false; routes = true; }
        defricher(cell); B.add(cell, type, { force: true, variant: ETATS.indexOf(etat), animate: charge });
        appliques.set(q.c, { type, etat });
      } else if (a.etat !== etat) { e.quartiersVie.etat(cell, etat); a.etat = etat; }
      if (q.type === 'spatioport' && q.etat === 'actif' && !q.lance) { q.lance = true; if (charge) setTimeout(() => e.quartiersVie.evenement('lancement', cell), 1500); }
    }
    for (const r of ile.routes) { vus.add(r); if (!grid.cells[r].road) { grid.cells[r].road = true; routes = true; defricher(grid.cells[r]); } }
  }
  const repousser = (cell) => { V.populateCell(cell, rngVue); arbres = true; }; // une case rendue à la nature reverdit
  for (const c of [...appliques.keys()]) if (!vus.has(c)) { B.remove(grid.cells[c]); appliques.delete(c); if (!grid.cells[c].road) repousser(grid.cells[c]); }
  for (const c of grid.cells) if (c.road && !vus.has(c.i)) { c.road = false; routes = true; repousser(c); }
  if (arbres) V.rebuild();
  if (routes) { e.roads.rebuild(); e.emit('roads'); }
  e.liaisons.dirty = true;
  const voulues = Math.round(grid.cells.filter(c => c.road).length / 4) + m.iles.reduce((s, i) => s + i.quartiers.length, 0) / 6;
  if ((e.vehicles.cars?.length ?? voulues) < voulues - 4) e.vehicles.addCars(Math.round(voulues - (e.vehicles.cars?.length || 0)), rngVue);
  if (calque) dessinerCalque();
}

// ── La partie ────────────────────────────────────────────────
function demarrer(monde) {
  m = monde; j = m.iles[m.joueur]; form.ile = m.iles.find(i => i.ia).id;
  synchroniser(); charge = true;
  const c = grid.cells[j.quartiers[0].c]; e.rig.focus(c.x, c.z + 2, 34);
  $('#accueil').classList.remove('on'); creerNoms(); majTout(); vitesse = 1; majVitesse();
}
function sauvegarder() { if (m) try { localStorage.setItem(CLE, S.sauver(m)); } catch { /* stockage plein ou interdit */ } }
addEventListener('beforeunload', sauvegarder);

function moisSuivant() {
  const avant = m.journal.length ? m.journal[0] : null;
  S.avancer(m); synchroniser(); majTout();
  for (const x of m.journal.slice(0, m.journal.indexOf(avant) < 0 ? 3 : Math.min(3, m.journal.indexOf(avant)))) message(x.texte, x.genre);
  if (m.mois % 3 === 0) sauvegarder();
  if (m.mois % 4 === 0) meteo();
  if (Math.random() < 0.3) e.quartiersVie.evenement(Math.random() < 0.6 ? 'match' : 'cortege');
  if (m.victoire && !m.victoireVue) { m.victoireVue = true; fin(`<h2>🏆 Victoire !</h2><p>${esc(j.nom)} a atteint tous ses objectifs en ${Math.floor(m.mois / 12)} ans et ${m.mois % 12} mois. L'archipel vous regarde avec envie… et la partie continue si vous le voulez.</p>`); }
  if (m.faillite && !m.failliteVue) { m.failliteVue = true; fin(`<h2>💸 Faillite</h2><p>La dette de ${esc(j.nom)} dépasse 30 000 €. Les créanciers prennent le pouvoir… Vous pouvez continuer pour tenter de redresser l'île, ou recommencer.</p>`); }
}
function meteo() {
  const s = m.mois % 12, l = s < 2 || s === 11 ? ['clair', 'nuageux', 'neige', 'gel', 'brume', 'pluie'] : s >= 5 && s <= 7 ? ['clair', 'clair', 'canicule', 'orage', 'nuageux'] : ['clair', 'nuageux', 'pluie', 'brume', 'tempete', 'clair'];
  e.weather.set(l[Math.floor(Math.random() * l.length)]);
}
function fin(html) { $('#finTexte').innerHTML = html; $('#fin').classList.add('on'); vitesse = 0; majVitesse(); }

e.on('frame', (dt) => {
  if (!m || !vitesse) return;
  acc += Math.min(dt, 0.25) * vitesse;
  if (acc >= DUREE_MOIS) { acc = 0; moisSuivant(); }
});
function majVitesse() { for (const b of document.querySelectorAll('#barre [data-v]')) b.classList.toggle('on', Number(b.dataset.v) === vitesse); e.ambiance.speed = vitesse * 1.5; }
for (const b of document.querySelectorAll('#barre [data-v]')) b.onclick = () => { vitesse = Number(b.dataset.v); majVitesse(); };

// ── Les noms des îles ────────────────────────────────────────
const noms = [];
function creerNoms() {
  $('#noms').innerHTML = ''; noms.length = 0;
  carte.iles.forEach((v, k) => { const el = document.createElement('div'); el.className = 'nomile'; el.onclick = () => { const c = grid.cells[v.centre]; e.rig.focus(c.x, c.z + 2, 40); }; $('#noms').appendChild(el); noms.push({ el, v, k }); });
  majNoms();
}
function majNoms() {
  for (const n of noms) {
    const i = m?.iles[n.k];
    n.el.innerHTML = i ? `<b>${esc(i.nom)}</b>${fmt(i.pop)} hab.${i.ia ? ` · ${relationTxt(i)}` : ' · vous'}` : `<b>${esc(n.v.nom)}</b>`;
    n.el.classList.toggle('moi', !!i && !i.ia); n.el.classList.toggle('embargo', !!i?.ia && S.embargo(m, i.id, j.id));
  }
}
const P3 = new THREE.Vector3();
e.on('frame', () => {
  const k = Math.max(0.75, Math.min(1.2, 160 / e.rig.dist)), loin = e.rig.dist > 28;
  for (const n of noms) {
    P3.set(n.v.x, 0.3, n.v.z + 14).project(e.camera);
    const vue = loin && P3.z < 1 && Math.abs(P3.x) < 1.05 && Math.abs(P3.y) < 1.05;
    n.el.style.display = vue ? '' : 'none';
    if (vue) n.el.style.transform = `translate(-50%,0) translate(${(P3.x * 0.5 + 0.5) * innerWidth}px,${(-P3.y * 0.5 + 0.5) * innerHeight}px) scale(${k})`;
  }
});
const relationTxt = (i) => { const r = Math.round(S.relation(m, i.id, j.id)); return `<span class="${r >= 20 ? 'bon' : r <= -20 ? 'mal' : ''}">${r >= 20 ? '🙂' : r <= -20 ? '😠' : '😐'} ${r}</span>`; };

// ── Survol et clics sur la carte ─────────────────────────────
e.on('hover', (p) => {
  const cell = m && e.pickCell(p.x, p.y), b = $('#bulle');
  if (!cell || $('.ecran.on')) { curseur.visible = false; b.style.display = 'none'; return; }
  curseur.position.set(cell.x, Math.max(cell.h, 0) + 0.03, cell.z); curseur.visible = true;
  const C = carte.cases[cell.i], chez = C.ile === j.id, o = S.quartierEn(m, cell.i);
  let html = '', raison = '';
  if (outil.mode === 'construire') {
    raison = S.peutConstruire(m, j, outil.type, cell.i);
    const v = chez ? S.voisinageEn(m, j, cell.i) : {}, cadre = chez ? S.cadreEn(m, j, cell.i, outil.type) : 0;
    html = `<b>${icone(outil.type)} ${esc(TYPES[outil.type].nom)}</b> · ${fmt(TYPES[outil.type].cout)} €<br>${raison ? `<span class="mal">${esc(raison)}</span>` : '<span class="bon">Cliquer pour bâtir</span>'}`
      + (chez && !raison ? `<br>${voisinsTxt(v)}<br>Cadre de vie ici : <b class="${cadre >= 0 ? 'bon' : 'mal'}">${signe(cadre)}</b>` : '');
  } else if (outil.mode === 'route') {
    raison = C.ile !== j.id ? 'Hors de votre île' : o ? 'Case occupée' : !(C.sol || C.fleuve) ? 'Impraticable' : '';
    html = `🛣️ Route · ${C.fleuve ? ROUTE.cout * 4 + ' € (pont)' : ROUTE.cout + ' €'}<br>${raison ? `<span class="mal">${raison}</span>` : ''}`;
  } else if (outil.mode === 'demolir') {
    raison = o?.ile === j && o.q !== j.quartiers[0] ? '' : 'Rien à démolir chez vous';
    html = raison ? `<span class="mal">${raison}</span>` : `🧨 Démolir ${o.q ? esc(TYPES[o.q.type].nom) : 'la route'}`;
  } else if (o?.q) {
    const ile = o.ile;
    html = `<b>${icone(o.q.type)} ${esc(TYPES[o.q.type].nom)}</b>${o.q.specs.length ? ' · ' + o.q.specs.map(id => specialitesDe(o.q.type).find(s => s.id === id)?.icone || '').join('') : ''}<br>${esc(ile.nom)} · ${etatTxt(o.q)}`;
  } else if (chez) html = `${C.sol ? 'Terrain constructible' : C.fleuve ? 'Fleuve (route = pont)' : 'Relief : rien ne s’y bâtit'}<br>${voisinsTxt(S.voisinageEn(m, j, cell.i))}`;
  couleurCurseur(outil.mode === 'inspecter' ? 0xffffff : raison ? 0xff6655 : outil.mode === 'demolir' ? 0xffa040 : 0x66ff99);
  b.innerHTML = html; b.style.display = html ? 'block' : 'none';
  b.style.left = Math.min(p.x + 16, innerWidth - 290) + 'px'; b.style.top = Math.min(p.y + 16, innerHeight - 120) + 'px';
});
e.on('tap', (p) => {
  const cell = m && e.pickCell(p.x, p.y); if (!cell || $('.ecran.on')) return;
  if (outil.mode === 'construire') { const t = outil.type; if (agir(S.construire(m, j, t, cell.i), `${TYPES[t].nom} : chantier lancé`) && TYPES[t].unique) choisirOutil('inspecter'); }
  else if (outil.mode === 'route') agir(S.poserRoute(m, j, cell.i));
  else if (outil.mode === 'demolir') agir(S.demolir(m, j, cell.i));
  else { sel = S.quartierEn(m, cell.i)?.q ? cell.i : null; majFiche(); }
});
e.on('rightclick', () => choisirOutil('inspecter'));
const etatTxt = (q) => q.etat === 'actif' ? `niveau ${q.niveau}` : q.etat === 'chantier' ? `🏗️ chantier (${q.mois} mois)` : q.etat === 'friche' ? '<span class="mal">à l’abandon</span>' : '<span class="mal">en ruine</span>';
const voisinsTxt = (v) => { const l = Object.entries(v).filter(([, x]) => x >= 0.3).sort((a, b) => b[1] - a[1]); return l.length ? l.map(([g, x]) => `<span class="voisin ${VOISINAGE[g].mal ? 'mal' : 'bon'}" title="${VOISINAGE[g].desc}">${VOISINAGE[g].icone} ${VOISINAGE[g].nom} ${x.toFixed(1)}</span>`).join('') : '<small>Voisinage neutre</small>'; };

// ── La palette ───────────────────────────────────────────────
function choisirOutil(mode, type = null) { outil = { mode, type }; majPalette(); }
function majPalette() {
  if (!m) return;
  let h = `<h3>Outils</h3>` + [['inspecter', '🔍', 'Inspecter', ''], ['route', '🛣️', 'Route', ROUTE.cout + ' €'], ['demolir', '🧨', 'Démolir', '']].map(([k, i, n, c]) => `<button class="outil ${outil.mode === k ? 'on' : ''}" data-outil="${k}"><i>${i}</i><span>${n}</span><b>${c}</b></button>`).join('');
  for (const [cat, titre] of Object.entries(CATEGORIES)) {
    h += `<h3>${titre}</h3>`;
    for (const [k, T] of Object.entries(TYPES)) if (T.cat === cat) {
      const verrou = T.tech && !j.techs.includes(T.tech), fait = T.unique && j.quartiers.some(q => q.type === k), trop = j.tresor < T.cout;
      const titreB = `${T.desc || ''}${T.cote ? ' Sur la côte.' : ''}${T.fleuve ? ' Au bord d’un fleuve.' : ''}${verrou ? ` Recherche : ${TECHS.find(x => x.id === T.tech).nom}.` : ''}${fait ? ' Déjà bâti.' : ''}${specialitesDe(k).length ? ` Spécialités : ${specialitesDe(k).map(s => s.nom).join(', ')}.` : ''}`;
      h += `<button class="outil ${outil.type === k ? 'on' : ''}" data-type="${k}" ${verrou || fait ? 'disabled' : ''} title="${esc(titreB)}"><i>${verrou ? '🔒' : icone(k)}</i><span>${esc(T.nom)}</span><b class="${trop ? 'mal' : ''}">${fmt(T.cout)}</b></button>`;
    }
  }
  $('#palette').innerHTML = h;
}
$('#palette').onclick = (ev) => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.outil) choisirOutil(b.dataset.outil); else if (b.dataset.type) choisirOutil('construire', b.dataset.type); };

// ── La barre du haut ─────────────────────────────────────────
function majBarre() {
  const r = j.ratio, t = j._t, F = j.finances, solde = Object.values(F).reduce((s, x) => s + (x || 0), 0);
  const pill = (id, html, mal, moyen) => { const el = $(id); el.innerHTML = html; el.className = 'pill' + (mal ? ' mal' : moyen ? ' moyen' : ''); };
  pill('#pIle', `🏝️ ${esc(j.nom)}`);
  pill('#pDate', `📅 ${MOIS[m.mois % 12]} ${2030 + Math.floor(m.mois / 12)}`);
  pill('#pTresor', `💰 ${fmt(j.tresor)} € <small>${signe(solde)}</small>`, j.tresor < 0, solde < 0);
  pill('#pPop', `👥 ${fmt(j.pop)}`);
  pill('#pBonheur', `${j.bonheur >= 70 ? '😄' : j.bonheur >= 45 ? '🙂' : j.bonheur >= 25 ? '😟' : '😡'} ${Math.round(j.bonheur)}`, j.bonheur < 30, j.bonheur < 50);
  for (const [id, res] of [['#pElec', 'elec'], ['#pEau', 'eau'], ['#pDechets', 'dechets']]) { const b = j.bilan[res]; pill(id, `${RES[res].icone} ${fmt(b.prod + b.imp)}/${fmt(b.conso + b.exp)}`, r[res] < 1, r[res] < 1.1); }
  pill('#pTrafic', `🚗 ${Math.round(t.congestion * 100)} %`, t.congestion > 1.1, t.congestion > 0.9);
  pill('#pTour', `🧳 ${fmt(j.touristes)}/${fmt(t.hotel)}`);
}

// ── Le panneau de droite ─────────────────────────────────────
const ONGLETS = { ville: '🏙️ Ville', commerce: '🤝 Commerce', recherche: '🔬 Recherche', archipel: '🗺️ Archipel', objectifs: '🎯 Objectifs', journal: '📰 Journal' };
$('#onglets').innerHTML = Object.entries(ONGLETS).map(([k, n]) => `<button data-onglet="${k}">${n}</button>`).join('');
$('#onglets').onclick = (ev) => { const b = ev.target.closest('button'); if (b) { onglet = b.dataset.onglet; majCote(); } };
function majCote() {
  for (const b of document.querySelectorAll('#onglets button')) b.classList.toggle('on', b.dataset.onglet === onglet);
  const f = { ville, commerce, recherche, archipel, objectifs, journal }[onglet];
  const el = $('#contenu'), haut = el.scrollTop, actif = document.activeElement?.id; el.innerHTML = f(); el.scrollTop = haut; if (actif && $('#' + actif)) $('#' + actif).focus();
}
function ville() {
  const t = j._t, F = j.finances, b = j.bonus || {};
  const ligne = (n, v) => `<tr><td>${n}</td><td class="${v < 0 ? 'mal' : v > 0 ? 'bon' : ''}">${signe(v || 0)} €</td></tr>`;
  return `<h3>Impôts : ${j.taux} %</h3><input id="taux" type="range" min="0" max="25" value="${j.taux}" style="width:100%" aria-label="Taux d'impôt"><small>Plus d'impôts : plus d'argent, mais moins de bonheur (au-delà de 8 %).</small>
  <h3>Finances du dernier mois</h3><table>${ligne('Impôts', F.impots)}${ligne('Tourisme', F.tourisme)}${ligne('Ventes au marché libre', F.ventes)}${ligne('Contrats', F.contrats)}${ligne('Entretien', F.entretien)}${ligne('Intérêts de la dette', F.interets)}</table>
  <h3>Ressources (par mois)</h3><table><tr><th></th><th>Prod.</th><th>Besoin</th><th>Imp.</th><th>Exp.</th><th>Solde</th></tr>${Object.entries(RES).map(([k, R]) => { const x = j.bilan[k]; return `<tr><td title="${R.nom}">${R.icone} ${R.nom.split(' ')[0]}</td><td>${fmt(x.prod)}</td><td>${fmt(x.conso)}</td><td>${fmt(x.imp)}</td><td>${fmt(x.exp)}</td><td class="${x.solde < 0 ? 'mal' : x.solde > 0 ? 'bon' : ''}">${signe(x.solde)}</td></tr>`; }).join('')}</table>
  <small>Les produits en surplus se vendent au marché libre (40 % du prix avec un port, 15 % sans) ; les contrats rapportent le prix plein.</small>
  <h3>La ville</h3><table>
  <tr><td>Logements</td><td>${fmt(t.logement)}</td></tr><tr><td>Emplois</td><td>${fmt(t.emplois)} <small>(${fmt(t.actifsPop)} actifs)</small></td></tr>
  <tr><td>Chômage</td><td class="${t.chomage > 0.1 ? 'mal' : ''}">${Math.round(t.chomage * 100)} %</td></tr><tr><td>Transports</td><td class="${t.congestion > 1 ? 'mal' : ''}">${fmt(j.pop + t.trafic * 250)} / ${fmt(t.transport)}</td></tr>
  <tr><td>Cadre de vie des logements</td><td class="${t.cadreHabitat < 0 ? 'mal' : 'bon'}">${signe(t.cadreHabitat)}</td></tr><tr><td>Produits disponibles</td><td>${Math.round(t.satisf * 100)} %</td></tr>
  <tr><td>Quartiers non desservis</td><td class="${j.quartiers.length - t.serv.size > 0 ? 'mal' : ''}">${j.quartiers.filter(q => !t.serv.has(q.c)).length}</td></tr></table>
  ${Object.keys(b).length ? `<h3>Bonus de l'île</h3>${Object.entries(b).map(([k, v]) => `<div>${BONUS_ILE[k]} : <b>${k === 'bonheur' ? signe(v) : signe(v * 100) + ' %'}</b></div>`).join('')}` : ''}`;
}
function commerce() {
  const ia = m.iles.filter(i => i.ia), cible = m.iles[form.ile], P = S.prixIA(m, cible, j, form.res), sol = (i) => i.bilan[form.res].solde;
  const de = form.sens === 'acheter' ? cible.id : j.id, vers = form.sens === 'acheter' ? j.id : cible.id, tr = S.transport(m, de, vers, form.res);
  const prop = m.propositions.map(p => { const vend = p.de === p.auteur, tr2 = S.transport(m, p.de, p.vers, p.res);
    return `<div class="carte"><b>${esc(m.iles[p.auteur].nom)}</b> ${vend ? 'vous vend' : 'vous achète'} <b>${p.qte} ${RES[p.res].icone}</b>/mois à <b>${p.prix} €</b> pendant ${p.mois} mois<br><small>${RES[p.res].nom} · expire dans ${p.expire - m.mois} mois${tr2.cout ? ` · ${esc(m.iles[p.auteur].nom)} pose le câble` : ''}</small><div class="ligne"><span></span><span><button data-accepter="${p.id}">Accepter</button> <button data-refuser="${p.id}">Refuser</button></span></div></div>`; }).join('');
  const mes = m.contrats.filter(c => c.de === j.id || c.vers === j.id).map(c => { const vend = c.de === j.id, a = m.iles[vend ? c.vers : c.de];
    return `<div class="carte ligne"><span>${vend ? '➡️ Vente à' : '⬅️ Achat à'} <b>${esc(a.nom)}</b> : ${c.qte} ${RES[c.res].icone} × ${c.prix} € <small>(${c.mois} mois)</small></span><button data-rompre="${c.id}" title="Rompre (relations −10)">✖</button></div>`; }).join('');
  return `<h3>Propositions des autres îles</h3>${prop || '<small>Aucune pour l’instant.</small>'}
  <h3>Vos contrats</h3>${mes || '<small>Aucun contrat.</small>'}
  <h3>Proposer un contrat</h3><div class="carte">
  <div class="ligne"><select id="fIle">${ia.map(i => `<option value="${i.id}" ${i.id === form.ile ? 'selected' : ''}>${esc(i.nom)}</option>`).join('')}</select>
  <select id="fSens"><option value="acheter" ${form.sens === 'acheter' ? 'selected' : ''}>J’achète</option><option value="vendre" ${form.sens === 'vendre' ? 'selected' : ''}>Je vends</option></select>
  <select id="fRes">${Object.entries(RES).map(([k, R]) => `<option value="${k}" ${k === form.res ? 'selected' : ''}>${R.icone} ${R.nom}</option>`).join('')}</select></div>
  <div class="ligne" style="margin-top:6px"><label>Quantité/mois <input id="fQte" type="number" min="1" value="${form.qte}" style="width:64px"></label><label>Prix € <input id="fPrix" type="number" min="0.1" step="0.5" value="${form.prix}" style="width:64px"></label>
  <label>Durée <select id="fMois">${[6, 12, 24].map(x => `<option ${x === form.mois ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
  <p><small>${esc(cible.nom)} : solde ${signe(sol(cible))} ${RES[form.res].icone} · vous : ${signe(sol(j))} · prix de référence ${RES[form.res].prix} € · relations ${relationTxt(cible)}${S.embargo(m, cible.id, j.id) ? ' · <span class="mal">embargo</span>' : ''}<br>
  ${tr.raison ? `<span class="mal">${tr.raison}</span>` : tr.cout ? `Il faut poser un ${form.res === 'eau' ? 'aqueduc sous-marin' : 'câble sous-marin'} : ${fmt(tr.cout)} €, payés par vous.` : RES[form.res].reseau ? 'Le câble existe déjà.' : 'Livraison par cargo.'}</small></p>
  <div class="ligne"><span class="doux">Total : ${fmt(form.qte * form.prix)} €/mois</span><button id="fProposer">Proposer</button></div></div>
  <h3>Marché de ${esc(cible.nom)} <small>(${PROFILS[cible.profil]?.nom || ''})</small></h3><table><tr><th></th><th>Solde</th><th>Vend dès</th><th>Achète jusqu’à</th></tr>
  ${Object.entries(RES).map(([k, R]) => { const s = cible.bilan[k].solde, p = S.prixIA(m, cible, j, k); return `<tr><td>${R.icone} ${R.nom.split(' ')[0]}</td><td class="${s < 0 ? 'mal' : s > 0 ? 'bon' : ''}">${signe(s)}</td><td>${s > 0 ? '~' + Math.round(p.vend) + ' €' : '—'}</td><td>${s < 0 ? '~' + Math.round(p.achete) + ' €' : '—'}</td></tr>`; }).join('')}</table><small>Estimations : la rivalité et les relations les font varier.</small>`;
}
function recherche() {
  const T = TECHS.find(x => x.id === j.recherche), dispo = S.techsDispo(j);
  const debloque = (id) => [...Object.entries(TYPES).filter(([, x]) => x.tech === id).map(([, x]) => x.nom), ...Object.keys(TYPES).flatMap(b => specialitesDe(b)).filter(s => s.tech === id).map(s => `${s.icone} ${s.nom}`)];
  return `<h3>Points de recherche : ${Math.floor(j.rp)} 🔬 <small>(+${fmt(j._t.recherche * (1 + (j.bonus?.recherche || 0)))} par mois)</small></h3>
  ${j._t.recherche ? '' : '<p class="mal">Aucun campus en service : bâtissez un campus et spécialisez-le pour chercher.</p>'}
  ${T ? `<div class="carte">En cours : <b>${T.nom}</b> — ${Math.floor(j.rp)} / ${T.cout}<br><progress value="${j.rp}" max="${T.cout}" style="width:100%"></progress></div>` : '<p class="doux">Choisissez une recherche : les points s’accumulent en attendant.</p>'}
  ${dispo.map(x => `<div class="carte"><div class="ligne"><b>${x.nom}</b><button data-tech="${x.id}" ${x.id === j.recherche ? 'disabled' : ''}>${x.id === j.recherche ? 'En cours' : 'Rechercher'} (${x.cout})</button></div><small>${x.desc}${debloque(x.id).length ? '<br>Débloque : ' + debloque(x.id).join(', ') : ''}</small></div>`).join('')}
  <h3>Découvertes</h3>${j.techs.length ? j.techs.map(id => `<div>✅ ${TECHS.find(x => x.id === id).nom}</div>`).join('') : '<small>Aucune.</small>'}
  ${TECHS.filter(x => !j.techs.includes(x.id) && !dispo.includes(x)).map(x => `<div class="doux">🔒 ${x.nom} <small>(après ${(x.requiert || []).map(r => TECHS.find(y => y.id === r).nom).join(', ')})</small></div>`).join('')}`;
}
function archipel() {
  return `<h3>Classement</h3><table><tr><th>Île</th><th>Hab.</th><th>Trésor</th><th>☺</th><th>Rel.</th></tr>${S.classement(m).map((i, k) => `<tr${i === j ? ' style="color:var(--or)"' : ''}><td>${k + 1}. ${esc(i.nom)}</td><td>${fmt(i.pop)}</td><td>${fmt(i.tresor / 1000)} k€</td><td>${Math.round(i.bonheur)}</td><td>${i.ia ? relationTxt(i) : '—'}</td></tr>`).join('')}</table>
  <h3>Les îles rivales</h3>${m.iles.filter(i => i.ia).map(i => `<div class="carte"><div class="ligne"><b>${esc(i.nom)}</b><span>${relationTxt(i)}${S.embargo(m, i.id, j.id) ? ' <span class="mal">⛔ embargo</span>' : ''}</span></div><small>${PROFILS[i.profil]?.nom} · ${i.quartiers.length} quartiers · ${fmt(i.touristes)} touristes · ${i.techs.length} découvertes · ${i.rivalite > 0.6 ? 'très rivale' : i.rivalite > 0.4 ? 'rivale' : 'conciliante'}</small></div>`).join('')}
  <small>Les relations montent avec les contrats et le quartier diplomatique ; elles baissent si vous rompez, refusez souvent ou dominez l'archipel. Sous −50, une île peut décréter un embargo.</small>`;
}
function objectifs() { return `<h3>Objectifs</h3>${OBJECTIFS.map(o => `<div class="carte">${m.objectifs.includes(o.id) ? '✅' : '⬜'} ${o.nom}</div>`).join('')}${m.victoire ? '<p class="bon">🏆 Victoire ! Continuez à bâtir librement.</p>' : ''}`; }
function journal() { return `<h3>Journal</h3>${m.journal.map(x => `<div class="${x.genre}"><small>${MOIS[(x.mois - 1 + 12) % 12].slice(0, 4)}. ${2030 + Math.floor(Math.max(0, x.mois - 1) / 12)}</small> ${esc(x.texte)}</div>`).join('') || '<small>Rien encore.</small>'}`; }
$('#contenu').oninput = (ev) => {
  const id = ev.target.id;
  if (id === 'taux') { S.fixerImpots(j, ev.target.value); ev.target.previousElementSibling.textContent = `Impôts : ${j.taux} %`; majBarre(); return; }
  if (id === 'fQte') form.qte = Math.max(1, Number(ev.target.value) || 1); if (id === 'fPrix') form.prix = Math.max(0.1, Number(ev.target.value) || 0.1);
};
$('#contenu').onchange = (ev) => {
  const id = ev.target.id;
  if (id === 'fIle') form.ile = Number(ev.target.value); if (id === 'fSens') form.sens = ev.target.value; if (id === 'fMois') form.mois = Number(ev.target.value);
  if (id === 'fRes') { form.res = ev.target.value; form.prix = RES[form.res].prix; }
  if (['fIle', 'fSens', 'fRes', 'fMois', 'fQte', 'fPrix'].includes(id)) majCote();
};
$('#contenu').onclick = (ev) => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.id === 'fProposer') { const de = form.sens === 'acheter' ? form.ile : j.id, vers = form.sens === 'acheter' ? j.id : form.ile; const r = S.proposer(m, { de, vers, res: form.res, qte: form.qte, prix: form.prix, mois: form.mois }); message(r.ok ? 'Contrat accepté !' : r.raison, r.ok ? 'bon' : 'mal'); majTout(); }
  else if (b.dataset.accepter) agir(S.accepterProposition(m, Number(b.dataset.accepter)), 'Contrat signé');
  else if (b.dataset.refuser) { S.refuserProposition(m, Number(b.dataset.refuser)); majTout(); }
  else if (b.dataset.rompre) { if (confirm('Rompre ce contrat ? Vos relations avec cette île baisseront.')) { S.annulerContrat(m, Number(b.dataset.rompre)); majTout(); } }
  else if (b.dataset.tech) { S.choisirRecherche(j, b.dataset.tech); majCote(); }
};

// ── La fiche du quartier choisi ──────────────────────────────
function majFiche() {
  const f = $('#fiche'), o = sel != null && S.quartierEn(m, sel);
  if (!o?.q) { f.classList.remove('on'); return; }
  const { q, ile } = o, T = TYPES[q.type], v = S.valeurs(q), moi = ile === j, serv = ile._t.serv.has(q.c), specs = specialitesDe(q.type);
  const ress = (obj, s = '') => Object.entries(obj).filter(([, x]) => x).map(([r, x]) => `${RES[r].icone} ${s}${fmt(x)}`).join(' ');
  let h = `<button class="fermer" data-f="fermer" aria-label="Fermer">✖</button><h2>${icone(q.type)} ${esc(T.nom)} <small>${esc(ile.nom)} · ${etatTxt(q)}${moi && !serv ? ' · <span class="mal">non desservi : reliez-le par une route</span>' : ''}</small></h2>
  <div>${[v.logement && `🏠 ${fmt(v.logement)} logements`, v.emplois && `💼 ${fmt(v.emplois)} emplois`, v.hotel && `🛏️ ${fmt(v.hotel)} lits`, v.attrait && `📸 attrait ${fmt(v.attrait)}`, v.loisir && `🎉 loisir ${fmt(v.loisir)}`, v.recherche && `🔬 ${fmt(v.recherche)}/mois`, v.transport && `🚗 ${fmt(v.transport)}`].filter(Boolean).join(' · ')}</div>
  <div>${ress(v.prod) ? 'Produit ' + ress(v.prod, '+') : ''} ${ress(v.conso) ? ' · Consomme ' + ress(v.conso) : ''} ${ress(v.besoin) ? ' · A besoin de ' + ress(v.besoin) : ''} · Entretien ${fmt(v.entretien)} €/mois</div>
  <h3>Voisinage reçu · cadre <span class="${q.cadre >= 0 ? 'bon' : 'mal'}">${signe(q.cadre || 0)}</span></h3><div>${voisinsTxt(q.recu || {})}</div>
  ${Object.keys(v.voisinage).length ? `<div><small>Répand : ${Object.entries(v.voisinage).map(([g, [I, R]]) => `${VOISINAGE[g].icone} ${VOISINAGE[g].nom} ${I} (${R} case${R > 1 ? 's' : ''})`).join(', ')}</small></div>` : ''}`;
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
  if (moi && q.type !== 'centre') {
    h += `<div class="ligne" style="margin-top:8px"><span></span><span>`;
    if (!T.croit && q.niveau < 3) h += `<button data-f="ameliorer" ${q.etat !== 'actif' || j.tresor < S.coutAmelioration(q) ? 'disabled' : ''}>⬆️ Améliorer (${fmt(S.coutAmelioration(q))} €)</button> `;
    if (q.etat === 'ruine') h += `<button data-f="reconstruire">🏗️ Reconstruire (${fmt(T.cout * 0.4)} €)</button> `;
    h += `<button data-f="demolir">🧨 Démolir</button></span></div>`;
  }
  f.innerHTML = h; f.classList.add('on');
}
$('#fiche').onclick = (ev) => {
  const b = ev.target.closest('button'); if (!b) return; const a = b.dataset.f;
  if (a === 'fermer') { sel = null; majFiche(); }
  else if (a === 'ameliorer') agir(S.ameliorer(m, j, sel), 'Amélioration lancée');
  else if (a === 'reconstruire') agir(S.reconstruire(m, j, sel), 'Reconstruction lancée');
  else if (a === 'specialiser') agir(S.specialiser(m, j, sel, b.dataset.id), 'Spécialité en travaux');
  else if (a === 'retirer') agir(S.despecialiser(m, j, sel, b.dataset.id));
  else if (a === 'demolir' && confirm('Démolir ce quartier ? Rien n’est remboursé.')) { agir(S.demolir(m, j, sel)); sel = null; majFiche(); }
};

// ── La carte du voisinage ────────────────────────────────────
function dessinerCalque() {
  if (calque) { e.scene.remove(calque); calque.dispose?.(); }
  const cases = carte.iles[j.id].cases, mal = VOISINAGE[genreCalque]?.mal;
  calque = new THREE.InstancedMesh(hexGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false }), cases.length);
  const M4 = new THREE.Matrix4(), col = new THREE.Color();
  cases.forEach((c, k) => {
    const cell = grid.cells[c], v = genreCalque ? S.voisinageEn(m, j, c)[genreCalque] || 0 : S.cadreEn(m, j, c, 'residentiel');
    M4.makeTranslation(cell.x, Math.max(cell.h, 0) + 0.05, cell.z); calque.setMatrixAt(k, M4);
    const x = genreCalque ? Math.min(1, v / 4) : Math.max(-1, Math.min(1, v / 10));
    if (genreCalque) col.setRGB(...(mal ? [1, 1 - x * 0.8, 1 - x] : [1 - x, 1, 1 - x * 0.6])); else col.setRGB(x < 0 ? 1 : 1 - x, x < 0 ? 1 + x : 1, x < 0 ? 1 + x : 1 - x * 0.5);
    calque.setColorAt(k, carte.cases[c].sol ? col : col.setRGB(0.4, 0.4, 0.45));
  });
  calque.renderOrder = 15; e.scene.add(calque);
}
function basculerCalque() {
  const ordre = [undefined, null, ...Object.keys(VOISINAGE)], k = ordre.indexOf(calque ? genreCalque : undefined), suivant = ordre[(k + 1) % ordre.length];
  if (suivant === undefined) { if (calque) { e.scene.remove(calque); calque = null; } message('Carte du voisinage masquée'); }
  else { genreCalque = suivant; dessinerCalque(); message(suivant ? `Carte : ${VOISINAGE[suivant].icone} ${VOISINAGE[suivant].nom} (V : suivant)` : 'Carte : cadre de vie pour des logements (vert : bon, rouge : mauvais ; V : suivant)'); }
  $('#bVoisinage').classList.toggle('on', !!calque);
}
$('#bVoisinage').onclick = basculerCalque;

// ── Tout rafraîchir ──────────────────────────────────────────
function majTout() { majBarre(); majPalette(); majCote(); majFiche(); majNoms(); }

// ── Clavier, menu, écrans ────────────────────────────────────
addEventListener('keydown', (ev) => {
  if (!m || ev.target.matches('input, select')) return;
  if (ev.key === ' ') { ev.preventDefault(); vitesse = vitesse ? 0 : 1; majVitesse(); }
  else if (ev.key === '1' || ev.key === '2' || ev.key === '3') { vitesse = [1, 2, 4][ev.key - 1]; majVitesse(); }
  else if (ev.key === 'Escape') { choisirOutil('inspecter'); sel = null; majFiche(); }
  else if (ev.key.toLowerCase() === 'v') basculerCalque();
  else if (ev.key.toLowerCase() === 'r') choisirOutil('route');
  else if (ev.key.toLowerCase() === 'i') choisirOutil('inspecter');
});
$('#bMenu').onclick = () => { $('#menu').classList.add('on'); vitesse = 0; majVitesse(); };
$('#mReprendre').onclick = () => $('#menu').classList.remove('on');
$('#mQualite').value = qualite; $('#mQualite').onchange = (ev) => localStorage.setItem('web_cites:qualite', ev.target.value);
const nouvelle = () => { if (confirm('Abandonner la partie en cours ?')) { localStorage.removeItem(CLE); m = null; removeEventListener('beforeunload', sauvegarder); location.reload(); } };
$('#mNouvelle').onclick = nouvelle; $('#fRecommencer').onclick = nouvelle;
$('#fContinuer').onclick = () => { $('#fin').classList.remove('on'); vitesse = 1; majVitesse(); };

// l'accueil : reprendre, ou choisir son île
function accueil() {
  const sauve = localStorage.getItem(CLE);
  if (sauve) try { const x = JSON.parse(sauve); $('#reprendre').innerHTML = `<p><button id="bReprendre" class="on">▶ Reprendre la partie : ${esc(x.iles[x.joueur].nom)}, ${MOIS[x.mois % 12]} ${2030 + Math.floor(x.mois / 12)}</button></p><h3>Ou une nouvelle partie :</h3>`; $('#bReprendre').onclick = () => demarrer(S.charger(sauve, carte)); } catch { localStorage.removeItem(CLE); }
  $('#choixIles').innerHTML = carte.iles.map((v, k) => {
    const cases = v.cases.map(c => carte.cases[c]), sol = cases.filter(c => c.sol).length, cote = cases.filter(c => c.sol && c.cote).length, fleuve = cases.some(c => c.bordFleuve);
    return `<button data-ile="${k}"><b>${esc(v.nom)}</b><br><small>${sol} cases constructibles · ${cote} sur la côte${fleuve ? ' · un fleuve (barrage possible… et des ponts)' : ''}${sol < 150 ? ' · petite île' : sol > 220 ? ' · grande île' : ''}</small></button>`;
  }).join('');
  $('#choixIles').onclick = (ev) => { const b = ev.target.closest('button'); if (b) demarrer(S.creerMonde(carte, Number(b.dataset.ile), (Math.random() * 2 ** 31) | 0)); };
  $('#accueil').classList.add('on');
  const c = grid.cells[Math.floor(grid.cells.length / 2)]; e.rig.focus(c.x, c.z, 300);
}
$('#chargement').remove();
creerNoms(); accueil();
window.cites = { get monde() { return m; }, S, moisSuivant };
