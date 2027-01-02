// L'interface dans Chromium : les IA des îles (conseiller et style, dirigeants, ce que pense l'île), difficulté et graine, conseiller, annuler/refaire, budget, emprunt, réparation, dépollution, calques eau et sol,
// ferry, train, bus et tram, gestion des transports, météo, politique (lois, opinion, élection), le mode militaire, menu Graphismes, trois emplacements de sauvegarde, le mode spectateur, le test des performances (premier lancement passé,
// puis relancé du menu et appliqué), puis une tablette (portrait et paysage, au doigt). Échoue à la moindre erreur.
// (?banc=non : sans réglage enregistré, le jeu ferait d'abord le test des performances)
//   node tests/ui.mjs [dossier des captures] [blocs]   (blocs : tous, ou par exemple banc,tablette ; GitHub en joue plusieurs à la fois)
import { createRequire } from 'module';
import { createServer } from 'http';
import { readFile } from 'fs/promises';
import { extname, join, normalize } from 'path';
import { fileURLToPath } from 'url';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || '/tmp', RACINE = fileURLToPath(new URL('..', import.meta.url));
const BLOCS = ['etapes', 'habitants', 'mer', 'annee', 'quotidien', 'hiver', 'prevoir', 'suite', 'heures', 'soussol', 'ia', 'merveilles', 'militaire', 'spectateur', 'banc', 'tablette', 'bureau'], blocs = process.argv[3]?.split(',') ?? BLOCS, joue = (bloc) => blocs.includes(bloc);
if (!blocs.every(x => BLOCS.includes(x))) { console.error('blocs possibles : ' + BLOCS.join(', ')); process.exit(1); } // (un nom mal écrit ne doit pas réussir sans rien jouer)
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const srv = createServer(async (q, r) => { try { const f = join(RACINE, normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^\/$/, '/index.html')); const d = await readFile(f); r.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }); r.end(d); } catch { r.writeHead(404); r.end(); } });
await new Promise(ok => srv.listen(0, ok));
const URL_JEU = `http://localhost:${srv.address().port}/index.html`;
const b = await chromium.launch();
const errs = [], ok = (cond, texte) => { if (!cond) errs.push(texte); };
const ouvrir = async (options, banc = false) => { // banc : sans ?banc=non, jusqu'à l'écran du test des performances
  const ctx = await b.newContext(options), p = await ctx.newPage(); p.setDefaultTimeout(120000); // (sans GPU, une capture attend plusieurs images de quelques secondes)
  p.on('pageerror', e => errs.push(String(e.stack || e)));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  p.on('dialog', d => d.accept());
  await p.goto(banc ? URL_JEU : URL_JEU + '?banc=non'); await p.waitForSelector(banc ? '#banc.on' : '#choixIles button', { timeout: 300000 }); // (le chargement compile tout sans GPU : 2 min et plus sur une machine lente de GitHub)
  return p;
};
// un toucher (ou un clic) simulé sur la case c : l'événement 'tap' du moteur, aux coordonnées de la case à l'écran
const OUTILS = () => {
  window.taper = (c, pointerType = 'mouse') => {
    const cell = hexa.grid.cells[c], viser = () => hexa.camera.position.clone().set(cell.x, Math.max(cell.h, 0), cell.z).project(hexa.camera);
    let v = viser(); if (Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.95 || v.z > 1) { hexa.rig.focus(cell.x, cell.z); hexa.camera.updateMatrixWorld(); v = viser(); } // (hors de l'écran, on ne peut pas la toucher : la caméra y va)
    const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight; hexa.emit('tap', { x, y, pointerType }); return { x, y };
  };
  window.libre = (ile, filtre = () => true) => { const { monde: m, S } = window.cites, C = m.carte.cases; for (const q of [...ile.quartiers].reverse()) for (const n of C[q.c].v) if (C[n].ile === ile.id && C[n].sol && !S.quartierEn(m, n) && filtre(C[n])) return n; };
};

// ── Les étapes de la ville (cadenas, annonce, prime), la date jour par jour, l'heure et la fenêtre « Temps et météo », une averse en cours de mois
if (joue('etapes')) {
  const p = await ouvrir({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1 });
  await p.evaluate(() => { localStorage.removeItem('web_cites:temps'); document.querySelector('#aCatastrophes').value = 'aucune'; document.querySelector('#aGraine').value = '5'; document.querySelector('#choixIles button:nth-child(9)').click(); document.querySelector('#barre [data-v="0"]').click(); });
  await p.waitForTimeout(1500); const heure = () => p.evaluate(() => hexa.ambiance.hour);
  const o = await p.evaluate(() => {
    const { S } = window.cites, m = window.cites.monde, j = m.iles[m.joueur], $ = (s) => document.querySelector(s), B = (k) => $(`#palette [data-type="${k}"]`), o = {}, tresor = j.tresor;
    o.depart = j.stade === 1 && /Hameau/.test($('#pPop').textContent) && B('port').disabled && B('port').textContent.includes('🔒') && /Village/.test(B('port').title) && !B('energie').disabled;
    o.date = /^📅 1 janvier 2030$/.test($('#pDate').textContent);
    $('#onglets [data-onglet="ville"]').click(); o.carte = /étape 1 sur 7/.test($('#etape').textContent) && !!$('#etape progress');
    j.pop = 1900; window.cites.moisSuivant(); const a = $('#annonce');
    o.annonce = j.stade === 2 && /devient un village/.test(a.textContent) && /Port/.test(a.textContent) && a.getBoundingClientRect().top >= $('#barre').getBoundingClientRect().bottom; o.prime = j.tresor > tresor + 4000 && !B('port').disabled;
    $('#onglets [data-onglet="budget"]').click(); o.budget = /Prime d’étape/.test($('#contenu').textContent);
    a.querySelector('[data-fermer]').click(); o.fermee = !$('#annonce'); return o;
  });
  await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/etapes.png` });
  // le temps et la météo, façon City Skylines 2 : une journée par mois, et des réglages qui ne changent que l'image
  const heureVers = (h) => p.waitForFunction((h) => Math.abs(hexa.ambiance.hour - h) < 0.3, h, { timeout: 180000 }).then(() => true, () => false), etat = () => p.evaluate(() => JSON.stringify([window.cites.monde.mois, window.cites.monde.iles.map(i => [i.tresor, i.pop])])), avant = await etat();
  Object.assign(o, await p.evaluate(async () => {
    const $ = (s) => document.querySelector(s), T = await import('/js/temps.js'), { SAISON } = await import('/graphismes/engine/shared.js'), o = {}, regle = (k, id) => $(`#temps [data-temps-regle="${k}"][data-id="${id}"]`).click(), nuit = () => { let n = 0; for (let k = 0; k < 1200; k++) { const h = T.heureVille(k % 12, k / 1200); if (h < 6 || h >= 18) n++; } return n / 1200; };
    o.matin = $('#pHeure').textContent === '🕑 10:00'; o.midi = T.heureVille(3, 0.13) > 11 && T.heureVille(3, 0.13) < 13; o.minuit = T.heureVille(3, 0.6) > 21 && T.heureVille(3, 0.65) < 3; o.fin = T.heureVille(3, 0.999) > 9.9 && T.heureVille(3, 0.999) < 10.01; o.ete = T.heureVille(5, 0.5) < T.heureVille(11, 0.5);
    $('#bTemps').click(); o.ouverte = $('#temps.on') && $('#bTemps').getAttribute('aria-expanded') === 'true'; const n = {}; for (const k of ['courte', 'normale', 'longue']) { regle('nuit', k); n[k] = nuit(); } regle('nuit', 'normale'); o.nuits = n.courte < 0.16 && n.normale > 0.2 && n.normale < 0.3 && n.longue > 0.45;
    regle('duree', 'court'); o.duree = T.dureeMois() === 30 && JSON.parse(localStorage.getItem('web_cites:temps')).duree === 'court'; regle('duree', 'normal'); o.minute = T.dureeMois() === 60;
    regle('saison', 'ete'); o.saison = SAISON.v === 2 && window.cites.S.saison(window.cites.monde.mois % 12) === window.cites.S.SAISONS[0]; regle('saison', 'auto'); o.saisonJeu = SAISON.v === 0;
    const c = $('#tempsHeure'); c.value = 23; c.dispatchEvent(new Event('input', { bubbles: true })); o.curseur = $('#tempsHeure') === c && $('#temps [data-temps-heure="fixe"]').getAttribute('aria-pressed') === 'true'; return o;
  }));
  o.nuit = await heureVers(23) && await p.evaluate(() => document.querySelector('#pHeure').textContent === '📌 23:00'); await p.screenshot({ path: `${out}/temps.png` });
  await p.evaluate(() => document.querySelector('#temps [data-temps-heure="auto"]').click()); o.jour = await heureVers(10);
  await p.evaluate(() => { const m = window.cites.monde; m.ciel = { cle: `${m.mois}|${m.meteo}`, parts: [['pluie', 1]] }; }); o.averse = await p.waitForFunction(() => hexa.weather.current === 'pluie' && document.querySelector('#meteoTxt').textContent === '🌧️').then(() => true, () => false);
  o.meteoCoupee = await p.evaluate(() => { document.querySelector('#tempsMeteo').click(); return hexa.weather.current === 'clair' && hexa.weather.s.rain === 0 && document.querySelector('#meteoTxt').textContent === '🌧️' && /elle agit comme avant/.test(document.querySelector('#temps').textContent); });
  o.meteoRevenue = await p.evaluate(() => { document.querySelector('#tempsMeteo').click(); return hexa.weather.current === 'pluie'; }); o.imageSeule = avant === await etat(); await p.keyboard.press('Escape'); o.tempsFerme = await p.evaluate(() => !document.querySelector('#temps').classList.contains('on'));
  Object.assign(o, await p.evaluate(OUTILS), await p.evaluate(async () => { // l'arbre des améliorations (palette puis fiche), le tableau d'infos, la mer rognée (une partie d'avant : tests/ville/bords.test.mjs du moteur)
    const { S } = window.cites, m = window.cites.monde, j = m.iles[m.joueur], $ = (s) => document.querySelector(s), etats = () => [...document.querySelectorAll('#arbre .niveaux .etat')].map(x => x.textContent.slice(0, 2).trim()).join(), o = {};
    $('#palette [data-type="commerce"]').click(); $('#palette [data-arbre]').click(); o.arbrePalette = $('#arbre.on') && etats() === '●,🔒,🔒' && document.querySelectorAll('#arbre .branches .noeud').length >= 3 && !$('#arbre [data-f]');
    const vues = [...document.querySelectorAll('#arbre img')]; await Promise.all(vues.map(i => { i.loading = 'eager'; return i.decode(); })); o.arbreImages = vues.length > 5; $('[data-arbre-fermer]').click(); $('#palette [data-outil="inspecter"]').click();
    j.tresor = 90000; j.pop = 3500; const c = libre(j); S.construire(m, j, 'energie', c); for (let k = 0; k < 4; k++) { j.pop = 3500; window.cites.moisSuivant(); } $('#annonce [data-fermer]')?.click(); const q = S.quartierEn(m, c).q; taper(c);
    const T = $('#infos')?.textContent || ''; o.tableau = /⚡ Produit5 sur 5 possibles/.test(T) && /Emplois/.test(T) && /Entretien/.test(T) && /par mois/.test(T);
    $('#fiche [data-arbre]').click(); o.arbreFiche = etats() === '✔,●,🔒'; $('#arbre [data-f="ameliorer"]').click(); o.arbreAchat = q.niveau === 2 && q.etat === 'chantier' && etats() === '✔,🏗,🔒'; document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); o.arbreFerme = !$('#arbre.on') && !!$('#fiche.on'); $('#fiche .fermer').click();
    const { carteArchipel } = await import('/graphismes/archipel/carte.js'); o.mer = hexa.grid.cells.length < carteArchipel().cells.length * 0.75 && !!m.grille; return o;
  }));
  for (const [k, v] of Object.entries(o)) ok(v, `étapes : ${k} ${JSON.stringify(o)} ${await heure()}`);
  await p.context().close();
}

// ── La vie des quartiers : l'onglet Habitants (demandes, âges, loyers, délinquance, filières), la fiche, les calques ; rénover, le cours du marché ; une rue piétonne tracée puis rendue aux voitures
if (joue('habitants')) {
  const p = await ouvrir({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1 }); await p.evaluate(OUTILS);
  await p.evaluate(() => {
    const { S } = window.cites; document.querySelector('#aCatastrophes').value = 'aucune'; document.querySelector('#aGraine').value = '5'; /* (au hasard, un incendie mettait parfois en ruine le quartier regardé) */ document.querySelector('#aEtapes').checked = false; document.querySelector('#choixIles button:nth-child(9)').click(); document.querySelector('#barre [data-v="0"]').click();
    const m = window.cites.monde, j = m.iles[m.joueur], C = m.carte.cases, c0 = j.quartiers[0].c; j.tresor = 1e6;
    const vides = m.carte.iles[j.id].cases.filter(c => C[c].sol && !C[c].fleuve && !S.quartierEn(m, c)).sort((a, b) => S.dist(C[a], C[c0]) - S.dist(C[b], C[c0]) || a - b), rue = vides.find(c => C[c].v.includes(c0)); S.poserRoute(m, j, rue); window.rue = rue;
    ['commerce', 'residentiel', 'residentiel', 'industrie', 'securite', 'agricole', 'theatre'].forEach((type, k) => j.quartiers.push({ type, c: vides.filter(c => c !== rue)[k], niveau: 2, etat: 'actif', specs: [], bon: 0, malus: 0, delits: 20, ...(type === 'residentiel' && { ages: [0.3, 0.6, 0.1], loyer: 100 }) })); j.pop = 5000; m._occ = null; S.calculer(m, j);
    window.cites.moisSuivant(); window.cites.moisSuivant();
  });
  await p.waitForTimeout(2500);
  const o = await p.evaluate(() => {
    const { S } = window.cites, m = window.cites.monde, j = m.iles[m.joueur], $ = (s) => document.querySelector(s), o = {}, T = () => $('#contenu').textContent, G = hexa.grid.cells;
    $('#onglets [data-onglet="habitants"]').click(); o.ages = $('#contenu .ages').children.length === 3 && /Retraités/i.test(T()); o.filieres = $('#contenu').querySelectorAll('.maillon').length >= 5 && /Récoltes/.test(T()); o.propre = !/NaN|undefined|null|Infinity/.test(T());
    $('#contenu [data-vie-calque="loyers"]').click(); o.loyers = window.cites.calque === 'loyers' && !$('#legendeVie').hidden && /Très cher/.test($('#legendeVie').textContent); $('#onglets [data-onglet="habitants"]').click(); $('#contenu [data-vie-calque="delits"]').click(); o.delits = window.cites.calque === 'delits' && /Calme/.test($('#legendeVie').textContent);
    const s = $('#sCalque'); s.value = ''; s.dispatchEvent(new Event('change')); o.cache = $('#legendeVie').hidden;
    $('#onglets [data-onglet="habitants"]').click(); $('#contenu [data-vie-voir]').click(); o.fiche = /Vie du quartier/.test($('#fiche').textContent) && /Loyer/.test($('#fiche').textContent) && !/NaN|undefined/.test($('#fiche').textContent);
    const com = j.quartiers.find(q => q.type === 'commerce'); taper(com.c); o.commerce = /Rayons garnis/.test($('#fiche').textContent);
    com.age = 420; S.calculer(m, j); taper(com.c); const tr0 = j.tresor, bR = $('#fiche [data-f="renover"]'); o.vieux = /35 ans sans travaux/.test($('#fiche').textContent) && bR.getBoundingClientRect().height >= 42; bR.click(); o.renove = com.etat === 'chantier' && j.tresor === tr0 - S.coutRenovation(com); // (l'usure : la fiche, « Rénover »)
    j.demande = { c: j.quartiers[2].c, sujet: 'hopital', fin: m.mois + 6 }; $('#onglets [data-onglet="habitants"]').click(); o.demande = /demande d’un quartier/.test(T()) && /hôpital/.test(T()); $('#contenu [data-vie-repondre="1"]').click(); o.promis = j.demande.promis === true && /promis/.test(T()) && !$('#contenu [data-vie-repondre]') && !/NaN|undefined/.test(T());
    m.cours.vin.v = [1, 1.6]; $('#onglets [data-onglet="commerce"]').click(); o.cours = $('#cours').rows.length === 10 && /48 €\+60 %\s*↗/.test($('#cours').textContent); const fR = $('#fRes'); fR.value = 'vin'; fR.dispatchEvent(new Event('change', { bubbles: true })); o.prix = $('#fPrix').value === '48' && !/NaN|undefined/.test(T());
    const av = j.tresor; $('#onglets [data-onglet="transports"]').click(); $('#contenu [data-tr-pietonne]').click(); taper(window.rue); o.pietonne = j.pietonnes?.includes(window.rue) && j.tresor === av - S.PIETONNE.cout && G[window.rue].pieton === true;
    o.taille = Math.min(...[...$('#contenu').querySelectorAll('[data-tr-pietonne]')].map(b => b.getBoundingClientRect().height)); $('#palette [data-outil="inspecter"]').click(); taper(window.rue); o.ficheRue = !!$('#fiche [data-tr-rouvrir]');
    { j.tresor = 1e5; const r2 = m.carte.iles[j.id].cases.find(c => !m.carte.cases[c].fleuve && !S.poserRoute(m, j, c)), av2 = j.tresor; $('#contenu [data-tr-cyclable]').click(); taper(r2); o.cyclable = j.cyclables?.includes(r2) && j.tresor === av2 - S.CYCLABLE.cout && G[r2].cyclable === true; $('#palette [data-outil="inspecter"]').click(); taper(r2); const b = $('#fiche [data-tr-decycler]'); o.piste = b?.getBoundingClientRect().height >= 42; b?.click(); o.sansPiste = !j.cyclables.includes(r2) && !G[r2].cyclable; taper(window.rue); } return o;
  });
  await p.evaluate(() => document.querySelector('#onglets [data-onglet="commerce"]').click()); await p.screenshot({ path: `${out}/cours.png` });
  await p.waitForTimeout(1500); await p.evaluate(() => { document.querySelector('#onglets [data-onglet="habitants"]').click(); }); await p.screenshot({ path: `${out}/habitants.png` });
  await p.evaluate(() => { const c = document.querySelector('#contenu'); c.scrollTop = c.scrollHeight; }); await p.screenshot({ path: `${out}/habitants2.png` });
  o.rendue = await p.evaluate(() => { document.querySelector('#fiche [data-tr-rouvrir]').click(); const m = window.cites.monde; return !m.iles[m.joueur].pietonnes.length && !hexa.grid.cells[window.rue].pieton; });
  // les besoins des quartiers : la pastille sur la carte ouvre la fiche, la liste dit ce qui manque et son bouton prend l'outil ; l'onglet Besoins y mène ; tout va bien : ni manque ni pastille
  Object.assign(o, await p.evaluate(() => {
    const { S } = window.cites, m = window.cites.monde, j = m.iles[m.joueur], $ = (s) => document.querySelector(s), o = {}, C = m.carte.cases, c0 = C[j.quartiers[0].c], P = (c) => [...document.querySelectorAll('#pastilles button')].find(b => b.dataset.c == c);
    const loin = m.carte.iles[j.id].cases.find(c => C[c].sol && !C[c].fleuve && S.dist(C[c], c0) > 4 && !S.quartierEn(m, c) && !C[c].v.some(n => S.quartierEn(m, n))), seul = { type: 'commerce', c: loin, niveau: 1, etat: 'actif', specs: [], bon: 0, malus: 1, delits: 0 }; j.quartiers.push(seul); m._occ = null; S.calculer(m, j); window.cites.moisSuivant(); S.calculer(m, j);
    const b = P(loin); o.pastille = !!b && b.classList.contains('grave') && /Route/.test(b.title); b?.click(); const F = $('#besoins')?.textContent || ''; o.seul = /Pour passer au niveau 2/.test(F) && /À l’abandon dans 1 mois/.test(F) && /aucune route ne le relie/.test(F) && !/NaN|undefined|null/.test(F);
    const t = $('#fiche [data-besoin-outil="route"]'); o.toucher = t.getBoundingClientRect().height >= 42; t.click(); o.outil = $('#palette [data-outil="route"]').classList.contains('on'); $('#palette [data-outil="inspecter"]').click();
    $('#onglets [data-onglet="besoins"]').click(); $('#fiche [data-f="fermer"]').click(); $(`#contenu [data-besoin-voir="${loin}"]`).click(); o.mene = $('#fiche').classList.contains('on') && !!$('#besoins'); o.onglet = !!$('#contenu .besoin [data-besoin-outil="energie"]') && !/NaN|undefined/.test($('#contenu').textContent);
    $('#mPastilles').click(); o.sansPastille = !$('#pastilles button'); $('#mPastilles').click(); j.quartiers.pop(); m._occ = null; S.calculer(m, j); const log = j.quartiers[2]; log.etat = 'friche'; taper(log.c); o.friche = /Pour rouvrir/.test($('#besoins').textContent); log.etat = 'actif'; S.calculer(m, j); taper(log.c); o.logement = /Pour passer au niveau 3/.test($('#besoins').textContent) && /Campus ou hôpital/.test($('#besoins').textContent) && /École/.test($('#besoins').textContent); return o;
  })); await p.screenshot({ path: `${out}/besoins.png` });
  for (const [k, v] of Object.entries(o)) ok(k === 'taille' ? v >= 42 : v, `habitants : ${k} ${JSON.stringify(o)}`);
  await p.context().close();
}

