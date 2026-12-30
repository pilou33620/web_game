// La page d'outils/apercus.mjs : la carte du jeu, sans les autres quartiers ; window.vues (les noms des vignettes) et window.photo(nom).
import { creerVille } from '../graphismes/engine/Ville.js';
import { U } from '../graphismes/engine/shared.js';
import { carteArchipel, ILES } from '../graphismes/archipel/carte.js';
import { tracerEaux, raccorderEaux } from '../graphismes/archipel/fleuves.js';
import { installerModeles } from '../graphismes/modeles/index.js';
import { TYPES } from '../graphismes/ville/donnees.js';
import { MATIERES } from '../graphismes/ville/gisements.js';
import { USINES } from '../graphismes/ville/friches.js';
import { specialitesDe } from '../graphismes/ville/specialites.js';
import { ajouterBrest } from '../js/brest.js';
import { slugVille } from '../js/apercus.js';
import '../js/regles.js'; // (les spécialités que le jeu propose vraiment)

const g = carteArchipel({ terrasses: true }); ajouterBrest(g); tracerEaux(g);
const e = creerVille(document.getElementById('app'), g, { quality: 'ultra', reglages: { dof: false } }); raccorderEaux(e);
e.ambiance.setHour(10.5); e.ambiance.speed = 0; e.weather.set('clair');
for (const s of [e.ambient, e.clouds]) e.systems.splice(e.systems.indexOf(s), 1); e.clouds.mesh.visible = false; // (ni oiseaux, ni nuages, ni leur brume)

