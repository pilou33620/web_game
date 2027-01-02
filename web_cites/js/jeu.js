// ─────────────────────────────────────────────────────────────
//  Cités de l'archipel : le moteur de rendu (graphismes/, la bibliothèque de web_engine_3D), l'interface, et le lien avec la simulation.
//  Le moteur ne pose que des quartiers (contenu 'quartiers') ; la simulation (simulation.js) décide, ce module reporte son état.
//  L'interface est répartie : panneau.js (onglets), fiche.js, militaire.js, accueil.js, reglages-graphismes.js, commun.js.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../graphismes/three/three.module.js';
import { QUALITY } from '../graphismes/engine/Engine.js';
import { creerVille } from '../graphismes/engine/Ville.js';
import { CORNERS } from '../graphismes/engine/hex.js';
import { makeRng } from '../graphismes/engine/noise.js';
import { setSaison } from '../graphismes/engine/Epoques.js';
import { SAISON, U } from '../graphismes/engine/shared.js';
import { WEATHERS } from '../graphismes/engine/Weather.js';
import { carteArchipel, ILES } from '../graphismes/archipel/carte.js';
import { RES, TYPES, CATEGORIES, ROUTE, VOISINAGE, TECHS } from '../graphismes/ville/donnees.js';
import { specialitesDe } from '../graphismes/ville/specialites.js';
import * as S from '../graphismes/ville/simulation.js';
import * as P from '../graphismes/ville/politique.js'; // politique (lois, opinion, élections)
import { DIRIGEANTS, CLES, attribuer } from '../graphismes/ville/ia/dirigeants.js'; // ia (le socle des dirigeants)
import * as Cons from '../graphismes/ville/ia/conseiller.js'; // ia
import { Tuto } from './tuto.js';
import { centreDe } from './monuments.js'; // (les lieux typiques de chaque ville, dans son centre-ville)
import { apercu, imgApercu } from './apercus.js'; // (les vignettes des quartiers)
import { Roue } from './roue.js';
import { ajouterBrest } from './brest.js'; // (la quatorzième île)
import { tracerEaux, raccorderEaux } from '../graphismes/archipel/fleuves.js'; // (les fleuves et la mer dans les centres-villes)
import { corrigerJournal, retirerSpecialites } from './regles.js'; // (les règles propres à ce jeu, en place dès l'import)
import { installerModeles, lignesDeBus, lignesDeTram } from '../graphismes/modeles/index.js'; // (les quartiers, la nature de près et le décor dessinés par les modèles ; les trams et les bus des quartiers de transports)
import { $, ANNULATIONS, CLE, CLE_CONSEIL, CLE_STYLE, CLE_TUTO, COULEURS, METEO, VENTS, dateTxt, esc, fmt, icone, retenir, signe } from './commun.js';
import { dureeMois, heureFixe, heureTxt, heureVille, installerTemps, meteoVue, saisonVue, suivreTemps, tempsOuvert } from './temps.js'; // (l'heure, les saisons et la météo à l'image)
import { CLE_DEMARRAGE, G, PRESETS, banc, choisirPreset, descendu, enregistrerGraphismes, majGraphismes, nomGraphismes } from './reglages-graphismes.js';
import { DIR_ICONE, majCote, majCoteHorsSaisie, montrerOnglet, onglet, oublierReglage, vuePensees } from './panneau.js';
import { majFiche } from './fiche.js';
import { boutonArbre } from './arbre.js';
import { boutonsEvacuer, jouerSecours, legende, majForet, peindreRisque } from './secours.js';
import { legendeVie, peindreVie } from './habitants.js';
import { ouvrirChoix, pastilleChoix } from './choix.js';
import { ouvertureSeule, ouvrirAnnee, pastilleSecheresse } from './annee.js';
import { pastilleVote } from './conseil.js';
import { majPastilles, suivrePastilles, urgence } from './besoins.js';
import { oublierForces } from './militaire.js';
import { avionsVus } from './vols.js';
import { preparerMessages, suivreMessages } from './messages.js';
import { majPourquoi, fermerPourquoi } from './pourquoi.js';
import { camionsVus, livreesVues, peindreLignes, peindreTrafic, vuesRues, cyclable, elargir, pietonne, installerSuivi, oublierSuivi, vueFerry, vueLigne } from './transports.js'; // transports
import { typeVu } from './littoral.js';
import { effetTxt, fermerAvant, majAvant, motifPause, proposer } from './aides.js'; // (l'effet avant de bâtir, la pause automatique)
import { montrerPrevoyance, pastillePrevoir } from './prevoir.js';
import { montrerPluie } from './pluie.js';
import { bulleSousSol, sousLigne, montrerSousSol, peindreSousSol } from './soussol.js'; // (mines, électricité, rues en travaux)
import { acheveesCeMois, descMerveille, etapeTxt, etatVu, paletteMerveilles, visible } from './merveilles.js';
import { accueil, graineDe, majSauvegardes } from './accueil.js';
import { introEnCours, introFinie } from './intro.js'; // (le film joué pendant le chargement)
import { annoncer, nomEtape, progres } from './etapes.js';
import { jouerGrand, pastilleGrand } from './idees.js';
addEventListener('error', (ev) => { // une erreur avant la fin du chargement : le dire, au lieu de rester sur « Préparation de l'archipel »
  const c = $('#chargement'); if (!c) return; c.style.flexDirection = 'column'; c.style.gap = '12px'; c.style.textAlign = 'center';
  c.innerHTML = `Le chargement a échoué : ${esc(ev.message || 'erreur inconnue')}<br><button id="chargementReessayer">Réessayer avec des graphismes plus légers</button>`;
  $('#chargementReessayer').onclick = () => location.reload();
});
// ── Le temps : la date avance jour par jour avec le mois (`acc` : la part du mois écoulée, de 0 à 1), et une journée entière passe à l'écran ──
const joursDe = (k) => new Date(2030 + Math.floor(k / 12), k % 12 + 1, 0).getDate(), jourDuMois = () => 1 + Math.floor(acc * joursDe(m.mois)), dateJour = () => `📅 ${jourDuMois()} ${dateTxt(m.mois)}`;
/** Le temps qui reste avant le début du mois `mois`, en jours. */
function joursAvant(mois) { let n = 1 - jourDuMois(); for (let k = m.mois; k < mois; k++) n += joursDe(k); return `${Math.max(1, n)} jour${n > 1 ? 's' : ''}`; }
let heureVue = 10, imageHeure = 0;
/** L'heure de la ville, pour la lumière, l'horloge et la circulation : une journée par mois, ou l'heure choisie par le joueur (temps.js). Le banc d'essai : la fin d'après-midi. */
const heureJour = () => (m?.banc ? 14.8 : heureVille(m?.mois ?? 0, acc));
/** La circulation de l'heure : pleine le matin et le soir, presque rien la nuit (le banc d'essai : l'heure de pointe). */
let heureRues = -1;
function majRues(force) {
  const h = m.banc || !m.vie ? 8 : Math.floor(heureJour()) % 24; if (h === heureRues && !force) return; heureRues = h;
  e.vehicles.charge = new Map(m.iles.flatMap(i => [...S.chargeRoutes(m, i, h)])); e.vehicles.presence = m.vie ? S.presence(h) : 1;
}
/** La météo du moment à l'écran et dans la barre : averses et éclaircies se suivent au fil du mois (S.cielA). */
function majCiel() {
  const t = S.cielA(m, acc), vu = meteoVue() || m.banc ? t : 'clair'; if (e.weather.current !== vu) e.weather.set(vu); // (dessin coupé : ciel clair à l'écran, mais l'icône et la partie gardent la vraie météo)
  const el = $('#meteoTxt'), x = (METEO[t] || '☀️').split(' ')[0]; if (el.textContent !== x) el.textContent = x;
}

// ── Le moteur ────────────────────────────────────────────────
const grid = carteArchipel({ terrasses: true });
ajouterBrest(grid); tracerEaux(grid); S.rogner(grid, 12); // (la mer s'arrête à 12 cases des terres ; les parties d'avant s'y adaptent au chargement)
const e = creerVille($('#app'), grid, { ...(banc ? { quality: 'haute' } : { quality: G.preset, reglages: G.reglages }), routes: 'avenues', graine: 'archipel' }); // (la scène de la ville : Ville.js du moteur)
e.rig.maxDist = Math.round(3.4 * grid.extent); // (de tout là-haut, l'archipel remplit l'écran : la mer s'arrête douze cases au large)
e.scene.remove(e.weather.rainbowMesh); // (pas d'arc-en-ciel dans ce jeu)
window.hexa = e; raccorderEaux(e);
const carte = S.carteDepuisGrille(grid, ILES);
installerModeles(e, ILES, { graine: 'archipel' });
e.ambiance.setHour(10); e.ambiance.speed = 0; e.ambiance.clairDeLune = 1; // (la nuit, on voit encore la ville pour jouer)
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
let m = null, j = null, vitesse = 1, acc = 0, outil = { mode: 'inspecter', type: null }, sel = null, charge = false, ferriesPoses = '', relaisPoses = '', vivantPose = '', trainsPoses = '', militairePose = '';
const rngVue = makeRng('web_cites:vue'); // le hasard des visuels (arbres, voitures) : le moteur attend son générateur (pick, int…)
e.ville.rng = rngVue; // (les arbres qui repoussent tirent du même hasard)
const form = { ile: null, sens: 'acheter', res: 'elec', qte: 10, prix: 12, mois: 12, montant: 20000, duree: 60 };
const pile = [], refaits = []; // instantanés (S.sauver) pour annuler et refaire ; vidés quand un mois passe

