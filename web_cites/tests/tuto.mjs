// Le tutoriel dans Chromium : lancé depuis l'accueil, joué de bout en bout (caméra, palette, chantiers, temps, fiche, onglets), puis
// relancé et passé ; la caméra de départ plongeante. Échoue à la moindre erreur.
//   node tests/tuto.mjs [dossier des captures]
import { createRequire } from 'module';
import { createServer } from 'http';
import { readFile } from 'fs/promises';
import { extname, join, normalize } from 'path';
import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || '/tmp', RACINE = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const srv = createServer(async (q, r) => { try { const f = join(RACINE, normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^\/$/, '/index.html')); r.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }); r.end(await readFile(f)); } catch { r.writeHead(404); r.end(); } });
await new Promise(ok => srv.listen(0, ok));
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 860 } }); p.setDefaultTimeout(120000); // (sans GPU, une capture attend plusieurs images de quelques secondes)
const errs = [];
p.on('pageerror', e => errs.push(String(e.stack || e)));
p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
const dialogues = []; p.on('dialog', d => { dialogues.push(d.message()); d.dismiss(); });
await p.goto(`http://localhost:${srv.address().port}/index.html?banc=non`); // (sans réglage enregistré, le jeu ferait d'abord le test des performances)
await p.waitForSelector('#choixIles button', { timeout: 120000 });
const etape = () => p.evaluate(() => document.body.classList.contains('tuto') ? document.querySelector('#tutoN').textContent.split(' / ')[0] - 1 : -1);
const attendre = async (n, quoi) => { for (let k = 0; k < 40 && await etape() !== n; k++) await p.waitForTimeout(250); const e = await etape(); if (e !== n) errs.push(`${quoi} : étape ${e} au lieu de ${n}`); };
const clic = (s) => p.evaluate((s) => document.querySelector(s).click(), s);
// la caméra de départ (une partie normale) : plongeante, pas rasante
await p.evaluate(() => document.querySelector('#choixIles button:nth-child(9)').click()); await p.waitForTimeout(800);
const camera = await p.evaluate(() => {
  const R = hexa.rig, angle = () => +(Math.asin((hexa.camera.position.y - R.target.y) / hexa.camera.position.distanceTo(R.target)) * 180 / Math.PI).toFixed(0);
  const r = { tilt: R.tilt, dist: R.dist, angle: angle() }, { x, z } = R.target;
  R.tilt = R.goalTilt = 0; R.focus(x, z, 34); r.avant = angle(); R.tilt = R.goalTilt = r.tilt; R.focus(x, z, r.dist); // (l'ancien départ, pour comparer)
  return r;
});
if (camera.angle < 25 || camera.angle < camera.avant + 15) errs.push('caméra de départ trop rasante : ' + JSON.stringify(camera));
// le tutoriel depuis l'accueil (la partie en cours : confirmation acceptée)
p.removeAllListeners('dialog'); p.on('dialog', d => { dialogues.push(d.message()); d.accept(); });
await p.evaluate(() => { localStorage.removeItem('web_cites:tuto'); document.querySelector('#accueil').classList.add('on'); document.querySelector('#aTuto').click(); });
await attendre(0, 'lancé');
const depart = await p.evaluate(() => { const m = window.cites.monde, j = m.iles[m.joueur]; return { ile: j.nom, difficulte: m.difficulte, catastrophes: m.catastrophes, pause: document.querySelector('#barre [data-v].on').dataset.v, conseil: getComputedStyle(document.querySelector('#conseil')).display }; });
if (depart.ile !== 'Bordeaux' || depart.difficulte !== 'facile' || depart.catastrophes !== 'aucune' || depart.pause !== '0' || depart.conseil !== 'none') errs.push('départ : ' + JSON.stringify(depart));
await p.screenshot({ path: `${out}/tuto-debut.png` });
await clic('#tutoSuivant'); await attendre(1, 'bienvenue');
await p.evaluate(() => hexa.rig.focus(hexa.rig.target.x + 5, hexa.rig.target.z, hexa.rig.dist)); await attendre(2, 'caméra');
await clic('#tutoSuivant'); await attendre(3, 'compteurs');
const cadre = await p.evaluate(() => { const c = document.querySelector('#tutoCadre').getBoundingClientRect(), b = document.querySelector('#palette [data-type="energie"]').getBoundingClientRect(); return Math.abs(c.left + 4 - b.left) < 2 && Math.abs(c.top + 4 - b.top) < 2; });
if (!cadre) errs.push('le cadre n’entoure pas le bouton de la zone énergétique');
await p.screenshot({ path: `${out}/tuto-palette.png` });
await clic('#palette [data-type="energie"]'); await attendre(4, 'outil choisi');
// bâtir : au doigt sur la carte (un toucher sur une case voisine du centre), puis le reste par la simulation
const bati = await p.evaluate(() => {
  const { monde: m } = window.cites, j = m.iles[m.joueur], C = m.carte.cases, c0 = j.quartiers[0].c;
  const n = C[c0].v.find(k => C[k].ile === j.id && C[k].sol), cell = hexa.grid.cells[n], v = new hexa.camera.position.constructor(cell.x, Math.max(cell.h, 0), cell.z).project(hexa.camera), r = hexa.renderer.domElement.getBoundingClientRect();
  hexa.emit('tap', { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height, pointerType: 'mouse' });
  return j.quartiers.map(q => q.type).join();
});
if (!/energie/.test(bati)) errs.push('le toucher n’a pas bâti le quartier électrique : ' + bati);
await attendre(5, 'quartier électrique');
for (const [t, n] of [['aqueduc', 6], ['dechets', 7], ['residentiel', 8], ['industrie', 9]]) {
  await p.evaluate((t) => { const { monde: m, S } = window.cites, j = m.iles[m.joueur], C = m.carte.cases;
    for (const q of [...j.quartiers].reverse()) for (const n of C[q.c].v) if (C[n].ile === j.id && C[n].sol && !S.quartierEn(m, n) && !S.construire(m, j, t, n)) return; }, t);
  await attendre(n, t);
}
await clic('#barre [data-v="1"]'); await attendre(10, 'temps lancé');
await p.evaluate(() => window.cites.moisSuivant()); await attendre(11, 'un mois');
const centrale = await p.evaluate(() => { const { monde: m, S } = window.cites, j = m.iles[m.joueur], C = m.carte.cases, q = j.quartiers.find(q => q.type === 'energie'), raisons = C[q.c].v.map(n => S.construire(m, j, 'solaire', n)); return j.quartiers.some(q => q.type === 'solaire') ? '' : raisons.join(', '); });
if (centrale) errs.push('la centrale ne se pose pas à côté du quartier électrique : ' + centrale); await attendre(12, 'centrale solaire');
await clic('#palette [data-outil="inspecter"]');
await p.evaluate(() => { const j = window.cites.monde.iles[window.cites.monde.joueur], cell = hexa.grid.cells[j.quartiers[0].c], v = new hexa.camera.position.constructor(cell.x, Math.max(cell.h, 0), cell.z).project(hexa.camera), r = hexa.renderer.domElement.getBoundingClientRect();
  hexa.emit('tap', { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height, pointerType: 'mouse' }); });