const RIVIERE = g.cells.find(c => c.river && c.h >= 0 && c.h < 0.5 && !c.coast && !c.mont && [0, 1, 2].some(k => c.n[k]?.river && c.n[k + 3]?.river && c.n.filter(n => n?.river).length === 2 && c.n.every(n => n && Math.abs(n.h - c.h) < 0.05))); // (un pont géant : le fleuve va tout droit)
const vues = window.vues = [], quoi = new Map(), ajouter = (nom, o) => { vues.push(nom); quoi.set(nom, o); };
for (const [type, T] of Object.entries(TYPES)) {
  if (type === 'centre') { for (const v of ILES) if (v.cell && !v.decor) for (let n = 1; n <= 7; n++) ajouter(`centre__ville_${slugVille(v.nom)}${n < 7 ? '_e' + n : ''}`, { type, niveau: 3, specs: [], cell: v.cell, etape: n }); continue; }
  if (T.sauvage) { ajouter(`${type}_n1`, { type, niveau: 1, specs: [], cote: type === 'marais' }); continue; }
  if (type === 'mine') { for (const id in MATIERES) for (let n = 1; n <= 3; n++) { ajouter(`mine_${id}_n${n}`, { type: 'mine_' + id, niveau: n, specs: [] }); if (n > 1) ajouter(`mine_${id}_fonte_n${n}`, { type: `mine_${id}_fonte`, niveau: n, specs: [] }); } ajouter('mine_vide_n1', { type: 'mine_vide', niveau: 1, specs: [] }); continue; }
  const S = specialitesDe(type).map(s => s.id);
  for (let n = T.merveille ? 3 : 1; n <= 3; n++) ajouter(`${type}_n${n}`, { type, niveau: n, specs: [], cote: !!T.cote, ...(T.enjambe && { cell: RIVIERE }) });
  S.forEach((a, i) => { ajouter(`${type}__${a}`, { type, niveau: 3, specs: [a], cote: !!T.cote }); for (const b of S.slice(i + 1)) ajouter(`${type}__${a}__${b}`, { type, niveau: 3, specs: [a, b], cote: !!T.cote }); });
}
for (const id in USINES) for (let n = 1; n <= 3; n++) ajouter(`usine_${id}_n${n}`, { type: 'usine_' + id, niveau: n, specs: [] });
// un pré plat loin des villes ; et une côte dont la mer est au sud, face à la caméra
const plat = (c, r) => g.within(c, r).every(n => n.h >= 0 && !n.mont && !n.river && n.h === c.h && !n.lava), loin = (c, d) => ILES.every(v => !v.cell || Math.hypot(v.cell.x - c.x, v.cell.z - c.z) > d);
const PRE = g.cells.find(c => c.h >= 0 && !c.mont && !c.river && !c.coast && ['grass', 'meadow'].includes(c.biome) && loin(c, 9) && plat(c, 2)) || g.cells.find(c => c.h >= 0 && !c.mont && !c.river && !c.coast && loin(c, 4) && plat(c, 1));
const mer = (n) => !n || n.h < 0, COTE = g.cells.filter(c => c.h >= 0 && c.coast && !c.mont && !c.river && loin(c, 8) && mer(c.n[1]) && mer(c.n[2]) && c.n.filter(mer).length <= 3 && [3, 4, 5, 0].filter(k => !mer(c.n[k]) && Math.abs(c.n[k].h - c.h) < 0.05).length >= 3)[0];
const LARGE = g.cells.find(c => c.h < 0 && !c.river && g.within(c, 2).every(n => n.h < 0) && g.within(c, 4).some(n => n.h >= 0) && loin(c, 6)); // (la pleine mer, pour les machines à vagues)
const autour = new Set([PRE, COTE, RIVIERE].flatMap(c => g.within(c, 2))); for (const c of autour) { c.reserve = true; e.vegetation.clearCell(c); } e.vegetation.rebuild(); // (dégagé : les hautes herbes cachaient le quartier)
installerModeles(e, ILES, { graine: 'apercus' });
for (const c of autour) c.reserve = false;
const image = () => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));
let pose = null;
const duMoteur = (c) => { const it = c.building, g = e.buildings.model(it.type, it.variant, it.liens)._geo?.body; if (!g) return 0; g.computeBoundingBox(); return g.boundingBox.max.y; }; // (un quartier dessiné par le moteur)
window.photo = async (nom) => {
  const { type, niveau, specs, cell, cote, etape } = quoi.get(nom), c = cell || (cote ? COTE : PRE);
  for (const x of e.particles.systems) x.age.fill(99); // (les fumées du quartier d'avant)
  if (pose) e.ville.retirer(pose); const mer = !!TYPES[type]?.mer; e.houlomoteur.set(mer ? [[LARGE.i, niveau, 'actif', 1.1]] : []); if (mer) { pose = null; return photographier(LARGE, 0); } if (etape) e.modeles.etape(c, etape); e.ville.poser(c, type, { etat: 'niveau' + niveau, specialites: specs, animer: false }); pose = c;
  if (TYPES[type]?.fleuve) c.building.rot = type === 'barrage' ? -Math.PI / 3 : 0; // (sans rivière à côté, il serait tourné au hasard : l'aval du barrage face à la caméra)
  await image(); return photographier(c, Math.max(0, (e.modeles.hauteur(c) || duMoteur(c)) - 0.62)); // (un quartier haut : on recule et on vise plus haut, pour garder le sommet dans l'image)
};
async function photographier(c, H) {
  e.rig.goalYaw = e.rig.yaw = 0.35; e.rig.tilt = e.rig.goalTilt = 0.38; e.rig.focus(c.x, c.z + 0.05, 2.75 + H * 1.7, Math.max(0, c.h) + 0.12 + H * 0.36);
  for (let k = 0; k < 6; k++) await image(); await new Promise(ok => setTimeout(ok, 250));
  return new Promise(ok => e.on('frame', function une() { if (une.fait) return; une.fait = true; requestAnimationFrame(() => {
    const s = e.renderer.domElement, v = document.createElement('canvas'); v.width = 480; v.height = 270; U.uCloudShadow.value = U.uHFog.value = 0; e.post.render(0, e.time); const x = v.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, 480, 270); ok(v.toDataURL('image/webp', 0.86));
  }); }));
}
