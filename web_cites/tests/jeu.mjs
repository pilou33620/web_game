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
const dialogues = []; p.on('dialog', d => { dialogues.push(d.message()); d.dismiss(); }); // (chaque confirmation est refusée)
await p.goto(`http://localhost:${srv.address().port}/index.html?banc=non`); // (sans réglage enregistré, le jeu ferait d'abord le test des performances)
await p.waitForSelector('#choixIles button', { timeout: 120000 });
await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/jeu-accueil.png` });
await p.evaluate(() => { document.querySelector('#aEtapes').checked = false; document.querySelector('#aGraine').value = '42'; document.querySelector('#choixIles button:nth-child(9)').click(); }); // (tout ouvert, et toujours la même partie : ces essais bâtissent de tout) Bordeaux (un clic direct : sans GPU, une image prend plus d'une seconde)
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
// les gardes : raccourcis sans effet menu ouvert, « Sauver » demande avant d'écraser, le panneau attend la fin d'une saisie
await p.evaluate(() => { document.querySelector('#barre [data-v="0"]').click(); document.querySelector('#bMenu').click(); document.activeElement.blur(); });
await p.keyboard.press('3');
const gardes = await p.evaluate(() => {
  const $ = (s) => document.querySelector(s), j = window.cites.monde.iles[window.cites.monde.joueur], E = 'web_cites:emplacement1', r = {};
  r.vitesse = $('#barre [data-v].on').dataset.v;
  $(`#mSauvegardes [data-sauver="${E}"]`).click(); const s1 = localStorage.getItem(E); j.tresor += 1; $(`#mSauvegardes [data-sauver="${E}"]`).click();
  r.ecrasee = localStorage.getItem(E) !== s1; localStorage.removeItem(E); j.tresor -= 1; $('#mReprendre').click();
  $('#onglets [data-onglet="commerce"]').click(); const q = $('#fQte'); q.focus(); window.cites.moisSuivant();
  r.saisieGardee = q.isConnected && document.activeElement === q; q.blur(); r.refaitAuBlur = !q.isConnected;
  return r;
});
bilan.gardes = { ...gardes, dialogues: dialogues.splice(0) };
if (gardes.vitesse !== '0' || gardes.ecrasee || !gardes.saisieGardee || !gardes.refaitAuBlur || !/Écraser/.test(bilan.gardes.dialogues[0])) errs.push('gardes : ' + JSON.stringify(bilan.gardes));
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
await p.evaluate(() => document.querySelector('#choixIles button:nth-child(3)').click()); // (confirmation refusée : la partie sauvegardée reste)
const remplacee = await p.evaluate(() => !!window.cites.monde || !document.querySelector('#accueil').classList.contains('on')), dRemplacer = dialogues.splice(0);
if (remplacee || !/partie est en cours/.test(dRemplacer[0])) errs.push('nouvelle partie sans confirmation : ' + JSON.stringify(dRemplacer));
await p.evaluate(() => document.querySelector('#bReprendre').click()); await p.waitForTimeout(1500);
const repris = await p.evaluate(() => { const m = window.cites.monde; return { mois: m.mois, quartiers: m.iles[m.joueur].quartiers.length }; });
bilan.fins = fins.vu; bilan.reprise = repris;
if (!/Victoire/.test(fins.vu[0]) || !/Faillite/.test(fins.vu[1])) errs.push('écrans de fin : ' + fins.vu.join(' / '));
if (repris.mois !== fins.mois || repris.quartiers !== fins.quartiers) errs.push(`reprise : ${JSON.stringify(repris)} au lieu de ${JSON.stringify(fins)}`);
if (bilan.arbres) errs.push(`${bilan.arbres} arbres sur des cases bâties`);
// un mois joué par la boucle du jeu, étalé sur plusieurs images : un geste du joueur au milieu le termine d'abord, et l'île est la même qu'en un seul calcul
await p.setViewportSize({ width: 320, height: 240 });
await p.evaluate(() => {
  const { S, monde: m } = window.cites, w = S.charger(S.sauver(m), m.carte), iles = (x) => JSON.stringify(JSON.parse(S.sauver(x)).iles), mois = m.mois; S.avancer(w); // (le journal, daté par le jeu, à part)
  hexa.on('frame', () => { if (window.etale || m.mois === mois) return; const milieu = iles(m) !== iles(w); document.body.click(); window.etale = { milieu, pareil: iles(m) === iles(w) }; });
  document.querySelector('#barre [data-v="3"]').click(); for (let k = 0; k < 2000 && !window.etale; k++) hexa.emit('frame', 0.1); // (les images de la boucle, sans les dessiner)
});
await p.waitForFunction(() => window.etale, null, { timeout: 120000 }); bilan.etale = await p.evaluate(() => { document.querySelector('#barre [data-v="0"]').click(); return window.etale; });
if (!bilan.etale.milieu || !bilan.etale.pareil) errs.push('mois étalé : ' + JSON.stringify(bilan.etale));
// une autre app passe devant : la partie est sauvegardée tout de suite ; stockage plein : les réglages changent quand même (et sans erreur)
bilan.cachee = await p.evaluate(() => {
  const $ = (s) => document.querySelector(s), CLE = 'web_cites:partie', { monde: m } = window.cites, j = m.iles[m.joueur], r = {}; j.tresor = 4321;
  Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; r.sauvee = JSON.parse(localStorage.getItem(CLE)).iles[m.joueur].tresor === 4321;
  for (let n = 1 << 20; n; n >>= 1) try { for (let k = 0; ; k++) localStorage.setItem(`plein${n}_${k}`, 'x'.repeat(n)); } catch { /* plein : des morceaux plus petits */ }
  const s = $('#mStyle'); s.selectedIndex = (s.selectedIndex + 1) % s.options.length; s.dispatchEvent(new Event('change')); r.style = $('#conseilStyle').value === s.value;
  for (const k of Object.keys(localStorage)) if (k.startsWith('plein')) localStorage.removeItem(k); return r;
});
if (!bilan.cachee.sauvee || !bilan.cachee.style) errs.push('page cachée, stockage plein : ' + JSON.stringify(bilan.cachee));
console.log(errs.length ? 'ÉCHEC jeu' : 'OK  jeu', JSON.stringify(bilan), errs.slice(0, 4).join('\n'));
await b.close(); srv.close();
process.exit(errs.length ? 1 : 0);