/** Un message passager ; c : la case où il se passe (le toucher y mène). */
function message(texte, genre = '', c = null) {
  const d = document.createElement(c == null ? 'div' : 'button'); d.className = 'toast ' + genre; d.textContent = c == null ? texte : `${texte} 📍`; if (c != null) d.onclick = () => { d.remove(); montrer(c, true); }; $('#messages').appendChild(d);
  setTimeout(() => d.remove(), 4600); while ($('#messages').children.length > 4) $('#messages').firstChild.remove();
}
/** Une carte postale : la vignette d'un quartier et une ligne, comme un message (un peu plus longtemps). */
function postale(src, texte) {
  if (!src) return message(texte, 'bon');
  const d = document.createElement('div'); d.className = 'toast postale'; d.innerHTML = `${imgApercu(src)}<span>${esc(texte)}</span>`; $('#messages').appendChild(d);
  setTimeout(() => d.remove(), 7000); while ($('#messages').children.length > 4) $('#messages').firstChild.remove();
}
/** Une action du joueur : f() la fait et rend '' ou la raison du refus. Réussie, elle peut s'annuler. */
function agir(f, ok) {
  const avant = S.sauver(m), haut = m.journal[0], raison = f();
  if (raison) { message(raison, 'mal'); return false; }
  empiler(avant);
  for (const l of m.journal) { if (l === haut) break; if (l.mois === m.mois) l.mois++; } // (le journal date ses lignes du mois écoulé : ce que fait le joueur est de ce mois-ci)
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
      const cell = grid.cells[q.c]; vus.add(q.c); if (q.type === 'centre') e.modeles.etape(cell, q.rang || 0); e.modeles.ternir(cell, S.usure(q));
      if (q.type !== 'vagues') Vi.poser(cell, typeVu(q), { specialites: q.type === 'centre' ? centreDe(ile.nom) : q.specs.slice(0, S.slots(q)), etat: TYPES[q.type].merveille ? etatVu(q) : q.etat === 'actif' ? 'niveau' + Math.min(3, q.niveau) : q.etat, animer: charge }); // (la base militaire a 5 niveaux, son modèle 3)
      if (q.type === 'spatioport' && q.etat === 'actif' && !q.lance) { q.lance = true; if (charge) setTimeout(() => Vi.evenement('lancement', cell), 1500); }
    }
    for (const r of ile.routes) { vus.add(r); Vi.route(grid.cells[r]); }
    for (const r of ile.routes) { Vi.avenue(grid.cells[r], ile.avenues.includes(r)); Vi.pietonne(grid.cells[r], !!ile.pietonnes?.includes(r)); Vi.cyclable(grid.cells[r], !!ile.cyclables?.includes(r)); } // transports
  }
  for (const it of [...e.buildings.items.values()]) if (!vus.has(it.cell.i)) Vi.retirer(it.cell);
  for (const c of grid.cells) if (c.road && !vus.has(c.i)) Vi.route(c, false);
  const Ve = e.vehicles; majRues(true); // (la circulation : plus de voitures, et plus lentes, là où ça bouchonne)
  Ve.camions = camionsVus(); { const P = m.iles.flatMap(i => i.quartiers.filter(q => q.relais && q.etat === 'actif').map(q => q.c)), k = P.join(); if (k !== relaisPoses) { relaisPoses = k; e.relais.set(P); } } // transports
  vuesRues(); e.avions.set(m.vie ? avionsVus() : []); e.toits.set(m.iles.flatMap(i => i.quartiers.filter(q => q.toit && q.etat === 'actif').map(q => [q.c, q.toit]))); // (les feux, les vols, les toits vivants)
  { const N = m.iles.flatMap(i => { const ouvert = S.nuitEn(i); return i.quartiers.filter(ouvert).map(q => q.c); }), A = m.vie ? S.animauxVus(m) : [], k = JSON.stringify([N, A, N.map(c => e.nocturne.tour(grid.cells[c]))]); if (k !== vivantPose) { vivantPose = k; e.nocturne.set(N); e.especes.set(A); } e.ambiances.set(m.iles.flatMap(i => i.quartiers.filter(q => q.etat === 'actif' && (q.rats || q.robots || q.caractere)).map(q => ({ c: q.c, id: q.rats ? 'rats' : q.robots ? 'robots' : q.caractere })))); } // (enseignes de nuit, animaux revenus, robots et rats)
  { const Q = m.iles.flatMap(i => i.quartiers), cases = (f) => Q.filter(f).map(q => q.c); Vi.eteindre(cases(q => q.eteint)); Vi.blanchir(cases(q => q.blanc)); Vi.assecher(m.iles.flatMap(i => (i.restrictions || []).flatMap(id => (id === 'jardins' ? [] : i.quartiers.filter(S.RESTRICTIONS[id].qui).map(q => q.c))))); // (coupures de courant, mer qui monte, été à la plage)
    e.littoral.set({ inondes: cases(q => q.inonde && q.type !== 'marais'), sureleves: cases(q => q.sureleve), digues: cases(q => q.digue), plages: m.iles.flatMap(i => S.plages(m, i)), regates: m.iles.filter(i => S.regate(m, i)).map(i => i.quartiers.find(q => ['tourisme', 'port'].includes(q.type) && q.etat === 'actif' && !q.inonde).c), peche: m.iles.filter(i => !i.tempete && !i.abri?.includes('bateaux')).flatMap(i => i.quartiers.filter(q => q.bateaux && q.etat === 'actif' && !q.inonde).map(q => [q.c, Math.min(q.bateaux, S.placesPeche(q)), Math.round(S.poisson(i) * 10) / 10])), mines: m.iles.flatMap(i => S.plateforme(i)?.c ?? []) }); }
  if (m.vie) { const N = m.iles.flatMap(i => i.quartiers.filter(q => q.enneige).map(q => q.c)), gel = S.gele(m), chasse = gel ? m.iles.flatMap(i => { const R = i.routes.filter(r => grid.cells[r].n.some(v => v?.road)), n = Math.min(S.equipesNeige(i), R.length); return Array.from({ length: n }, (_, k) => R[Math.floor((k + 0.5) * R.length / n)]); }) : []; // (les chasse-neige, répartis dans les rues)
    e.hiver.set(meteoVue() ? { enneiges: N, chasse } : { enneiges: [], chasse: [] }); montrerPrevoyance(e); e.reseaux.set({ tuyaux: m.iles.flatMap(i => S.tuyaux(m, i)), lignes: montrerSousSol(e) }); } // (et les mines, les machines à vagues, les rues en travaux, les pylônes : soussol.js)
  { const f = P.FETES[m.mois % 12]?.[0], F = new Set(m.iles.filter(i => i.evts?.[f]).map(i => i.id)); e.fetes.set(F.size ? f : '', c => F.has(carte.cases[c.i].ile)); } // (les rues décorées des îles en fête)
  montrerPluie(e); // (les rues inondées, la boue, les citernes, les arbres qui grandissent)
  // les voitures, à l'heure de pointe : la foule dans l'île du joueur (240 au plus : moins d'une milliseconde), quelques-unes dans les autres
  for (const mien of [true, false]) {
    const la = (c) => (!!j && m.carte.cases[c.i].ile === j.id) === mien, iles = m.iles.filter(i => (i === j) === mien); let pointe = 0; for (const i of iles) for (const x of S.chargeRoutes(m, i).values()) pointe += x;
    const autos = Ve.cars.filter(c => !c.ligne && la(c.c || c.a)), voulues = Math.round(grid.cells.filter(c => c.road && la(c)).length / 4 + iles.reduce((s, i) => s + i.quartiers.length, 0) / 6 + (mien && m.vie ? Math.min(240, pointe * 6) : pointe / 6));
    if (autos.length < voulues - 4) Ve.addCars(voulues - autos.length, rngVue, undefined, la);
    else if (autos.length > voulues + 8) { const trop = new Set(autos.slice(voulues)); for (const c of trop) c.g.userData.lots.forEach(L => L.k--); Ve.cars = Ve.cars.filter(c => !trop.has(c)); }
  }
  // la météo, la pollution et le vent, les ferries : l'état du mois (pas à chaque image)
  majCiel();
  const saison = saisonVue(S.SAISONS.indexOf(S.saison(m.mois % 12))); if (SAISON.v !== saison) setSaison(e, saison); // (quatre fois par an, et au chargement : feuillage, champs, terrain, décor des routes)
  e.pollution.set(S.pollutionCases(m)); if (m.vent) e.pollution.vent(m.vent.angle, m.vent.force);
  const f = S.lignes(m).filter(([a, b]) => S.ferry(m, a, b)).map(([a, b]) => [portDe(m.iles[a]), portDe(m.iles[b]), vueFerry(m.iles[a], m.iles[b])]), k = JSON.stringify(f);
  if (k !== ferriesPoses) { ferriesPoses = k; e.ferries.set(f); }
  const tr = m.iles.flatMap(i => (i.trains || []).map(l => ({ ...l, genre: genreLigne(i, l) }))), trams = m.iles.flatMap(i => [...i._t.tram.map(l => l.cases), ...lignesDeTram(e, i)]), busVus = m.iles.map(i => lignesDeBus(e, i)), bus = m.iles.flatMap((i, k) => [...i._t.bus.map(l => l.cases), ...busVus[k]]);
  const vues = (g, L) => m.iles.map(i => L(i).map(l => vueLigne(i, g, l))), vT = vues('train', i => i.trains || []).flat(), vB = vues('bus', i => i._t.bus).flatMap((L, k) => [...L, ...busVus[k].map(() => ({ n: 2 }))]), vR = m.iles.flatMap(i => [...i._t.tram.map(l => vueLigne(i, 'tram', l)), ...lignesDeTram(e, i).map(() => null)]); // transports (dans l'ordre de tr, bus et trams)
  Ve.livrer(livreesVues()); const kt = JSON.stringify([m.iles.map(S.livree), vT, vB, vR, tr.map(l => [l.cases, l.genre]), trams, bus, trams.flat().map(c => [grid.cells[c].building?.variant, grid.cells[c].building?.liens])]); // (les rues des quartiers traversés par un tram changent avec leur modèle)
  if (kt !== trainsPoses) { trainsPoses = kt; poserTrains(tr, trams, bus, vT, vR, vB); }
  Vi.refaire(); // (après les lignes : elles changent le dessin des routes, qu'on ne refait ainsi qu'une fois)
  synchroniserMilitaire();
  majForet(); // (feux de forêt et forêt brûlée : secours.js)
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
  m = monde; moisAVoir = moisEnCours = null; j = m.iles[m.joueur]; form.ile = m.iles.find(i => i.ia).id; sel = null; pile.length = refaits.length = 0; oublierReglage(); compris = ''; vuePensees.ile = null;
  for (const ile of retirerSpecialites(m)) S.calculer(m, ile); // (une sauvegarde d'avant : sans les spécialités disparues)
  attribuer(m); // ia (une sauvegarde d'avant les dirigeants : tirés maintenant ; sinon rien)
  charge = false; synchroniser(); charge = true;
  for (const x of document.querySelectorAll('#choix, #annee, #annonce')) x.remove(); choisirOutil('inspecter'); oublierSuivi(); oublierForces(); // (rien de la partie d'avant)
  tuto.arreter(false); // (une autre partie : sans le tutoriel)
  const c = grid.cells[(j || m.iles[0]).quartiers[0].c]; e.rig.tilt = e.rig.goalTilt = 0.45; e.rig.focus(c.x, c.z + 2, 40); // (vue plongeante sur le centre-ville et l'île autour)
  for (const x of document.querySelectorAll('.ecran')) x.classList.remove('on');
  document.body.classList.add('enjeu'); document.body.classList.toggle('spectateur', !j); document.body.classList.toggle('militaire', !!m.militaire); document.body.classList.toggle('vie', !!m.vie && !!j); disposer();
  for (const o of $('#sCalque').options) { if (o.value === 'defenses') o.hidden = !m.militaire; if (VIE.includes(o.value)) o.hidden = !m.vie; }
  visite = !j; tVisite = 0; iVisite = -1; ileVue = 0; aVoir = []; cible = { x: c.x, z: c.z + 2 };
  acc = 0; heureVue = heureJour(); e.accidents.clear(); e.police.clear(); preparerCasses(); preparerMessages(true); // (on commence le matin)
  creerNoms(); motifPause(true); majTout(); vitesse = 1; majVitesse();
}
let pleinDit = false; // (le stockage plein n'est signalé qu'une fois, jusqu'à la prochaine sauvegarde réussie)
function sauvegarder() { finirMois(); if (m && !m.banc && j) try { localStorage.setItem(CLE, S.sauver(m)); pleinDit = false; } catch { if (!pleinDit) message('Sauvegarde automatique impossible : stockage plein', 'mal'); pleinDit = true; } }
addEventListener('beforeunload', sauvegarder); addEventListener('pagehide', sauvegarder); // (pagehide : les tablettes ne préviennent pas toujours par beforeunload)
document.addEventListener('visibilitychange', () => { if (document.hidden) sauvegarder(); }); // (une app passée derrière : l'iPad peut fermer l'onglet ensuite, sans rien dire)

