// Vérifie la gestion (js/gestion.js) sur la vraie carte : budget des services, emprunts, météo et événements, difficulté, graine, sauvegarde.
//   node tests/gestion.test.mjs
import assert from 'assert/strict';
import { carteArchipel, ILES } from '../graphismes/archipel/carte.js';
import * as S from '../js/simulation.js';
const grid = carteArchipel(), fl = new Set(grid.chains.flat());
const carte = S.carteDepuisGrille(grid, ILES, c => fl.has(c.i)), C = carte.cases;
const monde = (graine = 7, options) => S.creerMonde(carte, 0, graine, options);
const libres = (m, c) => C[c].v.filter(n => C[n].ile === 0 && C[n].sol && !S.quartierEn(m, n));
const poser = (m, ile, type, c) => { assert.equal(S.construire(m, ile, type, c), '', type); const q = ile.quartiers.at(-1); q.etat = 'actif'; return q; };

// 1. budget santé : entretien et santé reçue en baisse (et en hausse, avec rendement décroissant)
{
  const m = monde(), j = m.iles[0]; j.tresor = 1e6;
  const a = libres(m, j.quartiers[0].c)[0], res = poser(m, j, 'residentiel', a), hop = poser(m, j, 'hopital', libres(m, a)[0]);
  const mesure = () => { const t = S.calculer(m, j); return { sante: res.recu.sante, entretien: t.entretien, hop: t.V.get(hop).entretien }; };
  const base = mesure();
  assert.equal(S.fixerBudget(j, 'sante', 0.5), ''); const bas = mesure();
  assert.ok(bas.entretien < base.entretien && Math.abs(bas.hop - base.hop * 0.5) < 1e-9, 'entretien de l’hôpital divisé par deux');
  assert.ok(Math.abs(bas.sante - base.sante * 0.5) < 1e-9, 'santé reçue divisée par deux');
  S.fixerBudget(j, 'sante', 9); assert.equal(j.budget.sante, 1.5, 'budget borné à 1,5'); const haut = mesure();
  assert.ok(Math.abs(haut.hop - base.hop * 1.5) < 1e-9 && Math.abs(haut.sante - base.sante * 1.25) < 1e-9, 'au-dessus de 1 : rendement décroissant');
  assert.notEqual(S.fixerBudget(j, 'police', 1), '', 'service inconnu');
  S.fixerBudget(j, 'sante', 1); j.routes.push(libres(m, a)[0]); m._occ = null; const tr = S.calculer(m, j).transport;
  S.fixerBudget(j, 'transports', 0.5); assert.ok(S.calculer(m, j).transport < tr, 'les routes suivent le budget des transports');
}
// 2. emprunts : trésor crédité, mensualités prélevées, remboursement anticipé, refus, faillite comptant la dette
{
  const m = monde(), j = m.iles[0];
  assert.match(S.offreEmprunt(m, j, 100000, 24).raison, /5 000 à 50 000/);
  assert.match(S.offreEmprunt(m, j, 10000, 6).raison, /12 à 120/);
  const o = S.offreEmprunt(m, j, 10000, 24);
  assert.equal(o.raison, ''); assert.ok(o.taux >= 3 && o.taux <= 12 && o.mensualite > 10000 / 24, `taux ${o.taux} %, ${o.mensualite} €/mois`);
  assert.match(S.offreEmprunt(m, j, 50000, 24).raison, /Plafond/, 'plafond au départ');
  const avant = j.tresor; assert.equal(S.emprunter(m, j, 10000, 24), ''); assert.equal(j.tresor, avant + 10000);
  S.avancer(m); assert.equal(j.finances.emprunts, -o.mensualite, 'mensualité prélevée'); assert.equal(j.prets[0].mois, 23);
  assert.ok(j.prets[0].reste < 10000 && S.detteDe(j) === Math.round(j.prets[0].reste));
  const p = j.prets[0], cout = S.coutRemboursement(p), t0 = j.tresor;
  assert.ok(cout > p.reste, 'pénalité'); assert.equal(S.rembourser(m, j, p.id), ''); assert.equal(j.tresor, t0 - cout); assert.equal(j.prets.length, 0);
  S.avancer(m); assert.equal(j.finances.emprunts, 0);
  j.tresor = -5000; j.prets.push({ id: 1, montant: 40000, reste: 40000, taux: 5, mensualite: 800, mois: 60, debut: 0 }); S.avancer(m);
  assert.ok(m.faillite, 'faillite : trésor dans le rouge et dette trop lourde');
}
// 3. événements : tempête, crue (annoncées, puis subies), canicule, grève ; réparation
{
  const m = monde(), j = m.iles[0];
  const qc = { type: 'port', c: C.find(c => c.ile === 0 && c.cote && c.sol && !S.quartierEn(m, c.i)).i, niveau: 1, etat: 'actif', specs: [], bon: 0, malus: 0 };
  const fleuve = C.find(c => c.ile === 0 && c.bordFleuve && !c.cote && c.sol && !S.quartierEn(m, c.i));
  j.quartiers.push(qc); if (fleuve) j.quartiers.push({ type: 'industrie', c: fleuve.i, niveau: 1, etat: 'actif', specs: [], bon: 0, malus: 0 });
  m._occ = null; S.calculer(m, j);
  m.alertes.push({ type: 'tempete', mois: m.mois + 1, iles: [0] });
  S.avancer(m);
  assert.equal(m.meteo, 'tempete');
  assert.ok(m.evenements.some(e => e.type === 'tempete' && e.ile === 0 && e.c === qc.c), 'le port est touché par la tempête');
  assert.ok(qc.degats > 0 || qc.etat === 'ruine');
  if (qc.degats > 0) { const t = S.calculer(m, j); assert.equal(t.V.get(qc).transport, 1500, 'port endommagé : capacité réduite de moitié'); const tr = j.tresor; assert.equal(S.reparer(m, j, qc.c), ''); assert.ok(!qc.degats && j.tresor === tr - S.coutReparation(qc)); }
  if (fleuve) {
    let n = 0; while (!m.evenements.some(e => e.type === 'crue' && e.ile === 0) && n++ < 10) { const fq = j.quartiers.find(q => q.c === fleuve.i); Object.assign(fq, { etat: 'actif', malus: 0 }); m.alertes.push({ type: 'crue', mois: m.mois + 1, iles: [0] }); S.avancer(m); } // (non desservi : on le remet en service)
    assert.ok(m.evenements.some(e => e.type === 'crue' && e.ile === 0), 'crue au bord du fleuve');
  }
  // alertes : sur dix ans, des tempêtes et des crues annoncées dans le journal 1 à 2 mois avant
  const mg = monde(3, { difficulte: 'difficile' }); let annonces = 0, frappes = 0, canicule = 0, greve = 0;
  for (let k = 0; k < 120; k++) {
    if (k === 60) mg.iles[0].bonheur = 5;
    S.avancer(mg); mg.iles[0].bonheur = Math.min(mg.iles[0].bonheur, 20);
    for (const a of mg.alertes) if (a.mois - mg.mois >= 1 && a.mois - mg.mois <= 2) annonces++;
    if (mg.evenements.some(e => e.type === 'tempete' || e.type === 'crue')) frappes++;
    if (mg.meteo === 'canicule') { canicule++; assert.ok(mg.iles.every(i => i.evts.canicule), 'canicule sur tout l’archipel'); assert.ok([6, 7, 8].includes(mg.mois % 12 + 1), 'en été'); }
    if (mg.evenements.some(e => e.type === 'greve' && e.ile === 0)) greve++;
  }
  assert.ok(annonces > 0 && frappes > 0, `tempêtes et crues annoncées (${annonces}) puis subies (${frappes})`);
  assert.ok(mg.journal.some(x => /Alerte|annoncée/.test(x.texte)), 'annonce au journal');
  assert.ok(canicule > 0, 'une canicule en dix ans'); assert.ok(greve > 0, 'grève quand les habitants sont malheureux');
  // canicule : la consommation d'électricité grimpe
  const mc = monde(), jc = mc.iles[0], e0 = S.calculer(mc, jc).conso.elec; jc.evts.canicule = 1; assert.ok(S.calculer(mc, jc).conso.elec > e0, 'canicule : plus d’électricité');
}
// 4. difficulté : trésor de départ, fréquence des événements ; graine : même partie
{
  assert.ok(monde(1, { difficulte: 'facile' }).iles[0].tresor > monde(1).iles[0].tresor && monde(1).iles[0].tresor > monde(1, { difficulte: 'difficile' }).iles[0].tresor);
  assert.equal(monde(1, { difficulte: 'nimporte' }).difficulte, 'normal');
  const compte = (d) => { const m = monde(5, { difficulte: d }); let n = 0; for (let k = 0; k < 72; k++) { S.avancer(m); n += m.evenements.length; } return n; };
  const f = compte('facile'), d = compte('difficile'); assert.ok(d > f, `plus d’événements en difficile (${d}) qu’en facile (${f})`);
  const a = monde(11), b = monde(11), c = monde(12);
  for (let k = 0; k < 36; k++) { S.avancer(a); S.avancer(b); S.avancer(c); }
  assert.equal(S.sauver(a), S.sauver(b), 'même graine, même partie'); assert.notEqual(S.sauver(a), S.sauver(c), 'autre graine, autre partie');
}
// 5. sauvegarde : relue à l'identique ; ancienne sauvegarde sans les champs de gestion
{
  const m = monde(4, { difficulte: 'difficile' }), j = m.iles[0];
  S.emprunter(m, j, 8000, 36); S.fixerBudget(j, 'education', 0.7); for (let k = 0; k < 30; k++) S.avancer(m);
  const m2 = S.charger(S.sauver(m), carte); assert.equal(S.sauver(m2), S.sauver(m), 'sauvegarde relue à l’identique');
  assert.equal(m2.difficulte, 'difficile'); assert.equal(m2.iles[0].budget.education, 0.7);
  S.avancer(m); S.avancer(m2); assert.equal(S.sauver(m2), S.sauver(m), 'même suite après relecture');
  const vieux = JSON.parse(S.sauver(m)); for (const k of ['difficulte', 'meteo', 'alertes', 'evenements']) delete vieux[k];
  for (const i of vieux.iles) { delete i.budget; delete i.prets; delete i.evts; for (const q of i.quartiers) delete q.degats; }
  const m3 = S.charger(JSON.stringify(vieux), carte);
  assert.equal(m3.difficulte, 'normal'); assert.deepEqual(m3.iles[0].prets, []); assert.equal(m3.iles[0].budget.sante, 1); assert.deepEqual(m3.alertes, []);
  for (let k = 0; k < 12; k++) S.avancer(m3);
  assert.ok(m3.iles.every(i => Number.isFinite(i.tresor) && Number.isFinite(i.pop)), 'ancienne sauvegarde jouable');
  assert.equal(S.sauver(S.charger(S.sauver(m3), carte)), S.sauver(m3));
}
// 6. la saison et la météo sur l'économie : éoliennes (vent), solaire (soleil), tourisme (été, hiver), chauffage (hiver, gel)
{
  const m = monde(), j = m.iles[0]; j.tresor = 1e6;
  const mois = (k, meteo, force = 0.5) => { m.mois = k; m.meteo = meteo; m.vent = { angle: Math.PI / 2, force }; return S.calculer(m, j); }; // (k % 12 : 0 janvier)
  const a = libres(m, j.quartiers[0].c), eol = poser(m, j, 'energie', a[0]), sol = poser(m, j, 'energie', a[1]), res = poser(m, j, 'residentiel', a[2]);
  eol.niveau = sol.niveau = 2; eol.specs = ['eolien']; sol.specs = ['solaire'];
  const elec = (q) => j._t.V.get(q).prod.elec, base = 40; // (la base : 20 ⚡ par niveau, que la météo ne touche pas)
  mois(3, 'clair', 1); const fort = elec(eol); mois(3, 'clair', 0.3); const calme = elec(eol);
  assert.ok(fort > calme && fort - base > 30 * 1.15 && calme - base < 30 * 0.9, `éoliennes : vent fort ${fort} ⚡, calme ${calme} ⚡`);
  mois(6, 'clair'); const ete = elec(sol); mois(0, 'neige'); const hiver = elec(sol); mois(0, 'clair'); const hiverClair = elec(sol);
  assert.ok(ete - base > 18 * 1.2 && hiver - base <= 18 * 0.7 + 1e-9 && hiverClair > hiver, `solaire : été ${ete} ⚡, hiver clair ${hiverClair}, hiver neige ${hiver}`);
  const conso = (k, meteo) => (mois(k, meteo), j._t.V.get(res).conso.elec);
  const cEte = conso(6, 'clair'), cHiver = conso(0, 'clair'), cGel = conso(0, 'gel'), cNeige = conso(1, 'neige');
  assert.ok(cHiver > cEte && cGel > cHiver && cNeige === cGel && Math.abs(cGel / cEte - 1.25) < 1e-9, `chauffage : été ${cEte}, hiver ${cHiver}, gel ${cGel}`);
  assert.equal(S.calculer(m, j).V.get(j.quartiers[0]).conso.elec, 6, 'le centre-ville ne se chauffe pas (pas un quartier d’habitat)');
  assert.match(S.effetsMeteo({ mois: 0, meteo: 'gel', vent: { force: 0.5 } }).textes.join(' / '), /Hiver, gel : chauffage \+25 % d’électricité/);
  assert.match(S.effetsMeteo({ mois: 6, meteo: 'clair', vent: { force: 0.9 } }).textes.join(' / '), /Vent fort \(90 %\) : éoliennes \+19 %.*Été : touristes \+30 %/);
  assert.deepEqual(S.effetsMeteo({ mois: 9, meteo: 'clair', vent: { force: 0.58 } }).textes, [], 'automne clair, vent moyen : rien à signaler');
  assert.deepEqual([11, 2, 5, 8].map(k => S.SAISONS.indexOf(S.saison(k))), [0, 1, 2, 3], 'décembre hiver (0), mars printemps (1), juin été (2), septembre automne (3) : la numérotation du moteur');
  // la plage l'été : l'attrait d'une station balnéaire ; et les touristes de tout l'archipel
  const cote = C.find(c => c.ile === 0 && c.cote && c.sol && !S.quartierEn(m, c.i));
  for (const c of S.voieTrain(m, j, j.quartiers[0].c, cote.i).slice(1, -1)) S.poserRoute(m, j, c); // (la route jusqu'à la plage : desservie)
  const st = poser(m, j, 'tourisme', cote.i), attrait = (k) => { mois(k, 'clair'); return j._t.attrait; };
  assert.ok(S.desservis(m, j).has(st.c) && attrait(6) > attrait(0) * 1.4, `station balnéaire : attrait ${attrait(6)} l’été, ${attrait(0)} l’hiver`);
  const touristes = (k) => { const x = S.charger(S.sauver(m), carte); x.mois = k - 1; S.avancer(x); return x.iles.reduce((s, i) => s + i.touristes, 0); }; // (avancer : le mois k commence)
  const tEte = touristes(6), tHiver = touristes(0); assert.ok(tEte > tHiver * 1.4, `touristes : été ${tEte}, hiver ${tHiver}`);
  // une vieille sauvegarde sans vent ni météo : effets neutres pour le vent
  const v = JSON.parse(S.sauver(m)); delete v.vent; delete v.meteo; const mv = S.charger(JSON.stringify(v), carte); assert.equal(mv.iles[0]._meteo.eolien, 0.95);
}
console.log('OK  gestion');