// ── Pourquoi un chiffre bouge, les rues bouchées et leurs feux, les logements isolés, les toits vivants, les lignes aériennes : leurs boutons, et ce qu'on en voit sur la carte
if (joue('suite')) {
  const p = await ouvrir({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1 }); await p.evaluate(OUTILS);
  const o = await p.evaluate(() => {
    const { S } = window.cites, $ = (s) => document.querySelector(s), o = {}, T = () => $('#contenu').textContent, F = () => $('#fiche').textContent, W = () => $('#pourquoi').textContent, ong = (k) => $(`#onglets [data-onglet="${k}"]`).click(), propre = (t) => !/NaN|undefined|null|Infinity/.test(t), doigt = (s) => { const L = [...document.querySelectorAll(s)]; return L.length > 0 && L.every(b => b.getBoundingClientRect().height >= 42); }, clic = (s) => $(s).click();
    $('#aCatastrophes').value = 'aucune'; $('#aGraine').value = '5'; $('#aEtapes').checked = false; clic('#choixIles button:nth-child(9)'); clic('#barre [data-v="0"]');
    const m = window.cites.monde, j = m.iles[m.joueur], C = m.carte.cases, c0 = j.quartiers[0].c; j.tresor = 1e6; const vides = () => m.carte.iles[j.id].cases.filter(c => C[c].sol && !C[c].fleuve && !S.quartierEn(m, c)).sort((a, b) => S.dist(C[a], C[c0]) - S.dist(C[b], C[c0]) || a - b);
    // (une seule rue mène au centre : tout le monde s'y presse)
    clic('#pBonheur'); o.tot = /Laissez passer deux mois/.test(W()); clic('#pBonheur'); o.referme = !$('#pourquoi').classList.contains('on');
    let r = vides().find(c => C[c].v.includes(c0)); S.poserRoute(m, j, r); for (let k = 0; k < 4; k++) { const s = vides().find(c => C[c].v.includes(r) && !C[c].v.includes(c0) && C[c].v.filter(n => j.routes.includes(n)).length === 1); if (s == null || S.poserRoute(m, j, s)) break; r = s; }
    const bords = vides().filter(c => C[c].v.some(n => j.routes.includes(n)) && !C[c].v.includes(c0)), TY = ['aerodrome', 'residentiel', 'residentiel', 'residentiel', 'residentiel', 'residentiel', 'residentiel', 'residentiel']; TY.forEach((type, k) => bords[k] != null && j.quartiers.push({ type, c: bords[k], niveau: type === 'aerodrome' ? 1 : 3, etat: 'actif', specs: [], bon: 0, malus: 0, delits: 10, ...(type === 'residentiel' && { ages: [0.3, 0.6, 0.1], loyer: 100 }) }));
    j.quartiers[0].niveau = 3; S.changer(m); S.calculer(m, j); j.pop = j._t.logement; S.calculer(m, j); window.cites.rafraichir(); const Q = (t) => j.quartiers.find(q => q.type === t);
    // les rues bouchées, le calque, les feux
    ong('transports'); const L = S.ruesBouchees(j), f = L.find(x => x.carrefour); o.bouchees = L.length > 0 && !!f && /min d’attente/.test(T()) && propre(T()) && doigt('#contenu [data-tr-voir]'); clic('#contenu [data-tr-calque]'); o.calque = window.cites.calque === 'trafic' && /Bouché/.test($('#legendeVie').textContent);
    if (f) { taper(f.c); const av = j.tresor; o.fiche = /Bouchée/.test(F()) && propre(F()) && doigt('#fiche [data-tr-feux]'); o.heures = /Bouchée de \d+ h à \d+ h/.test(F()) && $('#fiche .tr-heures').children.length === 24 && $('#fiche .tr-heures').children[8].offsetHeight > 2 * $('#fiche .tr-heures').children[3].offsetHeight; clic('#fiche [data-tr-feux]'); o.feux = S.feux(j).includes(f.c) && j.tresor === av - S.FEUX.cout && S.attenteRue(j._t.rues.flux.get(f.c)) < S.attenteRue(f) * 0.86 && hexa.carrefours.cases.includes(f.c); clic('#fiche [data-tr-sansfeux]'); o.sansFeux = !S.feux(j).length && !hexa.carrefours.cases.includes(f.c); clic('#fiche [data-tr-feux]'); }
    const s = $('#sCalque'); s.value = ''; s.dispatchEvent(new Event('change'));
    // les logements isolés, les toits
    const l = Q('residentiel'); taper(l.c); const a1 = j.tresor, dus = S.coutIsoler(l) + S.coutToit(l, 'potager'); o.offre = doigt('#fiche [data-toit]') && propre(F()); clic('#fiche [data-toit="isoler"]'); clic('#fiche [data-toit="potager"]'); o.toits = l.isole && l.toit === 'potager' && j.tresor === a1 - dus && /Logements isolés/.test(F()) && hexa.toits.L.some(x => x.c.i === l.c && x.genre === 'potager'); clic('#fiche [data-toit="terrasse"]'); o.terrasse = l.toit === 'terrasse'; window.logis = l.c;
    // les vols : deux au plus au premier niveau, un avion chacun, l'argent au budget
    taper(Q('aerodrome').c); o.vols = doigt('#fiche [data-vol-ouvrir]') && propre(F()); const a2 = j.tresor; clic('#fiche [data-vol-ouvrir][data-genre="affaires"]'); o.ouvert = j.vols.length === 1 && j.tresor === a2 - S.VOLS.affaires.cout && hexa.avions.liste.length === 1; clic('#fiche [data-vol-ouvrir][data-genre="vacances"]'); o.saison = j.vols.length === 2 && /au sol : hors saison/.test(F()) && hexa.avions.liste.length === 1 && !$('#fiche [data-vol-ouvrir]') && /améliorez l’aéroport/.test(F()); ong('commerce'); o.commerce = /Lignes aériennes \(2 sur 2\)/.test(T()); clic('#contenu [data-vol-fermer]'); o.ferme = j.vols.length === 1;
    clic('#fiche [data-vol-fermer]'); taper(Q('aerodrome').c); clic('#fiche [data-vol-ouvrir][data-genre="affaires"]');
    for (let k = 0; k < 3; k++) window.cites.moisSuivant(); ong('budget'); o.budget = /Lignes aériennes/.test(T());
    // pourquoi : chaque chiffre a sa réponse, sans trou ; Échap ou un toucher ailleurs la ferme
    o.pourquoi = ['pBonheur', 'pTresor', 'pPop', 'pElec', 'pEau', 'pDechets', 'pTrafic', 'pTour'].every(k => { clic('#' + k); const ok = $('#pourquoi').classList.contains('on') && / en \d mois/.test(W()) && propre(W()); return ok; }); clic('#pBonheur'); o.causes = $('#pourquoi').querySelectorAll('li').length > 1 && doigt('#pourquoi button'); return o;
  });
  await p.waitForTimeout(600); await p.screenshot({ path: `${out}/pourquoi.png` });
  o.echap = await p.evaluate(() => { document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true })); return !document.querySelector('#pourquoi').classList.contains('on'); });
  await p.setViewportSize({ width: 320, height: 240 }); // (sans GPU, des dizaines d'images à attendre)
  // à chaque niveau de l'aéroport, l'avion roule sur la piste dessinée, et rien n'y reste garé
  o.piste = await p.waitForFunction(() => { const m = window.cites.monde, q = m.iles[m.joueur].quartiers.find(q => q.type === 'aerodrome'), c = hexa.grid.cells[q.c], x = hexa.avions.liste[0], L = q.niveau > 1 ? hexa.modeles.piste(c) : hexa.avions.piste(c), n = window.pisteOK ||= {}; if (!L || !x) return false; if (window.pisteDe !== q.niveau) { window.pisteDe = q.niveau; window.pisteT = hexa.time; } if (hexa.time < window.pisteT + 1 || c.building?.variant !== q.niveau - 1) return false;
    const [A, B] = L, au = (d) => { const v = hexa.avions.ou(x, d, x.g.position.clone()), u = B.clone().sub(A), t = Math.max(0, Math.min(1, v.clone().sub(A).dot(u) / u.lengthSq())); return v.distanceTo(A.clone().addScaledVector(u, t)); }; let gares = 0; hexa.scene.traverse(o => { if (o.name === 'avion' && o.userData.c === c.i && o.visible) gares++; });
    n[q.niveau] = au(0) < 0.06 && hexa.vols.has(c.i) && x.sols.every(d => [A, B].some(P => hexa.avions.ou(x, d, x.g.position.clone()).distanceTo(P) < 0.4) || au(d) > 1) && !gares; if (q.niveau === 3) return n; q.niveau++; window.cites.rafraichir(); return false; }, null, { timeout: 150000 }).then(h => h.jsonValue(), () => false); o.piste = [1, 2, 3].every(n => o.piste?.[n]) || !console.log('piste', JSON.stringify(o.piste), await p.evaluate(() => JSON.stringify([window.pisteOK, window.pisteDe, hexa.avions.liste.length]))) && false;
  // les heures de pointe : les rues pleines à 8 h, presque vides la nuit
  { const autos = []; for (const x of [0.92, 0.7]) { await p.evaluate(x => { window.cites.partDuMois = x; window.t0 = hexa.time; }, x); await p.waitForFunction(() => hexa.time > window.t0 + 2, null, { timeout: 150000 }); autos.push(await p.evaluate(() => hexa.vehicles.cars.filter(c => !c.ligne && !c.taxi && !c.nuit && !c.file && c.vu !== 0).length)); /* (sans les taxis et les bennes, dehors la nuit) */ } o.pointe = autos[0] > 3 * autos[1] && autos[1] > 0 || !console.log('voitures', autos.join()) && false; }
  await p.setViewportSize({ width: 1180, height: 820 });
  // sur un vrai immeuble, les bacs et les parasols sont tous sur un toit ; annuler rend les toits au ciel
  o.poses = await p.waitForFunction(() => { const x = hexa.toits.L.find(x => x.c.i === window.logis); return x?.poses.length && x.poses.every(q => q[2] > x.c.h + 0.08 && Math.hypot(q[1] - x.c.x, q[3] - x.c.z) < 1); }, null, { timeout: 60000 }).then(() => true, () => false);
  await p.evaluate(() => { const c = hexa.grid.cells[window.logis]; hexa.rig.focus(c.x, c.z, 5); }); await p.waitForTimeout(800); await p.screenshot({ path: `${out}/toits.png` });
  for (const [k, v] of Object.entries(o)) ok(v, `suite : ${k} ${JSON.stringify(o)}`);
  await p.context().close();
}

// ── La mer qui monte, les coupures de courant, les vieilles usines, l'été : les fiches et leurs boutons, les pastilles, les onglets, et ce qu'on en voit sur la carte
if (joue('mer')) {
  const p = await ouvrir({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1 }); await p.evaluate(OUTILS);
  const o = await p.evaluate(() => {
    const { S } = window.cites, $ = (s) => document.querySelector(s), o = {}, T = () => $('#contenu').textContent, F = () => $('#fiche').textContent, ong = (k) => $(`#onglets [data-onglet="${k}"]`).click(), propre = (t) => !/NaN|undefined|null|Infinity/.test(t), P = (c) => [...document.querySelectorAll('#pastilles button')].find(b => b.dataset.c == c);
    $('#aCatastrophes').value = 'aucune'; $('#aGraine').value = '42'; $('#aEtapes').checked = false; $('#choixIles button:nth-child(9)').click(); $('#barre [data-v="0"]').click();
    const m = window.cites.monde, j = m.iles[m.joueur], C = m.carte.cases, c0 = j.quartiers[0].c; j.tresor = 1e6; const vides = m.carte.iles[j.id].cases.filter(c => C[c].sol && !C[c].fleuve && !S.quartierEn(m, c)).sort((a, b) => S.dist(C[a], C[c0]) - S.dist(C[b], C[c0]) || a - b);
    const Q = (type, c, x) => { const q = { type, c, niveau: 2, etat: 'actif', specs: [], bon: 0, malus: 0, delits: 10, ...(type === 'residentiel' && { ages: [0.3, 0.6, 0.1], loyer: 100 }), ...x }; j.quartiers.push(q); return q; }, loinDe = (c, L) => L.every(x => S.dist(C[c], C[x]) > 1);
    const cotes = vides.filter(c => C[c].cote).sort((a, b) => S.seuilMer(m, a) - S.seuilMer(m, b)), A = []; for (const c of cotes) if (A.length < 3 && loinDe(c, A)) A.push(c); const terre = vides.filter(c => !C[c].cote);
    const [bas, digue, plage] = [Q('residentiel', A[0]), Q('residentiel', A[1]), Q('tourisme', A[2])], com = Q('commerce', terre[0]), hop = Q('hopital', terre[1]), usine = Q('industrie', terre[2], { etat: 'friche', niveau: 1 }); j.pop = 5000; m.mois = 6; m._occ = null;
    m.climat = { stock: 65000 * 4.2, deg: 4.2, dit: 3 }; S.calculer(m, j); window.cites.moisSuivant(); // (la mer monte, et la ville n'a aucune centrale)
    o.inonde = bas.inonde === 1 && digue.inonde === 1 && !!P(bas.c) && /Inondé/.test(P(bas.c).title); taper(bas.c); o.fiche = $('#fiche').querySelectorAll('[data-mer]').length === 3 && /Les pieds dans l’eau/.test(F()) && propre(F()); o.doigt = [...$('#fiche').querySelectorAll('[data-mer], [data-courant]')].every(b => b.getBoundingClientRect().height >= 42);
    ong('archipel'); o.archipel = /La mer qui monte/.test(T()) && /inondés/.test($('#merMonte').textContent) && propre(T()); let av = j.tresor; const prix = S.coutSurelever(bas); taper(bas.c); $('#fiche [data-mer="surelever"]').click(); o.sureleve = bas.sureleve && !bas.inonde && j.tresor === av - prix;
    taper(digue.c); $('#fiche [data-mer="digue"]').click(); o.digue = digue.digue && !digue.inonde; taper(plage.c); $('#fiche [data-mer="laisser"]').click(); o.marais = plage.type === 'marais' && hexa.grid.cells[plage.c].building?.type.includes('marais') && /Marais/.test(F()) && !$('#fiche [data-f="demolir"]');
    ong('besoins'); o.noir = com.eteint && hexa.grid.cells[com.c].building.eteint && !!$('#coupures') && propre(T()); taper(hop.c); $('#fiche [data-courant="premier"]').click(); o.premier = hop.courant === 'premier' && S.ordreCoupures(j)[0] === hop && $('#fiche [data-courant="premier"]').classList.contains('on'); $('#fiche [data-courant="dernier"]').click(); o.dernier = S.ordreCoupures(j).at(-1) === hop;
    usine.etat = 'friche'; taper(usine.c); o.choixUsine = $('#fiche').querySelectorAll('[data-usine]').length === 3; av = j.tresor; $('#fiche [data-usine="musee"]').click(); o.musee = usine.usine === 'musee' && j.tresor === av - S.USINES.musee.cout; usine.etat = 'actif'; S.calculer(m, j); window.cites.moisSuivant(); taper(usine.c); o.titre = /Musée de l’industrie/.test($('#fiche h2').textContent) && propre(F()) && hexa.grid.cells[usine.c].building?.type.includes('usine_musee');
    return o;
  });
  await p.waitForTimeout(1200); await p.screenshot({ path: `${out}/mer.png` });
  for (const [k, v] of Object.entries(o)) ok(v, `mer et courant : ${k} ${JSON.stringify(o)}`);
  await p.context().close();
}

// ── La pêche, la sécheresse, le caractère des quartiers, les missions spatiales, le journal de l'année : les fiches et leurs boutons, l'onglet, la page, et ce qu'on en voit sur la carte
if (joue('annee')) {
  const p = await ouvrir({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1 }); await p.evaluate(OUTILS);
  const o = await p.evaluate(() => {
    const { S } = window.cites, $ = (s) => document.querySelector(s), o = {}, T = () => $('#contenu').textContent, F = () => $('#fiche').textContent, ong = (k) => $(`#onglets [data-onglet="${k}"]`).click(), propre = (t) => !/NaN|undefined|null|Infinity/.test(t), doigt = (s) => { const L = [...document.querySelectorAll(s)]; return L.length > 0 && L.every(b => b.getBoundingClientRect().height >= 42); };
    localStorage.removeItem('web_cites:journal'); $('#aGraine').value = '42'; /* (au hasard, un incendie brûle parfois le champ pendant le mois joué) */ $('#aCatastrophes').value = 'aucune'; $('#aEtapes').checked = false; $('#choixIles button:nth-child(9)').click(); $('#barre [data-v="0"]').click();
    const m = window.cites.monde, j = m.iles[m.joueur], C = m.carte.cases, c0 = j.quartiers[0].c; j.tresor = 1e6; const vides = m.carte.iles[j.id].cases.filter(c => C[c].sol && !C[c].fleuve && !S.quartierEn(m, c)).sort((a, b) => S.dist(C[a], C[c0]) - S.dist(C[b], C[c0]) || a - b), terre = vides.filter(c => !C[c].cote), plage = vides.filter(c => C[c].cote);
    const Q = (type, c, x) => { const q = { type, c, niveau: 2, etat: 'actif', specs: [], bon: 0, malus: 0, delits: 10, ...(type === 'residentiel' && { ages: [0.3, 0.6, 0.1], loyer: 100 }), ...x }; j.quartiers.push(q); return q; };
    const port = Q('port', plage[0]), tir = Q('spatioport', terre[0], { lance: true }), logis = Q('residentiel', terre[1], { caractere: 'artiste' }), champ = Q('agricole', terre[2]), parc = Q('parc', terre[3]), neuf = Q('residentiel', terre[4], { ambiance: { id: 'marin', n: 5 } }); for (let k = 5; k < 9; k++) Q('energie', terre[k]); Q('theatre', C[logis.c].v.find(c => terre.includes(c) && !S.quartierEn(m, c)) ?? terre[9]); j.pop = 5000; m.mois = 11; m._occ = null; S.calculer(m, j);
    // la pêche : un bateau de plus, les bateaux sur l'eau, l'annonce des bancs vides
    taper(port.c); o.peche = !!$('#peche') && propre(F()); o.doigtPeche = doigt('#fiche [data-bateaux]'); $('#fiche [data-bateaux="1"]').click(); for (let n = 2; n <= S.placesPeche(port); n++) $(`#fiche [data-bateaux="${n}"]`).click(); o.bateaux = port.bateaux === 7 && $('#peche').querySelector('[data-bateaux="8"]').disabled && hexa.littoral.chaluts?.B.length === 7; j.poisson = 0.35; taper(port.c); o.vide = /presque vide dans deux ans/.test(F()); $('#fiche [data-bateaux="6"]').click(); o.rentre = port.bateaux === 6 && j._t.V.get(port).prod.alimentation > 0;
    // le caractère : celui qu'il a, dessiné, et celui qui vient
    taper(logis.c); o.artiste = /Quartier artiste/.test(F()) && propre(F()) && hexa.ambiances.group.children.length > 0; taper(neuf.c); o.devient = /Il devient marin/.test(F()) && /dans 7 mois/.test(F());
    // les missions : des essais, un lancement payé, puis le départ qui réussit
    taper(tir.c); o.missions = $('#fiche').querySelectorAll('[data-mission]').length === 5 && propre(F()) && doigt('#fiche [data-mission], #fiche [data-essais]'); const vite = $('#espace').textContent; $('#fiche [data-essais="1"]').click(); o.essais = $('#espace').textContent !== vite && $('#fiche [data-essais="1"]').classList.contains('on'); let av = j.tresor; $('#fiche [data-mission="meteo"]').click(); o.prepare = j.tresor === av - S.coutMission('meteo', true) && /départ dans 5 mois/.test(F()); j.espace.mission.mois = 1; j.espace.mission.risque = 0;
    // le 1er janvier : la fusée part, la page de l'année s'ouvre, se ferme et se rouvre
    j.debutAn = JSON.parse(JSON.stringify({ mois: 0, pop: 3000, bonheur: 50, tresor: 20000, taux: j.taux, budget: j.budget, stade: j.stade, lois: j.lois, techs: j.techs, especes: [], trains: 0, suites: [], pietonnes: [], merveilles: [], quartiers: [{ type: 'centre', c: c0, niveau: 1, etat: 'actif' }] })); window.cites.moisSuivant();
    const b = hexa.grid.cells[tir.c].building; o.decolle = S.enOrbite(m, j, 'meteo') && b.envol != null && b.rate === false; o.page = !!$('#annee') && /L’année 2030/.test($('#annee').textContent) && /Votre meilleure décision/.test($('#annee').textContent) && $('#annee').querySelectorAll('.photos img').length > 0 && propre($('#annee').textContent); o.doigtPage = doigt('#annee p button'); const r = $('#annee').getBoundingClientRect(); o.dedans = r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth;
    $('#anneeSeule').click(); $('#annee [data-annee-fermer]').click(); o.ferme = !$('#annee') && localStorage.getItem('web_cites:journal') === 'non'; ong('ville'); $('#contenu [data-annee]').click(); o.rouvre = !!$('#annee'); $('#anneeSeule').click(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); o.echap = !$('#annee');
    // la sécheresse : ce qui manque, qui se prive, les champs jaunis
    j.secheresse = m.mois + 3; S.calculer(m, j); ong('besoins'); o.seche = !!$('#secheresse') && $('#secheresse').querySelectorAll('[data-restreindre]').length === 3 && propre(T()); o.doigtEau = doigt('#contenu [data-restreindre]'); av = j.bilan.eau.solde; const rend = S.eauRendue(j, 'champs'); $('#contenu [data-restreindre="champs"]').click(); o.prive = j.restrictions[0] === 'champs' && rend > 0 && Math.abs(j.bilan.eau.solde - av - rend) <= 1 && hexa.grid.cells[champ.c].building.sec === true && $('#contenu [data-restreindre="champs"]').getAttribute('aria-pressed') === 'true'; o.pastille = !!$('#pAlertes [data-onglet-eau]') === (j.bilan.eau.solde < 0); $('#contenu [data-restreindre="champs"]').click(); o.arrose = !j.restrictions && !hexa.grid.cells[champ.c].building.sec; $('#contenu [data-restreindre="piscines"]').click(); o.piscines = hexa.grid.cells[parc.c].building.sec === true;
    ong('ville'); $('#contenu [data-annee]').click(); return o;
  });
  await p.waitForTimeout(1200); await p.screenshot({ path: `${out}/annee.png` });
  for (const [k, v] of Object.entries(o)) ok(v, `cinq nouveautés : ${k} ${JSON.stringify(o)}`);
  await p.context().close();
}