/** Un mois : la simulation, puis ce qu'on en voit. En jeu, la boucle étale le calcul sur plusieurs images (moisEnCours, 6 ms chacune) puis le montre à la suivante (moisAVoir), pour ne pas figer. */
const moisSuivant = () => { finirMois(); if (moisAVoir) montrerMois(moisAVoir); moisEnCours = simulerMois(); finirMois(); montrerMois(moisAVoir); };
let moisAVoir = null, moisEnCours = null;
/** Le calcul du mois, jusqu'au bout ou pendant ms millisecondes. */
function finirMois(ms = Infinity) { const t = performance.now(); while (moisEnCours && performance.now() - t < ms) if (moisEnCours.next().done) moisEnCours = null; }
for (const t of ['pointerdown', 'pointerup', 'click', 'keydown', 'input', 'change']) addEventListener(t, () => finirMois(), true); // (avant tout geste du joueur : rien ne touche à un mois à moitié calculé)
function* simulerMois() {
  const avant = m.journal.length ? m.journal[0] : null, niv = new Map(j?.quartiers.map(q => [q.c, q.niveau]));
  yield* S.moisParEtapes(m); corrigerJournal(m); pile.length = refaits.length = 0; oublierReglage(); moisAVoir = { avant, niv };
}
function montrerMois({ avant, niv }) {
  moisAVoir = null; synchroniser(); majTout(); jouerCatastrophes(); jouerFetes();
  preparerCasses(); preparerMessages(); jouerSecours(); // (les secours partent, la sirène des évacués)
  if (!j) { // spectateur : la visite va d'abord voir les événements du mois (catastrophes, grèves, élections, faillites) ; à la fin, le podium
    const ev = [...acheveesCeMois(), ...(m.combats || []).map(k => ({ ile: k.ile ?? carte.cases[k.cell].ile, c: k.cell })), ...m.evenements.filter(x => !['canicule', 'secheresse'].includes(x.type)), ...m.journal.filter(x => x.mois === m.mois && /^(Élections|Faillite)/.test(x.texte))]; // (les batailles d'abord)
    aVoir = [...new Map(ev.filter(x => m.iles[x.ile]).map(x => [x.ile, { ile: x.ile, c: x.zone?.[0] ?? x.c }])).values()];
    if (aVoir.length) tVisite = Math.min(tVisite, 1);
    if (m.mois >= m.fin) podium();
    return;
  }
  const etape = m.evenements.find(x => x.type === 'stade' && x.ile === j.id); if (etape) annoncer(etape.stade);
  if (!j.choix) $('#choix')?.remove(); else if (m.evenements.some(x => x.type === 'choix' && x.ile === j.id)) ouvrirChoix();
  for (const x of m.journal.slice(0, m.journal.indexOf(avant) < 0 ? 3 : Math.min(3, m.journal.indexOf(avant)))) if (!etape || !x.texte.startsWith('🎉')) message(x.texte, x.genre); // (l'étape a déjà sa carte)
  for (const q of j.quartiers.filter(q => q.etat === 'actif' && !q.rang && niv.has(q.c) && q.niveau > niv.get(q.c)).slice(0, 2)) // (deux au plus par mois)
    postale(apercu(q.type, q.niveau, q.specs.slice(0, S.slots(q)), j.nom), `${icone(q.type)} ${TYPES[q.type].nom} : niveau ${q.niveau} !`);
  for (const f of acheveesCeMois()) if (f.ile === j.id) { // (la vôtre : une carte postale, la caméra y va, sans fiche par-dessus)
    const c = grid.cells[f.c]; postale(apercu(f.type), `✨ ${TYPES[f.type].nom} est à vous !`); e.rig.focus(c.x, c.z, 7); e.rig.goalTilt = 0.6; fermerFiche();
  }
  if (m.mois % 3 === 0) sauvegarder();
  const gouv = j.quartiers.find(q => q.type === 'gouvernement' && q.etat === 'actif'); // (le cortège part de la place du gouvernement)
  if ((j.evts.greve || j.evts.manif) && gouv) e.quartiersVie.evenement('cortege', grid.cells[gouv.c]);
  else if (j.evts.match) e.quartiersVie.evenement('match'); // (le match de la simulation : politique.js)
  if (m.evenements.some(x => x.type === 'epidemie' && x.ile === j.id)) { montrerOnglet('besoins'); $('#contenu').scrollTop = 0; } // (les premiers malades : les mesures à prendre)
  if (m.evenements.some(x => x.type === 'secheresse' && x.ile === j.id && x.manque)) { montrerOnglet('besoins'); $('#contenu').scrollTop = 0; } // (il manque de l'eau : qui se prive)
  if (m.evenements.some(x => (x.type === 'smog' || (x.type === 'grandfroid' && x.bloques)) && x.ile === j.id)) { montrerOnglet('besoins'); $('#contenu').scrollTop = 0; } // (la neige ou la fumée : que faire)
  { const d = m.evenements.find(x => x.type === 'decouverte' && x.ile === j.id); if (d) { e.quartiersVie.evenement('fete', grid.cells[j.quartiers[0].c]); montrerOnglet('recherche'); $('#contenu').scrollTop = 0; } } // (vos chercheurs ont trouvé : feu d'artifice)
  if (m.evenements.some(x => x.type === 'orage' && x.ile === j.id && x.noyes)) { montrerOnglet('secours'); $('#contenu').scrollTop = 0; } // (des rues inondées : où nettoyer d'abord)
  if (m.evenements.some(x => x.type === 'depart' && x.ile === j.id)) { montrerOnglet('besoins'); $('#contenu').scrollTop = 0; } // (une usine veut partir : que répondre)
  if (ouvertureSeule() && m.evenements.some(x => x.type === 'annee' && x.ile === j.id)) ouvrirAnnee(); // (le 1er janvier)
  if (j.mandat.mois === m.mois) { montrerOnglet('politique'); $('#contenu').scrollTop = 0; } // (le soir des élections : le résultat)
  { const p = motifPause(); if (p && vitesse) { vitesse = 0; majVitesse(); message(`⏸️ Pause : ${p}. ▶ pour continuer`, 'mal'); } } // (aides.js)
  if (m.victoire && !m.victoireVue) { m.victoireVue = true; fin(`<h2>🏆 Victoire !</h2><p>${esc(j.nom)} a atteint tous ses objectifs en ${Math.floor(m.mois / 12)} ans et ${m.mois % 12} mois. L'archipel vous regarde avec envie… et la partie continue si vous le voulez.</p>`); }
  if (m.faillite && !m.failliteVue) { m.failliteVue = true; fin(`<h2>💸 Faillite</h2><p>Le découvert de ${esc(j.nom)} a dépassé le seuil de faillite : les créanciers prennent le pouvoir, la partie est perdue. Vous pouvez continuer en bac à sable (sans victoire possible), charger une sauvegarde ou recommencer.</p>`); }
}
/** Les catastrophes du mois à l'image (m.evenements : la zone de chacune, les quartiers noyés ou secoués). */
// un train a pris une voiture sur un passage à niveau (Vehicles.heurter) : rare, et sans effet sur la ville ; l'hôpital et la caserne de l'île envoient leurs secours
e.on('accident', ({ cell, secours }) => {
  const i = m?.iles[carte.cases[cell.i]?.ile]; if (!i || (i !== j && j)) return;
  const qui = [secours.includes('ambulance') && 'l’ambulance', secours.includes('pompiers') && 'les pompiers'].filter(Boolean).join(' et ');
  message(`💥 Accident au passage à niveau${j ? '' : ` de ${i.nom}`} : ${qui ? `${qui} ${qui === 'l’ambulance' ? 'arrive' : 'arrivent'}` : 'ni hôpital ni caserne pour envoyer des secours'}`, 'mal');
});
function jouerCatastrophes() {
  const K = e.catastrophes, cell = (c) => grid.cells[c], noyes = m.evenements.filter(x => x.type === 'inondation').map(x => cell(x.c));
  for (const x of m.evenements) {
    if (x.zone?.length) { const z = x.zone.map(cell); if (x.type === 'eruption') K.eruption(z[0]); else if (x.type === 'grondement') K.eruption(z[0], { force: 0.4, duree: 8 }); else if (x.type === 'tornade') K.tornade(z); else if (x.type === 'razdemaree') K.vague(z); }
    else if (x.type === 'collision') { const c = cell(x.c), T = e.rig.target; if (x.ile === j?.id || Math.hypot(c.x - T.x, c.z - T.z) < Math.max(12, e.rig.dist)) e.accidents.collision(c); }
    else if (x.type === 'lancement') { const c = cell(x.c); e.ville.evenement('lancement', c, { rate: !x.ok }); if (j && x.ile === j.id) { e.rig.focus(c.x, c.z, 9, c.h); e.rig.goalTilt = 0.5; } } // (le vôtre : la caméra y va)
    else if (x.type === 'seisme') { const c = cell(x.c); for (let k = 0; k < 14; k++) e.particles.emit('dust', c.x + (Math.random() - 0.5), c.h + 0.1, c.z + (Math.random() - 0.5)); } // (un nuage de gravats)
  }
  if (noyes.length) K.vague(noyes);
  const T = e.rig.target, F = m.evenements.filter(x => x.type === 'foudre').map(x => cell(x.c)).filter(c => Math.hypot(c.x - T.x, c.z - T.z) < Math.max(12, e.rig.dist)), monde = m; // (les éclairs du mois, là où l'on regarde, l'un après l'autre)
  if (meteoVue()) F.forEach((c, k) => setTimeout(() => { if (m === monde) { const [x, y, z] = e.prevoyance.cible(c); e.weather.strike(x, z, y); } }, 400 + k * 1100));
}
/** Les cambriolages de ce mois (graphismes/ville/voleurs.js) : la course-poursuite se joue à la nuit tombée (tout de suite si le joueur a figé l'heure), chez lui et là où il regarde ; le journal en donne la fin le mois suivant. */
let casses = [];
const nuitTombee = () => { const h = heureJour(); return h >= 20 || h < 5; };
function preparerCasses() { casses = m.vie && !m.banc ? m.iles.flatMap(i => (i.casses || []).map(x => ({ ...x, ile: i.id }))) : []; }
function jouerCasses() {
  const T = e.rig.target, L = casses; casses = []; for (const x of L) { const c = grid.cells[x.c], moi = x.ile === j?.id; if (!c.building) continue; /* (démoli avant la nuit) */ if (!moi && Math.hypot(c.x - T.x, c.z - T.z) > Math.max(12, e.rig.dist)) continue; e.police.vol(c, { arrete: x.arrete }); if (moi) message(`🥷 Cambriolage ! ${x.de == null ? 'La ville n’a pas de police' : 'La police part à sa poursuite'}`, 'mal', x.c); }
}
/** La fête du mois au centre-ville (P.FETES) et l'hôpital de campagne d'une épidémie : chez le joueur, et sur l'île que regarde la caméra. */
function jouerFetes() {
  const T = e.rig.target, mois = dureeMois() / Math.max(1, vitesse), loin = (i) => { const c = grid.cells[i.quartiers[0].c]; return Math.hypot(c.x - T.x, c.z - T.z); };
  for (const i of new Set([j, m.iles.reduce((a, b) => (loin(b) < loin(a) ? b : a))])) {
    if (!i) continue; const f = P.FETES[m.mois % 12]?.[0], q = (type) => i.quartiers.find(q => q.type === type && q.etat === 'actif'), c = q('centre'), h = q('hopital');
    if (c && i.evts[f]) e.quartiersVie.evenement(f, grid.cells[c.c], { ...(f === 'noel' && { duree: mois }) });
    if (h && i.epidemie?.taux) e.quartiersVie.evenement('epidemie', grid.cells[h.c], { duree: mois + 1 });
    jouerGrand(i, mois); // idees
  }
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
installerSuivi(); // transports
function reprendreVisite() { visite = true; tVisite = 0; fermerFiche(); majCote(); }
function libre() { if (!visite) return; visite = false; majCote(); }
for (const [el, t] of [[e.renderer.domElement, 'pointerdown'], [e.renderer.domElement, 'wheel'], [bulleCam, 'pointerdown']]) el.addEventListener(t, libre);
/** La caméra sur la case c, et sa fiche. */
function voirCase(c) { libre(); const k = grid.cells[c]; e.rig.focus(k.x, k.z, 7); sel = c; majFiche(); }
/** Ouvre la fiche du quartier de la case c ; aller : la caméra y va. */
function montrer(c, aller) { if (aller) return voirCase(c); sel = c; majFiche(); }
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
  $('#pRelancer').onclick = () => regarder(graineDe(''), { difficulte: m.difficulte, catastrophes: m.catastrophes, militaire: m.militaire, stades: m.stades, vie: m.vie }, m.fin);
}

