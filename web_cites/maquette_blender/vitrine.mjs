// La vitrine des quartiers : chaque quartier du jeu, à ses 3 niveaux et avec chacune de ses spécialités (au niveau 3), posé sur les îles de l'archipel.
// window.vitrine.liste : [{ id, base, etat, specs, cell }] ; vitrine.viser(k) place la caméra du jeu sur la k-ième vitrine.
import { creerVille } from '../graphismes/engine/Ville.js';
import { U } from '../graphismes/engine/shared.js';
import { carteArchipel, ILES } from '../graphismes/archipel/carte.js';
import { TYPES } from '../graphismes/ville/donnees.js';
import { specialitesDe } from '../graphismes/ville/specialites.js';
import * as S from '../graphismes/ville/simulation.js';
import { centreDe, VILLES_LIEUX } from '../js/monuments.js';

const grid = carteArchipel({ terrasses: true });
const e = creerVille(document.getElementById('app'), grid, { quality: 'haute', graine: 'archipel' });
window.hexa = e;
e.ambiance.setHour(11); e.ambiance.speed = 0;
const carte = S.carteDepuisGrille(grid, ILES), C = carte.cases;

// ce qu'il faut poser : 3 niveaux par quartier, puis chaque spécialité au niveau 3
const liste = [];
for (const [base, T] of Object.entries(TYPES)) {
  for (let n = 1; n <= 3; n++) liste.push({ id: `${base}_n${n}`, base, nom: T.nom, etat: 'niveau' + n, specs: [], cote: !!T.cote });
  for (const sp of specialitesDe(base)) liste.push({ id: `${base}~${sp.id}`, base, nom: T.nom, sp: sp.nom, etat: 'niveau3', specs: [sp.id], cote: !!T.cote || sp.id === 'digue' });
}
// les combinaisons de deux spécialités (deux emplacements au niveau 3), pour chaque quartier qui en a au moins deux
for (const [base, T] of Object.entries(TYPES)) {
  const l = specialitesDe(base);
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++)
    liste.push({ id: `${base}~${l[i].id}~${l[j].id}`, base, nom: T.nom, sp: l[i].nom + ' + ' + l[j].nom, etat: 'niveau3', specs: [l[i].id, l[j].id], cote: !!T.cote || l[i].id === 'digue' || l[j].id === 'digue' });
}
// les centres-villes de chaque ville de l'archipel, avec leurs lieux typiques (js/monuments.js), au niveau 3
for (const v of VILLES_LIEUX) liste.push({ id: 'centre~' + centreDe(v)[0], base: 'centre', nom: 'Centre-ville', sp: v, etat: 'niveau3', specs: centreDe(v), cote: false });
// les cases : constructibles, à deux cases au moins l'une de l'autre (chaque vitrine entourée de nature), sur la côte pour ceux qui la veulent
const prises = new Set(), libre = (c) => C[c.i].sol && C[c.i].ile >= 0 && !prises.has(c.i) && c.n.every(v => !v || !prises.has(v.i));
const centres = new Set(carte.iles.map(i => i.centre)), ordre = [...grid.cells].sort((a, b) => a.i - b.i);
for (const it of [...liste].sort((a, b) => b.cote - a.cote)) {
  const c = ordre.find(c => libre(c) && !centres.has(c.i) && (!it.cote || C[c.i].cote) && c.n.every(v => !v || !centres.has(v.i)));
  if (!c) throw new Error('vitrine : plus de case pour ' + it.id);
  prises.add(c.i); it.cell = c.i;
}
for (const it of liste) e.ville.poser(grid.cells[it.cell], it.base, { etat: it.etat, specialites: it.specs, animer: false });
// l'anneau autour de chaque vitrine dégagé (comme une case voisine construite) : les arbres ne cachent pas le quartier
for (const it of liste) for (const v of grid.cells[it.cell].n) if (v && !prises.has(v.i)) e.ville.defricher(v);
e.ville.refaire();

const YAW = 0.6, DIST = 5, TILT = 0.6; // (au plus près du rig, relevée : les hautes herbes voisines ne cachent pas le quartier)
function viser(k) {
  const c = grid.cells[liste[k].cell], R = e.rig;
  R.target.set(c.x, c.h + 0.1, c.z); R.dist = R.goalDist = DIST; R.yaw = R.goalYaw = YAW; R.tilt = R.goalTilt = TILT; R.apply(true);
}
const image = () => new Promise(r => requestAnimationFrame(() => r(e.renderer.domElement.toDataURL('image/png')))); // (après l'image du moteur)
const nomDe = (it) => it.id.replaceAll('~', '__');
/** Fige le temps (voitures, passants, pièces animées, vagues, nuages) : les captures et l'export de la scène montrent le même instant. */
function figer() { e.timeScale = 0; }
/** Capture chaque vitrine (de k0 à k1) et l'envoie au récepteur ; renvoie les caméras (position, quaternion, champ, brouillard et brume
 *  de la vue) et les animaux de la vue (le moteur ne les pose qu'autour du point visé) pour Blender. */
async function capturer(k0 = 0, k1 = liste.length, url = 'http://127.0.0.1:8766/') {
  const cams = [];
  for (let k = k0; k < k1; k++) {
    viser(k); await new Promise(r => setTimeout(r, 900)); // (ombres, détails proches et animaux se mettent en place)
    const d = await image(), it = liste[k], f = e.scene.fog;
    await fetch(url + '?nom=jeu_' + nomDe(it), { method: 'POST', body: d });
    const faune = e.ambient.betes.filter(b => b.m.visible && b.m.count).map(b => ({ nom: b.nom, mats: Array.from(b.m.instanceMatrix.array.subarray(0, b.m.count * 16), x => +x.toFixed(5)) }));
    cams.push({ nom: nomDe(it), pos: e.camera.position.toArray(), quat: e.camera.quaternion.toArray(), fov: e.camera.fov,
      fog_pres: f.near, fog_loin: f.far, foc: e.rig.dist, hfog: U.uHFog.value, hfog_haut: U.uHFogTop.value, faune });
  }
  return cams;
}
/** Les formes des animaux (une fois) et l'instant figé (uTime, nuages) : pour Blender. */
function ambiance() {
  const betes = Object.fromEntries(e.ambient.betes.map(b => { const g = b.m.geometry; return [b.nom, { pos: Array.from(g.attributes.position.array, x => +x.toFixed(5)), col: Array.from(g.attributes.color.array, x => +x.toFixed(4)) }]; }));
  return { temps: U.uTime.value, nuages: U.uCloudOff.value.toArray(), ombreNuages: U.uCloudShadow.value, betes };
}
window.vitrine = { liste, viser, capturer, figer, ambiance, e, carte };
