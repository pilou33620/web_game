// Vérifie l'environnement (js/environnement.js) sur la vraie carte : eaux usées et épuration, sols pollués et dépollution, accumulation,
// vent, lumière et observatoire, CO₂ et relations, sauvegarde.   node tests/environnement.test.mjs
import assert from 'assert/strict';
import { carteArchipel, ILES } from '../graphismes/archipel/carte.js';
import * as S from '../js/simulation.js';
import * as E from '../js/environnement.js';
const grid = carteArchipel(), fl = new Set(grid.chains.flat());
const carte = S.carteDepuisGrille(grid, ILES, c => fl.has(c.i)), C = carte.cases;
const monde = (graine = 5) => { const m = S.creerMonde(carte, 0, graine); m.iles[0].tresor = 1e6; return m; };
const libres = (m, c) => C[c].v.filter(n => C[n].ile === 0 && C[n].sol && !S.quartierEn(m, n));
/** Pose un quartier en service (niveau, spécialités) ; '' attendu. */
const poser = (m, type, c, niveau = 1, specs = []) => {
  const j = m.iles[0]; assert.equal(S.construire(m, j, type, c), '', `${type} en ${c}`);
  const q = j.quartiers.find(x => x.c === c); Object.assign(q, { etat: 'actif', niveau, specs }); S.calculer(m, j); return q;
};
/** Relie la case c à la ville par des routes (plus court chemin sur l'île). */
const relier = (m, c) => {
  const j = m.iles[0], avant = new Map(), file = [];
  for (const q of j.quartiers) { avant.set(q.c, null); file.push(q.c); }
  for (let k = 0; k < file.length && !avant.has(c); k++) for (const n of C[file[k]].v) if (!avant.has(n) && C[n].ile === 0 && (C[n].sol || C[n].fleuve) && !S.quartierEn(m, n)) { avant.set(n, file[k]); file.push(n); }
  for (let x = avant.get(c); x != null && !S.quartierEn(m, x); x = avant.get(x)) assert.equal(S.poserRoute(m, j, x), '');
};
/** n mois d'environnement seul (sans l'IA ni le reste du mois), la population du joueur tenue à pop. */
const mois = (m, n, pop) => { for (let k = 0; k < n; k++) { for (const i of m.iles) S.calculer(m, i); E.moisEnvironnement(m, () => 0.5); if (pop) m.iles[0].pop = pop; } for (const i of m.iles) S.calculer(m, i); };

// 1. Les égouts sans épuration salissent la mer devant la plage ; l'épuration la nettoie
{
  const m = monde(), j = m.iles[0], centre = C[j.quartiers[0].c];
  const plages = carte.iles[0].cases.filter(c => C[c].cote && C[c].sol).sort((a, b) => S.dist(C[a], centre) - S.dist(C[b], centre));
  const p = plages.find(c => libres(m, c).length >= 1); relier(m, p);
  const plage = poser(m, 'tourisme', p), r = libres(m, p).find(c => C[c].cote) ?? libres(m, p)[0]; poser(m, 'residentiel', r, 3);
  const attrait = () => j._t.attrait * 1;
  mois(m, 1, 30000); const propre = attrait();
  mois(m, 24, 30000); const sale = attrait(), merSale = E.eauProche(m, p);
  assert.ok(j.egouts > 10, `égouts non traités (${j.egouts})`);
  assert.ok(merSale > 1, `mer polluée devant la plage (${merSale})`);
  assert.ok(sale < propre * 0.9, `la plage attire moins (${propre.toFixed(1)} → ${sale.toFixed(1)})`);
  const voisinMer = C[p].v.find(n => C[n].mer); assert.ok(m.env.eau[voisinMer] > 0.5, 'les cases de mer côtières sont polluées');
  const e = libres(m, r)[0] ?? libres(m, j.quartiers[0].c)[0]; poser(m, 'epuration', e, 3);
  mois(m, 72, 30000);
  assert.equal(j.egouts, 0, 'tout est traité'); assert.equal(j.traite, 1);
  assert.ok(E.eauProche(m, p) < merSale * 0.3, `la mer se nettoie (${merSale.toFixed(2)} → ${E.eauProche(m, p).toFixed(2)})`);
  assert.ok(attrait() > sale * 1.1, 'la plage attire de nouveau');
  assert.ok(plage.recu !== undefined);
  // la sauvegarde garde l'environnement
  const m2 = S.charger(S.sauver(m), carte); assert.equal(S.sauver(m2), S.sauver(m), 'sauvegarde relue à l’identique');
  S.avancer(m); S.avancer(m2); assert.equal(S.sauver(m2), S.sauver(m), 'même suite après relecture');
  const pc = S.pollutionCases(m); assert.ok(pc.length && pc.every(x => Number.isInteger(x.i) && [x.air, x.eau, x.sol].every(v => v >= 0 && v <= 1)), 'pollutionCases normalisé');
}