e.on('frame', (dt) => {
  if (m) {
    const d = dateJour(), el = $('#pDate'); if (el.textContent !== d) { el.textContent = d; for (const b of document.querySelectorAll('[data-jours]')) b.textContent = joursAvant(+b.dataset.jours); } majCiel(); majRues();
    const h = heureTxt(heureJour()), eh = $('#pHeure'); if (eh.textContent !== h) { eh.textContent = h; if (tempsOuvert()) suivreTemps(); }
    suivreMessages(heureJour()); if (casses.length && (nuitTombee() || heureFixe())) jouerCasses();
    heureVue += (((heureJour() - heureVue) % 24 + 36) % 24 - 12) * Math.min(1, dt * 3); if (++imageHeure % 5 === 0) e.ambiance.setHour(heureVue); // (en douceur quand on change de réglage ; une image sur cinq, au rythme des ombres du moteur : le soleil va vite, elles seraient sinon recalculées à chaque image)
  }
  if (m && moisEnCours) finirMois(6); else if (m && moisAVoir) return montrerMois(moisAVoir);
  if (!m || !vitesse) return;
  acc += Math.min(dt, 0.25) * vitesse / dureeMois();
  if (acc >= 1) if (moisEnCours) acc = 0.9999; else { acc = 0; moisEnCours = simulerMois(); } // (le calcul du mois traîne : le dernier jour dure)
});
function majVitesse() { for (const b of document.querySelectorAll('#barre [data-v]')) b.classList.toggle('on', Number(b.dataset.v) === vitesse); }
for (const b of document.querySelectorAll('#barre [data-v]')) b.onclick = () => { vitesse = Number(b.dataset.v); majVitesse(); };
/** Un réglage du temps ou de la météo a changé : seule l'image suit. */
installerTemps(heureJour, (quoi) => {
  if (!m) return; if (quoi === 'saison' || quoi === 'meteo') synchroniser();
  if (quoi === 'meteo' && !meteoVue()) { const { name, ...clair } = WEATHERS.clair; Object.assign(e.weather.s, clair, { wind: e.weather.s.wind, level: 0, ice: 0 }); U.uSnow.value = U.uWet.value = U.uFrost.value = U.uDry.value = 0; } // (la neige et les flaques disparaissent tout de suite)
});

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
const raisonDemolir = (o) => o?.ile === j && o.q !== j.quartiers[0] && !TYPES[o.q?.type]?.sauvage ? '' : 'Rien à démolir chez vous';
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
      + (raison ? '' : effetTxt(outil.type, cell.i) + bulleSousSol(outil.type, cell.i)) + (chez && !raison ? `<br>${voisinsTxt(v)}<br>Cadre de vie ici : <b class="${cadre >= 0 ? 'bon' : 'mal'}">${signe(cadre)}</b>` : '');
  } else if (mode === 'defense') { // militaire : une défense, sa portée à l'aperçu
    const D = S.DEFENSES[outil.type], p = S.porteeDefense(j), n = j.quartiers.filter(q => S.dist(carte.cases[q.c], C) <= p).length;
    raison = S.peutPoserDefense(m, j, outil.type, cell.i); e.militaire?.portees?.(true, cell.i);
    html = `<b>${D.icone} ${esc(D.nom)}</b> · ${fmt(D.cout)} €<br>Portée ${p} case${p > 1 ? 's' : ''} : protège ${n} quartier${n > 1 ? 's' : ''}<br>${raison ? `<span class="mal">${esc(raison)}</span>` : '<span class="bon">Toucher pour poser</span>'}`;
  } else if (mode === 'route') {
    raison = raisonRoute(C, o);
    html = `🛣️ Route · ${C.fleuve ? ROUTE.cout * 4 + ' € (pont)' : ROUTE.cout + ' €'}<br>${raison ? `<span class="mal">${raison}</span>` : ''}`;
  } else if (mode === 'avenue') { // transports
    raison = S.peutElargir(m, j, cell.i);
    html = `↔️ Avenue · ${fmt(S.coutAvenue(m, cell.i))} €<br>${raison ? `<span class="mal">${esc(raison)}</span>` : `<span class="bon">+${fmt(S.AVENUE.transport)} de capacité</span>, plus de bruit pour les voisins`}`;
  } else if (mode === 'pietonne') {
    raison = S.peutPietonniser(m, j, cell.i);
    html = `🚶 Rue piétonne · ${fmt(S.PIETONNE.cout)} €<br>${raison ? `<span class="mal">${esc(raison)}</span>` : `<span class="bon">+${Math.round(S.PIETONNE.ventes * 100)} % de recettes à côté</span>, plus de voitures ici`}`;
  } else if (mode === 'cyclable') {
    raison = S.peutCycler(m, j, cell.i);
    html = `🚲 Piste cyclable · ${fmt(S.CYCLABLE.cout)} €<br>${raison ? `<span class="mal">${esc(raison)}</span>` : `<span class="bon">Moins de bouchons et d’air pollué</span>, ${fmt(S.CYCLABLE.transport)} de place pour les voitures`}`;
  } else if (mode === 'demolir') {
    raison = raisonDemolir(o);
    html = raison ? `<span class="mal">${raison}</span>` : `🧨 Démolir ${o.q ? esc(TYPES[o.q.type].nom) : o.defense ? esc(S.DEFENSES[o.defense.type].nom) : 'la route'}`;
  } else if (o?.defense) {
    const D = S.DEFENSES[o.defense.type];
    html = `<b>${D.icone} ${esc(D.nom)}</b><br>${esc(o.ile.nom)} · niveau ${o.defense.niveau} · portée ${S.porteeDefense(o.ile)} case${S.porteeDefense(o.ile) > 1 ? 's' : ''}`;
  } else if (o?.q) {
    const ile = o.ile;
    html = `<b>${icone(o.q.type)} ${esc(TYPES[o.q.type].nom)}</b>${o.q.specs.length ? ' · ' + o.q.specs.map(id => specialitesDe(o.q.type).find(s => s.id === id)?.icone || '').join('') : ''}<br>${esc(ile.nom)} · ${etatTxt(o.q)}${o.q.degats > 0 ? ' · <span class="mal">endommagé</span>' : ''}${occupeTxt(o.q)}`;
    const u = ile === j && urgence(o.q); if (u) html += `<br><b class="${u.grave ? 'mal' : 'moyen'}">${u.i} ${esc(u.nom)}</b>`;
  } else if (chez) {
    const env = S.environnementEn(m, cell.i);
    html = `${sousLigne(cell.i) || (C.sol ? 'Terrain constructible' : C.fleuve ? 'Fleuve (route = pont)' : 'Relief : rien ne s’y bâtit')}${S.gisementEn(m, cell.i) ? `<br><b>${S.MATIERES[S.gisementEn(m, cell.i)].icone} ${S.MATIERES[S.gisementEn(m, cell.i)].nom} sous terre</b>` : ''}<br>${voisinsTxt(S.voisinageEn(m, j, cell.i))}${env.air + env.eau + env.sol > 0.1 ? '<br>' + envTxt(env) : ''}`;
  }
  couleurCurseur(mode === 'inspecter' ? 0xffffff : raison ? 0xff6655 : mode === 'demolir' ? 0xffa040 : 0x66ff99);
  b.innerHTML = html; b.style.display = html ? 'block' : 'none';
  b.style.left = Math.max(8, Math.min(p.x + 16, innerWidth - 290)) + 'px'; b.style.top = Math.max(8, Math.min(p.y + 16, innerHeight - 140)) + 'px';
}
/** Au doigt, pas de survol : la bulle s'affiche au toucher, quelques secondes. */
function bulleBreve(p, mode) { survol(p, mode); clearTimeout(tBulle); tBulle = setTimeout(() => { $('#bulle').style.display = 'none'; }, 3500); }
function inspecter(p) {
  const cell = m && e.pickCell(p.x, p.y); if (!cell || $('.ecran.on')) return;
  sel = carte.cases[cell.i].ile >= 0 || S.quartierEn(m, cell.i) ? cell.i : null; majFiche(); // (en mer : les machines à vagues)
}
e.on('hover', (p) => survol(p)); e.on('frame', suivrePastilles);
e.on('tap', (p) => {
  if (appuiLong) return; // (l'appui long a déjà inspecté)
  if (!j) return inspecter(p); // (le spectateur ne bâtit pas : il regarde)
  const cell = m && e.pickCell(p.x, p.y); if (!cell || $('.ecran.on')) return;
  if (outil.mode === 'inspecter') inspecter(p);
  else if (p.pointerType !== 'mouse' && outil.mode === 'construire' && proposer(cell, outil.type)) { survol(p); $('#bulle').style.display = 'none'; return; } // (au doigt : d'abord ce que ça va changer)
  else if (agirSur(cell, outil.mode, outil.type) && outil.mode === 'construire' && TYPES[outil.type].unique) choisirOutil('inspecter');
  if (p.pointerType !== 'mouse') bulleBreve(p, 'inspecter'); // (au doigt : ce qui est maintenant sur la case)
});
/** L'action d'un outil sur une case (le toucher, la roue) : vrai si elle a eu lieu. */
/** f, une dépense du joueur ; réussie, elle est notée au journal avec son prix (un clic de trop se voit, et s'annule avant la fin du mois). */
const depense = (f, texte) => () => { const avant = j.tresor, raison = f(); if (!raison) m.journal.unshift({ mois: m.mois + 1, texte: `${texte} (−${fmt(avant - j.tresor)} €)`, genre: 'info' }); return raison; }; // (mois + 1 : le journal date ses lignes du mois écoulé, noté au passage du mois)
function fermerFiche() { sel = null; majFiche(); }
/** Ce que rend f, comme si le joueur dirigeait cette île : le spectateur voit d'un quartier tout ce que voit son propriétaire. */
function commeIle(ile, f) { const avant = j; j = ile; try { return f(); } finally { j = avant; } }
function agirSur(cell, mode, t) {
  if (mode === 'construire') return agir(depense(() => S.construire(m, j, t, cell.i), `${TYPES[t].nom} : chantier lancé`), `${TYPES[t].nom} : chantier lancé`);
  if (mode === 'defense') return agir(depense(() => S.poserDefense(m, j, t, cell.i), `${S.DEFENSES[t].nom} posée`), `${S.DEFENSES[t].nom} posée`);
  if (mode === 'route') return agir(() => S.poserRoute(m, j, cell.i));
  if (mode === 'demolir') return agir(() => S.demolir(m, j, cell.i));
  if (mode === 'avenue') return elargir(cell.i); // transports
  if (mode === 'pietonne') return pietonne(cell.i);
  if (mode === 'cyclable') return cyclable(cell.i);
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
const FAMILLES = { zones: ['🏘️', '#3f8f55'], reseaux: ['⚡', '#b8862a'], transport: ['🚉', '#3a74b8'], services: ['🏥', '#b84a46'], loisirs: ['🎭', '#7f55b5'], special: ['✨', '#b5558c'], merveilles: ['🏛️', '#a8842c'] }, GRIS = '#4a5260';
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
      sous: Object.entries(TYPES).filter(([k, T]) => T.cat === cat && visible(k)).map(([k, T]) => ({ id: k, icone: icone(k), nom: T.nom, info: fmt(T.cout) + ' €', image: apercu(k, 1, [], j.nom), raison: S.peutConstruire(m, j, k, cell.i), couleur: FAMILLES[cat]?.[1] || GRIS })) })),
  ];
  roue.ouvrir(p.x, p.y, doigt, entrees, (x) => { if (x.id === 'inspecter') inspecter(p); else if (!TYPES[x.id] || !proposer(cell, x.id)) agirSur(cell, TYPES[x.id] ? 'construire' : x.id, x.id); });
  return true;
}
const occupeTxt = (q) => q.occupe ? `<br><span class="mal">🚩 Occupé par ${q.occupe.par < 0 ? 'les envahisseurs' : esc(m.iles[q.occupe.par].nom)}</span>` : ''; // militaire (graphismes/ville/militaire.js : q.occupe = { par })
const etatTxt = (q) => q.etat === 'actif' ? (TYPES[q.type].merveille ? 'achevée' : `niveau ${q.niveau}`) : q.etape ? etapeTxt(q) : q.etat === 'chantier' ? `🏗️ chantier (${q.mois} mois)` : q.etat === 'friche' ? '<span class="mal">à l’abandon</span>' : '<span class="mal">en ruine</span>';
const voisinsTxt = (v) => { const l = Object.entries(v).filter(([, x]) => x >= 0.3).sort((a, b) => b[1] - a[1]); return l.length ? l.map(([g, x]) => `<span class="voisin ${VOISINAGE[g].mal ? 'mal' : 'bon'}" title="${VOISINAGE[g].desc}">${VOISINAGE[g].icone} ${VOISINAGE[g].nom} ${x.toFixed(1)}</span>`).join('') : '<small>Voisinage neutre</small>'; };