// ── La chaleur, les rats, les robots, la mine sous la mer, le volcan, les touristes, les batteries : les fiches et leurs boutons, l'onglet Besoins, le budget, et ce qu'on en voit sur la carte
if (joue('quotidien')) {
  const p = await ouvrir({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1 }); await p.evaluate(OUTILS); p.on('dialog', d => d.accept());
  const o = await p.evaluate(() => {
    const { S } = window.cites, $ = (s) => document.querySelector(s), o = {}, T = () => $('#contenu').textContent, F = () => $('#fiche').textContent, ong = (k) => $(`#onglets [data-onglet="${k}"]`).click(), propre = (t) => !/NaN|undefined|null|Infinity/.test(t), doigt = (s) => { const L = [...document.querySelectorAll(s)]; return L.length > 0 && L.every(b => b.getBoundingClientRect().height >= 42); };
    $('#aGraine').value = '42'; $('#aCatastrophes').value = 'aucune'; $('#aEtapes').checked = false; $('#choixIles button:nth-child(9)').click(); $('#barre [data-v="0"]').click();
    const m = window.cites.monde, j = m.iles[m.joueur], C = m.carte.cases, c0 = j.quartiers[0].c; j.tresor = 1e6; j.techs.push('automatisation', 'energie_av'); const vides = m.carte.iles[j.id].cases.filter(c => C[c].sol && !C[c].fleuve && !S.quartierEn(m, c)).sort((a, b) => S.dist(C[a], C[c0]) - S.dist(C[b], C[c0]) || a - b), terre = vides.filter(c => !C[c].cote), plage = vides.filter(c => C[c].cote);
    const Q = (type, c, x) => { const q = { type, c, niveau: 3, etat: 'actif', specs: [], bon: 0, malus: 0, delits: 10, ...(type === 'residentiel' && { ages: [0.3, 0.6, 0.1], loyer: 100 }), ...x }; j.quartiers.push(q); return q; }, maj = () => { S.changer(m); S.calculer(m, j); }, bat = (q) => hexa.grid.cells[q.c].building;
    const logis = [0, 1, 2, 3].map(k => Q('residentiel', terre[k])), usine = Q('industrie', terre[4]), pile = Q('energie', terre[5], { specs: ['batteries'] }), port = Q('port', plage[0]); for (let k = 6; k < 10; k++) Q('energie', terre[k], { specs: ['geothermie'] }); j.pop = 9000; m.mois = 6; m._occ = null; j.evts.canicule = 2; maj();
    // la chaleur : le quartier où l'on étouffe, le calque, les toits blancs
    ong('besoins'); o.canicule = !!$('#etouffe') && propre(T()); const chaud = S.etouffants(j)[0]; taper(chaud.c); o.chaleur = /on y étouffe/.test(F()) && propre(F()); o.doigt = doigt('#fiche [data-quotidien], #chaleur button'); const x = chaud._chaud; let av = j.tresor; $('#fiche [data-quotidien="blanchir"]').click(); o.blanc = chaud.blanc && j.tresor === av - 1500 && chaud._chaud < x && bat(chaud).blanc === true && /toits blancs/.test(F()); $('#chaleur [data-besoin-calque]').click(); o.calque = window.cites.calque === 'chaleur' && !$('#legendeVie').hidden; $('#sCalque').value = ''; $('#sCalque').onchange({ target: $('#sCalque') });
    // les robots : l'offre, la formation, les bras dans la cour, puis le retour en arrière
    taper(usine.c); o.robots = $('#robots').querySelectorAll('[data-quotidien]').length === 2 && propre(F()); const biens = j._t.V.get(usine).prod.biens; $('#fiche [data-quotidien="former"]').click(); o.robotisee = usine.robots && j._t.V.get(usine).prod.biens > biens * 1.9 && hexa.ambiances.places.some(p => p.id === 'robots'); $('#fiche [data-quotidien="retirer"]').click(); o.emplois = !usine.robots && !hexa.ambiances.places.some(p => p.id === 'robots'); $('#fiche [data-quotidien="robots"]').click();
    // la mine : la plateforme au large, l'argent, l'arrêt par le conseil, la fermeture
    logis[1].rats = 2; taper(port.c); av = j.tresor; $('#fiche [data-quotidien="ouvrir"]').click(); o.mine = port.mine && j.tresor === av - S.MINES.cout && hexa.littoral.forages.length === 1 && /1.100 €/.test(F()) && propre(F()); m.conseil ??= { regles: {}, vote: null, caisse: 0, passes: [] }; m.conseil.regles.fonds_marins = m.mois + 5; maj(); taper(port.c); o.interdite = /protège les fonds marins/.test(F()); delete m.conseil.regles.fonds_marins; maj();
    // les rats : la pastille, les sacs sur la carte, le nettoyage
    o.sacs = hexa.ambiances.places.some(p => p.id === 'rats') && /rats/.test(document.querySelector(`#pastilles [data-c="${logis[1].c}"]`).title); ong('besoins'); o.envahis = !!$('#envahis'); $('#envahis [data-besoin-voir]').click(); $('#fiche [data-quotidien="deratiser"]').click(); o.propre = !logis[1].rats && !$('#rats');
    // les touristes : la foule, les deux lois votées d'ici ; les batteries ; le volcan, absent de cette île
    j.touristes = 1800; ong('besoins'); o.foule = /Trop de touristes/.test(T()) && propre(T()) && doigt('#foule button'); const g = S.geneTouristes(j); $('#foule [data-voter="locations_limitees"]').click(); $('#foule [data-voter="taxe_sejour"]').click(); o.lois = j.lois.includes('taxe_sejour') && S.geneTouristes(j) < g && !!$('#foule [data-abroger="taxe_sejour"]'); o.batteries = !!$('#batteries'); taper(pile.c); o.volcan = !/géothermique/.test(F()) && /Batteries géantes/.test(F());
    window.cites.moisSuivant(); ong('budget'); o.budget = /Mine sous la mer/.test(T()) && /Taxe de séjour/.test(T()) && propre(T()); o.charge = j.charge > 0; ong('besoins'); taper(port.c); return o;
  });
  await p.waitForTimeout(1200); await p.screenshot({ path: `${out}/quotidien.png` });
  for (const [k, v] of Object.entries(o)) ok(v, `sept nouveautés : ${k} ${JSON.stringify(o)}`);
  await p.context().close();
}

// ── Le grand froid, l'air pollué, les restes qui servent aux voisins, la course aux découvertes : l'onglet Besoins, les fiches, l'onglet Recherche, et ce qu'on en voit sur la carte
if (joue('prevoir')) {
  const p = await ouvrir({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1 }); await p.evaluate(OUTILS);
  const o = await p.evaluate(() => {
    const { S } = window.cites, $ = (s) => document.querySelector(s), o = {}, T = () => $('#contenu').textContent, F = () => $('#fiche').textContent, ong = (k) => $(`#onglets [data-onglet="${k}"]`).click(), propre = (t) => !/NaN|undefined|null|Infinity/.test(t), doigt = (s) => { const L = [...document.querySelectorAll(s)]; return L.length > 0 && L.every(b => b.getBoundingClientRect().height >= 42); }, dedans = (L, q) => L?.includes(q.c);
    $('#aGraine').value = '42'; $('#aCatastrophes').value = 'aucune'; $('#aEtapes').checked = false; $('#choixIles button:nth-child(9)').click(); $('#barre [data-v="0"]').click();
    const m = window.cites.monde, j = m.iles[m.joueur], C = m.carte.cases, c0 = j.quartiers[0].c; j.tresor = 1e6; const vides = m.carte.iles[j.id].cases.filter(c => C[c].sol && !C[c].fleuve && !S.quartierEn(m, c)).sort((a, b) => S.dist(C[a], C[c0]) - S.dist(C[b], C[c0]) || a - b), terre = vides.filter(c => !C[c].cote && !C[c].bordFleuve), cote = vides.filter(c => C[c].cote);
    const Q = (type, c, x) => { const q = { type, c, niveau: 2, etat: 'actif', specs: [], bon: 0, malus: 0, delits: 10, ...(type === 'residentiel' && { ages: [0.3, 0.6, 0.1], loyer: 100 }), ...x }; j.quartiers.push(q); return q; }, maj = () => { S.changer(m); S.calculer(m, j); window.cites.rafraichir(); }, clic = (s) => $(s).click(), vu = () => JSON.parse(hexa.prevoyance.vu);
    const usine = Q('industrie', terre[0]), port = Q('port', cote[0], { bateaux: 4 }), plage = Q('tourisme', cote[2]), ecole = Q('campus', terre[1]), centrale = Q('thermique', terre[2]); for (let k = 3; k < 9; k++) Q('residentiel', terre[k]); const bord = vides.find(c => C[c].bordFleuve) ?? terre[9]; C[bord].bordFleuve = true; const ferme = Q('agricole', bord), autre = C[bord].v.find(c => vides.includes(c) && !S.quartierEn(m, c)); C[autre].bordFleuve = true; Q('commerce', autre); j.pop = 9000; maj();
    // la tempête : trois préparatifs au plus, les jours comptés, les bateaux au sec
    m.ferries.push([j.id, j.id ? 0 : 1].sort((a, b) => a - b).join('|')); // (une ligne de ferry à arrêter)
    m.alertes.push({ type: 'tempete', mois: m.mois + 1, iles: [j.id] }); maj(); ong('ville'); ong('secours'); o.carte = /Tempête en vue/.test(T()) && /\d+ jours?/.test($('#tempete [data-jours]').textContent) && propre(T()) && doigt('#tempete button'); o.pastille = /Préparé : 0\/3/.test($('#pAlertes').textContent); const av = j.tresor; for (const id of ['bateaux', 'ecoles', 'centrales']) clic(`#tempete [data-id="${id}"]`);
    o.trois = j.abri?.length === 3 && j.tresor === av - S.TEMPETE.renfort && $('#tempete [data-id="ferries"]').disabled; o.sec = dedans(vu().rentres, port) && dedans(vu().sacs, plage) && /3\/3/.test($('#pAlertes').textContent); clic('#tempete [data-id="centrales"]'); o.annule = j.abri.length === 2 && j.tresor === av && !$('#tempete [data-id="ferries"]').disabled; clic('#tempete [data-id="ferries"]');
    // les réserves : l'outil, l'entrepôt, ce qu'on garde
    o.sans = /Pas d’entrepôt/.test($('#reserves').textContent) && doigt('#reserves button'); clic('[data-prevoir="batir"]'); o.outil = $('#palette [data-type="entrepot"]')?.classList.contains('on'); clic('[data-outil="inspecter"]'); const e1 = Q('entrepot', terre[12], { niveau: 1 }); j.reserves = { nourriture: 30, carburant: 2 }; maj(); ong('ville'); ong('secours'); o.reserves = /30 sur 40/.test($('#reserves').textContent) && /tient/.test($('#reserves').textContent) && propre(T()); clic('#reserves [data-id="carburant"][data-part="0.5"]'); o.consigne = j.consigne.carburant === 0.5 && $('#reserves [data-id="carburant"][data-part="0.5"]').getAttribute('aria-pressed') === 'true'; o.cour = vu().reserves[0][0] === e1.c && vu().reserves[0][1] === 0.25; taper(e1.c); o.fiche = /Réserves de secours/.test(F()) && propre(F());
    // le champ inondable
    taper(ferme.c); o.offre = /Laisser le fleuve déborder/.test(F()) && doigt('#inondable button') && propre(F()); clic('#inondable [data-prevoir]'); o.champ = ferme.inondable && dedans(vu().inondables, ferme) && /il sauve 1 quartier/.test(F()); ferme.noye = 2; maj(); taper(ferme.c); o.noye = /Sous l’eau/.test(F()) && dedans(vu().noyes, ferme); delete ferme.noye;
    // l'usine : la carte, les trois réponses
    const vers = m.iles.find(i => i !== j).id; j.depart = { c: usine.c, vers, fin: m.mois + 3, emplois: 800, raisons: ['impots', 'murs'] }; maj(); ong('ville'); ong('besoins'); o.usine = /800 emplois/.test($('#depart').textContent) && $('#depart').querySelectorAll('[data-prevoir="reponse"]').length === 3 && propre(T()) && doigt('#depart button') && /usine part/i.test($('#pAlertes').textContent); o.convoi = dedans(vu().departs, usine); taper(usine.c); o.ficheUsine = /Elle veut partir/.test(F()) && propre(F()); clic('#fiche [data-id="rabais"]'); o.rabais = !j.depart && usine.rabais > 0 && /Impôts réduits/.test(F());
    j.depart = { c: usine.c, vers, fin: m.mois + 3, emplois: 800, raisons: [] }; maj(); taper(usine.c); window.confirm = () => true; clic('#fiche [data-id="laisser"]'); o.partie = usine.partie && dedans(vu().parties, usine) && /L’usine est partie/.test(F()) && !/Pour rouvrir/.test(F()) && /nouvelle vie/.test(F()) && propre(F());
    // elle frappe : plus aucun bateau, les vagues sur la côte ; les finances le disent
    window.cites.moisSuivant(); ong('ville'); ong('secours'); o.frappe = !!j.tempete && /plus aucun bateau/i.test(T()) && dedans(vu().tempete, port) && propre(T()); window.cites.moisSuivant(); ong('budget'); o.budget = /Réserves de secours/.test(T()) && propre(T()); o.fini = !j.tempete && !vu().tempete.length;
    // la foudre : le paratonnerre se pose de l'onglet Secours, la ligne coupée se voit partout ; la pause automatique : une seule fois par décision, et jamais quand on la coupe
    m.catastrophes = 'normales'; j.tresor = 1e6; maj(); ong('ville'); ong('secours'); o.foudre = /À l’abri/.test($('#foudre').textContent) && propre($('#foudre').textContent) && doigt('#foudre button'); const av3 = j.tresor; clic('#foudre [data-prevoir="mat"]'); o.mat = j.quartiers.filter(q => q.paratonnerre).length === 1 && j.tresor === av3 - S.FOUDRE.cout && vu().paratonnerres.length === 1;
    centrale.foudroye = true; m.evenements.push({ type: 'foudre', ile: j.id, c: centrale.c, ligne: true }); maj(); taper(centrale.c); o.coupee = /La foudre a coupé/.test(F()) && propre(F()) && vu().foudroyes.length === 1 && centrale && S.effets(m, j) && /Ligne coupée/.test((ong('secours'), $('#foudre').textContent)); delete centrale.foudroye;
    // les gros orages : les plus menacés et leur citerne, les égouts, l'eau dans les rues, la boue et l'équipe payée ; les arbres qui grandissent
    const pluie = () => JSON.parse(hexa.orages.vu), logis = j.quartiers.find(q => q.type === 'residentiel'); ong('ville'); ong('secours'); o.orage = /Bien protégés/.test($('#orage').textContent) && $('#orage').querySelectorAll('[data-pluie="citerne"]').length === 3 && propre($('#orage').textContent) && doigt('#orage button'); const av4 = j.tresor; clic('#orage [data-pluie="egouts"]'); o.egouts = S.egoutsCures(m, j) && j.tresor < av4 && /entretenus/.test($('#orage').textContent);
    taper(logis.c); const r0 = S.risqueOrage(m, j, logis); o.ficheOrage = /Risque d’inondation/.test(F()) && /Arbres/.test(F()) && propre(F()) && doigt('#citerne button'); clic('#citerne button'); o.citerne = logis.citerne && S.risqueOrage(m, j, logis) < r0 && pluie()[3].includes(logis.c) && /gardés pour l’été/.test(F());
    m.alertes.push({ type: 'orage', mois: m.mois + 1, iles: [j.id] }); maj(); ong('ville'); ong('secours'); o.orageVu = /Gros orage attendu/.test($('#orageVu').textContent) && /Gros orage/.test($('#pAlertes').textContent); m.alertes = m.alertes.filter(a => a.type !== 'orage');
    Object.assign(logis, { trempe: true, boue: 3 }); maj(); taper(logis.c); o.trempe = /sous l’eau/.test(F()) && pluie()[0].includes(logis.c) && propre(F()); delete logis.trempe; maj(); ong('ville'); ong('secours'); o.boue = /1 quartier à nettoyer/.test($('#boue').textContent) && pluie()[1][0][0] === logis.c && pluie()[2].includes(logis.c) && propre($('#boue').textContent) && doigt('#boue button'); clic('#boue [data-id="travail"]'); o.ordreBoue = j.nettoyer === 'travail' && $('#boue [data-id="travail"]').getAttribute('aria-pressed') === 'true'; const av5 = j.tresor; clic('#boue [data-pluie="equipe"]'); o.equipeBoue = logis.boue === 1 && j.tresor === av5 - S.PLUIE.equipe && /propre le mois prochain/.test($('#boue').textContent); delete logis.boue;
    const etang = Q('bassin', terre[13], { niveau: 1, arbres: 180 }); maj(); taper(etang.c); o.bassin = /boit l’eau des orages/.test(F()) && /15 ans/.test(F()) && propre(F()); m.catastrophes = 'aucune';
    const arret = () => !$('#barre [data-v="1"]').classList.contains('on'), annoncee = () => m.alertes.some(a => a.type === 'tempete' && a.mois > m.mois && a.iles.includes(j.id)); window.cites.moisSuivant(); m.alertes.push({ type: 'tempete', mois: m.mois + 6, iles: [j.id] }); clic('#barre [data-v="1"]'); window.cites.moisSuivant(); o.pause = arret() && /Pause/.test(document.body.textContent); clic('#barre [data-v="1"]'); $('#messages').textContent = ''; window.cites.moisSuivant(); o.uneFois = annoncee() && !/Pause[^▶]*tempête/i.test($('#messages').textContent); clic('#barre [data-v="0"]'); return o;
  });
  await p.waitForTimeout(1200); await p.screenshot({ path: `${out}/prevoir.png` });
  // les bugs d'interface de la revue de décembre 2026
  const r = await p.evaluate(() => {
    const { S } = window.cites, $ = (s) => document.querySelector(s), r = {}, m = window.cites.monde, j = m.iles[m.joueur], C = m.carte.cases, touche = (code, key) => document.body.dispatchEvent(new KeyboardEvent('keydown', { code, key, bubbles: true }));
    const mer = C.findIndex((x, c) => x.ile < 0 && !S.quartierEn(m, c)); j.quartiers.push({ type: 'vagues', c: mer, niveau: 1, etat: 'actif', specs: [], bon: 0, malus: 0 }); S.changer(m); S.calculer(m, j); window.cites.rafraichir(); taper(mer); r.enMer = $('#fiche').classList.contains('on'); $('#fiche [data-f="demolir"]').click(); r.demolie = !$('#fiche').classList.contains('on') && !S.quartierEn(m, mer);
    document.body.focus(); touche('Digit2', 'é'); r.azerty = $('#barre [data-v="2"]').classList.contains('on'); touche('Space', ' ');
    j.choix = { id: Object.keys(S.CHOIX)[0], c: j.quartiers[1].c, fin: m.mois + 3 }; const autre = S.sauver(m); $('#choix')?.remove(); const d = document.createElement('div'); d.id = 'choix'; document.body.append(d); window.cites.demarrer(S.charger(autre, m.carte)); r.carte = !$('#choix'); $('#barre [data-v="0"]').click();
    const n = window.cites.monde, i = n.iles[n.joueur], libre = n.carte.iles[i.id].cases.filter(c => C[c].sol && !S.quartierEn(n, c)); i.tresor = 1e6; let a, b; for (a of libre) if ((b = libre.find(c => S.dist(C[a], C[c]) === 3 && S.voieTrain(n, i, a, c)))) break; for (const c of [a, b]) i.quartiers.push({ type: 'gare', c, niveau: 1, etat: 'actif', specs: [], bon: 0, malus: 0 }); S.changer(n); S.calculer(n, i); window.cites.rafraichir(); taper(a); $('#fiche [data-f="ouvrirTrain"]').click(); const l = n.journal.find(l => l.texte.startsWith('Ligne de train')); r.date = l?.mois === n.mois + 1; r.vu = l ? [l.mois, n.mois].join() : n.journal[0].texte;
    $('#onglets [data-onglet="commerce"]').click(); return r;
  });
  await p.fill('#fQte', '7'); await p.locator('#fProposer').scrollIntoViewIfNeeded(); await p.evaluate(() => document.querySelector('#contenu').addEventListener('click', (ev) => { if (ev.target.id === 'fProposer') window.propose = true; }, true)); const bt = await p.locator('#fProposer').boundingBox(); await p.mouse.move(bt.x + bt.width / 2, bt.y + bt.height / 2); await p.mouse.down(); await p.mouse.up(); r.total = await p.evaluate(() => /\d/.test(document.querySelector('#fTotal').textContent)); r.premierClic = await p.evaluate(() => !!window.propose);
  for (const [k, v] of Object.entries(r)) ok(v, `bugs de la revue : ${k} ${JSON.stringify(r)}`);
  for (const [k, v] of Object.entries(o)) ok(v, `quatre nouveautés (prévoir) : ${k} ${JSON.stringify(o)}`);
  await p.context().close();
}
if (joue('hiver')) {
  const p = await ouvrir({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1 }); await p.evaluate(OUTILS);
  const o = await p.evaluate(() => {
    const { S } = window.cites, $ = (s) => document.querySelector(s), o = {}, T = () => $('#contenu').textContent, F = () => $('#fiche').textContent, ong = (k) => $(`#onglets [data-onglet="${k}"]`).click(), propre = (t) => !/NaN|undefined|null|Infinity/.test(t), doigt = (s) => { const L = [...document.querySelectorAll(s)]; return L.length > 0 && L.every(b => b.getBoundingClientRect().height >= 42); };
    $('#aGraine').value = '42'; $('#aCatastrophes').value = 'aucune'; $('#aEtapes').checked = false; $('#choixIles button:nth-child(9)').click(); $('#barre [data-v="0"]').click();
    const m = window.cites.monde, j = m.iles[m.joueur], C = m.carte.cases, c0 = j.quartiers[0].c; j.tresor = 1e6; const vides = m.carte.iles[j.id].cases.filter(c => C[c].sol && !C[c].fleuve && !S.quartierEn(m, c)).sort((a, b) => S.dist(C[a], C[c0]) - S.dist(C[b], C[c0]) || a - b), terre = vides.filter(c => !C[c].cote);
    const Q = (type, c, x) => { const q = { type, c, niveau: 3, etat: 'actif', specs: [], bon: 0, malus: 0, delits: 10, ...(type === 'residentiel' && { ages: [0.3, 0.6, 0.1], loyer: 100 }), ...x }; j.quartiers.push(q); return q; }, maj = () => { S.changer(m); S.calculer(m, j); }, clic = (s) => $(s).click();
    const usine = Q('industrie', terre[0]), logis = [1, 2, 3, 4].map(k => Q('residentiel', terre[k])), boutiques = [5, 6, 7, 8, 9, 10, 11, 12].map(k => Q('commerce', terre[k])), ferme = Q('agricole', terre[13]), labo = Q('campus', terre[14]); for (let k = 15; k < 26; k++) Q('energie', terre[k], { specs: [k < 17 ? 'thermique' : 'geothermie'] }); const rue = terre.slice(26).find(c => C[c].v.some(n => terre.indexOf(n) > 25)); j.routes.push(rue, C[rue].v.find(n => terre.indexOf(n) > 25)); j.pop = 9000; m._occ = null; m.meteo = 'clair'; maj();
    // rien ne se perd : l'usine chauffe ses voisins (les tuyaux sur la carte), la ferme donne du gaz
    window.cites.synchroniser?.(); taper(usine.c); o.offre = /Chauffer les voisins/.test(F()) && propre(F()) && doigt('#fiche [data-hiver]'); let av = j.tresor; clic('#fiche [data-hiver="boucle"]'); o.tuyaux = usine.boucle && j.tresor === av - S.BOUCLES.chaleur.cout && hexa.reseaux.group.children.length > 0 && /servis/.test(F()); taper(ferme.c); clic('#fiche [data-hiver="boucle"]'); o.gaz = ferme.boucle && /⚡/.test($('#boucle').textContent); taper(usine.c); clic('#fiche [data-hiver="fermer"]'); o.enleve = !usine.boucle; clic('#fiche [data-hiver="boucle"]');
    // le grand froid : les quartiers bloqués, l'ordre des chasse-neige, un quartier en premier, un engin de plus
    m.meteo = 'neige'; maj(); ong('besoins'); const bloques = () => j.quartiers.filter(q => q.enneige); o.froid = !!$('#froid') && bloques().length > 0 && propre(T()) && doigt('#froid [data-hiver]'); clic('#froid [data-id="logements"]'); o.ordre = j.deneiger === 'logements' && $('#froid [data-id="logements"]').getAttribute('aria-pressed') === 'true'; o.congeres = hexa.hiver.group.children.length > 0 && !!hexa.hiver.engins; const b = bloques()[0]; taper(b.c); o.bloque = /Rues bloquées/.test(F()); clic('#fiche [data-hiver="sel"]'); o.premier = b.sel && !b.enneige && /Déneigé en premier/.test(F()); ong('besoins'); av = j.tresor; clic('#froid [data-hiver="engin"]'); o.engin = j.engins === 1 && j.tresor === av - S.FROID.cout; m.meteo = 'clair'; maj(); ong('ville'); ong('besoins'); o.fond = !$('#froid');
    // l'air pollué : le voile sur la ville, les usines arrêtées
    j.smog = 1; maj(); ong('besoins'); o.smog = !!$('#smog') && $('#smog').querySelectorAll('[data-hiver="frein"]').length === 3 && propre(T()); const f = j._fumee; clic('#smog [data-id="usines"]'); o.arret = j.freins?.[0] === 'usines' && j._fumee < f && $('#smog [data-id="usines"]').getAttribute('aria-pressed') === 'true'; o.voile = S.pollutionCases(m).some(x => x.i === logis[0].c && x.air > 0); clic('#smog [data-id="usines"]'); o.rallume = !j.freins; delete j.smog; maj();
    // la course aux découvertes : la part des laboratoires, la licence d'une autre île, la sienne offerte
    m.science = { course: { id: 'vaccin', debut: 1, cible: 100, pts: { 0: 30, [j.id]: 20 } }, suivante: 0, trouves: [{ id: 'ble', ile: j.id === 1 ? 2 : 1, mois: 0, fin: 40, offert: false, clients: [] }, { id: 'pile', ile: j.id, mois: 0, fin: 40, offert: false, clients: [j.id === 1 ? 2 : 1] }] }; ong('recherche'); o.course = /Un vaccin/.test($('#course').textContent) && /👉 Vous/.test($('#course').textContent) && propre(T()) && doigt('#contenu [data-hiver]'); clic('#course [data-id="1"]'); o.effort = j.effort === 1; clic('[data-decouverte="ble"] [data-hiver="licence"]'); o.licence = S.recetteLicences(m, j) === 0 && m.science.trouves[0].clients.includes(j.id); clic('[data-decouverte="ble"] [data-hiver="rendre"]'); o.rendue = S.recetteLicences(m, j) === S.COURSE.licence; clic('[data-decouverte="pile"] [data-hiver="offrir"]'); o.offerte = m.science.trouves[1].offert && /À tout l’archipel/.test(T());
    m.meteo = 'neige'; window.cites.moisSuivant(); ong('budget'); o.budget = /Chasse-neige/.test(T()) && propre(T()); m.meteo = 'neige'; maj(); ong('besoins'); taper(usine.c); return o;
  });
  await p.waitForTimeout(1200); await p.screenshot({ path: `${out}/hiver.png` });
  for (const [k, v] of Object.entries(o)) ok(v, `quatre nouveautés : ${k} ${JSON.stringify(o)}`);
  await p.context().close();
}

