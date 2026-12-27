// L'accueil (reprendre, difficulté, graine, île, tutoriel, spectateur) et les sauvegardes.
// (Découpé de jeu.js : l'état de la partie (m, j…) y reste ; il est lu ici par ses exports, jamais réaffecté.)
import * as S from '../graphismes/ville/simulation.js';
import { REGLAGES } from '../graphismes/ville/ia/dirigeants.js';
import { $, CLE, CLE_TUTO, EMPLACEMENTS, dateTxt, esc, fmt } from './commun.js';
import { completerSauvegarde } from './brest.js';
import { revoirIntro } from './intro.js';
import { carte, demarrer, e, grid, j, m, message, regarder, tuto } from './jeu.js';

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
  else if (b.dataset.charger) { const x = localStorage.getItem(b.dataset.charger); if (x && (!m || confirm('Charger cette sauvegarde ? Ce qui n’est pas sauvegardé sera perdu.'))) try { demarrer(S.charger(completerSauvegarde(x, carte, S), carte, { stades: true, vie: true })); } catch { message('Sauvegarde illisible', 'mal'); } return; }
  else if (b.dataset.supprimer && confirm('Supprimer cette sauvegarde ?')) localStorage.removeItem(b.dataset.supprimer);
  majSauvegardes();
}
$('#aIntro').onclick = revoirIntro;
$('#mSauvegardes').onclick = clicSauvegarde; $('#aSauvegardes').onclick = clicSauvegarde;

// l'accueil : reprendre, ou choisir la difficulté, la graine et son île
const graineDe = (v) => (!v ? (Math.random() * 2 ** 31) | 0 : /^\d+$/.test(v) ? Number(v) % 2 ** 31 : [...v].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7) % 2 ** 31); // (un mot donne aussi une graine)
/** Ce que change la difficulté (graphismes/ville/ia/dirigeants.js, REGLAGES) : vos aides, et l'organisation des IA, sans bonus caché. */ // ia
const ACTIONS_TXT = { facile: '1 action par mois', normal: '1 action par mois, +1 par 20 000 € de trésor', difficile: '2 actions par mois, +1 par 15 000 € de trésor' };
const diffTxt = (k) => { const R = REGLAGES[k] || REGLAGES.normal, D = S.DIFFICULTES[k];
  return `Vous : ${fmt(D.tresor)} € au départ. Les IA, sans aucun bonus caché : hasard ±${Math.round(R.hasard * 100)} % sur leurs choix, prévision sur ${R.horizon} mois, ${ACTIONS_TXT[k] || ''}, agressivité ×${R.agressivite.toLocaleString('fr-FR')}, ${R.adaptation ? `adaptation aux voisins${R.adaptation > 1 ? ' ×' + R.adaptation.toLocaleString('fr-FR') : ''}` : 'sans adaptation aux voisins'}${R.pause ? `, un mois de pause sur ${R.pause}` : ''}.`; };
function accueil() {
  const sauve = localStorage.getItem(CLE);
  if (sauve && resume(CLE)) { $('#reprendre').innerHTML = `<p><button id="bReprendre" class="on">▶ Reprendre la partie : ${esc(resume(CLE))}</button></p>`; $('#bReprendre').onclick = () => { try { demarrer(S.charger(completerSauvegarde(sauve, carte, S), carte, { stades: true, vie: true })); } catch { message('Sauvegarde illisible', 'mal'); } }; }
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
    const graine = graineDe($('#aGraine').value.trim()), monde = S.creerMonde(carte, Number(b.dataset.ile), graine, { difficulte: $('#aDifficulte').value, catastrophes: $('#aCatastrophes').value, militaire: $('#aMilitaire').checked, stades: $('#aEtapes').checked, vie: true });
    monde.graine = graine; demarrer(monde);
  };
  const premier = !localStorage.getItem(CLE_TUTO) && !sauve; $('#aTuto').classList.toggle('on', premier); // (première visite : le tutoriel en avant)
  $('#aTuto').onclick = () => {
    if (resume(CLE) && !confirm('Une partie est en cours : la remplacer par le tutoriel ?')) return;
    const ile = carte.iles.findIndex(v => v.nom === 'Bordeaux'), graine = graineDe('tutoriel');
    const monde = S.creerMonde(carte, ile, graine, { difficulte: 'facile', catastrophes: 'aucune', militaire: false, stades: true, vie: true }); monde.graine = graine; demarrer(monde); tuto.lancer();
  };
  $('#aSpectateur').onclick = () => regarder(graineDe($('#aGraine').value.trim()), { difficulte: $('#aDifficulte').value, catastrophes: $('#aCatastrophes').value, militaire: $('#aMilitaire').checked, stades: $('#aEtapes').checked, vie: true }, 12 * Number($('#aDuree').value));
  $('#accueil').classList.add('on');
  const c = grid.cells[Math.floor(grid.cells.length / 2)]; e.rig.focus(c.x, c.z, 300);
}
export { accueil, graineDe, majSauvegardes };