// ── La palette ───────────────────────────────────────────────
function choisirOutil(mode, type = null) { const mine = outil.type === 'mine'; outil = { mode, type }; fermerAvant(); majPalette(); if (type === 'mine') basculerCalque('soussol'); else if (mine && modeCalque === 'soussol') basculerCalque(''); // (une mine se pose sur un gisement : on les montre)
  if (m?.militaire) e.militaire?.portees?.(mode === 'defense' || modeCalque === 'defenses'); }
function majPalette() {
  if (!m || !j) return; // (spectateur : pas de palette)
  let desc = '', vue = ''; // (la description sans survol de l'outil choisi, et sa vignette : en pied de palette, pour que les boutons ne bougent pas sous le doigt)
  let h = `<h3>Outils</h3>` + [['inspecter', '🔍', 'Inspecter', ''], ['route', '🛣️', 'Route', ROUTE.cout + ' €'], ['avenue', '↔️', 'Avenue', S.AVENUE.cout + ' €'], ['pietonne', '🚶', 'Piétonne', S.PIETONNE.cout + ' €'], ['cyclable', '🚲', 'Cyclable', S.CYCLABLE.cout + ' €'], ['demolir', '🧨', 'Démolir', '']].map(([k, i, n, c]) => `<button class="outil ${outil.mode === k ? 'on' : ''}" data-outil="${k}"><i>${i}</i><span>${n}</span><b>${c}</b></button>`).join('');
  for (const [cat, titre] of Object.entries(CATEGORIES)) {
    h += `<h3>${titre}</h3>`; if (cat === 'merveilles') { h += paletteMerveilles(outil.type); if (TYPES[outil.type]?.merveille) desc = descMerveille(outil.type); continue; }
    for (const [k, T] of Object.entries(TYPES)) if (T.cat === cat && visible(k)) {
      const attend = S.verrou(j, k), verrou = attend || (T.tech && !j.techs.includes(T.tech)), fait = T.unique && j.quartiers.some(q => q.type === k), trop = j.tresor < T.cout;
      const titreB = `${T.desc || ''}${T.cote ? ' Sur la côte.' : ''}${T.fleuve ? ' Au bord d’un fleuve.' : ''}${T.fertile ? ' Sur terre fertile (calque « Fertilité »).' : ''}${attend ? ` ${attend}.` : verrou ? ` Recherche : ${TECHS.find(x => x.id === T.tech).nom}.` : ''}${fait ? ' Déjà bâti.' : ''}${specialitesDe(k).length ? ` Spécialités : ${specialitesDe(k).map(s => s.nom).join(', ')}.` : ''}`;
      h += `<button class="outil ${outil.type === k ? 'on' : ''}" data-type="${k}" ${verrou || fait ? 'disabled' : ''} title="${esc(titreB)}"><i>${verrou ? '🔒' : icone(k)}</i><span>${esc(T.nom)}</span><b class="${trop && !attend ? 'mal' : ''}">${attend ? `👥 ${fmt(S.STADES[S.stadeDe(k) - 1].pop)}` : fmt(T.cout)}</b></button>`;
      if (outil.type === k) { desc = titreB; vue = imgApercu(apercu(k, 1, [], j.nom), 'apercu', T.nom); }
    }
  }
  if (m.militaire) { // militaire : la base, le camp et les défenses
    const fait = !!S.baseDe(j); h += '<h3>⚔️ Défense</h3>';
    for (const [k, T] of Object.entries(TYPES)) if (T.militaire) {
      const bati = j.quartiers.some(q => q.type === k), attend = S.verrou(j, k), titre = `${T.desc}${bati ? ' Déjà bâti.' : ''}${attend ? ` ${attend}.` : ''}`;
      h += `<button class="outil ${outil.type === k ? 'on' : ''}" data-type="${k}" ${bati || attend || (k === 'camp' && !fait) ? 'disabled' : ''} title="${esc(titre)}"><i>${attend ? '🔒' : icone(k)}</i><span>${esc(T.nom)}</span><b class="${j.tresor < T.cout && !attend ? 'mal' : ''}">${attend ? `👥 ${fmt(S.STADES[S.stadeDe(k) - 1].pop)}` : fmt(T.cout)}</b></button>`;
      if (outil.type === k) { desc = titre; vue = imgApercu(apercu(k, 1, [], j.nom), 'apercu', T.nom); }
    }
    for (const [k, D] of Object.entries(S.DEFENSES)) {
      const verrou = D.tech && !j.techs.includes(D.tech), titre = `${D.desc} Portée ${S.porteeDefense(j)} case(s) ; entretien ${D.entretien} €/mois par niveau.${D.cote ? ' Sur la côte.' : ''}${verrou ? ` Recherche : ${TECHS.find(x => x.id === D.tech).nom}.` : ''}${fait ? '' : ' Il faut d’abord la base.'}`;
      h += `<button class="outil ${outil.mode === 'defense' && outil.type === k ? 'on' : ''}" data-def="${k}" ${verrou || !fait ? 'disabled' : ''} title="${esc(titre)}"><i>${verrou ? '🔒' : D.icone}</i><span>${esc(D.nom)}</span><b class="${j.tresor < D.cout ? 'mal' : ''}">${fmt(D.cout)}</b></button>`;
      if (outil.mode === 'defense' && outil.type === k) desc = titre;
    }
  }
  $('#palette').innerHTML = h + (desc ? `${vue}<div class="desc"><small>${esc(desc)}</small>${TYPES[outil.type] ? boutonArbre(outil.type) : ''}</div>` : '');
}
$('#palette').onclick = (ev) => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.outil) choisirOutil(b.dataset.outil); else if (b.dataset.type) choisirOutil('construire', b.dataset.type); else if (b.dataset.def) choisirOutil('defense', b.dataset.def); };