// ── La ville à ses heures (école, marché, terrasses, fenêtres, camions-poubelles), un accident et sa dépanneuse, les radars, les messages des habitants
if (joue('heures')) {
  const p = await ouvrir({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1 }); await p.evaluate(OUTILS);
  const o = await p.evaluate(async () => {
    const { S } = window.cites, $ = (s) => document.querySelector(s), o = {}, F = () => $('#fiche').textContent, propre = (t) => !/NaN|undefined|null|Infinity/.test(t), doigt = (s) => { const L = [...document.querySelectorAll(s)]; return L.length > 0 && L.every(b => b.getBoundingClientRect().height >= 42); }, clic = (s) => $(s).click(), { U } = await import('/graphismes/engine/shared.js');
    $('#aCatastrophes').value = 'aucune'; $('#aGraine').value = '5'; $('#aEtapes').checked = false; clic('#choixIles button:nth-child(9)'); clic('#barre [data-v="0"]');
    const m = window.cites.monde, j = m.iles[m.joueur], C = m.carte.cases, c0 = j.quartiers[0].c; j.tresor = 1e6; const vides = () => m.carte.iles[j.id].cases.filter(c => C[c].sol && !C[c].fleuve && !S.quartierEn(m, c)).sort((a, b) => S.dist(C[a], C[c0]) - S.dist(C[b], C[c0]) || a - b);
    let r = vides().find(c => C[c].v.includes(c0)); S.poserRoute(m, j, r); for (let k = 0; k < 5; k++) { const s = vides().find(c => C[c].v.includes(r) && !C[c].v.includes(c0) && C[c].v.filter(n => j.routes.includes(n)).length === 1); if (s == null || S.poserRoute(m, j, s)) break; r = s; }
    const bords = vides().filter(c => C[c].v.some(n => j.routes.includes(n)) && !C[c].v.includes(c0)), TY = ['energie', 'energie', 'energie', 'commerce', 'residentiel', 'residentiel', 'residentiel', 'aqueduc', 'residentiel', 'residentiel', 'residentiel', 'commerce']; TY.forEach((type, k) => bords[k] != null && j.quartiers.push({ type, c: bords[k], niveau: 3, etat: 'actif', specs: [], bon: 0, malus: 0, delits: 10, ...(type === 'residentiel' && { ages: [0.3, 0.6, 0.1], loyer: 100 }) }));
    j.quartiers[0].niveau = 3; j.quartiers[0].ages = [0.3, 0.6, 0.1]; const R = j.quartiers.filter(q => q.type === 'residentiel'), loin = R.sort((a, b) => S.dist(C[b.c], C[c0]) - S.dist(C[a.c], C[c0]))[0]; loin.specs = ['ecole']; S.changer(m); S.calculer(m, j); j.pop = j._t.logement * 1.5; S.calculer(m, j); window.cites.rafraichir();
    // l'école, le risque et le radar, dans la fiche d'une rue
    const X = [...j._t.rues.flux].sort((a, b) => b[1].n - a[1].n)[0]; X[1].e = X[1].n; taper(X[0]); o.ecole = S.partEcole(X[1]) > 0.08 && /conduisent un enfant à l’école/.test($('#ecoliers')?.textContent) && propre(F()); X[1].e = 0; const D = S.dangers(m, j), d = D[0]; o.danger = !!d; if (!d) return o;
    taper(d.c); const or = j.tresor; o.fiche = /de risque d’accident/.test(F()) && propre(F()) && doigt('#fiche [data-tr-radar]'); clic('#fiche [data-tr-radar]'); o.radar = S.radars(j).includes(d.c) && j.tresor === or - S.RADAR.cout && hexa.accidents.cases.includes(d.c) && S.risqueAccident(m, j, d.c) < d.risque / 3; clic('#fiche [data-tr-sansradar]'); o.sans = !S.radars(j).length && !hexa.accidents.cases.length; clic('#fiche [data-tr-radar]');
    clic('#onglets [data-onglet="transports"]'); o.onglet = /Rues dangereuses/.test($('#contenu').textContent) && propre($('#contenu').textContent) && doigt('#contenu [data-tr-voir]');
    // l'accident : deux voitures, la dépanneuse vient, charge et s'en va ; la voie se libère
    const A = hexa.accidents, V = hexa.vehicles, rue = D.find(x => hexa.accidents.collision(hexa.grid.cells[x.c])); o.accident = !!rue && A.liste.length === 1 && A.en.has(hexa.grid.cells[rue.c]); const T = A.liste[0]?.D; o.depanneuse = T?.urgence === 'depanneuse' && V.cars.includes(T); window.epave = rue?.c; hexa.rig.focus(hexa.grid.cells[rue.c].x, hexa.grid.cells[rue.c].z, 2.2);
    return o;
  });
  await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/accident.png` });
  Object.assign(o, await p.evaluate(async () => {
    const o = {}, A = hexa.accidents, V = hexa.vehicles, X = A.liste[0], { S } = window.cites, m = window.cites.monde, j = m.iles[m.joueur], $ = (s) => document.querySelector(s), { U } = await import('/graphismes/engine/shared.js'), image = () => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));
    let t = 0, charge = false; for (; t < 80 && A.liste.length; t += 0.05) { V.update(0.05, t); A.update(0.05, t); charge ||= !!X.leve; } o.chargee = charge && !A.liste.length && !A.en.size && t < 74; o.duree = Math.round(t); o.partie = !V.cars.some(c => c.urgence === 'depanneuse');
    // les heures : le marché le matin, les fenêtres la nuit, les camions-poubelles
    const c0 = hexa.grid.cells[j.quartiers[0].c], Q = hexa.quartiersVie || hexa.vie || Object.values(hexa).find(x => x?.marcheAuto != null), a = async (h) => { hexa.ambiance.setHour(h); hexa.ambiance.update?.(0.01, 0); Q.vuMarche = 0; Q.update(0, hexa.time); V.update(0.01, 0); }; hexa.rig.focus(c0.x, c0.z, 4); await image();
    await a(8); o.marche = Q.actifs.some(x => x.type === 'marche' && x.duJour); o.jour = U.uVeille.value < 0.2 && !V.nuit; await a(15); o.remballe = !Q.actifs.some(x => x.duJour); await a(2); o.nuit = U.uVeille.value > 0.85 && V.nuit && V.cars.some(c => c.nuit);
    return o;
  }));
  // un message : la bulle à son heure, on la touche, la caméra y va ; la liste ; coupés
  Object.assign(o, await p.evaluate(async () => {
    const o = {}, $ = (s) => document.querySelector(s), M = await import('/js/messages.js'), taille = (s) => { const r = $(s).getBoundingClientRect(); return r.height >= 42 && r.width >= 42; }, dans = (s) => { const r = $(s).getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= $('#barre').getBoundingClientRect().bottom - 1; };
    window.cites.moisSuivant(); for (let k = 0; k < 3 && !$('#dit .dit'); k++) { M.suivreMessages(9.9); await new Promise(ok => setTimeout(ok, 50)); }
    o.bulle = !!$('#dit .dit') && taille('#dit .dit') && taille('#bDits') && dans('#dit .dit') && !/undefined|\{r\}/.test($('#dit').textContent);
    const c = Number($('#dit .dit')?.dataset.dit), k = hexa.grid.cells[c]; if (!k) return { ...o, message: false }; $('#dit .dit').click(); o.camera = Math.hypot((hexa.rig.goal || hexa.rig.target).x - k.x, (hexa.rig.goal || hexa.rig.target).z - k.z) < 0.5 && $('#fiche').classList.contains('on') && !$('#dit .dit');
    $('#bDits').click(); o.liste = !!$('#ditsListe .dit') && $('#bDits').getAttribute('aria-expanded') === 'true'; $('#bDits').click(); $('#mMessages').click(); o.coupes = $('#dits').hidden; $('#mMessages').click(); o.remis = !$('#dits').hidden; $('#bDits').click(); return o;
  }));
  await p.screenshot({ path: `${out}/message.png` });
  // un cambriolage : rien le jour, la poursuite à la nuit tombée, l'arrestation ; sa fin dans la fiche et l'onglet le mois suivant ; puis les saisons au sol
  Object.assign(o, await p.evaluate(async () => {
    const o = {}, $ = (s) => document.querySelector(s), { S } = window.cites, m = window.cites.monde, j = m.iles[m.joueur], C = m.carte.cases, P = hexa.police, V = hexa.vehicles, image = () => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))), { U, SAISON } = await import('/graphismes/engine/shared.js'), { setSaison } = await import('/graphismes/engine/Epoques.js'), propre = (t) => !/NaN|undefined|null|Infinity/.test(t);
    const poste = j.quartiers.find(q => q.type === 'commerce'); poste.type = 'securite'; delete poste.delits; const q = j.quartiers.find(q => q.type === 'residentiel' && q.etat === 'actif'); S.changer(m); S.calculer(m, j); window.cites.rafraichir(); for (const x of j.quartiers) if (x.delits != null) x.delits = 0; const heure = (h) => { const c = $('#tempsHeure'); if (!c) $('#barre [data-temps]').click(); $('#tempsHeure').value = h; $('#tempsHeure').dispatchEvent(new Event('input', { bubbles: true })); };
    window.cites.moisSuivant(); q.delits = 0; j.casses = [{ c: q.c, de: poste.c, arrete: true }]; await image(); o.jourCalme = !P.liste.length; window.cites.preparerCasses(); await image(); o.pasLeJour = !P.liste.length; let annonce = false; const vigie = new MutationObserver(L => { annonce ||= L.some(x => [...x.addedNodes].some(n => n.matches?.('button.toast') && /Cambriolage/.test(n.textContent))); }); vigie.observe($('#messages'), { childList: true }); /* (sur une machine lente, le message s'efface avant la fin de l'image) */ heure(22); for (let k = 0; k < 20 && !P.liste.length; k++) await image(); vigie.disconnect(); const X = P.liste[0]; o.poursuite = !!X?.B && V.cars.includes(X.A) && annonce; if (!X) return o;
    let derriere = true, t = 0; for (; t < 60 && P.liste.length; t += 0.05) { V.update(0.05, t); P.update(0.05); if (X.phase === 'fuite' && X.B.pas > X.A.pas + X.B.ligne.length - X.A.ligne.length) derriere = false; if (X.phase === 'pris') o.arrete ||= X.pris.every(g => g.visible); } o.derriere = derriere; V.update(0.01, t); o.finie = t < 45 && !V.cars.some(c => c.guide);
    window.cites.moisSuivant(); o.fin = !!j.casseHier?.arrete && m.journal.some(l => /voleur est arrêté/.test(l.texte)) && !j.casses; $('#onglets [data-onglet="habitants"]').click(); o.ongletVol = /Cambriolage la nuit dernière/.test($('#contenu').textContent) && propre($('#contenu').textContent); q.etat = 'actif'; taper(q.c); o.ficheVol = /serait arrêté/.test($('#voleurQ')?.textContent) && propre($('#fiche').textContent); $('#infos tbody').insertAdjacentHTML('beforeend', `<tr><td colspan="3"><small>❓ Pourquoi : ${'une raison · '.repeat(30)}</small></td></tr>`); o.pasDeDebord = $('#fiche').scrollWidth <= $('#fiche').clientWidth;
    // l'automne : les feuilles et leurs tas ; la neige les couvre, avec des ornières et des pas ; au printemps, des pétales ; en été, plus rien
    const c = C[q.c], Z = hexa.saisons, passe = (n) => { for (let k = 0; k < n; k++) Z.update(1); }; hexa.rig.focus(hexa.grid.cells[q.c].x, hexa.grid.cells[q.c].z, 3); hexa.rig.dist = 3; hexa.rig.target.set(hexa.grid.cells[q.c].x, 0, hexa.grid.cells[q.c].z); const neige = U.uSnow.value; U.uSnow.value = 0; setSaison(hexa, 3); passe(40); o.feuilles = U.uFeuilles.value === 1 && Z.tas.some(x => x.visible && x.count > 0) && !Z.rubans?.visible;
    U.uSnow.value = 1; passe(1); o.traces = Z.rubans.visible && !Z.tas.some(x => x.visible); U.uSnow.value = 0; setSaison(hexa, 1); passe(20); o.printemps = U.uPetales.value === 1 && U.uFeuilles.value > 0.25 && U.uFeuilles.value <= 0.6 && !Z.rubans.visible && Z.tas.some(x => x.visible); setSaison(hexa, 2); passe(20); o.ete = U.uFeuilles.value === 0 && U.uPetales.value === 0 && !Z.tas.some(x => x.visible); U.uSnow.value = neige; return o;
  }));
  for (const [k, v] of Object.entries(o)) ok(v, `heures : ${k} ${JSON.stringify(o)}`);
  await p.context().close();
}

// ── Les mines, l'électricité, les rues en travaux, les métiers : les fiches et leurs boutons, les onglets Commerce, Transports et Habitants, le calque, et ce qu'on en voit sur la carte
if (joue('soussol')) {
  const p = await ouvrir({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1 }); await p.evaluate(OUTILS);
  const o = await p.evaluate(() => {
    const { S } = window.cites, $ = (s) => document.querySelector(s), o = {}, T = () => $('#contenu').textContent, F = () => $('#fiche').textContent, ong = (k) => $(`#onglets [data-onglet="${k}"]`).click(), propre = (t) => !/NaN|undefined|null|Infinity/.test(t), doigt = (s) => { const L = [...document.querySelectorAll(s)]; return L.length > 0 && L.every(b => b.getBoundingClientRect().height >= 42); };
    $('#aGraine').value = '42'; $('#aCatastrophes').value = 'aucune'; $('#aEtapes').checked = false; $('#choixIles button:nth-child(9)').click(); $('#barre [data-v="0"]').click();
    const m = window.cites.monde, j = m.iles[m.joueur], C = m.carte.cases, c0 = j.quartiers[0].c, clic = (s) => $(s).click(), sync = () => { S.changer(m); S.calculer(m, j); clic('#onglets .on'); }, bat = (c) => hexa.grid.cells[c].building?.type;
    j.tresor = 1e6; const G = Object.keys(m.sousSol).map(Number).filter(c => C[c].ile === j.id), vides = m.carte.iles[j.id].cases.filter(c => C[c].sol && !C[c].fleuve && !S.quartierEn(m, c) && !m.sousSol[c]).sort((a, b) => S.dist(C[a], C[c0]) - S.dist(C[b], C[c0]) || a - b), Q = (type, c, x) => { const q = { type, c, niveau: 3, etat: 'actif', specs: [], bon: 0, malus: 0, ...x }; j.quartiers.push(q); return q; };
    // le sous-sol : les fanions sur la carte, le calque quand on prend l'outil, la mine creusée depuis le terrain
    o.fanions = G.length > 2 && hexa.gisements.group.children.length > 0 && G.every(c => hexa.grid.cells[c].gisement); m.sousSol[G[0]] = 'fer'; clic('#palette [data-type="mine"]'); o.calque = window.cites.calque === 'soussol' && !$('#legendeVie').hidden && /Uranium/.test($('#legendeVie').textContent); clic('#palette [data-outil="inspecter"]'); o.referme = window.cites.calque === '';
    taper(G[0]); o.sansUsine = /Fer sous terre/.test(F()) && /zone industrielle/.test(F()) && $('#gisement button').disabled; const usine = Q('industrie', vides[0]); Q('energie', vides[1]); sync(); taper(G[0]); let av = j.tresor; clic('#gisement button'); const mine = j.quartiers.find(q => q.type === 'mine'); o.creusee = !!mine && j.tresor === av - 3500 && !hexa.grid.cells[G[0]].gisement && bat(G[0]) != null;
    // la mine : vendre ou garder, la fonderie, le gisement vide et ce qu'on en fait
    Object.assign(mine, { etat: 'actif', niveau: 3, mois: 0 }); j.routes.push(...vides.slice(20, 40)); sync(); taper(mine.c); o.mine = /Mine de fer/.test(F()) && propre(F()) && doigt('#fiche [data-sol]') && $('#fiche img').src.includes('mine_fer_n3'); clic('#mine [data-id="0.5"]'); o.garde = mine.garde === 0.5 && $('#mine [data-id="0.5"]').getAttribute('aria-pressed') === 'true' && /Entrepôt/.test(F()); av = j.tresor; clic('#fiche [data-sol="fondre"]'); o.fonderie = mine.fonderie && j.tresor === av - S.GISEMENT.fonderie && !!$('#fonderie') && $('#fiche img').src.includes('fer_fonte');
    ong('commerce'); o.commerce = /Fer/.test($('#sousSol').textContent) && propre(T()); mine.vide = true; mine.reste = 0; sync(); ong('besoins'); o.dite = /est vide/.test(T()); taper(mine.c); o.vide = $('#mine').querySelectorAll('[data-sol="finir"]').length === 2; clic('#mine [data-id="lac"]'); o.lac = mine.type === 'lac' && /🏞️/.test(F()) && propre(F());
    // le courant : la centrale loin de tout, sa ligne de pylônes ; les places du quartier électrique ; les vagues, en mer
    const poste = j.quartiers.find(q => q.type === 'energie'), loin = vides.slice(40).find(c => S.dist(C[c], C[poste.c]) >= 3), th = Q('thermique', loin); sync(); taper(th.c); { const c = th.ligne?.find(c => !S.quartierEn(m, c)); if (c != null) taper(c, 'touch'); o.sousLigne = c != null && [F(), $('#bulle').textContent].every(t => /ligne électrique|poste électrique/.test(t)) && /ligne|poste/.test(S.peutConstruire(m, j, 'residentiel', c)); } taper(th.c); o.centrale = /pylônes/.test($('#centrale').textContent) && /continent/.test($('#centrale').textContent) && propre(F());
    th.type = 'geothermie'; sync(); taper(th.c); o.puits = /puits très profond/.test($('#centrale').textContent) && propre(F()) && !!$('#palette [data-type="geothermie"]'); th.type = 'thermique'; // (sans volcan aussi)
    j.stocks = { charbon: 80 }; sync(); taper(th.c); o.stock = /vos mines gardent/.test($('#centrale').textContent); for (const c of vides.slice(41, 50)) if (!S.quartierEn(m, c)) Q('thermique', c); poste.niveau = 1; sync(); taper(poste.c); o.plein = $('#poste').classList.contains('alerte') && /perdus/.test($('#poste').textContent) && propre(F()) && doigt('#poste [data-sol="batir"]'); clic('#poste [data-id="solaire"]'); o.outil = $('#palette [data-type="solaire"]').classList.contains('on'); ong('besoins'); o.perdus = /quartiers électriques ne transforment/.test(T());
    const mer = C.findIndex((x, c) => S.auLarge(m, j, c) && !S.quartierEn(m, c)); j.techs.push('ecologie'); av = j.quartiers.length; m.vent = { angle: 0, force: 0.9 }; clic('#palette [data-type="vagues"]'); taper(mer); o.pylones = hexa.reseaux.group.children.length > 0; o.vagues = j.quartiers.length === av + 1 && hexa.houlomoteur.group.children.length > 0 && !hexa.grid.cells[mer].building; j.quartiers.at(-1).etat = 'actif'; clic('#palette [data-outil="inspecter"]'); sync(); taper(mer); o.mer = /Mer (forte|agitée|peu agitée)/.test($('#centrale').textContent) && propre(F());
    // les rues : pleine de trous, refaite jour et nuit ; la voirie de la ville
    const rue = j.routes.find(c => C[c].v.some(n => j.routes.includes(n))); j.usures = { [rue]: 1 }; m.mois = 3; ong('transports'); o.voirie = /1 rue pleine de trous/.test($('#voirie').textContent) && doigt('#voirie [data-sol]') && propre(T()); clic('#voirie [data-id="main"]'); o.main = j.voirie === 'main'; taper(rue); o.trous = /Pleine de trous/.test(F()); clic('#fiche [data-sol="nuit"]'); o.travaux = j.chantiers[rue] === 1 && /réveillent/.test(F()) && hexa.travaux.group.children.length > 0;
    // les métiers : l'hôpital à moitié vide, le campus qui forme des soignants
    const labo = Q('campus', vides[2]), hop = Q('hopital', vides[3]); j.metiers = { soignants: 30, ingenieurs: 90, professeurs: 90 }; sync(); taper(hop.c); o.manque = /33 % des postes tenus/.test($('#metier').textContent); taper(labo.c); o.filiere = doigt('#filiere [data-sol]') && propre(F()); clic('#filiere [data-id="soignants"]'); o.soignants = labo.filiere === 'soignants'; ong('habitants'); o.metiers = /tourne au ralenti/.test($('#metiers').textContent) && propre(T());
    window.cites.moisSuivant(); ong('budget'); o.budget = /Combustible|Rues refaites/.test(T()) && propre(T()); ong('commerce'); taper(th.c); return o;
  });
  await p.waitForTimeout(1200); await p.screenshot({ path: `${out}/soussol.png` });
  for (const [k, v] of Object.entries(o)) ok(v, `mines, courant, rues, métiers : ${k} ${JSON.stringify(o)}`);
  await p.context().close();
}