// 2. Démolir un pôle chimique laisse un sol pollué : pas de logements dessus avant la dépollution
{
  const m = monde(), j = m.iles[0], x = libres(m, j.quartiers[0].c)[0];
  poser(m, 'industrie', x, 2, ['chimie']);
  assert.equal(S.demolir(m, j, x), '');
  const sol = m.env.sol[x]; assert.ok(sol > 0.5, `sol pollué (${sol})`);
  assert.match(S.peutConstruire(m, j, 'residentiel', x), /Sol pollué/);
  assert.match(S.peutConstruire(m, j, 'hopital', x), /Sol pollué/);
  assert.equal(S.peutConstruire(m, j, 'commerce', x), '', 'un commerce peut s’y poser');
  mois(m, 12); assert.ok(m.env.sol[x] < sol && m.env.sol[x] > sol * 0.8, 'le sol se dépollue très lentement');
  const { cout, mois: duree } = S.coutDepollution(m, j, x); assert.ok(cout > 1500 && duree > 2, 'coût et durée');
  const t0 = j.tresor; assert.equal(S.depolluer(m, j, x), ''); assert.equal(j.tresor, t0 - cout);
  assert.match(S.peutConstruire(m, j, 'commerce', x), /Dépollution en cours/);
  mois(m, duree);
  assert.equal(m.env.sol[x], undefined); assert.equal(S.peutConstruire(m, j, 'residentiel', x), '', 'constructible après dépollution');
}

// 3. L'air s'accumule : il monte vite, redescend lentement
{
  const m = monde(), j = m.iles[0], u = libres(m, j.quartiers[0].c)[0]; poser(m, 'industrie', u, 3, ['chimie']);
  const h = libres(m, u)[0]; poser(m, 'residentiel', h);
  mois(m, 1); const un = m.env.air[h], inst = j._air.get(h);
  assert.ok(un > 0 && un < inst * 0.4, `un mois : ${un} sur ${inst.toFixed(2)}`);
  mois(m, 15); const haut = m.env.air[h]; assert.ok(haut > inst * 0.85, `le stock rattrape la pollution (${haut})`);
  S.demolir(m, j, u); mois(m, 1); const apres = m.env.air[h];
  assert.ok(apres < haut && apres > haut * 0.9, `il redescend lentement (${haut} → ${apres})`);
  mois(m, 11); assert.ok(m.env.air[h] > haut * 0.4 && m.env.air[h] < apres, 'encore là un an après');
}