/** La rame d'une ligne : du fret si ses gares desservent surtout de l'industrie, des voyageurs sinon. */
const genreLigne = (ile, l) => ile.quartiers.reduce((f, q) => f + ([l.a, l.b].some(g => S.dist(carte.cases[q.c], carte.cases[g]) <= 2) ? { industrie: 1, habitat: -1, loisir: -1 }[TYPES[q.type].genre] || 0 : 0), 0) > 0 ? 'fret' : 'voyageurs';
/** Repose toutes les voies ferrées et leurs trains (le moteur : Rails, Vehicles.addTrain) ; les cases de la voie sont défrichées.
 *  Puis les voies des trams (après les trains : elles s'écartent de la voie ferrée qui longe la même route), leurs rames, et les bus. */
function poserTrains(lignes, trams, bus, vT = [], vR = [], vB = []) { // (vT, vR, vB : la fréquence de chaque ligne à l'image, voir transports.js)
  const R = e.rails, Ve = e.vehicles, avant = new Set(R.lines.flatMap(l => l.cells));
  R.clear(); e.trams.clear(); for (const t of Ve.trains) for (const g of t.parts) Ve.group.remove(g); Ve.trains = [];
  let arbres = false;
  for (const [i, l] of lignes.entries()) {
    const cells = l.cases.map(c => grid.cells[c]);
    for (const c of cells) { avant.delete(c); if (!c.building && e.vegetation.items.some(it => it.cell === c)) { e.vegetation.clearCell(c); arbres = true; } }
    const V = vT[i], t = Ve.addTrain(R.add(cells), V?.n > 1 ? 5 : 3, l.genre); if (V) { t.cle = V.cle; t.speed *= V.v; } // transports (une seule voie : un train plus long, plutôt que deux)
  }
  for (const [i, l] of trams.entries()) { const v = e.trams.add(l.map(c => grid.cells[c])), V = vR[i]; for (let k = 0; k < (V?.n || 1); k++) { const t = Ve.addTrain(v, 1, 'tram'); t.speed = 0.3 * (V?.v || 1); t.cle = V?.cle; if (k) { t.u = 0.8; t.dir = -1; } } } // (deux voitures, lentes : on les suit des yeux)
  Ve.setBus(bus.map(l => l.map(c => grid.cells[c])), vB);
  for (const c of avant) if (!c.building && !c.road) { e.vegetation.populateCell(c, rngVue); arbres = true; } // (une voie retirée : la case reverdit)
  if (arbres) e.vegetation.rebuild();
}