// ── Choix difficiles, climat, conseil, nuit, animaux, étudiants : la carte de choix et ses suites, le vote et une île convaincue, un quartier ouvert puis fermé la nuit
if (joue('habitants')) {
  const p = await ouvrir({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1 }); await p.evaluate(OUTILS);
  const o = await p.evaluate(() => {
    const { S } = window.cites, $ = (s) => document.querySelector(s), o = {}, T = () => $('#contenu').textContent, propre = () => !/NaN|undefined|null|Infinity/.test(T()), ong = (k) => $(`#onglets [data-onglet="${k}"]`).click();
    $('#aCatastrophes').value = 'aucune'; $('#aGraine').value = '42'; $('#aEtapes').checked = false; $('#choixIles button:nth-child(9)').click(); $('#barre [data-v="0"]').click();
    const m = window.cites.monde, j = m.iles[m.joueur], C = m.carte.cases, c0 = j.quartiers[0].c; j.tresor = 1e6; const vides = m.carte.iles[j.id].cases.filter(c => C[c].sol && !C[c].fleuve && !S.quartierEn(m, c)).sort((a, b) => S.dist(C[a], C[c0]) - S.dist(C[b], C[c0]) || a - b);
    ['commerce', 'residentiel', 'industrie', 'campus', 'reserve', 'energie'].forEach((type, k) => j.quartiers.push({ type, c: vides[k], niveau: 2, etat: 'actif', specs: type === 'energie' ? ['geothermie'] : [], bon: 0, malus: 0, delits: 10, ...(type === 'residentiel' && { ages: [0.3, 0.6, 0.1], loyer: 100 }) })); j.pop = 5000; m._occ = null; S.calculer(m, j);
    j.prochainChoix = m.mois + 1; j.choixVus = Object.keys(S.CHOIX).filter(k => k !== 'usine'); window.cites.moisSuivant();
    o.carte = !!$('#choix') && $('#choix').querySelectorAll('[data-choix]').length === 3 && /400 emplois/.test($('#choix').textContent); o.pastille = !!$('#pChoix'); o.doigt = Math.min(...[...$('#choix').querySelectorAll('button')].map(b => b.getBoundingClientRect().height)) >= 42;
    $('#choix [data-choix-tard]').click(); o.ferme = !$('#choix') && !!j.choix; ong('habitants'); o.onglet = !!$('#choixOnglet'); $('#pChoix').click(); $('#choix [data-choix="0"]').click(); o.suites = !j.choix && !$('#choix') && j.suites.length === 1 && /Vos choix passés/.test(T()) && /350 €\/mois/.test(T()) && !$('#pChoix');
    o.etudiants = !!$('#etudiants') && /Loyers/.test($('#etudiants').textContent); o.animaux = $('#contenu').querySelectorAll('.espece').length === 5; j.especes = ['lynx']; ong('habitants'); o.la = $('#contenu').querySelectorAll('.espece.la').length === 1; o.propre = propre();
    const com = j.quartiers.find(q => q.type === 'commerce'), av = j.tresor; taper(com.c); o.gene = /bruit pour 1 quartier d’habitation/.test($('#fiche').textContent); $('#fiche [data-f="ouvrirNuit"]').click(); o.nuit = com.nuit && j.tresor === av - S.NUIT.cout && hexa.nocturne.cases.some(c => c.i === com.c);
    $('#fiche [data-f="fermerNuit"]').click(); o.jour = !com.nuit && !hexa.nocturne.cases.some(c => c.i === com.c); $('#fiche [data-f="ouvrirNuit"]').click();
    const ami = m.iles.find(i => i.ia); m.conseil = { regles: { sanctuaires: m.mois + 20 }, vote: { id: 'taxe_charbon', fin: m.mois + 3, voix: {}, gagnees: [], humeur: {} }, caisse: 0, passes: [] }; m.iles.filter(i => i.ia).forEach(i => S.modRel?.(m, j.id, i.id, 60)); ong('archipel'); window.cites.moisSuivant();
    o.climat = !!$('#contenu .therm') && /Canicules, tempêtes et crues/.test(T()); o.avis = $('#vote').querySelectorAll('.voix').length === m.iles.length - 1; o.pVote = !!$('#pVote');
    const contre = m.iles.filter(i => i.ia && S.avis(m, i) < 0).length, x = contre ? 1 : -1; $(`#vote [data-vote="${x}"]`).click(); o.vote = m.conseil.vote.voix[j.id] === x && !$('#pVote'); const b = $('#vote [data-convaincre]'); o.convaincre = !!b; b?.click(); o.suit = m.conseil.vote.gagnees.length === 1 && /vous suit/.test(T()); o.regle = /Sanctuaires naturels/.test(T()); o.propre2 = propre();
    ong('budget'); o.budget = /Vos choix/.test(T()) && /Conseil de l’archipel/.test(T()) && propre(); ong('archipel'); return o;
  });
  await p.waitForTimeout(1200); await p.screenshot({ path: `${out}/conseil.png` });
  for (const [k, v] of Object.entries(o)) ok(v, `choix et conseil : ${k} ${JSON.stringify(o)}`);
  await p.context().close();
}

// ── Les IA des îles : le conseiller (3 conseils, choix du style), l'onglet Commerce (dirigeant, agenda), le panneau « ce que pense l'île »,
// le spectateur (dirigeants au classement). Vaut avec ou sans les IA de décision (replis : besoins, agenda du dirigeant).
let ia;
if (joue('ia')) {
  const p = await ouvrir({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1 });
  await p.evaluate(OUTILS);
  const acc = await p.evaluate(() => { const t = () => document.querySelector('#aDiffTxt').textContent, $ = (s) => document.querySelector(s), n = t();
    $('#aDifficulte').value = 'difficile'; $('#aDifficulte').dispatchEvent(new Event('change')); return { normal: n, difficile: t() }; });
  ok(/±10 %/.test(acc.normal) && /10 mois/.test(acc.normal) && /bonus caché/.test(acc.normal) && /±3 %/.test(acc.difficile) && /18 mois/.test(acc.difficile), 'ia : textes de difficulté ' + JSON.stringify(acc));
  await p.evaluate(() => { localStorage.removeItem('web_cites:conseiller'); localStorage.removeItem('web_cites:conseiller-style'); const $ = (s) => document.querySelector(s);
    $('#aDifficulte').value = 'normal'; $('#aGraine').value = '777'; $('#choixIles button:nth-child(9)').click(); });
  await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    const { S } = window.cites, m = window.cites.monde, j = m.iles[m.joueur], $ = (s) => document.querySelector(s), o = {};
    const items = () => document.querySelectorAll('#conseil.on #conseilTxt li').length;
    o.trois = items() === 3; o.premier = $('#conseilTxt').textContent.slice(0, 160);
    o.dirigeants = m.iles.filter(i => i.ia).every(i => i.dirigeant?.cle);
    $('#conseilStyle').value = 'marchand'; $('#conseilStyle').dispatchEvent(new Event('change'));
    o.style = localStorage.getItem('web_cites:conseiller-style') === 'marchand' && $('#mStyle').value === 'marchand' && items() >= 1 && items() <= 3;
    $('#conseil [data-c="compris"]').click(); o.compris = !$('#conseil').classList.contains('on');
    for (const t of ['energie', 'aqueduc', 'dechets', 'residentiel', 'residentiel', 'commerce']) S.construire(m, j, t, libre(j));
    for (let k = 0; k < 4; k++) window.cites.moisSuivant();
    j.tresor = 2500; window.cites.moisSuivant(); j.tresor = 2500; S.calculer(m, j);
    $('#conseilStyle').value = 'savante'; $('#conseilStyle').dispatchEvent(new Event('change'));
    o.revient = items() >= 1 && items() <= 3; o.risque = !!document.querySelector('#conseilTxt .mal'); o.texte = $('#conseilTxt').textContent.slice(0, 200);
    return o;
  });
  for (const k of ['trois', 'dirigeants', 'style', 'compris', 'revient', 'risque']) ok(r[k], `ia : conseiller ${k} ${JSON.stringify(r)}`);
  await p.waitForTimeout(800); await p.screenshot({ path: `${out}/ia-conseiller.png` });
  // l'onglet Commerce : dirigeant, style et agenda de chaque île ; puis « ce que pense l'île », filtré par IA
  const c = await p.evaluate(() => {
    const m = window.cites.monde, $ = (s) => document.querySelector(s), o = {};
    $('#onglets [data-onglet="commerce"]').click();
    const cartes = [...document.querySelectorAll('#contenu [data-ile-dirigeant]')];
    o.iles = cartes.length === m.iles.filter(i => i.ia).length;
    o.dirigeant = cartes.some(x => /(Le|La) (Conquérant|Bâtisseuse|Marchand|Savante|Pionnier|Gardien)/.test(x.textContent) && /🎯/.test(x.textContent));
    const ile = m.iles.find(i => i.ia); ile.pensees ||= [];
    ile.pensees.unshift({ mois: m.mois, ia: 'tresorier', texte: 'Emprunt refusé : la mensualité dépasserait 25 % du revenu', refus: true }, { mois: m.mois, ia: 'batisseur', texte: 'Un château d’eau : l’eau est à 80 %', refus: false });
    $(`#contenu [data-pensees="${ile.id}"]`).click();
    const pan = () => $(`#contenu .pensees[data-ile-pensees="${ile.id}"]`);
    o.panneau = !!pan() && pan().querySelectorAll(':scope > div:not(.ligne)').length >= 2 && !!pan().querySelector('.mal');
    const f = $('#pFiltre'); f.value = 'tresorier'; f.dispatchEvent(new Event('change', { bubbles: true }));
    const lignes = [...pan().querySelectorAll(':scope > div:not(.ligne)')];
    o.filtre = lignes.length >= 1 && lignes.every(x => /Trésorier/.test(x.textContent)) && $('#pFiltre').value === 'tresorier';
    const f2 = $('#pFiltre'); f2.value = ''; f2.dispatchEvent(new Event('change', { bubbles: true })); // (toutes les IA pour la capture)
    [...document.querySelectorAll('#contenu h3')].find(h => /dirigeants/.test(h.textContent)).scrollIntoView();
    return o;
  });
  for (const [k, v] of Object.entries(c)) ok(v, `ia : commerce ${k} ${JSON.stringify(c)}`);
  await p.waitForTimeout(800); await p.screenshot({ path: `${out}/ia-commerce.png` });
  await p.evaluate(() => document.querySelector('#contenu .pensees').scrollIntoView()); await p.waitForTimeout(500);
  await p.screenshot({ path: `${out}/ia-pensees.png` });
  await p.evaluate(() => { document.querySelector('#onglets [data-onglet="archipel"]').click(); });
  c.archipel = await p.evaluate(() => document.querySelectorAll('#contenu [data-pensees]').length === window.cites.monde.iles.filter(i => i.ia).length && !!document.querySelector('#contenu [data-dirigeant]'));
  ok(c.archipel, 'ia : archipel (dirigeant et pensées)');
  await p.context().close();
  // le spectateur : l'icône du dirigeant au classement ; toucher une île montre ce qu'elle pense
  const s = await ouvrir({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1 });
  await s.evaluate(() => { document.querySelector('#aGraine').value = '778'; document.querySelector('#aDuree').value = '10'; document.querySelector('#aSpectateur').click(); });
  await s.waitForTimeout(1500);
  const sp = await s.evaluate(() => {
    const m = window.cites.monde, o = {};
    for (let k = 0; k < 3; k++) window.cites.moisSuivant();
    const lignes = [...document.querySelectorAll('#contenu table tr')].slice(1);
    o.classement = lignes.length === m.iles.length && lignes.every(x => x.querySelector('[data-dirigeant]'));
    const b = lignes[2].querySelector('[data-aller]'), ile = m.iles[Number(b.dataset.aller)]; b.click();
    o.pensees = window.cites.ileVue === ile.id && document.querySelector('#contenu .pensees')?.dataset.ilePensees === String(ile.id);
    return o;
  });
  for (const [k, v] of Object.entries(sp)) ok(v, `ia : spectateur ${k} ${JSON.stringify(sp)}`);
  await s.waitForTimeout(800); await s.screenshot({ path: `${out}/ia-spectateur.png` });
  ia = { ...r, commerce: c, spectateur: sp };
  await s.context().close();
}

// ── Les merveilles : la palette (celles de l'île, en image, la course), le pont du Gard sur sa rivière, les étapes du chantier et leur
// bouton, la fête quand elle est finie.
let merveilles;
if (joue('merveilles')) {
  const p = await ouvrir({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1 });
  await p.evaluate(OUTILS);
  await p.evaluate(() => { document.querySelector('#aEtapes').checked = false; document.querySelector('#aGraine').value = '77'; [...document.querySelectorAll('#choixIles button')].find(x => /Montpellier/.test(x.textContent)).click(); });
  await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    const { S } = window.cites, M = () => window.cites.monde, j = () => M().iles[M().joueur], $ = (s) => document.querySelector(s), o = {}, q = () => S.merveilleDe(j()), etat = () => hexa.ville.quartier(hexa.grid.cells[q().c]);
    M().catastrophes = 'aucune'; j().tresor = 900000; const a = M().iles.find(i => i.nom === 'Lyon'); a.tresor = 900000; const X = M().carte.cases, w = M().carte.iles[a.id].cases.find(c => !S.peutConstruire(M(), a, 'millau', c)); for (const k of [0, 3]) S.poserRoute(M(), a, X[w].v[X[w].axes[0] + k]); S.construire(M(), a, 'millau', w); // (et ses deux routes)
   
    window.cites.moisSuivant();
    const l = [...document.querySelectorAll('#palette .merveille')]; o.palette = l.map(b => b.dataset.type).join() === 'pontdugard,millau,iter' && l.every(b => b.querySelector('img')) && l[2].disabled && !l[0].disabled; o.course = /Lyon/.test(l[1].textContent);
    $('#palette [data-type="pontdugard"]').click(); o.desc = /rivière/.test($('#palette .desc').textContent);
    const c = M().carte.iles[j().id].cases.find(c => !S.peutConstruire(M(), j(), 'pontdugard', c)); taper(c); o.pose = q()?.c === c && M().carte.cases[c].fleuve && etat()?.base === 'pontdugard' && etat().etat === 'chantier';
    // de quoi nourrir le chantier : une route jusqu'à la ville, des centrales et des usines
    const C = M().carte.cases, file = [c], de = new Map([[c, null]]); let but; while (file.length && but == null) { const k = file.shift(); for (const n of C[k].v) if (!de.has(n) && C[n].ile === j().id && (C[n].sol || C[n].fleuve)) { if (j()._t.serv.has(n)) { but = k; break; } if (!S.quartierEn(M(), n)) { de.set(n, k); file.push(n); } } } for (let k = but; k !== c && k != null; k = de.get(k)) S.poserRoute(M(), j(), k);
    for (const t of ['energie', 'thermique', 'thermique', 'industrie', 'industrie', 'industrie', 'aqueduc']) { const n = libre(j(), x => j()._t.serv.has(x.i) || x.v.some(v => j()._t.serv.has(v))); if (n != null && !S.construire(M(), j(), t, n)) Object.assign(j().quartiers.at(-1), { etat: 'actif', mois: 0, niveau: 3 }); S.calculer(M(), j()); }
    j().pop = 6000; S.calculer(M(), j()); $('#palette [data-outil="inspecter"]').click(); taper(c); o.fiche = document.querySelectorAll('#fiche .etapes div').length === 4 && $('#fiche [data-f="poursuivre"]').disabled;
    q().mois = 1; window.cites.moisSuivant(); o.fini = q().mois === 0 && !$('#fiche [data-f="poursuivre"]').disabled; o.manque = q()._manque;
    $('#fiche [data-f="poursuivre"]').click(); o.etape2 = q().etape === 2 && etat().etat === 'niveau1'; o.bouton = $('#fiche [data-f="poursuivre"]').offsetHeight >= 42;
    hexa.rig.focus(hexa.grid.cells[c].x, hexa.grid.cells[c].z, 8); return o;
  });
  await p.waitForTimeout(2500); await p.screenshot({ path: `${out}/merveilles-chantier.png` });
  Object.assign(r, await p.evaluate(() => { const { S } = window.cites, m = window.cites.monde, j = m.iles[m.joueur], q = S.merveilleDe(j), o = {}; Object.assign(q, { etape: 4, mois: 1 }); document.querySelector('#fiche [data-f="fermer"]').click(); S.calculer(m, j); window.cites.moisSuivant();
    o.achevee = q.etat === 'actif' && m.merveilles[0]?.type === 'pontdugard' && hexa.ville.quartier(hexa.grid.cells[q.c]).etat === 'niveau3'; o.eau = j.ratio.eau >= 1.09; o.fete = /à vous/.test(document.querySelector('.postale')?.textContent) && !!document.querySelector('.postale img');
    o.camera = Math.hypot(hexa.rig.target.x - hexa.grid.cells[q.c].x, hexa.rig.target.z - hexa.grid.cells[q.c].z) < 4; return o; }));
  await p.waitForTimeout(2500); await p.screenshot({ path: `${out}/merveilles-achevee.png` });
  // le viaduc de Lyon, achevé : une route arrive à chaque bout, les voitures passent d'une rive à l'autre par le haut ; au rechargement, les ponts restent sur leur rivière
  Object.assign(r, await p.evaluate(() => { const { S } = window.cites, m = window.cites.monde, C = m.carte.cases, a = m.iles.find(i => i.nom === 'Lyon'), q = S.merveilleDe(a), k = C[q.c].axes[0], v = [k, k + 3].map(i => C[q.c].v[i]);
    q.etat = 'actif'; delete q.etape; q.mois = 0; S.calculer(m, a); window.cites.moisSuivant(); const t = hexa.grid.cells[q.c]; hexa.rig.focus(t.x, t.z, 6); return { routes: v.every(c => S.quartierEn(m, c)?.route) && S.viaducRelie(m, q) }; }));
  await p.waitForTimeout(3500); await p.screenshot({ path: `${out}/merveilles-viaduc.png` });
  Object.assign(r, await p.evaluate(async () => { const { S } = window.cites, m = window.cites.monde, C = m.carte.cases, G = hexa.grid.cells, V = hexa.vehicles, q = S.merveilleDe(m.iles.find(i => i.nom === 'Lyon')), c = G[q.c], k = C[q.c].axes[0], [x, y] = [c.n[k], c.n[k + 3]], o = {}, aller = V.chemin(c, x, y).P, bout = (p, n) => Math.hypot(p[0] - (c.x + n.x) / 2, p[1] - (c.z + n.z) / 2);
    o.traverse = V.passe(x, c) && V.passe(c, y) && V.passe(c, x) && V.passe(y, c) && c.n.filter(n => V.passe(c, n)).length === 2; o.pont = bout(aller[0], x) < 0.05 && bout(aller.at(-1), y) < 0.05 && Math.max(...aller.map(p => p[2])) - c.h > 0.3 && aller[0][2] - c.h < 0.1;
    const { completerSauvegarde } = await import('/js/brest.js'), n = JSON.parse(completerSauvegarde(S.sauver(m), m.carte, S)); o.recharge = n.iles.every((i, z) => i.quartiers.every((b, w) => b.c === m.iles[z].quartiers[w].c)); return o; }));
  for (const [k, v] of Object.entries(r)) if (k !== 'manque') ok(v, `merveilles : ${k} ${JSON.stringify(r)}`);
  merveilles = r; await p.context().close();
}

