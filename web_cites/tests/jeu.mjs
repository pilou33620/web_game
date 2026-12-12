// Ouvre le jeu dans Chromium : accueil, choix d'une île, quelques constructions et quelques mois ; échoue à la moindre erreur.
//   node tests/jeu.mjs [dossier des captures]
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
await p.goto(`http://localhost:${srv.address().port}/index.html?banc=non`); // (sans réglage enregistré, le jeu ferait d'abord le test des performances)
await p.waitForSelector('#choixIles button', { timeout: 120000 });
await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/jeu-accueil.png` });
await p.evaluate(() => document.querySelector('#choixIles button:nth-child(9)').click()); // Bordeaux (un clic direct : sans GPU, une image prend plus d'une seconde)
await p.waitForTimeout(1500);
const bilan = await p.evaluate(() => {
  const { monde: m, S } = window.cites, j = m.iles[m.joueur], C = m.carte.cases, faits = [];
  const autour = () => { for (const q of [...j.quartiers].reverse()) for (const n of C[q.c].v) if (C[n].ile === j.id && C[n].sol && !S.quartierEn(m, n)) return n; };
  for (const t of ['energie', 'aqueduc', 'dechets', 'residentiel', 'residentiel', 'commerce', 'industrie', 'campus']) faits.push(t + ':' + (S.construire(m, j, t, autour()) || 'ok'));
  for (let k = 0; k < 14; k++) window.cites.moisSuivant();
  const e = j.quartiers.find(q => q.type === 'energie'); S.ameliorer(m, j, e.c); window.cites.moisSuivant(); window.cites.moisSuivant();
  const ch = S.choixSpecialites(m, j, e.c).find(x => !x.raison); if (ch) faits.push('spe:' + (S.specialiser(m, j, e.c, ch.s.id) || ch.s.id));
  for (let k = 0; k < 3; k++) window.cites.moisSuivant();
  const c = hexa.grid.cells[j.quartiers[0].c]; hexa.rig.focus(c.x, c.z, 22); hexa.rig.apply = () => {}; hexa.camera.position.set(c.x + 2, 14, c.z + 9); hexa.camera.lookAt(c.x, 0, c.z); // vue plongeante (la caméra du moteur est rasante de près)
  const bati = new Set(j.quartiers.map(q => hexa.grid.cells[q.c])), arbres = hexa.vegetation.items.filter(it => bati.has(it.cell)).length;
  return { faits, pop: j.pop, tresor: Math.round(j.tresor), quartiers: j.quartiers.length, poses: hexa.buildings.items.size, arbres };
});
await p.waitForTimeout(2500); await p.screenshot({ path: `${out}/jeu-ville.png` });
await p.evaluate(() => { const j = window.cites.monde.iles[window.cites.monde.joueur]; document.querySelector('#onglets [data-onglet="commerce"]').click(); });
await p.keyboard.press('v'); await p.waitForTimeout(800); await p.screenshot({ path: `${out}/jeu-voisinage.png` });
await p.evaluate(() => { delete hexa.rig.apply; const c = hexa.grid.cells[Math.floor(hexa.grid.cells.length / 2)]; hexa.rig.focus(c.x, c.z, 260); });
await p.keyboard.press('v'); await p.waitForTimeout(2000); await p.screenshot({ path: `${out}/jeu-archipel.png` });
// partie longue : écrans de victoire et de faillite, puis sauvegarde à la fermeture et reprise
const fins = await p.evaluate(async () => {
  const { monde: m, moisSuivant } = window.cites, j = m.iles[m.joueur], { OBJECTIFS } = await import('./graphismes/ville/donnees.js'), vu = [];
  m.objectifs = OBJECTIFS.map(o => o.id).filter(id => id !== 'tresor'); /* le dernier : le trésor */ j.tresor = 1e6; const avant = m.objectifs.length;
  moisSuivant(); vu.push(document.querySelector('#fin').classList.contains('on') ? document.querySelector('#finTexte').textContent.slice(0, 12) : 'pas de victoire (' + avant + '→' + m.objectifs.length + ')');
  document.querySelector('#fContinuer').click(); j.tresor = -40000; moisSuivant(); moisSuivant(); /* (un mois d'alerte, puis la faillite) */
  vu.push(document.querySelector('#fin').classList.contains('on') ? document.querySelector('#finTexte').textContent.slice(0, 12) : 'pas de faillite');
  document.querySelector('#fContinuer').click(); j.tresor = 5000;
  return { vu, mois: m.mois, quartiers: j.quartiers.length };
});
await p.reload(); await p.waitForSelector('#bReprendre', { timeout: 120000 });
await p.evaluate(() => document.querySelector('#bReprendre').click()); await p.waitForTimeout(1500);
const repris = await p.evaluate(() => { const m = window.cites.monde; return { mois: m.mois, quartiers: m.iles[m.joueur].quartiers.length }; });
bilan.fins = fins.vu; bilan.reprise = repris;
if (!/Victoire/.test(fins.vu[0]) || !/Faillite/.test(fins.vu[1])) errs.push('écrans de fin : ' + fins.vu.join(' / '));
if (repris.mois !== fins.mois || repris.quartiers !== fins.quartiers) errs.push(`reprise : ${JSON.stringify(repris)} au lieu de ${JSON.stringify(fins)}`);
if (bilan.arbres) errs.push(`${bilan.arbres} arbres sur des cases bâties`);
console.log(errs.length ? 'ÉCHEC jeu' : 'OK  jeu', JSON.stringify(bilan), errs.slice(0, 4).join('\n'));
await b.close(); srv.close();
process.exit(errs.length ? 1 : 0);