// ── La barre du haut ─────────────────────────────────────────
function majBarre() {
  if (!j) { $('#pIle').innerHTML = `👀 Les IA jouent · podium en ${dateTxt(m.fin)}`; $('#forceVent').textContent = Math.round((m.vent?.force || 0) * 100) + ' %'; return; }
  const r = j.ratio, t = j._t, F = j.finances, solde = Object.values(F).reduce((s, x) => s + (x || 0), 0);
  const pill = (id, html, mal, moyen) => { const el = $(id); el.innerHTML = html; el.className = 'pill' + (mal ? ' mal' : moyen ? ' moyen' : ''); };
  pill('#pIle', `🏝️ ${esc(j.nom)}`);
  $('#pDate').textContent = dateJour();
  pill('#pTresor', `💰 ${fmt(j.tresor)} € <small>${signe(solde)}</small>`, j.tresor < 0, solde < 0);
  pill('#pPop', `👥 ${fmt(j.pop)}${j.stade ? ` <small>${nomEtape(j)}</small>` : ''}`); $('#pPop').style.setProperty('--p', `${Math.round((progres(j) ?? 0) * 100)}%`);
  $('#pPop').title = !j.stade ? 'Habitants' : `Habitants · étape ${j.stade} sur ${S.STADES.length} : ${nomEtape(j)}${S.STADES[j.stade] ? `, ${S.STADES[j.stade].nom} à ${fmt(S.STADES[j.stade].pop)} habitants` : ''} (onglet Ville)`;
  pill('#pBonheur', `${j.bonheur >= 70 ? '😄' : j.bonheur >= 45 ? '🙂' : j.bonheur >= 25 ? '😟' : '😡'} ${Math.round(j.bonheur)}`, j.bonheur < 30, j.bonheur < 50);
  for (const [id, res] of [['#pElec', 'elec'], ['#pEau', 'eau'], ['#pDechets', 'dechets']]) { const b = j.bilan[res]; pill(id, `${RES[res].icone} ${fmt(b.prod + b.imp)}/${fmt(b.conso + b.exp)}`, r[res] < 1, r[res] < 1.1); }
  pill('#pTrafic', `🚗 ${Math.round(t.congestion * 100)} %`, t.congestion > 1.1, t.congestion > 0.9);
  pill('#pTour', `🧳 ${fmt(j.touristes)}/${fmt(t.hotel)}`);
  $('#pRCI').innerHTML = jauges(S.demandeRCI(j));
  // la météo et le vent (la flèche tourne avec la caméra, voir la boucle des noms)
  const v = m.vent || { angle: 0, force: 0 }, d = VENTS[Math.round(((v.angle + Math.PI) % (2 * Math.PI)) / (Math.PI / 4)) % 8];
  $('#pMeteo').title = `${(METEO[m.meteo] || '').slice(3)} · vent ${d}, force ${Math.round(v.force * 100)} % : il pousse les fumées et la pollution de l’air${j._meteo.textes.map(x => '\n' + x).join('')}`;
  $('#forceVent').textContent = Math.round(v.force * 100) + ' %';
  // les alertes et les événements en cours
  const EV = { canicule: '🥵 Canicule', greve: '✊ Grève', manif: '📢 Manifestation', fete: '🎆 Fête nationale', noel: '🎄 Marché de Noël', carnaval: '🎭 Carnaval', musique: '🎵 Fête de la musique', match: '⚽ Match', scandale: '📰 Scandale', opposition: '📣 Opposition', victoire: '🎖️ Victoire', defaite: '💔 Défaite' }; // (la guerre : pastille à part)
  $('#pAlertes').innerHTML = m.alertes.filter(a => a.iles.includes(j.id)).map(a => `<span class="pill mal" data-alerte title="${ALERTE(a)[1]}">⚠️ ${ALERTE(a)[0]} dans <b data-jours="${a.mois}">${joursAvant(a.mois)}</b></span>`).join('')
    + Object.entries(j.evts).filter(([k]) => EV[k]).map(([k, n]) => `<span class="pill moyen">${EV[k]} · ${n} mois</span>`).join('')
    + (m.epidemie && !j.epidemie.fini ? `<button class="pill ${j.epidemie.taux ? 'mal' : 'moyen'}" id="pEpidemie" title="Les mesures : onglet 🧭 Besoins">🦠 ${m.epidemie.nom} ${j.epidemie.taux ? `· ${(j.epidemie.taux * 100).toLocaleString('fr-FR', { maximumFractionDigits: 0 })} % de malades` : 'dans l’archipel'}</button>` : '')
    + (m.militaire ? S.guerresDe(m, j.id).map(g => `<span class="pill mal" title="Onglet ⚔️ Armée">⚔️ Guerre : ${esc(m.iles[g.a === j.id ? g.b : g.a].nom)}</span>`).join('') + m.menaces.filter(x => x.ile === j.id).map(x => `<span class="pill mal">🏴‍☠️ ${x.type === 'pirates' ? 'Pirates' : 'Envahisseurs'}</span>`).join('') : '');
  $('#pAlertes').insertAdjacentHTML('afterbegin', pastilleChoix() + pastilleSecheresse() + pastilleVote() + pastilleGrand() + pastillePrevoir());
  boutonsEvacuer();
  $('#bAnnuler').disabled = !pile.length; $('#bRefaire').disabled = !refaits.length;
}
/** Une alerte : [son nom, ce qui protège]. */
const ALERTE = (a) => a.type === 'orage' ? ['Gros orage', 'Il peut inonder des rues : égouts entretenus, citernes et grand bassin protègent, dans l’onglet 🚨 Secours'] : a.type === 'tempete' ? ['Tempête', 'Elle peut endommager vos quartiers de la côte : préparez-vous dans l’onglet 🚨 Secours'] : a.type === 'eruption' ? ['Éruption', 'Le volcan gronde : coulée au pied du volcan (3 cases), cendres jusqu’à 5 cases ; un hôpital soigne les blessés']
  : a.forte ? ['Grande crue', 'Un parc ou une réserve à côté protège les quartiers du bord une fois sur deux'] : ['Crue', 'Un parc ou une réserve à côté protège les quartiers du bord'];
/** Les trois jauges de la demande RCI : la barre monte au-dessus du trait si la demande est forte, descend dessous s'il y a trop de ce type. */
const RCI = [['r', 'R', 'var(--vert)', 'Résidentiel'], ['c', 'C', 'var(--bleu)', 'Commerce'], ['i', 'I', 'var(--or)', 'Industrie']];
const jauges = (d) => RCI.map(([k, l, coul, nom]) => { const v = d[k], h = Math.abs(v) * 50; return `<span class="l" style="color:${coul}">${l}</span><span class="j" title="${nom} : ${v > 0.15 ? 'demandé' : v < -0.15 ? 'en trop' : 'équilibré'}"><b style="background:${coul};height:${h}%;${v >= 0 ? 'bottom' : 'top'}:50%"></b></span>`; }).join('');
$('#pRCI').onclick = () => montrerOnglet('besoins');
$('#pAlertes').onclick = (ev) => { if (ev.target.closest('#pEpidemie')) { montrerOnglet('besoins'); $('#contenu').scrollTop = 0; } };