// ── Le mode militaire (option de l'accueil) : la base dans la palette, le recrutement, une défense (pose, fiche, amélioration, calque),
// l'arbre militaire, la guerre et une mission qui part, le panneau Armée ; puis une partie de spectateur militaire (batailles, Puissance).
let militaire;
if (joue('militaire')) {
  const p = await ouvrir({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1 });
  await p.evaluate(OUTILS);
  const accueil = await p.evaluate(() => { const c = document.querySelector('#aMilitaire'); c.checked = true; return !!c && /Mode militaire/.test(c.parentElement.textContent); });
  await p.screenshot({ path: `${out}/militaire-accueil.png` });
  await p.evaluate(() => { document.querySelector('#aEtapes').checked = false; document.querySelector('#aGraine').value = '4242'; document.querySelector('#choixIles button:nth-child(9)').click(); });
  await p.waitForTimeout(1500);
  const r = await p.evaluate(async () => {
    const { S } = window.cites, M = () => window.cites.monde, j = () => M().iles[M().joueur], $ = (s) => document.querySelector(s), o = {};
    o.option = M().militaire === true && document.body.classList.contains('militaire') && getComputedStyle($('#onglets [data-onglet="armee"]')).display !== 'none';
    j().tresor = 500000; j().pop = 9000;
    for (const t of ['energie', 'aqueduc', 'dechets', 'residentiel', 'residentiel', 'commerce']) S.construire(M(), j(), t, libre(j()));
    // la base : depuis la palette, au toucher de la carte
    o.campApres = $('#palette [data-type="camp"]').disabled; // (le camp : grisé tant qu'il n'y a pas de base)
    $('#palette [data-type="militaire"]').click(); const cb = libre(j()); taper(cb);
    o.base = j().quartiers.some(q => q.type === 'militaire' && q.c === cb) && !!hexa.grid.cells[cb].building;
    for (let k = 0; k < 3; k++) window.cites.moisSuivant();
    j().pop = Math.max(j().pop, 9000); S.calculer(M(), j()); window.cites.moisSuivant();
    o.baseActive = S.baseDe(j()).etat === 'actif';
    $('#palette [data-type="camp"]').click(); const cc = libre(j()); taper(cc); o.camp = j().quartiers.some(q => q.type === 'camp' && q.c === cc) && $('#palette [data-type="camp"]').disabled;
    // recruter depuis l'onglet Armée
    $('#onglets [data-onglet="armee"]').click(); $('#contenu [data-recruter="fantassin"]').click(); $('#contenu [data-recruter="fantassin"]').click();
    o.recrute = j().armee.unites.length === 2 && /Puissance/.test($('#contenu').textContent);
    // une défense : la palette, l'aperçu de portée, la pose, sa fiche, l'amélioration, le calque
    j().techs.push('motorisation', 'marine', 'artillerie'); window.cites.moisSuivant();
    $('#palette [data-def="antiinfanterie"]').click(); const cd = libre(j()); const pt = taper(cd);
    o.defense = j().armee.defenses.some(d => d.c === cd);
    hexa.emit('hover', pt); o.apercu = /Portée 2 cases/.test($('#bulle').textContent);
    $('#palette [data-outil="inspecter"]').click(); taper(cd);
    o.fiche = /Défense anti-infanterie/.test($('#fiche').textContent); $('#fiche [data-f="ameliorerDefense"]').click();
    o.ameliore = j().armee.defenses.find(d => d.c === cd).niveau === 2; $('#fiche [data-f="fermer"]').click();
    const sc = $('#sCalque'); sc.value = 'defenses'; sc.dispatchEvent(new Event('change')); o.calque = window.cites.calque === 'defenses'; sc.value = ''; sc.dispatchEvent(new Event('change'));
    // l'arbre militaire : une technologie à lancer
    $('#onglets [data-onglet="recherche"]').click();
    o.arbre = document.querySelectorAll('#contenu .arbre .tech').length >= 20;
    const t = $('#contenu .arbre .tech:not(:disabled)'); t.click(); o.tech = j().recherche === t.dataset.tech;
    // un port, un transport ; la guerre, une mission qui part et arrive
    const port = (() => { const C = M().carte.cases; return libre(j(), c => c.cote) ?? C.find(c => c.ile === j().id && !S.peutConstruire(M(), j(), 'port', c.i)).i; })();
    S.construire(M(), j(), 'port', port); for (let k = 0; k < 3; k++) window.cites.moisSuivant();
    j().pop = Math.max(j().pop, 9000); S.calculer(M(), j());
    $('#onglets [data-onglet="armee"]').click(); $('#contenu [data-recruter="transport"]').click(); o.transport = j().armee.unites.some(u => u.modele === 'transport');
    const cible = M().iles.find(i => i.id !== j().id).id, g = $('#mGuerre'); g.value = cible; g.dispatchEvent(new Event('change', { bubbles: true }));
    $('#contenu [data-mil="declarer"]').click(); o.guerre = S.enGuerre(M(), j().id, cible) && /Guerre/.test($('#pAlertes').textContent);
    const ty = $('#mType'); ty.value = 'raid'; ty.dispatchEvent(new Event('change', { bubbles: true }));
    $('#contenu [data-mil="lancer"]').click(); const mi = M().missions.find(x => x.camp === j().id); o.mission = !!mi && /en route/.test($('#contenu').textContent);
    const phases = []; for (let k = 0; k < 8 && M().missions.includes(mi); k++) { window.cites.moisSuivant(); phases.push(mi.phase); }
    o.phases = phases.includes('combat') ? phases.join(',') : ''; o.journal = M().journal.some(x => /Raid sur/.test(x.texte));
    o.vue = Object.keys(S.vueMilitaire(M(), [])).length === 9; $('#onglets [data-onglet="armee"]').click(); o.paix = !!$('#contenu [data-paix]'); // (la première neige du mois ouvre l'onglet Besoins)
    $('#contenu').scrollTop = 0; $('#bulle').style.display = 'none'; $('#conseil [data-c="compris"]')?.click();
    const c = hexa.grid.cells[S.baseDe(j()).c]; hexa.rig.focus(c.x, c.z + 2, 30); return o;
  });
  await p.waitForTimeout(800); await p.screenshot({ path: `${out}/militaire-armee.png` });
  await p.evaluate(() => document.querySelector('#onglets [data-onglet="recherche"]').click()); await p.evaluate(() => { const a = document.querySelector('#contenu .arbre'); document.querySelector('#contenu').scrollTop = a.offsetTop - 60; });
  await p.waitForTimeout(500); await p.screenshot({ path: `${out}/militaire-arbre.png` });
  ok(accueil, 'militaire : la case de l’accueil');
  for (const [k, v] of Object.entries(r)) ok(v, `militaire : ${k} (${JSON.stringify(r)})`);
  await p.context().close();
  // le spectateur militaire (une page neuve) : 6 ans d'IA en difficile, puis la visite va voir les batailles ; colonne Puissance
  const s = await ouvrir({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1 });
  await s.evaluate(() => { document.querySelector('#aMilitaire').checked = true; document.querySelector('#aDifficulte').value = 'difficile'; document.querySelector('#aSpectateur').click(); });
  await s.waitForTimeout(1500);
  const sp = await s.evaluate(async () => {
    const { S, demarrer } = window.cites, o0 = window.cites.monde.militaire === true && window.cites.monde.joueur === null && window.cites.monde.difficulte === 'difficile'; mo = S.creerMonde(window.cites.monde.carte, null, 42, { difficulte: 'difficile', militaire: true, stades: true, vie: true }), o = {}; // (les règles d'une vraie partie)
    for (let k = 0; k < 75; k++) S.avancer(mo);
    mo.graine = 42; mo.fin = mo.mois + 120; demarrer(mo);
    for (let k = 0; k < 60 && (!k || !mo.combats.length); k++) window.cites.moisSuivant(); // (un mois au moins : c'est lui qui prévient la visite)
    o.lance = o0; o.combat = mo.combats.length; o.puissance = !!document.querySelector('#contenu th[title^="Puissance"]') && /Guerres et menaces/.test(document.querySelector('#contenu').textContent);
    o.ileCombat = mo.combats.length ? mo.combats[0].ile : -1;
    document.querySelector('#contenu').scrollTop = 0; return o;
  });
  if (sp.combat) await s.waitForFunction((i) => window.cites.ileVue === i, sp.ileCombat, { timeout: 120000 }).catch(() => errs.push('militaire : la visite ne va pas voir la bataille')); // (sans GPU, la première image d'un archipel de 830 quartiers prend 30 s ici, le double sur une machine lente de GitHub)
  await s.waitForTimeout(2500); await s.screenshot({ path: `${out}/militaire-spectateur.png` });
  ok(sp.lance && sp.combat && sp.puissance, 'militaire : spectateur ' + JSON.stringify(sp));
  militaire = { ...r, spectateur: sp };
  await s.context().close();
}

// ── Le mode spectateur : les IA jouent entre elles ───────────
// lancé de l'accueil (durée, graine) : classement et journal de l'archipel, outils cachés, la visite de la caméra change d'île, un geste la
// rend libre, « Reprendre la visite » la relance, une île du classement y emmène ; pas de sauvegarde ; podium à la fin (durée forcée), relancer.
let spect;
if (joue('spectateur')) {
  const s = await ouvrir({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1 });
  await s.evaluate(OUTILS);
  await s.evaluate(() => { document.querySelector('#aGraine').value = '777'; document.querySelector('#aDuree').value = '10'; document.querySelector('#aSpectateur').click(); });
  await s.waitForTimeout(1500);
  const r = await s.evaluate(() => {
    const { monde: m } = window.cites, $ = (x) => document.querySelector(x), cache = (x) => !$(x) || getComputedStyle($(x)).display === 'none';
    for (let k = 0; k < 6; k++) window.cites.moisSuivant();
    const iles = new Set(m.journal.filter(x => m.iles[x.ile]).map(x => x.ile));
    return { joueur: m.joueur, fin: m.fin, graine: m.graine, ia: m.iles.every(i => i.ia), lignes: document.querySelectorAll('#contenu [data-aller]').length, journal: /Journal de l’archipel/.test($('#contenu').textContent) && iles.size,
      cache: ['#palette', '#onglets', '#pTresor', '#pRCI', '#bAnnuler', '#sCalque', '#conseil'].every(cache), vitesses: document.querySelectorAll('#barre [data-v]').length === 4 && !cache('#barre [data-v="3"]'),
      sauvegarde: localStorage.getItem('web_cites:partie'), visite: window.cites.visite, ile: window.cites.ileVue };
  });
  ok(r.joueur === null && r.ia && r.fin === 120 && r.graine === 777, 'spectateur : lancé de l’accueil ' + JSON.stringify(r));
  ok(r.lignes === 13 && r.journal >= 3, 'spectateur : classement et journal de plusieurs îles ' + JSON.stringify(r));
  ok(r.cache && r.vitesses, 'spectateur : outils cachés, vitesses là ' + JSON.stringify(r));
  ok(r.sauvegarde === null, 'spectateur : pas de sauvegarde');
  await s.evaluate(() => { for (let k = 0; k < 90; k++) hexa.emit('frame', 0.1); }); // (neuf secondes de visite : sans carte graphique, une image en prend quatre)
  await s.waitForFunction((i) => window.cites.ileVue !== i, r.ile, { timeout: 120000 }).catch(() => errs.push('spectateur : la visite ne change pas d’île'));
  await s.waitForTimeout(2500); await s.screenshot({ path: `${out}/ui-spectateur.png` });
  const v = await s.evaluate(async () => {
    const $ = (x) => document.querySelector(x), o = { change: window.cites.ileVue !== 0 };
    hexa.renderer.domElement.dispatchEvent(new WheelEvent('wheel', { deltaY: 50, bubbles: true }));
    o.libre = !window.cites.visite && !$('#bVisite').disabled;
    $('#bVisite').click(); o.relance = window.cites.visite && $('#bVisite').disabled;
    hexa.renderer.domElement.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 3, pointerType: 'touch', isPrimary: true, clientX: 600, clientY: 400, bubbles: true }));
    hexa.renderer.domElement.dispatchEvent(new PointerEvent('pointerup', { pointerId: 3, pointerType: 'touch', isPrimary: true, clientX: 600, clientY: 400, bubbles: true }));
    o.toucher = !window.cites.visite;
    const b = [...document.querySelectorAll('#contenu [data-aller]')].at(-1), id = Number(b.dataset.aller), c = hexa.grid.cells[window.cites.monde.carte.iles[id].centre];
    b.click(); o.aller = window.cites.ileVue === id && Math.hypot(hexa.rig.target.x - c.x, hexa.rig.target.z - c.z - 2) < 0.5;
    // toucher un quartier : toutes ses informations, sans rien pouvoir y faire ; « Reprendre la visite » referme la fiche
    const vus = {}, dit = () => $('#fiche').innerText, lu = (c) => { window.taper(c); return $('#fiche').classList.contains('on') && $('#fiche').querySelectorAll('button, select, input').length === 1 && !/NaN|undefined|null|\[object/.test(dit()); }, tresor = window.cites.monde.iles.map(i => i.tresor).join();
    o.tap = window.cites.monde.iles[id].quartiers.every(q => vus[q.type] || (vus[q.type] = lu(q.c) && dit().includes(window.cites.monde.iles[id].nom) && (q.etat !== 'actif' || /Au total/.test(dit()))));
    window.taper(window.cites.monde.iles[id].quartiers[0].c); o.complete = /Habitants/.test(dit()) && /Emplois/.test(dit()) && /Au total/.test(dit()); o.sansOffre = !/Confier|Ouvrir la nuit|Poser/.test(dit()); o.inchange = tresor === window.cites.monde.iles.map(i => i.tresor).join(); $('#fiche .fermer').click(); o.ferme = !$('#fiche').classList.contains('on');
    window.taper(window.cites.monde.iles[id].quartiers[0].c); $('#bVisite').click(); o.visiteFerme = !$('#fiche').classList.contains('on');
    const m = window.cites.monde; m.fin = m.mois + 1; window.cites.moisSuivant();
    o.podium = $('#fin').classList.contains('on') && /podium/.test($('#finTexte').textContent) && $('#finTexte').querySelectorAll('tr').length === 4 && !!$('#pRelancer') && !$('#fContinuer').offsetParent;
    return o;
  });
  await s.waitForTimeout(800); await s.screenshot({ path: `${out}/ui-spectateur-podium.png` });
  const rel = await s.evaluate(() => { document.querySelector('#pRelancer').click(); const m = window.cites.monde; return { mois: m.mois, fin: m.fin, joueur: m.joueur, ferme: !document.querySelector('#fin').classList.contains('on'), visite: window.cites.visite }; });
  for (const [k, x] of Object.entries(v)) ok(x, `spectateur : ${k} (${JSON.stringify(v)})`);
  ok(rel.mois === 0 && rel.fin === 1 + 6 && rel.joueur === null && rel.ferme && rel.visite, 'spectateur : relancer ' + JSON.stringify(rel));
  await s.evaluate(() => { window.cites.moisSuivant(); document.querySelector('#bMenu').click(); });
  ok(await s.evaluate(() => !document.querySelector('#mSauvegardes [data-sauver]') && localStorage.getItem('web_cites:partie') === null), 'spectateur : rien à sauver depuis le menu');
  spect = { ...r, ...v, relancer: rel };
  await s.context().close();
}

// ── Le test des performances : au premier lancement (rien d'enregistré), jusqu'au bout : le choix est enregistré, « Continuer » ;
// relancé du menu : « Passer » garde les réglages, « Appliquer » prend le choix proposé. (Sans carte graphique, les images/s sont très
// basses : le test s'arrête après Basse, en quelques secondes, et choisit Basse.)
if (joue('banc')) {
  const t = await ouvrir({ viewport: { width: 1280, height: 800 } }, true), G = () => t.evaluate(() => JSON.parse(localStorage.getItem('web_cites:graphismes')));
  const resultat = async () => { await t.waitForSelector('#bancFin:not([hidden])', { timeout: 120000 }); return t.evaluate(() => ({ ...window.banc, garder: !document.querySelector('#bGarder').hidden, lignes: document.querySelectorAll('#bancTable tr').length, texte: document.querySelector('#bancChoix').textContent })); };
  const accueil = async () => { await t.waitForSelector('#choixIles button', { timeout: 120000 }); await t.waitForFunction(() => !localStorage.getItem('web_cites:demarrage'), null, { timeout: 120000 }); }; // (rechargé avant ses 10 premières images, le jeu croit à un plantage et baisse les graphismes)
  const premier = await resultat();
  ok(premier.choix && !premier.garder && premier.lignes === 5 && /Recommandé/.test(premier.texte) && (await G()).preset === premier.choix, 'test des performances au premier lancement : ' + JSON.stringify(premier));
  await t.click('#bAppliquer'); await accueil();
  ok(!(await t.evaluate(() => document.querySelector('#banc').classList.contains('on'))), 'test des performances : pas relancé');
  const menu = () => t.evaluate(() => { document.querySelector('#aGraphismes').click(); document.querySelector('#gBanc').click(); });
  await t.evaluate(() => { document.querySelector('#aGraphismes').click(); document.querySelector('#gPresets [data-preset="ultra"]').click(); });
  await menu(); await t.waitForSelector('#banc.on', { timeout: 120000 });
  await t.evaluate(() => document.querySelector('#bPasser').click()); await accueil();
  ok((await G()).preset === 'ultra', 'test des performances passé : réglages gardés ' + JSON.stringify(await G()));
  await menu(); await t.waitForSelector('#banc.on', { timeout: 120000 }); await t.screenshot({ path: `${out}/ui-banc.png` });
  const res = await resultat();
  ok(res.choix && res.garder && /Vos réglages : Ultra/.test(res.texte), 'test des performances depuis le menu : ' + JSON.stringify(res));
  await t.screenshot({ path: `${out}/ui-banc-resultat.png` });
  await t.click('#bAppliquer'); await accueil();
  const charge = await t.evaluate(async (c) => { const { QUALITY } = await import('/graphismes/engine/Engine.js'); return hexa.q.textures === QUALITY[c].textures && hexa.q.dpr === QUALITY[c].dpr; }, res.choix);
  ok((await G()).preset === res.choix && charge, 'test des performances : appliqué et chargé ' + JSON.stringify(await G()));
  await t.context().close();
}

// ── Tablette : portrait puis paysage, au doigt ───────────────
if (joue('tablette')) for (const [nom, options] of [['portrait', devices['iPad (gen 7)']], ['paysage', { ...devices['iPad (gen 7)'], viewport: { width: 1180, height: 820 } }]]) {
  const t = await ouvrir(options);
  await t.evaluate(OUTILS);
  await t.evaluate(() => document.querySelector('#choixIles button:nth-child(9)').click()); await t.waitForTimeout(1500);
  const r = await t.evaluate(async () => {
    const $ = (s) => document.querySelector(s), r = {}, vu = (el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(el).display !== 'none'; };
    const m = window.cites.monde, j = m.iles[m.joueur];
    r.grosBoutons = Math.min(...[...document.querySelectorAll('#palette button, #barre button')].filter(vu).map(x => x.getBoundingClientRect().height)) >= 40;
    r.coarse = matchMedia('(pointer: coarse)').matches;
    r.panneaux = innerWidth < 900 ? vu($('#palette')) && !vu($('#cote')) : vu($('#palette')) && vu($('#cote'));
    if (innerWidth < 900) { $('#bCote').click(); r.bascule = vu($('#cote')) && !vu($('#palette')); $('#bPalette').click(); r.bascule &&= vu($('#palette')) && !vu($('#cote')); }
    $('#tPalette').click(); r.languette = !vu($('#palette')) && $('#tPalette').textContent === '›'; $('#tPalette').click(); r.languette &&= vu($('#palette')) && $('#tPalette').textContent === '‹'; // (la languette au bord replie et déplie)
    // toucher = l'outil : une route au doigt
    $('#palette [data-outil="route"]').click();
    const c = libre(j); taper(c, 'touch'); r.route = window.cites.monde.iles[m.joueur].routes.includes(c); r.bulle = getComputedStyle($('#bulle')).display === 'block';
    // appui long = la roue des constructions (rien n'est bâti) ; lâchée sur place, elle reste : « Inspecter » ouvre la fiche
    $('#palette [data-type="residentiel"]').click();
    const ecran = (c) => { const cell = hexa.grid.cells[c], v = hexa.camera.position.clone().set(cell.x, cell.h, cell.z).project(hexa.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
    const toile = hexa.renderer.domElement, nb = () => window.cites.monde.iles[m.joueur].quartiers.length, n = nb(), dort = (ms) => new Promise(f => setTimeout(f, ms));
    const ev = (type, x, y, cible = toile) => cible.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, button: 0, bubbles: true }));
    const centreDe = (s) => { const b = $(s).getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    let [x, y] = ecran(j.quartiers[0].c);
    ev('pointerdown', x, y); await dort(1200); ev('pointerup', x, y);
    r.roue = window.cites.roue.ouverte && document.querySelectorAll('#roue [data-roue]').length >= 9 && nb() === n;
    $('#roue [data-roue="inspecter"]').click();
    r.appuiLong = $('#fiche').classList.contains('on') && !window.cites.roue.ouverte && nb() === n;
    $('#fiche [data-f="fermer"]').click();
    // glisser : appui long sur une case libre, le doigt glisse sur « Zones » puis sur le quartier résidentiel, et lâche : le chantier part
    const { S } = window.cites, C = m.carte.cases, libreR = j.quartiers.flatMap(q => C[q.c].v).find(k => !S.peutConstruire(m, j, 'residentiel', k));
    [x, y] = ecran(libreR); ev('pointerdown', x, y); await dort(1200);
    ev('pointermove', ...centreDe('#roue [data-roue="zones"]'));
    const [rx, ry] = centreDe('#roue [data-roue="residentiel"]'); ev('pointermove', rx, ry); ev('pointerup', rx, ry);
    // l'effet avant de bâtir : une carte à valider, « Annuler » ne bâtit rien, un second toucher bâtit, et l'aide se coupe au menu
    const touche = () => { const [x, y] = ecran(libreR); ev('pointerdown', x, y); ev('pointerup', x, y); }, carte = $('#avant'), dedans = () => { const b = carte.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight; }; r.carte = carte.classList.contains('on') && nb() === n && /Une fois bâti|Aucune rue/.test(carte.textContent) && !/NaN|undefined/.test(carte.textContent) && dedans() && [...carte.querySelectorAll('button')].every(b => b.getBoundingClientRect().height >= 42);
    $('#avant [data-avant="non"]').click(); r.annule = !carte.classList.contains('on') && nb() === n; touche(); r.annule &&= nb() === n && carte.classList.contains('on'); touche(); r.second = nb() === n + 1; window.cites.annuler();
    $('#mAvant').click(); touche(); r.coupe = nb() === n + 1 && !carte.classList.contains('on'); window.cites.annuler(); $('#mAvant').click(); touche(); $('#avant [data-avant="oui"]').click();
    r.glisser = nb() === n + 1 && j.quartiers.at(-1).type === 'residentiel' && j.quartiers.at(-1).c === libreR && !window.cites.roue.ouverte;
    window.cites.annuler(); // (le quartier en moins : la suite du test comme avant)
    // la bulle de caméra reste accessible (rien par-dessus)
    const bc = $('.bulle-cam').getBoundingClientRect(), dessus = document.elementFromPoint(bc.x + bc.width / 2, bc.y + bc.height / 2);
    r.bulleCam = !!dessus?.closest('.bulle-cam');
    // le menu Graphismes au doigt : de grands boutons
    $('#bMenu').click(); $('#mGraphismes').click();
    r.graphismes = Math.min(...[...document.querySelectorAll('#graphismes button')].filter(vu).map(x => x.getBoundingClientRect().height)) >= 40;
    $('#gFermer').click(); $('#mReprendre').click();
    return r;
  });
  for (const [k, v] of Object.entries(r)) ok(v, `tablette ${nom} : ${k} (${JSON.stringify(r)})`);
  await t.waitForTimeout(1000); await t.screenshot({ path: `${out}/ui-tablette-${nom}.png` });
  await t.evaluate(() => { document.querySelector('#fiche [data-f="fermer"]')?.click(); document.querySelector('#bCote')?.click(); document.querySelector('#onglets [data-onglet="budget"]').click(); });
  await t.waitForTimeout(800); await t.screenshot({ path: `${out}/ui-tablette-${nom}-budget.png` });
  await t.context().close();
}

