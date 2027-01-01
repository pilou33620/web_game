// node tests/jeu.mjs : joue les règles essentielles dans Chromium, sans dessiner (les défauts d'affichage ne sont pas vus).
// CHROMIUM=/chemin/vers/chrome pour utiliser un navigateur déjà installé.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const racine = fileURLToPath(new URL('..', import.meta.url)), TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript' };
const serveur = createServer(async (q, r) => {
  const f = new URL(q.url, 'http://x').pathname.replace(/\/$/, '/index.html');
  try { const d = await readFile(join(racine, f)); r.writeHead(200, { 'Content-Type': TYPE[extname(f)] || 'application/octet-stream' }); r.end(d); } catch { r.writeHead(404); r.end(); }
}).listen(0, '127.0.0.1');
await new Promise(r => serveur.once('listening', r));
const nav = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await nav.newPage({ viewport: { width: 402, height: 758 } }), erreurs = [];
page.setDefaultTimeout(120000); page.on('pageerror', e => erreurs.push(e.stack || String(e)));
try {
  await page.goto(`http://127.0.0.1:${serveur.address().port}/`);
  await page.waitForSelector('#choix button');
  assert.equal(await page.locator('#choix [data-b]').count(), 5, 'cinq parties au menu');
  await page.evaluate(() => { image = () => {}; window.avancer = t => { const f = T + t; while (T < f && !fini) { pas(.05); FX.pas(.05); figurines(.05); } }; });

  const sol = await page.evaluate(() => { const lire = (x, z) => { const p = new Uint8Array(4); R.readRenderTargetPixels(traces.cible, (x + 210) / 420 * 2048 | 0, (z + 218) / 420 * 2048 | 0, 1, 1, p); return [p[0], p[1]]; }; traces.vider(); const a = lire(20, -30); traces.trou(20, -30); traces.fouler({ x: -40, z: 50, yaw: 1, hw: 8, hd: 4 }); traces.envoi(); const b = lire(20, -30), c = lire(-40, 50); traces.vider(); return [a, b[1] > 50, c[0] > 5, lire(20, -30)]; });
  assert.deepEqual(sol, [[0, 0], true, true, [0, 0]], 'boulets et passages marquent le sol, effacés à la bataille suivante');

  const w = await page.evaluate(() => {
    jouer('waterloo'); enPause = true; T = .001;
    const j = unites.find(u => u.nom === 'Division Jérôme'), P = trouver(j, -84, -30), b = unites.find(u => u.nom === 'Grande batterie – centre'), c = unites.find(u => u.nom === 'Brigade Kempt'), z = b.z, n = c.m.length;
    choisir([b]); viser(c); avancer(20);
    const roue = d => { vue.dispatchEvent(new WheelEvent('wheel', { deltaY: d, cancelable: true })); return cam.base / cam.cw; }, zoom = [roue(-9999), roue(9999)];
    return { ferme: P.every(p => H(p[0] + 84, p[1] - 24) > 12), recul: Math.abs(b.z - z), touches: n - c.m.length, zoom, places: unites.every(u => new Set(u.m.map(h => h.s)).size === u.m.length) };
  });
  assert.ok(w.ferme, 'le chemin contourne Hougoumont');
  assert.ok(w.recul < 3 && w.touches > 0, 'la batterie tire sans avancer');
  assert.deepEqual(w.zoom.map(v => +v.toFixed(2)), [2, 1], 'petit zoom : de la vue de base à 2 fois plus près');
  assert.ok(w.places, 'une place par figurine');

  // personne ne traverse les bâtiments, même si le tracé du joueur passe en plein milieu
  const t = await page.evaluate(() => {
    jouer('auerstedt'); enPause = true; T = .001; script = []; for (const u of camp(1)) u.parti = true; const b0 = bilan; bilan = () => {}; const [x, z] = B.villages[0], L = camp(0).filter(vif), r = {};
    const essai = (u, ...P) => { u.x = P[0][0]; u.z = P[0][1]; serrer(u); for (const h of u.m) { const p = u.pl[h.s]; [h.x, h.z] = dehors(u.x + p[0] * Math.cos(u.yaw) - p[1] * Math.sin(u.yaw), u.z + p[0] * Math.sin(u.yaw) + p[1] * Math.cos(u.yaw), .5); } figurines(9); ordre(u, P); u.trace = true; const f = P.at(-1); let dans = 0; for (let i = 0; i < 300 && (u.chemin || i < 20); i++) { avancer(.25); dans += !!dansBati(u.x, u.z, .5) + u.m.filter(h => dansBati(h.x, h.z, .2)).length; } avancer(8); const o = [dans, H(u.x - f[0], u.z - f[1]) < 4, u.m.every(h => H(h.x - u.x, h.z - u.z) < u.hw + u.hd + 16), new Set(u.m.map(h => `${h.x.toFixed(1)} ${h.z.toFixed(1)}`)).size > u.m.length * (u.canons.length ? .5 : .9)]; u.x = 170; u.z = 170; return o; };
    for (const k of ['inf', 'art', 'cui']) { const u = L.find(u => u.k === k) || L.find(u => u.k === 'cav'); r[k] = essai(u, [x, z + 50], [x, z - 50]); } const m = batis[2]; r.maison = essai(L.find(u => u.k === 'inf'), [m.x, m.z + 30], [m.x, m.z + m.l + m.L + 3]); bilan = b0; return r;
  });
  for (const k in t) assert.deepEqual(t[k], [0, true, true, true], `bâtiments contournés, arrivée, rangs gardés, pas d'empilement : ${k}`);

  // s'abriter : on entre en touchant la maison, on y perd moins d'hommes ; les murs arrêtent les balles, les boulets les abattent
  const g = await page.evaluate(() => {
    const scene_ = () => { jouer('auerstedt'); enPause = true; T = .001; script = []; objs = []; unites = []; batis.forEach(b => { b.pv = b.pv0; b.occ = null; }); stats = [{ n0: 0, pertes: 0 }, { n0: 0, pertes: 0 }]; }, b0 = bilan; bilan = () => {};
    const feu = abrite => { scene_(); const b = batis[2], a = creer([0, 'inf', '', '', b.x, b.z + b.l + b.L + 8, 96, 'hold', 'ligne', 'fr']); if (abrite) { marcher([a], [b.x, b.z], null); avancer(14); } const dedans_ = a.dans === b, v = creer([1, 'inf', '', '', a.x, a.z + 24, 96, 'fixé', 'ligne', 'pr']); v.ia = 1e9; v.yaw = 0; v.e = v.ct = a; v.g = 15; v.vue = 1; const n = a.m.length; avancer(25); return { dedans_, perdus: n - a.m.length, a, b }; };
    let nu = 0, couvert = 0, f; for (let i = 0; i < 4; i++) { nu += feu(false).perdus; f = feu(true); couvert += f.perdus; } const b = f.b; marcher([f.a], [b.x, b.z + 60], null); avancer(4); const sorti = !f.a.dans && libre(b) && !dansBati(f.a.x, f.a.z, .5);
    scene_(); const q = batis[2], mur = [obstacle(q.x, q.z + 12, q.x, q.z - 12)?.b === q]; const occ = creer([0, 'inf', '', '', q.x, q.z, 96, 'hold', 'ligne', 'fr']); entrer(occ, q); avancer(5); for (let i = 0; i < 200 && q.pv > 0; i++) frapperBati(q, 1, q.x, q.z); avancer(.2);
    const ruine = [q.pv <= 0, !occ.dans, !libre(q), !obstacle(q.x, q.z + 12, q.x, q.z - 12), U.uPv.value[q.i] === 1]; jouer('auerstedt'); bilan = b0; return { nu, couvert, entre: f.dedans_, sorti, mur: mur[0], ruine, neuf: batis.every(b => b.pv === b.pv0 && !b.occ) && U.uPv.value.every(v => !v), max: Math.max(...Array.from({ length: 30 }, (_, i) => { construireDecor(hasard(i + 1)); return batis.length; }), (charger.decor = null, 0)) };
  });
  assert.ok(g.entre && g.sorti, 'on entre et on sort'); assert.ok(g.couvert < g.nu * .6, `abrité, on perd moins d'hommes (${g.nu}, ${g.couvert})`); assert.ok(g.mur, 'un mur arrête les balles');
  assert.deepEqual(g.ruine, [true, true, true, true, true], 'les boulets ruinent la maison et chassent la garnison'); assert.ok(g.neuf, 'maisons neuves à la bataille suivante'); assert.ok(g.max < 64, `au plus 63 bâtiments (${g.max})`);

  // projectiles : portée, maison survolée ou touchée, ricochet, file entière fauchée de flanc ; feu ; bouton S'abriter
  const o = await page.evaluate(() => {
    const b0 = bilan; bilan = () => {}; const vider = () => { jouer('auerstedt'); enPause = true; T = .001; script = []; objs = []; unites = []; }; vider(); haut = () => 0; const murs_ = batis; batis = [];
    const vol = v => { vols = [v]; let x = v.x, z = v.z, sol = 0, n = 0; while (vols.length && n++ < 400) { voler(.02); if (!sol && v.bonds) sol = H(v.x - x, v.z - z); } return { sol, fin: H(v.x - x, v.z - z), bonds: v.bonds || 0 }; }, tir = f => { vols = []; f(); return vols[0]; };
    const r = {}, moy = D => { let s = 0; for (let i = 0; i < 40; i++) s += vol(tir(() => tirerBoulet(0, 0, 150, 0, 150 - D, 0))).sol; return s / 40 / D; }; r.boulet = [40, 80, 130].map(moy); r.bonds = vol(tir(() => tirerBoulet(0, 0, 150, 0, 50))).bonds;
    r.balle = Array.from({ length: 60 }, () => vol(tir(() => tirerBalle(0, 0, 1.6, 0, 0, -20, 26, 1))).fin).reduce((a, b) => a + b) / 60;
    const M = z => ({ x: 0, z, c: 1, s: 0, L: 8, l: 3, h: 6, i: 1, pv: 99, pv0: 99, feu: 0 }), touche = z => { const m = M(z); batis = [m]; for (let i = 0; i < 20; i++) vol(tir(() => tirerBoulet(0, 0, 150, 0, 30))); return 99 - m.pv; }; r.milieu = touche(90); r.pres = touche(130); batis = [];
    const file = yaw => { let n = 0; for (let i = 0; i < 30; i++) { unites = []; TR.inf.vide(); const v = creer([1, 'inf', '', '', 0, 110, 96, 'fixé', 'ligne', 'pr']); v.T.r = 1e9; v.yaw = yaw; for (const h of v.m) { const p = v.pl[h.s]; h.x = v.x + p[0] * Math.cos(yaw) - p[1] * Math.sin(yaw); h.z = v.z + p[0] * Math.sin(yaw) + p[1] * Math.cos(yaw); } vol(tir(() => tirerBoulet(0, 0, 150, 0, 112))); n += 96 - v.m.length; } return n; }; r.face = file(PI); r.flanc = file(PI / 2);
    batis = murs_; vider(); const q = batis[2], g = creer([0, 'inf', '', '', q.x, q.z + q.l + q.L + 8, 96, 'hold', 'ligne', 'fr']); g.ia = 1e9; choisir([g]); majUI(); const bt = document.querySelector('[data-o=abri]'); bt.click(); avancer(14); const Q = g.dans; r.bouton = [!!Q, bt.lastChild.textContent = (majUI(), bt.lastChild.textContent)]; Q.feu = .4; avancer(6); r.feu = [!g.dans, !libre(Q)]; avancer(70); r.cendre = Q.pv <= 0; bt.click(); avancer(14); const Q2 = g.dans; bt.click(); avancer(5); r.sorti = !!Q2 && Q2 !== Q && !g.dans;
    jouer('auerstedt'); bilan = b0; return r;
  });
  for (const k of o.boulet) assert.ok(Math.abs(k - 1) < .15, `le boulet tombe à la distance visée (${o.boulet})`); assert.ok(o.bonds > 0, 'le boulet ricoche'); assert.ok(o.balle > 20 && o.balle < 26 * 2, `la balle retombe (${o.balle})`);
  assert.ok(o.milieu < 2 && o.pres > 12, `le boulet survole une maison à mi-chemin, frappe celle qui couvre la cible (${o.milieu}, ${o.pres})`); assert.ok(o.flanc > o.face * 1.5, `de flanc, le boulet prend la file (${o.face}, ${o.flanc})`);
  assert.deepEqual([o.bouton, o.feu, o.cendre, o.sorti], [[true, 'Sortir'], [true, true], true, true], "bouton S'abriter, garnison chassée par le feu, maison brûlée, sortie");

  // bulle d'orientation : glisser tourne et incline, la visée suit ; toucher : nord en haut et vue de haut, puis inclinaison normale
  const v = await page.evaluate(() => {
    cam.x = cam.z = 0; cam.souple = 0; virer(0, PENTE); const C = $('cap'), ev = (t, x, y) => C.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: y, pointerId: 9 })), r = {}, attendre = () => { for (let i = 0; i < 60; i++) guider(.05); };
    ev('pointerdown', 200, 200); ev('pointermove', 200 - Math.PI / .03, 180); ev('pointerup', 95, 180); placerCam(0); r.a = cam.a; r.i = cam.i - PENTE; const n = ecran(0, -30), q = sol(...ecran(20, -10, 0)); r.nord = n[0] - LW / 2 > 40; r.vise = H(q[0] - 20, q[1] + 10) < 1;
    ev('pointerdown', 200, 200); ev('pointerup', 200, 200); attendre(); r.haut = cam.a === 0 && cam.i === 1.5; ev('pointerdown', 200, 200); ev('pointerup', 200, 200); attendre(); r.normal = cam.a === 0 && cam.i === PENTE; return r;
  });
  assert.ok(Math.abs(v.a - Math.PI / 2) < .01 && Math.abs(v.i + .2) < .01, `un quart de tour et un peu plus couché (${v.a}, ${v.i})`); assert.deepEqual([v.nord, v.vise, v.haut, v.normal], [true, true, true, true], 'bulle : nord, visée, vue de haut, retour');

  // menu : tous les choix restent atteignables, même sur un téléphone couché
  await page.setViewportSize({ width: 874, height: 402 });
  const atteints = await page.evaluate(() => { const A = $('acc'), c = A.className; A.className = ''; const r = [...$('choix').querySelectorAll('button')].map(b => { b.scrollIntoView({ block: 'nearest' }); const q = b.getBoundingClientRect(); return q.top >= 0 && q.bottom <= innerHeight; }); A.scrollTop = 0; A.className = c; return r; });
  await page.setViewportSize({ width: 402, height: 758 }); assert.ok(atteints.length > 5 && atteints.every(Boolean), `choix du menu hors de l'écran : ${atteints}`);

  // collisions et corps à corps : pas deux hommes au même endroit, on contourne les amis, la baïonnette se croise d'homme à homme
  const d = await page.evaluate(() => {
    const b0 = bilan; bilan = () => {}; const scene_ = () => { jouer('waterloo'); enPause = true; T = .001; script = []; objs = []; unites = []; for (const k in TR) TR[k].vide(); }, colles = () => { const A = unites.flatMap(u => u.m); return A.filter((h, i) => A.some((o, j) => i !== j && H(h.x - o.x, h.z - o.z) < .6)).length; }, inf = (s, x, z) => { const u = creer([s, 'inf', '', '', x, z, 96, 'x', 'ligne', s ? 'pr' : 'fr']); u.ia = 1e9; return u; };
    const r = {}, suivre = (t, f) => { const fin_ = T + t; while (T < fin_) { unites.forEach(voir); avancer(.05); f?.(); } };
    scene_(); let a = inf(0, 20, 165), v = inf(0, 20, 130), pire = 9; v.vit = 0; route(a, 20, 90); let max = 0; suivre(22, () => { pire = Math.min(pire, ecart(a, v)); max = Math.max(max, colles()); }); r.ami = [pire > -2.5, H(a.x - 20, a.z - 90) < 8, max < 20]; r.detail = [pire, a.x, a.z, max];
    scene_(); a = inf(0, 20, 165); v = inf(1, 20, 138); v.yaw = PI; v.T.p = a.T.p = 0; choisir([a]); majUI(); const bt = document.querySelector('[data-o=charge]'); r.nom = bt.lastChild.textContent; bt.click(); suivre(9); const D = a.m.filter(h => h.duel); r.duels = D.length; r.face = D.filter(h => h.adv.u === v && ecartAngle(h.y, cap(h, h.adv)) < .6).length / D.length; r.colles = colles() / (a.m.length + v.m.length); r.pertes = 192 - a.m.length - v.m.length;
    const ose = (role, ma, mv, f) => { let n = 0; for (let i = 0; i < 400; i++) { a.role = role; a.moral = ma; v.moral = mv; a.form = f || 'ligne'; a.charge = false; n += baionnette(a); } return n; };
    scene_(); a = inf(0, 20, 165); v = inf(1, 20, 142); v.yaw = PI; voir(a); a.vue = 1; r.ia = [ose('att', 100, 60) > ose('att', 80, 80), ose('att', 80, 80) > 0, ose('att', 50, 20), ose('hold', 90, 80), ose('hold', 100, 40) > 0, ose('att', 100, 60, 'carre')];
    jouer('auerstedt'); bilan = b0; return r;
  });
  assert.deepEqual(d.ia, [true, true, 0, 0, true, 0], "l'IA charge à la baïonnette quand elle a l'avantage");
  assert.deepEqual(d.ami, [true, true, true], `un régiment contourne un ami (${d.detail})`); assert.equal(d.nom, 'Baïonnette'); assert.ok(d.duels > 20 && d.face > .8 && d.pertes > 3, `corps à corps d'homme à homme (${d.duels}, ${d.face}, ${d.pertes})`); assert.ok(d.colles < .1, `les hommes ne se recouvrent pas (${d.colles})`);

  // une charge de cuirassiers sur des chasseurs : sans défense, derrière des pieux, en carré
  const charge = mode => page.evaluate(mode => {
    charger('waterloo', false); T = .001; enPause = true; unites = []; script = []; objs = []; stats = [{ n0: 0, pertes: 0 }, { n0: 0, pertes: 0 }];
    const a = creer([0, 'chs', '', '', 0, 60, 84, 'hold', 'ligne', 'fch']), c = creer([1, 'cui', '', '', 0, -20, 48, 'hold', 'ligne', 'ukc']); c.des = 1e9;
    for (let i = 0; i < 4; i++) { creer([1, 'inf', '', '', -150 + i * 30, -190, 96, 'hold', 'ligne', 'uk']); creer([0, 'inf', '', '', -150 + i * 30, 180, 96, 'hold', 'ligne', 'fr']); }
    if (mode === 'pieux') planter(a); if (mode === 'carre') former(a, 'carre'); avancer(8); ordre(c, null, a, true); avancer(11); return 84 - a.m.length;
  }, mode);
  const nu = await charge('rien'), pieux = await charge('pieux'), carre = await charge('carre');
  assert.ok(pieux < nu / 2 && carre < nu / 2, `pieux et carré protègent (${nu}, ${pieux}, ${carre})`);

  const f = await page.evaluate(() => {
    jouer('fort'); enPause = true; T = .001; const l = unites.find(u => !u.s && u.k === 'cav'), P = trouver(l, -60, -40), b = unites.find(u => u.fixe), c = unites.find(u => u.s && u.k === 'art'), z = b.z, E = camp(1), total = () => E.reduce((a, u) => a + u.m.length, 0), n = total();
    const traverse = P.some((p, i) => i && coupe(...P[i - 1], ...p, l)); choisir([b]); viser(c); avancer(25); const bouge = Math.abs(b.z - z), touches = n - total(); avancer(330);
    return { traverse, bouge, touches, breches: murs.filter(m => m.pv <= 0).length, fini };
  });
  assert.ok(!f.traverse, 'on sort du fort par une porte'); assert.ok(f.bouge < .01 && f.touches > 0, 'les canons du rempart tirent sans bouger');
  assert.ok(f.breches > 0, 'le siège ouvre une brèche'); assert.ok(f.fini, 'le siège se termine');

  // cartes au hasard : même graine même carte, tout est sur le terrain ; puis deux IA jouent jusqu'au bout sans le joueur
  const h = await page.evaluate(() => {
    const faux = []; for (let g = 1; g <= 200; g++) { const b = hasard(g), t = [...b.unites, ...b.reserve[2], ...b.script[2][2]]; if (JSON.stringify(b) !== JSON.stringify(hasard(g)) || t.some(u => !TENUES[u[9]] || Math.abs(u[4]) > 172 || u[5] < -195 || u[5] > 180) || b.unites.some(u => b.villages.some(v => H(v[0] - u[4], v[1] - u[5]) < 14)) || !Number.isFinite(b.relief(0, 0))) faux.push(g); }
    $('mode').lastChild.click(); document.querySelector('[data-b=hasard]').click(); BATAILLES.hasard = hasard(3); jouer('hasard'); enPause = true; T = .001; choisir(camp(0)); const choisies = choisis.size, avant = camp(0).map(u => [u.x, u.z]); avancer(60);
    const bouge = camp(0).some((u, i) => avant[i] && H(u.x - avant[i][0], u.z - avant[i][1]) > 10); avancer(300); return { faux, choisies, bouge, fini, reserve: pouv.reserve, apres: ($('mode').firstChild.click(), regard) };
  });
  assert.deepEqual(h.faux, [], 'cartes au hasard valides'); assert.equal(h.choisies, 0, 'le spectateur ne commande pas');
  assert.equal(h.apres, false, 'on reprend le commandement au menu'); assert.ok(h.bouge && h.fini && !h.reserve, "l'IA mène les Français jusqu'au bout, renforts compris");

  // sans adversaire : réparer une brèche, rejouer sur un mur neuf, puis prendre le fort aux échelles et par la porte
  const m = await page.evaluate(() => {
    const seul = id => { jouer(id); enPause = true; T = .001; script = []; for (const u of camp(1)) u.parti = true; bilan = () => {}; }, pan = () => murs.find(m => !m.porte && Math.abs(m.z - murs.zf) < 1 && m.x > 5), jusque = (ok, t) => { for (let i = 0; i < t && !ok(); i++) avancer(1); return ok(); };
    seul('fort'); let p = pan(); const h = haut(p.x, p.z); frapper(p, 999); const creux = h - haut(p.x, p.z), g = camp(0).find(u => u.k === 'gre'); reparer(g, p); const gabions = jusque(() => p.gab, 90) && p.pv > 0;
    frapper(p, 999); seul('fort'); p = pan(); const neuf = Math.abs(haut(p.x, p.z) - h) < .01 && p.pv === p.pv0;
    seul('assaut'); const [a, b] = camp(0).filter(u => u.k === 'gre'), porte = murs.find(m => m.porte && m.z > B.fort.z); surMur([a], pan()); surMur([b], porte);
    return { creux, gabions, neuf, echelles: jusque(() => dedans(a), 120), porte: jusque(() => porte.pv <= 0 && dedans(b), 150) };
  });
  assert.ok(m.creux > 2 && m.gabions, 'une brèche se répare'); assert.ok(m.neuf, 'rejouer remet le rempart à neuf');
  assert.ok(m.echelles, 'on franchit le mur aux échelles'); assert.ok(m.porte, 'on enfonce la porte');
  assert.deepEqual(erreurs, []);
  console.log('ok');
} finally { await nav.close(); serveur.close(); }