// ── La carte du voisinage (et de l'environnement) ────────────
const CALQUES = { '': '🗺️ Calques', cadre: '🏠 Cadre de vie', ...Object.fromEntries(Object.entries(VOISINAGE).map(([k, g]) => [k, `${g.icone} ${g.nom}`])), education: '🎓 Éducation (écoles, campus)', defenses: '🛡️ Défenses (portée)', sante: '⚕️ Santé (hôpitaux)', fertile: '🌾 Fertilité (quartiers agricoles)', opinion: '🗳️ Opinion des quartiers', eau: '💧 Eau polluée', sol: '🟫 Sol pollué' };
CALQUES.risques = '🚨 Risques et secours'; CALQUES.delits = '🚓 Délinquance'; CALQUES.loyers = '🏷️ Loyers'; CALQUES.usure = '🏚️ État des bâtiments'; CALQUES.chaleur = '🌡️ Chaleur'; CALQUES.soussol = '⛏️ Sous-sol'; CALQUES.trafic = '🚦 Circulation'; CALQUES.lignes = '🚋 Lignes de bus et de tram'; const VIE = ['delits', 'loyers', 'usure', 'chaleur', 'soussol', 'trafic', 'lignes'];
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
    else if (modeCalque === 'soussol') peindreSousSol(c, col);
    else if (modeCalque === 'trafic') peindreTrafic(c, col); else if (modeCalque === 'lignes') peindreLignes(c, col); // transports
    else if (VIE.includes(modeCalque)) peindreVie(modeCalque, S.quartierEn(m, c)?.q, col);
    else if (modeCalque === 'risques') peindreRisque(c, col); // (danger et portée des secours : secours.js)
    else if (modeCalque === 'cadre') { const x = Math.max(-1, Math.min(1, S.cadreEn(m, j, c, 'residentiel') / 10)); col.setRGB(x < 0 ? 1 : 1 - x, x < 0 ? 1 + x : 1, x < 0 ? 1 + x : 1 - x * 0.5); }
    else {
      const env = (modeCalque === 'eau' || modeCalque === 'sol') && S.environnementEn(m, c);
      const x = env ? Math.min(1, modeCalque === 'eau' ? env.eau / 6 : env.sol) : Math.min(1, (S.voisinageEn(m, j, c)[modeCalque] || 0) / 4);
      col.setRGB(...(mal ? [1, 1 - x * 0.8, 1 - x] : [1 - x, 1, 1 - x * 0.6]));
    }
    calque.setColorAt(k, carte.cases[c].sol || modeCalque === 'eau' || modeCalque === 'trafic' || modeCalque === 'lignes' ? col : col.setRGB(0.4, 0.4, 0.45));
  });
  calque.renderOrder = 15; e.scene.add(calque);
}
/** Montre le calque mode ('' : aucun) ; sans argument, le suivant. */
function basculerCalque(mode) {
  const l = Object.keys(CALQUES).filter(k => (k !== 'defenses' || m?.militaire) && (!VIE.includes(k) || m?.vie)); modeCalque = mode ?? l[(l.indexOf(modeCalque) + 1) % l.length]; $('#sCalque').value = modeCalque;
  if (!modeCalque) { if (calque) { e.scene.remove(calque); calque = null; } }
  else dessinerCalque();
  $('#sCalque').classList.toggle('on', !!calque);
  legende(modeCalque); legendeVie(modeCalque);
  if (m?.militaire) e.militaire?.portees?.(modeCalque === 'defenses' || outil.mode === 'defense');
}
$('#sCalque').onchange = (ev) => { basculerCalque(ev.target.value); ev.target.blur(); };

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
  else { conseiller = false; retenir(CLE_CONSEIL, 'non'); $('#mConseiller').checked = false; message('Conseiller coupé (il se rallume dans le menu)'); }
  majConseil();
};
$('#mConseiller').checked = conseiller;
$('#mConseiller').onchange = (ev) => { conseiller = ev.target.checked; retenir(CLE_CONSEIL, conseiller ? 'oui' : 'non'); compris = ''; if (m) majConseil(); };
for (const el of [$('#conseilStyle'), $('#mStyle')]) {
  el.innerHTML = CLES.map(k => `<option value="${k}" title="${esc(DIRIGEANTS[k].style)}">${DIR_ICONE[k]} ${DIRIGEANTS[k].nom.replace(/^(Le|La) /, '')}</option>`).join(''); el.value = style;
  el.onchange = (ev) => { style = ev.target.value; retenir(CLE_STYLE, style); $('#conseilStyle').value = $('#mStyle').value = style; compris = ''; if (m && j) majConseil(); };
}

// ── Tout rafraîchir ──────────────────────────────────────────
// ── Le tutoriel (tuto.js) ────────────────────────────────────
const tuto = new Tuto({ get m() { return m; }, get j() { return j; }, get outil() { return outil; }, get onglet() { return onglet; }, get vitesse() { return vitesse; }, rig: e.rig,
  pause: () => { vitesse = 0; majVitesse(); }, montrerPalette: () => basculer('sans-palette', false), montrerCote: () => basculer('sans-cote', false),
  fin: () => { retenir(CLE_TUTO, 'fait'); compris = ''; majConseil(); } });
function majTout() { majBarre(); majCoteHorsSaisie(); majNoms(); majPastilles(); majFiche(); if (!j) return; majPalette(); majConseil(); majAvant(); majPourquoi(); } // (le spectateur : ni palette, ni conseiller)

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
  const k = ev.key.toLowerCase(), n = /^(?:Digit|Numpad)([123])$/.exec(ev.code)?.[1]; // (la touche, pas son signe : sur un clavier AZERTY, « 1 » est « & »)
  if ((ev.ctrlKey || ev.metaKey) && (k === 'z' || k === 'y')) { ev.preventDefault(); if (k === 'y' || ev.shiftKey) refaire(); else annuler(); return; }
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (!j) { if (k === 'escape') fermerFiche(); if (/^(arrow|[zqsdwae+=-]$)/.test(k)) libre(); if (ev.key !== ' ' && !n) return; } // (spectateur : la caméra et les vitesses seulement)
  if (ev.key === ' ') { ev.preventDefault(); vitesse = vitesse ? 0 : 1; majVitesse(); }
  else if (n) { vitesse = Number(n); majVitesse(); }
  else if (ev.key === 'Escape') { choisirOutil('inspecter'); fermerFiche(); fermerPourquoi(); }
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

majGraphismes(); // (après la création du moteur : il lit sa qualité)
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
  m = S.creerMonde(carte, k, 1); m.banc = true; m.meteo = 'nuageux'; j = m.iles[k]; vitesse = 0; acc = 0;
 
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
    e.setReglages({ ...QUALITY[id], fpsMax: 0, auto: false }); // (la résolution ne s'adapte pas pendant la mesure)
    await attendre(600); couts = []; await attendre(1000);
    const c = couts.sort((a, b) => a - b)[couts.length >> 1] ?? 1e9; couts = null; // (aucune image en 1 s : bien trop lent)
    const n0 = images, d0 = performance.now(); await attendre(1400);
    ips[id] = Math.min((images - n0) * 1000 / (performance.now() - d0), 1000 / (c * (CONTENU_EN_PLUS[id] || 1)));
    if (ips[id] < 28) break;
  }
  const choix = choixBanc(ips); m = null; // (la ville du test n'est pas une partie : rien à sauvegarder)
  afficher(); $('#bancBarre').value = 1; $('#bPasser').hidden = true; $('#bancFin').hidden = false;
  $('#bancChoix').innerHTML = `Recommandé pour cet appareil : <b>${QUALITY[choix].name}</b>` + (ips[choix] >= 55 ? ' (60 images/s)' : ips[choix] >= 28 ? ' (30 images/s)' : '') + (banc === 'menu' ? `. Vos réglages : ${esc(nomGraphismes())}.` : '. Enregistré : modifiable dans Menu → Graphismes.');
  const appliquer = () => choisirPreset(choix);
  if (banc === 'premier') { appliquer(); $('#bGarder').hidden = true; $('#bAppliquer').textContent = 'Continuer'; }
  $('#bAppliquer').onclick = () => { appliquer(); location.reload(); };
  $('#bGarder').onclick = () => location.reload();
  window.banc = { choix, ips };
}

await new Promise((f) => { const fin = e.on('frame', () => { fin(); f(); }); }); // (l'écran de chargement reste jusqu'à la 1re image : le moteur compile d'abord tous ses programmes)
$('#chargement').remove();
{ let n = 0; e.on('frame', () => { if (++n === 10) try { localStorage.removeItem(CLE_DEMARRAGE); } catch { /* */ } }); } // (10 images dessinées : les cibles de rendu sont allouées, ce préréglage tient)
if (introEnCours) { const i = e.q.fpsMax; e.q.fpsMax = 10; introFinie.then(() => { e.q.fpsMax = i; }); } // (derrière le film : peu d'images, il garde la machine pour lui)
if (banc) introFinie.then(testerPerformances); else { creerNoms(); accueil(); }
if (descendu) message(`Le chargement précédent en ${QUALITY[descendu].name} n'a pas abouti : graphismes passés en ${QUALITY[G.preset].name}`, 'mal');
window.cites = { get monde() { return m; }, get partDuMois() { return acc; }, set partDuMois(x) { acc = x; }, demarrer, get visite() { return visite; }, get ileVue() { return ileVue; }, S, P, moisSuivant, preparerCasses, rafraichir() { synchroniser(); majTout(); }, annuler, refaire, get annulables() { return pile.length; }, get refaisables() { return refaits.length; }, get calque() { return calque ? modeCalque : ''; }, tuto, roue };
export { basculerCalque };
export { ALERTE, agir, agirSur, allerA, basculer, carte, choisirOutil, commeIle, demarrer, depense, disposer, e, empiler, envTxt, etatTxt, fermerFiche, form, grid, ileVue, j, jauges, joursAvant, m, majBarre, majTout, message, montrer, occupeTxt, outil, regarder, relationTxt, reprendreVisite, sel, tuto, visite, voirCase, voisinsTxt };