if (!joue('bureau')) {
  console.log(errs.length ? 'ÉCHEC ui' : 'OK  ui', blocs.join(','), JSON.stringify({ ia, merveilles, militaire, spect }), '\n' + errs.slice(0, 8).join('\n'));
  await b.close(); srv.close(); process.exit(errs.length ? 1 : 0);
}

// ── Bureau ───────────────────────────────────────────────────
const p = await ouvrir({ viewport: { width: 1440, height: 860 } });
await p.evaluate(OUTILS);
await p.evaluate(() => { localStorage.removeItem('web_cites:conseiller'); document.querySelector('#aEtapes').checked = false; document.querySelector('#aDifficulte').value = 'difficile'; document.querySelector('#aCatastrophes').value = 'frequentes'; document.querySelector('#aGraine').value = '12345'; document.querySelector('#choixIles button:nth-child(9)').click(); });
await p.waitForTimeout(1500);
const debut = await p.evaluate(() => { const m = window.cites.monde, j = m.iles[m.joueur]; return { diff: m.difficulte, cata: m.catastrophes, graine: m.graine, tresor: j.tresor, conseil: document.querySelector('#conseil.on #conseilTxt')?.textContent || '' }; });
ok(debut.diff === 'difficile' && debut.graine === 12345 && debut.tresor === 20000, 'accueil : difficulté et graine ' + JSON.stringify(debut));
ok(debut.cata === 'frequentes', 'accueil : catastrophes fréquentes ' + JSON.stringify(debut));
ok(/lectricit|nergétique/i.test(debut.conseil), 'conseiller : d’abord l’électricité : ' + debut.conseil);
await p.screenshot({ path: `${out}/ui-debut.png` });

// construire au toucher de la carte, annuler, refaire ; le conseiller passe à l'étape suivante
const annul = await p.evaluate(async () => {
  const { monde: m } = window.cites, j = m.iles[m.joueur], r = {};
  document.querySelector('#conseil [data-c="compris"]').click(); r.apresCompris = document.querySelector('#conseil.on #conseilTxt')?.textContent || '';
  document.querySelector('#palette [data-type="energie"]').click();
  const c = libre(j), t0 = j.tresor; taper(c);
  r.pose = !!window.cites.monde.iles[m.joueur].quartiers.find(q => q.c === c); r.moteur = !!hexa.grid.cells[c].building; r.conseil = document.querySelector('#conseil.on #conseilTxt')?.textContent || '';
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
  const j2 = window.cites.monde.iles[m.joueur];
  r.annule = !j2.quartiers.find(q => q.c === c) && j2.tresor === t0 && !hexa.grid.cells[c].building;
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'y', ctrlKey: true, bubbles: true }));
  r.refait = !!window.cites.monde.iles[m.joueur].quartiers.find(q => q.c === c) && !!hexa.grid.cells[c].building;
  document.querySelector('#bAnnuler').click(); document.querySelector('#bRefaire').click();
  r.boutons = !!window.cites.monde.iles[m.joueur].quartiers.find(q => q.c === c);
  window.cites.moisSuivant(); r.vide = window.cites.annulables === 0 && document.querySelector('#bAnnuler').disabled;
  return r;
});
ok(annul.pose && annul.moteur && annul.annule && annul.refait && annul.boutons && annul.vide, 'annuler/refaire : ' + JSON.stringify(annul));
ok(!annul.apresCompris && /eau/i.test(annul.conseil), 'conseiller : « Compris » cache, puis les conseils suivants ' + JSON.stringify(annul));

// la base de la ville, puis budget, emprunt, réparation, dépollution, calques, ferry, météo
const gestion = await p.evaluate(async () => {
  const { monde: m, S } = window.cites, j = () => window.cites.monde.iles[window.cites.monde.joueur], r = {}, $ = (s) => document.querySelector(s);
  j().tresor = 200000;
  for (const t of ['aqueduc', 'dechets', 'residentiel', 'residentiel', 'commerce', 'industrie']) S.construire(window.cites.monde, j(), t, libre(j()));
  for (let k = 0; k < 3; k++) window.cites.moisSuivant();
  const M = () => window.cites.monde;
  // l'aide « besoins » : la jauge RCI de la barre ouvre l'onglet, avec ses trois jauges et la liste des besoins
  $('#pRCI').click(); r.besoins = $('#pRCI').querySelectorAll('.j').length === 3 && /Ce qui manque.*Demande RCI/s.test($('#contenu').textContent) && document.querySelectorAll('#contenu .besoin').length >= 13;
  // budget
  $('#onglets [data-onglet="budget"]').click();
  const sante = $('#b_sante'); sante.value = 0.5; sante.dispatchEvent(new Event('input', { bubbles: true }));
  r.budget = j().budget.sante === 0.5 && /50 %/.test(sante.previousElementSibling.textContent);
  // emprunt : simulateur, emprunter, la ligne des finances, rembourser
  const mt = $('#eMontant'); mt.value = 10000; mt.dispatchEvent(new Event('input', { bubbles: true }));
  const du = $('#eDuree'); du.value = '24'; du.dispatchEvent(new Event('change', { bubbles: true }));
  r.offre = $('#offre').textContent;
  const t0 = j().tresor; $('#eEmprunter').click();
  r.emprunt = j().prets.length === 1 && j().tresor === t0 + 10000;
  window.cites.moisSuivant(); r.ligne = /Emprunts/.test($('#contenu').textContent) && j().finances.emprunts < 0;
  $('[data-rembourser]').click(); r.rembourse = j().prets.length === 0;
  // réparation : un quartier endommagé, inspecté puis réparé
  const q = j().quartiers.find(x => x.type === 'commerce'); q.etat = 'actif'; q.degats = 3; window.cites.S.calculer(M(), j());
  $('#palette [data-outil="inspecter"]').click(); taper(q.c);
  r.ficheDegats = /Endommagé/.test($('#fiche').textContent);
  $('#fiche [data-f="reparer"]').click(); r.repare = !(j().quartiers.find(x => x.c === q.c).degats > 0);
  // dépollution : un sol pollué, la fiche de la case, le bouton
  const c = libre(j()); S.environnement(M()).sol[c] = 0.5; taper(c);
  r.ficheSol = /Sol 50 %/.test($('#fiche').textContent) && !!$('#fiche [data-f="depolluer"]');
  $('#fiche [data-f="depolluer"]').click(); r.depollution = S.environnementEn(M(), c).depollution > 0 && /Dépollution en cours/.test($('#fiche').textContent);
  // calques eau et sol
  const sc = $('#sCalque'); sc.value = 'eau'; sc.dispatchEvent(new Event('change')); r.eau = window.cites.calque === 'eau';
  sc.value = 'sol'; sc.dispatchEvent(new Event('change')); r.sol = window.cites.calque === 'sol';
  // l'éducation : le niveau dans la fiche d'un logement, le calque Éducation, la ligne des besoins
  taper(j().quartiers.find(x => x.type === 'residentiel').c); r.ficheEducation = /Éducation (aucune|de base|supérieure)/.test($('#fiche').textContent);
  sc.value = 'education'; sc.dispatchEvent(new Event('change')); r.calqueEducation = window.cites.calque === 'education';
  $('#pRCI').click(); r.besoinsEducation = /🎓 Éducation/.test($('#contenu').textContent) && /🥖 Alimentation/.test($('#contenu').textContent);
  // le quartier agricole : le calque Fertilité ; posé depuis la palette (et dessiné), sa fiche (récolte du mois)
  sc.value = 'fertile'; sc.dispatchEvent(new Event('change')); r.calqueFertile = window.cites.calque === 'fertile';
  const fe = libre(j(), x => x.fertile);
  $('#palette [data-type="agricole"]').click(); taper(fe); r.ferme = j().quartiers.some(q => q.c === fe && q.type === 'agricole') && !!hexa.grid.cells[fe].building;
  $('#palette [data-outil="inspecter"]').click(); taper(fe); r.ficheFerme = /Récolte du mois/.test($('#fiche').textContent);
  // météo : celle de la simulation, chaque mois
  r.meteo = [];
  for (let k = 0; k < 4; k++) { window.cites.moisSuivant(); r.meteo.push(hexa.weather.current === S.cielA(M(), 0)); } // (la météo du début du mois)
  r.meteo = r.meteo.every(Boolean) && $('#meteoTxt').textContent.length > 0;
  return r;
});
for (const [k, v] of Object.entries(gestion)) if (k !== 'offre') ok(v, `gestion : ${k} (${JSON.stringify(gestion)})`);
ok(/Taux/.test(gestion.offre), 'simulateur d’emprunt : ' + gestion.offre);

// les saisons : le moteur (SAISON.v, 0 hiver … 3 automne) suit le calendrier ; feuillage, terrain et décor des routes suivent ; la pastille
// météo et l'onglet « besoins » disent l'effet du mois. Le temps d'un mois qui change de saison, comparé à un mois ordinaire.
const saisons = await p.evaluate(async () => {
  const { SAISON } = await import('/graphismes/engine/shared.js'), M = () => window.cites.monde, $ = (s) => document.querySelector(s), r = { vu: [], ms: {} };
  const images = () => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));
  $('#onglets [data-onglet="besoins"]').click();
  for (const [mois, nom] of [[9, 'octobre'], [10, 'novembre'], [11, 'décembre'], [14, 'mars'], [18, 'juillet'], [25, 'février']]) {
    M().mois = mois - 1; const t0 = performance.now(); window.cites.moisSuivant(); const t1 = performance.now(); await images();
    r.ms[nom] = [Math.round(t1 - t0), Math.round(performance.now() - t0)]; // (le changement de mois ; puis jusqu'à deux images plus tard)
    r.vu.push([nom, SAISON.v, hexa.vegetation.season, hexa.terrain.season, hexa.roads.decorSaison]);
    if (nom === 'décembre') { r.titre = $('#pMeteo').title; r.besoins = $('#contenu').textContent; }
  }
  return r;
});
const attendu = { octobre: 3, novembre: 3, décembre: 0, mars: 1, juillet: 2, février: 0 };
ok(saisons.vu.every(([nom, ...v]) => v.every(x => x === attendu[nom])), 'saisons : le moteur suit le calendrier ' + JSON.stringify(saisons.vu));
ok(/Hiver.*chauffage \+(15|25) %/.test(saisons.titre) && /Saison et météo du mois.*Hiver.*chauffage/s.test(saisons.besoins), 'saisons : l’effet du mois dans la pastille météo et l’onglet besoins : ' + saisons.titre);
console.log('saisons : temps du changement de mois (ms, puis deux images plus tard)', JSON.stringify(saisons.ms));
await p.waitForTimeout(800); await p.screenshot({ path: `${out}/ui-sol-depollution.png` });

const ferry = await p.evaluate(() => {
  const { S } = window.cites, M = () => window.cites.monde, j = () => M().iles[M().joueur], $ = (s) => document.querySelector(s);
  const port = (ile) => { ile.tresor += 6000; const ok = (x) => !S.peutConstruire(M(), ile, 'port', x.i), c = libre(ile, ok) ?? M().carte.cases.find(x => x.ile === ile.id && x.sol && !S.quartierEn(M(), x.i) && ok(x)).i; S.construire(M(), ile, 'port', c); ile.quartiers.at(-1).etat = 'actif'; S.calculer(M(), ile); };
  const autre = M().iles.find(i => i.ia && !S.lignes(M(), i.id).length && S.relation(M(), i.id, j().id) > -30 && !S.embargo(M(), i.id, j().id));
  port(j()); port(autre);
  $('#onglets [data-onglet="commerce"]').click();
  const s = $('#fIle'); s.value = autre.id; s.dispatchEvent(new Event('change', { bubbles: true }));
  $('#fFerry').click();
  const a = hexa.grid.cells[j().quartiers.at(-1).c], z = hexa.grid.cells[autre.quartiers.at(-1).c];
  hexa.rig.focus((a.x + z.x) / 2, (a.z + z.z) / 2, Math.max(60, Math.hypot(a.x - z.x, a.z - z.z) * 1.1));
  const raison = [...document.querySelectorAll('.toast')].map(x => x.textContent).join(' / ');
  return { raison, ligne: M().ferries.includes([j().id, autre.id].sort((x, y) => x - y).join('|')), poses: hexa.ferries.liste.length, texte: $('#contenu').textContent.includes('en service') };
});
ok(ferry.ligne && ferry.poses >= 1 && ferry.texte, 'ferry : ' + JSON.stringify(ferry));
await p.waitForTimeout(2500); await p.screenshot({ path: `${out}/ui-ferry.png` });

// le train : deux gares (la seconde à quelques cases, reliée par une route), la ligne ouverte depuis la fiche, la voie et le train posés
const train = await p.evaluate(async () => {
  const { S } = window.cites, M = () => window.cites.monde, j = () => M().iles[M().joueur], C = M().carte.cases, $ = (s) => document.querySelector(s);
  j().tresor += 60000; const centre = j().quartiers[0].c;
  const g1 = libre(j(), x => !S.peutConstruire(M(), j(), 'gare', x.i)); S.construire(M(), j(), 'gare', g1);
  const loin = C.find(x => x.ile === j().id && x.sol && S.dist(x, C[centre]) >= 4 && !S.peutConstruire(M(), j(), 'gare', x.i) && (S.voieTrain(M(), j(), g1, x.i)?.length || 0) > 3).i;
  for (const c of S.voieTrain(M(), j(), g1, loin).slice(1, -1)) S.poserRoute(M(), j(), c);
  S.construire(M(), j(), 'gare', loin); for (const q of j().quartiers) if (q.type === 'gare') q.etat = 'actif';
  window.cites.moisSuivant();
  $('#palette [data-outil="inspecter"]').click(); taper(g1);
  const offre = $('#fiche [data-f="ouvrirTrain"]'); offre?.click();
  window.cites.moisSuivant();
  const a = hexa.grid.cells[g1], z = hexa.grid.cells[loin]; hexa.rig.focus((a.x + z.x) / 2, (a.z + z.z) / 2, 14);
  return { offre: !!offre, ligne: j().trains.length === 1, voie: hexa.rails.lines.length === 1, train: hexa.vehicles.trains.length === 1, fiche: /Lignes de train/.test($('#fiche').textContent), bonus: (j()._t.V.get(j().quartiers.find(q => q.c === loin)).voisinage.train || [0])[0] > 0 };
});
for (const [k, v] of Object.entries(train)) ok(v, `train : ${k} (${JSON.stringify(train)})`);
await p.waitForTimeout(2500); await p.screenshot({ path: `${out}/ui-train.png` });

// bus et tram : depuis la fiche, une station de tram sur chaque gare (reliées par la route) et un arrêt de bus au centre ; voie fine, rames, bus, circulation
const transports = await p.evaluate(async () => {
  const M = () => window.cites.monde, j = () => M().iles[M().joueur], $ = (s) => document.querySelector(s), r = {};
  j().tresor += 20000; const [g1, g2] = j().quartiers.filter(q => q.type === 'gare').map(q => q.c), centre = j().quartiers[0].c;
  taper(g1); r.fiche = /Transports en commun/.test($('#fiche').textContent) && !!$('#fiche [data-f="poserArret"][data-id="bus"]') && !!$('#fiche [data-f="poserArret"][data-id="tram"]');
  $('#fiche [data-f="poserArret"][data-id="tram"]')?.click(); taper(g2); $('#fiche [data-f="poserArret"][data-id="tram"]')?.click(); taper(centre); $('#fiche [data-f="poserArret"][data-id="bus"]')?.click();
  r.arrets = j().quartiers.filter(q => q.arret).length === 3 && /Retirer/.test($('#fiche').textContent);
  r.reseau = j()._t.tram.length === 1 && j()._t.bus.length === 2;
  r.voieTram = hexa.trams.lines.length === 1 && hexa.grid.cells[g1].tram; r.rames = hexa.vehicles.trains.filter(t => t.k === 0.5).length === 1; r.trains = hexa.vehicles.trains.length === 2;
  r.bus = hexa.vehicles.cars.filter(c => c.ligne).length === 2; r.circulation = hexa.vehicles.charge?.size > 0;
  const a = hexa.grid.cells[g1], z = hexa.grid.cells[g2]; hexa.rig.focus((a.x + z.x) / 2, (a.z + z.z) / 2, 14);
  return r;
});
for (const [k, v] of Object.entries(transports)) ok(v, `bus et tram : ${k} (${JSON.stringify(transports)})`);
await p.waitForTimeout(2500); await p.screenshot({ path: `${out}/ui-tram.png` });

// la gestion des transports : l'onglet liste les lignes ; toucher le tram, la caméra le suit et sa fréquence se règle (deux rames) ; billet, camions, avenue (à l'image) et parking relais, au budget
const gTransports = await p.evaluate(async () => {
  const M = () => window.cites.monde, j = () => M().iles[M().joueur], $ = (s) => document.querySelector(s), r = {}, avant = j().tresor; j().tresor += 20000;
  $('#onglets [data-onglet="transports"]').click(); r.lignes = document.querySelectorAll('#contenu [data-tr-ligne]').length === j()._t.lignes.length && j()._t.lignes.length >= 3;
  const tram = j()._t.lignes.find(l => l.genre === 'tram').cle, rames = () => hexa.vehicles.trains.filter(t => t.cle === tram); $(`[data-tr-ligne="${tram}"]`).click(); hexa.emit('frame', 5);
  const T = hexa.rig.target, q = rames()[0].parts[0].position; r.suivie = Math.hypot(T.x - q.x, T.z - q.z) < 0.5 && /suivie/.test($('.tr-ligne.on').textContent);
  $('[data-tr-freq="renforcee"]').click(); r.renforcee = j().transports.freq[tram] === 'renforcee' && rames().length === 2; r.taille = Math.min(...[...document.querySelectorAll('#contenu button')].map(b => Math.round(b.getBoundingClientRect().height)));
  hexa.renderer.domElement.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 9 })); hexa.renderer.domElement.dispatchEvent(new PointerEvent('pointerup', { pointerId: 9 })); r.libre = !/suivie/.test($('#contenu').textContent);
  $('[data-tr-billet="gratuit"]').click(); $('[data-tr-camions="nuit"]').click(); r.regles = j().transports.billet === 'gratuit' && hexa.vehicles.camions.size > 0;
  $('[data-tr-relais]').click(); r.relais = hexa.relais.group.children[0]?.count === 1; $('[data-tr-avenue]').click(); r.outil = !!$('#palette [data-outil="avenue"].on');
  const simple = () => j().routes.find(c => !M().carte.cases[c].fleuve && !hexa.roads.traces.get(hexa.grid.cells[c])?.tram.length);
  if (simple() == null) { $('#palette [data-outil="route"]').click(); taper(libre(j())); $('#palette [data-outil="avenue"]').click(); } // (toutes les rues portent le tram : une de plus)
  const c = simple(); taper(c); const S = hexa.roads.traces.get(hexa.grid.cells[c]); r.avenue = j().avenues.includes(c) && !!(S.main?.tram || S.rond?.tram);
  window.cites.moisSuivant(); $('#onglets [data-onglet="budget"]').click(); r.budget = j().finances.billets === 0 && j().finances.lignes < 0 && /Billets des transports/.test($('#contenu').textContent);
  $('#palette [data-outil="inspecter"]').click(); $('#onglets [data-onglet="transports"]').click(); $('[data-tr-billet="normal"]').click(); $('[data-tr-camions="partout"]').click(); $(`[data-tr-ligne="${tram}"]`).click(); $('[data-tr-freq="normale"]').click(); j().tresor = avant; $('#contenu').scrollTop = 0; return r;
});
ok(Object.entries(gTransports).every(([k, v]) => (k === 'taille' ? v >= 42 : v === true)), 'gestion des transports : ' + JSON.stringify(gTransports));
await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/ui-transports.png` });

// les panneaux budget et la fiche avec dégâts, pour les yeux
await p.evaluate(() => {
  const { S } = window.cites, M = window.cites.monde, j = M.iles[M.joueur], c = hexa.grid.cells[j.quartiers[0].c];
  hexa.rig.focus(c.x, c.z + 2, 30); document.querySelector('#onglets [data-onglet="budget"]').click();
  S.emprunter(M, j, 15000, 60); const q = j.quartiers.find(x => x.type === 'residentiel'); q.degats = 2; S.calculer(M, j);
  taper(q.c); document.querySelector('#onglets [data-onglet="budget"]').click();
});
await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/ui-budget-fiche.png` });

// une grande crue annoncée arrive : les quartiers du bord sont noyés à l'image (une vague), le journal le dit
const crue = await p.evaluate(() => {
  const m = window.cites.monde, j = m.iles[m.joueur], C = m.carte.cases, c = C.find(x => x.ile === j.id && x.sol && x.bordFleuve && !window.cites.S.quartierEn(m, x.i));
  j.quartiers.push({ type: 'residentiel', c: c.i, niveau: 1, etat: 'actif', specs: [], bon: 0, malus: 0 }); m._occ = null;
  const pill = () => document.querySelector('#pAlertes').textContent;
  m.alertes.push({ type: 'crue', forte: true, mois: m.mois + 2, iles: [j.id] }); window.cites.moisSuivant(); const annonce = pill(); // (moisSuivant met la barre à jour)
  let n = 0; window.cites.moisSuivant(); while (!m.evenements.some(e => e.type === 'inondation') && n++ < 8) { Object.assign(j.quartiers.find(q => q.c === c.i), { etat: 'actif', malus: 0 }); m.alertes = [{ type: 'crue', forte: true, mois: m.mois + 1, iles: [j.id] }]; window.cites.moisSuivant(); }
  const r = { annonce, vague: hexa.catastrophes.actifs.some(a => a.type === 'vague'), journal: m.journal.some(x => /Grande crue/.test(x.texte)) };
  j.quartiers = j.quartiers.filter(q => q.c !== c.i); m._occ = null; return r;
});
ok(/Grande crue/.test(crue.annonce) && crue.vague && crue.journal, 'grande crue : alerte, vague à l’image, journal ' + JSON.stringify(crue));