await attendre(13, 'fiche ouverte');
for (const [o, n] of [['budget', 14], ['besoins', 15], ['objectifs', 16]]) { await clic(`#onglets [data-onglet="${o}"]`); await attendre(n, o); }
await p.screenshot({ path: `${out}/tuto-fin.png` });
await clic('#tutoSuivant'); await attendre(-1, 'terminé');
const fin = await p.evaluate(() => ({ fait: localStorage.getItem('web_cites:tuto'), boite: getComputedStyle(document.querySelector('#tuto')).display, cadre: getComputedStyle(document.querySelector('#tutoCadre')).display }));
if (fin.fait !== 'fait' || fin.boite !== 'none' || fin.cadre !== 'none') errs.push('fin : ' + JSON.stringify(fin));
// relancé puis passé ; une autre partie l'arrête
await p.evaluate(() => { document.querySelector('#accueil').classList.add('on'); document.querySelector('#aTuto').click(); }); await attendre(0, 'relancé');
await clic('#tutoPasser'); await attendre(-1, 'passé');
await p.evaluate(() => { document.querySelector('#accueil').classList.add('on'); document.querySelector('#aTuto').click(); }); await attendre(0, 'relancé encore');
await p.evaluate(() => window.cites.demarrer(window.cites.S.creerMonde(window.cites.monde.carte, 2, 7, {}))); await attendre(-1, 'autre partie');
console.log(errs.length ? 'ÉCHEC tuto' : 'OK  tuto', JSON.stringify({ camera, depart, dialogues }), '\n' + errs.slice(0, 8).join('\n'));
await b.close(); srv.close();
process.exit(errs.length ? 1 : 0);