// 4. Le vent pousse les fumées
{
  const m = monde(), j = m.iles[0], s = j.quartiers[0].c, C0 = C[s];
  const vers = (c, sens) => C[c].v.find(n => Math.abs(C[n].z - C[c].z) < 0.1 && Math.sign(C[n].x - C[c].x) === sens);
  const est = vers(vers(s, 1), 1), ouest = vers(vers(s, -1), -1);
  assert.ok(C[est].ile === 0 && C[ouest].ile === 0, 'cases de l’île');
  const champ = (angle) => { m.vent = { angle, force: 1 }; return E.champAir(m, j, [[s, 3, 2]]); };
  const versEst = champ(Math.PI / 2), versOuest = champ(3 * Math.PI / 2);
  assert.ok((versEst.get(est) || 0) > (versEst.get(ouest) || 0) + 0.5, 'vent d’ouest : l’est reçoit plus');
  assert.ok((versOuest.get(ouest) || 0) > (versOuest.get(est) || 0) + 0.5, 'vent d’est : l’ouest reçoit plus');
  assert.ok(C0.x < C[est].x, 'convention : π/2 = vers +x');
  const angles = new Set(); for (let k = 0; k < 36; k++) { S.avancer(m); angles.add(Math.round(m.vent.angle * 2)); assert.ok(m.vent.force > 0 && m.vent.force <= 1); }
  assert.ok(angles.size > 2, 'le vent tourne parfois');
}

// 5. La lumière gêne l'observatoire
{
  const m = monde(), j = m.iles[0], a = libres(m, j.quartiers[0].c).sort((x, y) => libres(m, y).length - libres(m, x).length)[0];
  poser(m, 'campus', a, 2, ['observatoire']); const sombre = j._t.recherche;
  poser(m, 'divertissement', libres(m, a)[0], 1);
  assert.ok(j.quartiers.find(q => q.c === a).recu.lumiere >= 2, 'la lumière arrive');
  assert.ok(j._t.recherche < sombre * 0.95, `moins de recherche (${sombre.toFixed(2)} → ${j._t.recherche.toFixed(2)})`);
}

// 6. Le CO₂ dégrade les relations
{
  const essai = (sale) => {
    const m = monde(9), j = m.iles[0]; let c = j.quartiers[0].c;
    if (sale) for (let k = 0; k < 5; k++) { const n = libres(m, c)[0] ?? libres(m, j.quartiers[0].c)[0]; poser(m, 'energie', n, 2, ['thermique']); c = n; }
    for (const k of Object.keys(m.rel)) m.rel[k] = 0;
    for (let k = 0; k < 12; k++) S.avancer(m);
    return { m, rel: m.iles.slice(1).reduce((s, i) => s + S.relation(m, 0, i.id), 0) / (m.iles.length - 1) };
  };
  const sale = essai(true), propre = essai(false);
  assert.ok(sale.m.iles[0].co2 > 40 && sale.m.iles[0].malVue, `île mal vue (${sale.m.iles[0].co2} kt/mois)`);
  assert.ok(sale.m.iles[0].co2Cumul > 400, 'le cumul');
  assert.ok(sale.rel < propre.rel - 3, `relations dégradées (${propre.rel.toFixed(1)} → ${sale.rel.toFixed(1)})`);
  assert.ok(sale.m.journal.some(x => /CO₂/.test(x.texte)), 'une entrée au journal');
}
// L'hôpital à portée des logements soigne aussi les maux de la pollution : moins de malades à côté d'une industrie
{
  const malades = (avecHopital) => {
    const m = monde(9), j = m.iles[0], r = libres(m, j.quartiers[0].c)[0]; poser(m, 'residentiel', r, 3);
    poser(m, 'industrie', libres(m, r)[0], 3);
    if (avecHopital) { const h = libres(m, j.quartiers[0].c).find(c => S.dist(C[c], C[r]) >= 2) ?? libres(m, r)[0]; poser(m, 'hopital', h); assert.ok(j.quartiers.find(q => q.c === r)._eq.hopital, 'hôpital à portée'); }
    mois(m, 24, 20000); return j.malades;
  };
  const sans = malades(false), avec = malades(true);
  assert.ok(sans > 0 && avec < sans * 0.7, `l'hôpital réduit les malades (${sans} → ${avec})`);
}
console.log('OK  environnement');