// la politique : l'onglet 🏛️ (opinion, élections, lois), voter (coût du mois), abroger, le calque « Opinion » ; une élection perdue
// ouvre l'onglet sur le résultat et bloque le vote
const pol = await p.evaluate(() => {
  const M = () => window.cites.monde, j = () => M().iles[M().joueur], $ = (s) => document.querySelector(s), r = {};
  $('#onglets [data-onglet="politique"]').click();
  r.panneau = /Opinion de l'île/.test($('#contenu').textContent) && /Prochaine élection/.test($('#contenu').textContent) && $('#contenu').querySelectorAll('[data-voter]').length >= 16 && !!$('.jaugeOp');
  const b = $('#contenu [data-voter="police_proximite"]'); r.taille = Math.round(b.getBoundingClientRect().height);
  b.click(); r.vote = j().lois.includes('police_proximite') && !!$('#contenu [data-abroger="police_proximite"]');
  window.cites.moisSuivant(); r.cout = j().finances.lois; r.budget = /Lois/.test((($('#onglets [data-onglet="budget"]').click(), $('#contenu').textContent)));
  $('#onglets [data-onglet="politique"]').click(); $('#contenu [data-abroger="police_proximite"]').click(); r.abroge = !j().lois.includes('police_proximite');
  const s = $('#sCalque'); s.value = 'opinion'; s.dispatchEvent(new Event('change')); r.calque = window.cites.calque; s.value = ''; s.dispatchEvent(new Event('change'));
  M().mois = 47; j().opinion = 5; $('#onglets [data-onglet="journal"]').click(); window.cites.moisSuivant();
  r.bloque = j().mandat.bloque && $('#onglets .on')?.dataset.onglet === 'politique' && /Mandat bloqué/.test($('#contenu').textContent) && $('#contenu [data-voter]').disabled;
  return r;
});
ok(pol.panneau && pol.taille >= 40 && pol.vote && pol.cout < 0 && pol.budget && pol.abroge && pol.calque === 'opinion' && pol.bloque, 'politique : ' + JSON.stringify(pol));
await p.waitForTimeout(800); await p.screenshot({ path: `${out}/ui-politique.png` });

// l'épidémie : la pastille ouvre l'onglet Besoins, où l'on prend et lève les mesures ; l'hôpital de campagne et les fêtes de l'année à l'image
const epi = await p.evaluate(() => {
  const M = () => window.cites.monde, j = () => M().iles[M().joueur], $ = (s) => document.querySelector(s), V = hexa.quartiersVie, r = {};
  const type = (t) => V.actifs.some(a => a.type === t && a.it.cell.i === j().quartiers.find(q => q.type === (t === 'epidemie' ? 'hopital' : 'centre') && q.etat === 'actif')?.c);
  const C = M().carte.cases, { S } = window.cites; if (!j().quartiers.some(q => q.type === 'hopital' && q.etat === 'actif')) { const c = C.findIndex((x, i) => x.ile === j().id && x.sol && !x.eau && !S.quartierEn(M(), i) && !hexa.grid.cells[i].building && !hexa.grid.cells[i].road); j().quartiers.push({ type: 'hopital', c, niveau: 1, etat: 'actif', specs: [], bon: 0, malus: 0 }); M()._occ = null; S.calculer(M(), j()); hexa.ville.poser(hexa.grid.cells[c], 'hopital', { etat: 'niveau1' }); }
  M().mois = 58; for (const i of M().iles) i.epidemie = { taux: 0, immun: 0, morts: 0, pic: 0 }; j().epidemie.taux = 0.1; M().epidemie = { nom: 'Grippe', r: 2.1, debut: 58, origine: j().id };
  window.cites.moisSuivant(); $('#onglets [data-onglet="journal"]').click(); $('#pEpidemie').click();
  r.pastille = $('#pEpidemie').textContent; r.onglet = $('#onglets .on')?.dataset.onglet; r.carte = /malades.*lits/.test($('#contenu').textContent); r.tentes = type('epidemie'); r.noel = !!j().evts.noel && type('noel');
  r.taille = Math.round($('#contenu [data-mesure="ports"]').getBoundingClientRect().height); $('#contenu [data-mesure="ports"]').click(); r.ports = j().mesures.ports === true && $('#contenu [data-mesure="ports"]').getAttribute('aria-pressed') === 'true';
  $('#contenu [data-mesure="vaccin"]').click(); window.cites.moisSuivant(); $('#onglets [data-onglet="budget"]').click(); r.vaccin = j().finances.vaccin < 0 && /Vaccination/.test($('#contenu').textContent);
  $('#onglets [data-onglet="besoins"]').click(); $('#contenu [data-mesure="ports"]').click(); r.leve = !j().mesures.ports; $('#contenu').scrollTop = 0; return r;
});
ok(/Grippe · \d+ % de malades/.test(epi.pastille) && epi.onglet === 'besoins' && epi.carte && epi.tentes && epi.noel && epi.taille >= 40 && epi.ports && epi.vaccin && epi.leve, 'épidémie et fêtes : ' + JSON.stringify(epi));
await p.waitForTimeout(800); await p.screenshot({ path: `${out}/ui-epidemie.png` });
await p.evaluate(() => { const m = window.cites.monde; delete m.epidemie; for (const i of m.iles) { delete i.epidemie; i.mesures = {}; } }); // (la suite des contrôles, sans elle)
// les secours : l'alerte devient un bouton d'évacuation (sirène, voitures), l'onglet 🚨 (exercice, entraide), le calque des risques et sa légende ; les secours partent d'eux-mêmes ; le feu de forêt
const sec = await p.evaluate(() => {
  const M = () => window.cites.monde, j = () => M().iles[M().joueur], $ = (s) => document.querySelector(s), { S } = window.cites, C = M().carte.cases, r = {};
  const pose = (type, f) => { const c = C.findIndex((x, i) => x.ile === j().id && x.sol && f(x) && !S.quartierEn(M(), i) && !hexa.grid.cells[i].building && !hexa.grid.cells[i].road); j().quartiers.push({ type, c, niveau: 1, etat: 'actif', specs: [], bon: 0, malus: 0 }); M()._occ = null; return c; };
  pose('securite', () => true); const cote = pose('commerce', x => x.cote); j().tresor = 1e5; S.calculer(M(), j());
  M().alertes = [{ type: 'tempete', mois: M().mois + 1, iles: [j().id] }]; M().iles.find(i => i.ia).sinistre = { mois: M().mois }; M().rel[S.cle(j().id, M().iles.find(i => i.ia).id)] = 50; window.cites.demarrer(M());
  $('#onglets [data-onglet="secours"]').click(); const b = $('#pAlertes .evac'); r.bouton = Math.round(b?.getBoundingClientRect().height); b?.click(); r.evac = S.evacue(M().alertes[0], j()) && hexa.secours.sirenes.length > 0 && /prête/.test($('#contenu').textContent);
  r.tailles = [...$('#contenu').querySelectorAll('button')].every(x => x.getBoundingClientRect().height >= 40); $('#contenu [data-aider]')?.click(); r.aide = M().iles.some(i => i.sinistre?.aide === j().id) && S.relation(M(), j().id, M().iles.find(i => i.ia).id) === 62;
  $('#contenu [data-exercice]').click(); r.exercice = S.entraine(M(), j()) && /entraînées/.test($('#contenu').textContent); $('#contenu [data-risques]').click(); r.calque = window.cites.calque === 'risques' && !$('#legende').hidden; $('#contenu [data-risques]').click(); r.cache = $('#legende').hidden;
  M().catastrophes = 'aucune'; window.cites.moisSuivant(); r.evacue = !!S.quartierEn(M(), cote)?.q.evacue; M().meteo = 'clair';
  const f = M().carte.iles[j().id].cases.filter(c => C[c].foret && !S.quartierEn(M(), c)); M().feux = [{ ile: j().id, cases: [f[0]], brulees: 0, debut: M().mois }]; window.cites.demarrer(M()); r.feu = hexa.secours.enFeu.length === 1 && /Feu de forêt/.test($('#pAlertes').textContent);
  M().feux = []; M().catastrophes = 'frequentes'; window.cites.demarrer(M()); r.eteint = !hexa.secours.enFeu.length; return r;
});
ok(sec.bouton >= 40 && ['evac', 'tailles', 'aide', 'exercice', 'calque', 'cache', 'evacue', 'feu', 'eteint'].every(k => sec[k]), 'secours : ' + JSON.stringify(sec));
await p.waitForTimeout(500); await p.screenshot({ path: `${out}/ui-secours.png` });

// les trois idées : les courbes (relevés, comparaison, lecture au doigt), la candidature aux Jeux et la fête au stade, un maire de quartier facultatif
const ide = await p.evaluate(async () => {
  const M = () => window.cites.monde, j = () => M().iles[M().joueur], $ = (s) => document.querySelector(s), { S } = window.cites, r = {}, haut = (s) => Math.round($(s)?.getBoundingClientRect().height || 0), attendre = () => new Promise(ok => setTimeout(ok, 30));
  document.querySelector('#barre [data-v="0"]')?.click(); const avant = S.sauver(M()), C = M().carte.cases, poser = (type, niveau) => { const c = j().quartiers.flatMap(q => C[q.c].v).find(n => C[n].ile === j().id && C[n].sol && !S.quartierEn(M(), n) && !hexa.grid.cells[n].building && !hexa.grid.cells[n].road), q = { type, c, niveau, etat: 'actif', specs: [], bon: 0, malus: 0 }; j().quartiers.push(q); S.changer(M()); S.calculer(M(), j()); return q; };
  // les courbes
  M().mois = 34; delete M().grand; M().histo = null; for (let t = 1; t <= 33; t++) { M().histo ??= { mois: [], v: M().iles.map(() => [[], [], [], [], []]), marques: M().iles.map(() => []) }; M().histo.mois.push(t); M().iles.forEach((i, k) => [600 + 180 * t + 60 * k * Math.sin(t / 3), 200 - 9 * t + 8 * k, 30 * Math.sin(t / 4) + k, 55 + 12 * Math.sin(t / 7 + k), 4 + t / 3 + k].forEach((x, n) => M().histo.v[k][n].push(Math.round(x)))); }
  M().histo.marques[j().id] = [[9, 'seisme'], [20, 'epidemie'], [21, 'tornade']]; j().tresor = 60000;
  { const c = C.findIndex((x, i) => x.ile === j().id && x.sol && x.cote && !S.quartierEn(M(), i) && !hexa.grid.cells[i].building && !hexa.grid.cells[i].road); j().quartiers.push({ type: 'commerce', c, niveau: 1, etat: 'actif', specs: [], bon: 0, malus: 0 }); S.changer(M()); M().alertes = [{ type: 'tempete', mois: 37, iles: [j().id] }]; } // (une tempête en vue : son bouton ne prend pas la place des Jeux)
  window.cites.moisSuivant(); $('#onglets [data-onglet="courbes"]').click(); await attendre(); r.graphes = document.querySelectorAll('.courbe path').length; r.releve = M().histo.mois.at(-1) === 35 && $('#cDate').textContent;
  const c = $('#cAutre'); c.value = String(M().iles.find(i => i.ia).id); c.dispatchEvent(new Event('change', { bubbles: true })); await attendre(); r.compare = document.querySelectorAll('.courbe path').length; r.lues = document.querySelectorAll('.courbe [data-lue="1"]').length;
  const g = $('.courbe svg').getBoundingClientRect(), x = g.left + g.width * (40 + 272 * (8.2 / 34)) / 320; $('.courbe svg').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: g.top + 20, pointerType: 'touch', isPrimary: true })); r.lu = $('#cDate').textContent + ' ' + $('#cMarques').textContent;
  // les Jeux : la pastille, la candidature, puis la fête au stade
  r.evac = $('#pAlertes .evac')?.textContent; r.pastille = $('#pGrand')?.textContent; $('#pGrand')?.click(); r.onglet = $('#onglets .on')?.dataset.onglet; r.bouton = haut('#gCandidater'); const t0 = j().tresor; $('#gCandidater')?.click(); r.candidat = M().grand?.candidats.includes(j().id) && j().tresor === t0 - 3000;
  const q = poser('divertissement', 2); hexa.ville.poser(hexa.grid.cells[q.c], 'divertissement', { etat: 'niveau2' }); poser('tourisme', 3);
  const G = M().grand; G.hote = j().id; G.phase = 'preparation'; G.fin = 65; M().mois = 64; window.cites.moisSuivant(); r.pret = M().grand?.pret; r.fete = hexa.quartiersVie.actifs.some(a => a.type === 'jeux' && a.it.cell.i === q.c); r.billets = j().finances.grand > 0;
  // le maire : rien tant qu'on ne le demande pas ; nommé, réglé, remercié depuis la fiche
  r.libre = j().quartiers.every(x => !x.maire); taper(q.c); await attendre(); r.replie = !!$('#fiche .maire') && !$('#fiche .maire').open; $('#fiche .maire summary').click(); r.choix = haut('#fiche [data-maire="batisseur"]'); $('#fiche [data-maire="batisseur"]').click(); r.maire = j().quartiers.find(x => x.c === q.c).maire?.cle; $('#fiche [data-enveloppe="1"]').click(); r.max = j().quartiers.find(x => x.c === q.c).maire?.max;
  $('#fiche [data-maire=""]').click(); r.parti = !j().quartiers.some(x => x.maire); window.cites.demarrer(S.charger(avant, M().carte)); document.querySelector('#barre [data-v="0"]')?.click(); return r; // (la suite des contrôles : la partie d'avant)
});
ok(ide.graphes === 10 && ide.compare === 15 && ide.lues === 5 && ide.releve === 'décembre 2032' && /octobre 2030.*Séisme/.test(ide.lu), 'courbes : ' + JSON.stringify(ide));
ok(/Tempête.*Évacuer/.test(ide.evac) && /Jeux · vote dans 6 mois/.test(ide.pastille) && ide.onglet === 'archipel' && ide.bouton >= 42 && ide.candidat && ide.pret && ide.fete && ide.billets, 'grand événement : ' + JSON.stringify(ide));
ok(ide.libre && ide.replie && ide.choix >= 42 && ide.maire === 'batisseur' && ide.max === 1250 && ide.parti, 'maire de quartier : ' + JSON.stringify(ide));

// l'équipe d'adjoints (facultative), les couleurs du réseau et les rues décorées des fêtes
const adj = await p.evaluate(async () => {
  const M = () => window.cites.monde, j = () => M().iles[M().joueur], $ = (s) => document.querySelector(s), { S } = window.cites, r = {}, haut = (s) => Math.round($(s)?.getBoundingClientRect().height || 0), attendre = (t = 30) => new Promise(ok => setTimeout(ok, t));
  document.querySelector('#barre [data-v="0"]')?.click(); const avant = S.sauver(M()); j().tresor = 60000; const q = j().quartiers.find(q => q.type !== 'centre' && q.etat === 'actif' && !S.MERVEILLES[q.type]); q.etat = 'ruine'; S.calculer(M(), j()); window.cites.rafraichir();
  $('#onglets [data-onglet="ville"]').click(); r.personne = !j().adjoints && !$('[data-adjoints-max]'); r.haut = haut('[data-adjoint="travaux"]'); $('[data-adjoint="travaux"]').click(); $('[data-adjoints-max="1"]').click(); r.max = j().adjoints.max; r.plus = haut('[data-adjoints-max="1"]');
  window.cites.moisSuivant(); await attendre(); r.releve = j().quartiers.find(x => x.c === q.c).etat !== 'ruine' && /reconstruire/.test($('#adjoints')?.textContent); $('[data-adjoint="travaux"]').click(); r.parti = !j().adjoints;
  // les couleurs : deux arrêts de bus, le choix, le calque
  $('#onglets [data-onglet="transports"]').click(); r.pastille = haut('[data-tr-livree="bus:violet"]'); $('[data-tr-livree="bus:violet"]')?.click(); $('[data-tr-livree="tram:orange"]')?.click(); r.livree = S.livree(j()); r.vue = hexa.vehicles.livrees.get(j().quartiers[0].c); r.bus = hexa.vehicles.cars.some(c => c.bus && c.g.userData.lots.some(L => L.m.geometry === hexa.vehicles.geos['bus:' + S.LIVREES.violet[1]]?.body));
  $('[data-tr-lignes]')?.click(); r.calque = $('#sCalque').value === 'lignes' && /Bus.*Tram/.test($('#legendeVie').textContent); $('#sCalque').value = ''; $('#sCalque').dispatchEvent(new Event('change', { bubbles: true }));
  // les fêtes : les guirlandes de décembre, rangées en janvier
  const c = hexa.grid.cells[j().quartiers[0].c]; hexa.rig.focus(c.x, c.z, 8); while (M().mois % 12 !== 11) M().mois++; M().mois--; window.cites.moisSuivant(); r.noel = hexa.fetes.genre; hexa.fetes.poser(); r.guirlandes = hexa.fetes.lots['fil-noel']?.count; window.cites.moisSuivant(); r.janvier = hexa.fetes.genre;
  window.cites.demarrer(S.charger(avant, M().carte)); document.querySelector('#barre [data-v="0"]')?.click(); return r;
});
ok(adj.personne && adj.haut >= 42 && adj.plus >= 42 && adj.max === 2500 && adj.releve && adj.parti, 'adjoints : ' + JSON.stringify(adj));
ok(adj.pastille >= 42 && adj.livree.bus === 'violet' && adj.livree.tram === 'orange' && adj.vue?.bus === 0x7d54b8 && adj.bus && adj.calque, 'couleurs du réseau : ' + JSON.stringify(adj));
ok(adj.noel === 'noel' && adj.guirlandes > 3 && adj.janvier === '', 'rues décorées : ' + JSON.stringify(adj));

// le menu Graphismes : un préréglage s'applique tout de suite (ce qui le peut) et s'enregistre ; une option à part donne « Personnalisé »
const graph = await p.evaluate(() => {
  const $ = (s) => document.querySelector(s), r = {}, G = () => JSON.parse(localStorage.getItem('web_cites:graphismes'));
  $('#fiche [data-f="fermer"]')?.click(); $('#bMenu').click(); $('#mGraphismes').click();
  r.menu = $('#graphismes').classList.contains('on') && document.querySelectorAll('#gPresets [data-preset]').length === 5 && document.querySelectorAll('#gOptions .opt').length >= 12 && !!$('#gBanc');
  $('#gPresets [data-preset="ultra"]').click();
  r.preset = G().preset === 'ultra' && hexa.q.dpr === 2 && hexa.q.msaa === 4 && hexa.q.textures === 1024 && !$('#gRecharger').hidden; // (les textures : au prochain chargement)
  $('#gOptions [data-k="bloom"][data-v="false"]').click(); $('#gOptions [data-k="fpsMax"][data-v="30"]').click();
  r.perso = G().reglages.bloom === false && G().reglages.fpsMax === 30 && !hexa.q.bloom && hexa.q.fpsMax === 30 && /Personnalisé/.test($('#gPresets .on').textContent);
  $('#gCompteur').click(); r.compteur = G().compteur === true && !$('#pFps').hidden;
  $('#gPresets [data-preset="haute"]').click(); r.retour = G().preset === 'haute' && G().reglages.fpsMax === 30 && hexa.q.bloom && hexa.q.dpr === 1.5 && $('#gRecharger').hidden;
  $('#gOptions [data-k="auto"][data-v="false"]').click(); r.nette = G().reglages.auto === false && hexa.q.auto === false; $('#gOptions [data-k="auto"][data-v="true"]').click();
  const pre = document.querySelectorAll('pre').length; $('#gMesures').click(); r.mesures = document.querySelectorAll('pre').length === pre + 1; $('#gMesures').click(); r.mesuresFermees = document.querySelectorAll('pre').length === pre;
  $('#gOptions [data-k="fpsMax"][data-v="0"]').click(); r.libre = !('fpsMax' in G().reglages) && hexa.q.fpsMax === 0;
  return r;
});
for (const [k, v] of Object.entries(graph)) ok(v, `graphismes : ${k} (${JSON.stringify(graph)})`);
await p.waitForTimeout(800); await p.screenshot({ path: `${out}/ui-graphismes.png` });
await p.evaluate(() => { document.querySelector('#gFermer').click(); document.querySelector('#mReprendre').click(); });

// trois emplacements : sauver, supprimer ; couper le conseiller ; recharger la page, charger
const avant = await p.evaluate(() => {
  const $ = (s) => document.querySelector(s), m = window.cites.monde;
  if (window.cites.S.saison(m.mois % 12) === 'ete') m.mois += 3; // (hors de l'été, la saison par défaut du moteur : sinon le chargement ne prouverait rien)
  $('#fiche [data-f="fermer"]')?.click(); $('#bMenu').click();
  const info = $('#mInfo').textContent;
  $('[data-sauver="web_cites:emplacement2"]').click(); $('[data-sauver="web_cites:emplacement3"]').click(); $('#mSauvegardes [data-supprimer="web_cites:emplacement3"]').click();
  $('#mReprendre').click();
  $('#conseil [data-c="couper"]')?.click();
  return { mois: m.mois, quartiers: m.iles[m.joueur].quartiers.length, info, e2: !!localStorage.getItem('web_cites:emplacement2'), e3: !!localStorage.getItem('web_cites:emplacement3'), conseil: document.querySelector('#conseil').classList.contains('on') || localStorage.getItem('web_cites:conseiller') !== 'non' };
});
ok(/12345/.test(avant.info) && /Difficile/.test(avant.info) && /catastrophes fréquentes/.test(avant.info), 'menu : graine, difficulté et catastrophes ' + avant.info);
ok(avant.e2 && !avant.e3, 'emplacements : sauver et supprimer');
ok(!avant.conseil, 'conseiller coupé');
await p.evaluate(() => window.cites.moisSuivant()); // (la sauvegarde automatique, elle, aura un mois de plus)
await p.reload(); await p.waitForSelector('#aSauvegardes [data-charger="web_cites:emplacement2"]:not([disabled])', { state: 'attached', timeout: 120000 });
const liste = await p.evaluate(() => document.querySelector('#aSauvegardes').textContent);
ok(/Emplacement 2.*Bordeaux.*Difficile/s.test(liste) && /Emplacement 1\s*vide/.test(liste), 'accueil : liste des emplacements ' + liste);
await p.evaluate(() => { document.querySelector('#aSauvegardes').closest('details').open = true; });
await p.screenshot({ path: `${out}/ui-accueil-sauvegardes.png` });
await p.evaluate(() => document.querySelector('[data-charger="web_cites:emplacement2"]').click()); await p.waitForTimeout(1500);
const apres = await p.evaluate(async () => { const m = window.cites.monde, { SAISON } = await import('/graphismes/engine/shared.js'); return { saison: SAISON.v === window.cites.S.SAISONS.indexOf(window.cites.S.saison(m.mois % 12)) && SAISON.v !== 2, mois: m.mois, quartiers: m.iles[m.joueur].quartiers.length, graine: m.graine, diff: m.difficulte, conseil: document.querySelector('#conseil').classList.contains('on'), case: document.querySelector('#mConseiller').checked }; });
ok(apres.saison, `chargement : la saison du moteur est celle de la partie (mois ${apres.mois})`);
ok(apres.mois === avant.mois && apres.quartiers === avant.quartiers && apres.graine === 12345 && apres.diff === 'difficile', `chargement de l’emplacement 2 : ${JSON.stringify(apres)} (attendu ${JSON.stringify(avant)})`);
ok(!apres.conseil && !apres.case, 'conseiller toujours coupé après rechargement');
await p.context().close();

console.log(errs.length ? 'ÉCHEC ui' : 'OK  ui', JSON.stringify({ debut, annul, gestion, ferry, graph, apres, spect, militaire, ia }), '\n' + errs.slice(0, 8).join('\n'));
await b.close(); srv.close();
process.exit(errs.length ? 1 : 0);
