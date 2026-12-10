// Vérifie la simulation sur la vraie carte de l'archipel (sans rendu) : les îles IA bâtissent et grandissent, le joueur peut jouer,
// les nombres restent finis, la sauvegarde se relit à l'identique.   node tests/simulation.test.mjs [mois]
import assert from 'assert/strict';
import { carteArchipel, ILES } from '../graphismes/archipel/carte.js';
import * as S from '../js/simulation.js';
import * as E from '../js/environnement.js';
const MOIS = Number(process.argv[2] || 120);
const grid = carteArchipel(), fl = new Set(grid.chains.flat());
const carte = S.carteDepuisGrille(grid, ILES, c => fl.has(c.i));
assert.equal(carte.iles.length, 12);
const m = S.creerMonde(carte, 0, 42), j = m.iles[0], C = carte.cases;
// le joueur : une zone énergétique et un château d'eau collés au centre, puis des logements ; il les relie par une route
const autour = (c) => C[c].v.filter(n => C[n].ile === 0 && C[n].sol && !S.quartierEn(m, n));
for (const type of ['energie', 'aqueduc', 'dechets', 'residentiel', 'residentiel', 'commerce', 'energie']) {
  const c = autour(j.quartiers.at(-1).c)[0] ?? autour(j.quartiers[0].c)[0];
  assert.equal(S.construire(m, j, type, c), '', type);
}
assert.notEqual(S.construire(m, j, 'port', j.quartiers[0].c), '', 'case occupée refusée');
assert.match(S.construire(m, j, 'residentiel', C.find(c => c.ile === 1 && c.sol).i), /Hors/);
for (let k = 0; k < MOIS; k++) {
  S.avancer(m);
  if (k % 6 === 0) { const e = j.quartiers.find(q => q.type === 'energie'); S.ameliorer(m, j, e.c); for (const x of S.choixSpecialites(m, j, e.c)) if (!x.raison) S.specialiser(m, j, e.c, x.s.id); }
  if (k % 4 === 0 && j.tresor > 3000) { const c = autour(j.quartiers.at(-1).c)[0] ?? autour(j.quartiers[0].c)[0]; if (c != null) S.construire(m, j, k % 8 ? 'residentiel' : 'commerce', c); }
}
for (const i of m.iles) for (const v of [i.pop, i.tresor, i.bonheur, i.rp]) assert.ok(Number.isFinite(v), `${i.nom} : nombre fini`);
const ia = m.iles.filter(i => i.ia), popIA = ia.reduce((s, i) => s + i.pop, 0) / ia.length;
console.log(`${MOIS} mois : IA ${Math.round(popIA)} hab. en moyenne, ${Math.round(ia.reduce((s, i) => s + i.quartiers.length, 0) / ia.length)} quartiers ; joueur ${j.pop} hab., ${Math.round(j.tresor)} €, bonheur ${j.bonheur}`);
console.log(S.classement(m).map(i => `${i.nom} ${i.pop} hab ${Math.round(i.tresor)} € ☺${Math.round(i.bonheur)} q${i.quartiers.length} t${i.touristes} ${i.techs.length}🔬`).join('\n'));
console.log(`contrats ${m.contrats.length}, propositions ${m.propositions.length}, journal : ${m.journal.slice(0, 5).map(x => x.texte).join(' / ')}`);
assert.ok(popIA > 3000, 'les îles IA grandissent');
// la demande RCI : bornée, et au départ (centre seul, emplois libres) ce sont des logements qu'il faut
for (const i of m.iles) for (const v of Object.values(S.demandeRCI(i))) assert.ok(v >= -1 && v <= 1, `${i.nom} : RCI borné`);
{ const d = S.demandeRCI(S.creerMonde(carte, 0, 7).iles[0]); assert.ok(d.r > 0.3 && d.c < 0 && d.i < 0, 'RCI de départ : R demandé'); }
assert.ok(ia.every(i => i.quartiers.length > 5), 'chaque IA bâtit');
// embargo : des relations exécrables finissent par un embargo, qui rompt les contrats et bloque les propositions
const cible = ia.find(i => !S.embargo(m, i.id, 0)), k = `0|${cible.id}`;
m.contrats.push({ id: 999999, de: cible.id, vers: 0, res: 'eau', qte: 1, prix: 1, mois: 12 });
let n = 0; while (!S.embargo(m, cible.id, 0) && n++ < 60) { m.rel[k] = -90; S.avancer(m); }
assert.ok(S.embargo(m, cible.id, 0), 'embargo décrété');
assert.ok(!m.contrats.some(c => c.id === 999999), 'contrats rompus par l’embargo');
j.tresor = Math.max(j.tresor, 20000); // (le câble se paie avant de parler à l'île)
assert.match(S.proposer(m, { de: 0, vers: cible.id, res: 'eau', qte: 5, prix: 10, mois: 6 }).raison || '', /embargo/i, 'proposition refusée');
// faillite
j.tresor = -40000; S.avancer(m); assert.ok(m.faillite, 'faillite déclarée');
// les vignes du chai craignent la pollution : moins de vin à côté d'un pôle chimique
const vin = (avecChimie) => {
  const mv = S.creerMonde(carte, 0, 3), jv = mv.iles[0]; jv.tresor = 1e6;
  const libres = (c) => C[c].v.filter(n => C[n].ile === 0 && C[n].sol && !S.quartierEn(mv, n));
  const a = libres(jv.quartiers[0].c)[0]; S.construire(mv, jv, 'industrie', a);
  const b = libres(a)[0]; if (avecChimie) S.construire(mv, jv, 'industrie', b);
  const finir = () => { for (const q of jv.quartiers.filter(q => q.type === 'industrie')) { q.etat = 'actif'; q.niveau = 2; } };
  finir(); S.specialiser(mv, jv, a, 'chai'); if (avecChimie) S.specialiser(mv, jv, b, 'chimie');
  finir(); for (let k = 0; k < 30; k++) { S.calculer(mv, jv); E.moisEnvironnement(mv, () => 0.5); } // (la pollution de l'air s'accumule)
  jv.pop = 20000; S.calculer(mv, jv); return jv._t.prod.vin; // (non arrondi)
};
assert.ok(vin(true) < vin(false), 'la pollution fait baisser le vin du chai');
// les ferries : deux ports, une ligne payée une fois, l'entretien de chaque côté, deux fois plus de touristes de l'une vers l'autre
const touristes = (avecFerry) => {
  const mf = S.creerMonde(carte, 0, 5), a = mf.iles[0], b = mf.iles[1]; a.tresor = b.tresor = 1e6;
  if (avecFerry) assert.match(S.ouvrirFerry(mf, a, 1), /port/, 'pas de ferry sans ports');
  for (const ile of [a, b]) { const c = C.find(x => x.ile === ile.id && x.sol && x.cote && !S.quartierEn(mf, x.i)).i; assert.equal(S.construire(mf, ile, 'port', c), ''); ile.quartiers.at(-1).etat = 'actif'; S.calculer(mf, ile); }
  if (avecFerry) {
    const t0 = a.tresor, e0 = a._t.entretien;
    assert.equal(S.ouvrirFerry(mf, a, 1), ''); assert.equal(a.tresor, t0 - S.coutFerry(mf, 0, 1), 'ligne payée');
    assert.equal(a._t.entretien, e0 + S.entretienFerry(mf, 0, 1), 'entretien');
    assert.match(S.ouvrirFerry(mf, b, 0), /existe/); assert.ok(S.ferry(mf, 1, 0));
    assert.deepEqual(S.charger(S.sauver(mf), carte).ferries, ['0|1'], 'ligne sauvegardée');
  }
  a.pop = 50000; S.avancer(mf); return b.touristes;
};
const sans = touristes(false), avec = touristes(true);
assert.ok(avec > sans * 1.4, `le ferry amène des touristes (${sans} → ${avec})`);
const m2 = S.charger(S.sauver(m), carte); assert.equal(S.sauver(m2), S.sauver(m), 'sauvegarde relue à l’identique');
S.avancer(m); S.avancer(m2); assert.equal(S.sauver(m2), S.sauver(m), 'même suite après relecture');
console.log('OK  simulation');

// les trains : deux gares, une ligne entre elles (la voie évite les quartiers, longe les routes), son entretien, ses bonus ; démolir ferme la ligne
{
  const m = S.creerMonde(carte, 0, 11), j = m.iles[0], C = carte.cases; j.tresor = 1e6;
  const centre = j.quartiers[0].c, terre = C.filter(c => c.ile === 0 && c.sol).map(c => c.i);
  const g1 = C[centre].v.find(n => C[n].ile === 0 && C[n].sol);
  assert.equal(S.construire(m, j, 'gare', g1), '', 'gare 1');
  // la seconde gare à 5 cases, reliée au centre par une route (sinon non desservie)
  const loin = terre.find(c => S.dist(C[c], C[centre]) >= 5 && (S.voieTrain(m, j, g1, c)?.length || 0) > 3), chemin = S.voieTrain(m, j, g1, loin) || [];
  assert.ok(chemin.length > 2, 'un chemin vers la case lointaine');
  for (const c of chemin.slice(1, -1)) S.poserRoute(m, j, c);
  assert.equal(S.construire(m, j, 'gare', loin), '', 'gare 2');
  const ind = C[loin].v.find(n => C[n].ile === 0 && C[n].sol && !S.quartierEn(m, n));
  assert.equal(S.construire(m, j, 'industrie', ind), '', 'industrie près de la gare 2');
  for (const q of j.quartiers) q.etat = 'actif';
  S.calculer(m, j); const cadre0 = j.quartiers.find(q => q.c === ind).cadre, transp0 = j._t.transport, t0 = j.tresor;
  assert.match(S.ouvrirTrain(m, j, g1, g1), /deux gares/);
  assert.equal(S.ouvrirTrain(m, j, g1, loin), '', 'ligne ouverte');
  const l = j.trains[0]; assert.ok(l.cases[0] === g1 && l.cases.at(-1) === loin && j.tresor === t0 - S.coutTrain(m, l.cases), 'tracé et coût');
  assert.ok(l.cases.slice(1, -1).every(c => !S.quartierEn(m, c)?.q), 'la voie évite les quartiers');
  assert.ok(l.cases.some(c => j.routes.includes(c)), 'la voie peut longer une route');
  assert.ok(S.railEn(m, l.cases[1]) && !S.railEn(m, g1), 'railEn');
  if (l.cases.length > 2) assert.equal(S.peutConstruire(m, j, 'residentiel', l.cases.find(c => !j.routes.includes(c) && c !== g1 && c !== loin) ?? -1) !== '', true);
  const q = j.quartiers.find(x => x.c === ind);
  assert.ok(q.cadre > cadre0 && j._t.transport > transp0, `bonus : cadre ${cadre0} → ${q.cadre}, transport ${transp0} → ${j._t.transport}`);
  const bilanTrain = `cadre de l’industrie ${cadre0.toFixed(1)} → ${q.cadre.toFixed(1)}, transport ${transp0} → ${j._t.transport}`;
  assert.match(S.ouvrirTrain(m, j, loin, g1), /existe/);
  assert.equal(S.demolir(m, j, loin), '', 'démolir la gare'); assert.equal(j.trains.length, 0, 'la ligne ferme avec sa gare');
  const sv = S.charger(S.sauver(m), carte); assert.deepEqual(sv.iles[0].trains, []);
  console.log(`OK  trains : ${l.cases.length} cases, ${S.coutTrain(m, l.cases)} €, ${bilanTrain}`);
}

// les bus et les trams : une chaîne de quartiers qui s'éloigne du centre, des arrêts aux cases 0, 3 et 6 ; le réseau relie chacun au plus proche
{
  const m = S.creerMonde(carte, 0, 13), j = m.iles[0], C = carte.cases; j.tresor = 1e6;
  const centre = j.quartiers[0].c, chaine = [centre];
  while (chaine.length < 7) { const c = chaine.at(-1), n = C[c].v.find(n => C[n].ile === 0 && C[n].sol && !S.quartierEn(m, n) && S.dist(C[n], C[centre]) > S.dist(C[c], C[centre])); assert.ok(n != null, 'chaîne'); S.construire(m, j, 'residentiel', n); chaine.push(n); }
  const cote = C[chaine[5]].v.find(n => C[n].ile === 0 && C[n].sol && !S.quartierEn(m, n) && !C[n].v.some(x => chaine.slice(0, 4).includes(x)));
  assert.equal(S.construire(m, j, 'commerce', cote), '', 'à côté de la ligne 3–6, loin de 0–3');
  for (const q of j.quartiers) { q.etat = 'actif'; q.niveau = 2; }
  const t0 = S.calculer(m, j), V0 = (c) => t0.V.get(j.quartiers.find(q => q.c === c)).transport, charge0 = S.chargeRoutes(m, j).get(chaine[1]);
  assert.match(S.poserArret(m, j, -1, 'bus'), /quartier/); assert.match(S.poserArret(m, j, centre, 'metro'), /quartier/);
  const tresor0 = j.tresor;
  for (const k of [6, 0, 3]) assert.equal(S.poserArret(m, j, chaine[k], 'bus'), '', 'arrêt ' + k);
  assert.equal(j.tresor, tresor0 - 3 * 800, 'arrêts payés'); assert.match(S.poserArret(m, j, centre, 'bus'), /Déjà/);
  const paire = (l) => [l.a, l.b].sort().join('-'), t1 = j._t;
  assert.deepEqual(t1.bus.map(paire).sort(), [[chaine[0], chaine[3]], [chaine[3], chaine[6]]].map(x => x.sort().join('-')).sort(), 'réseau au plus proche (arbre couvrant)');
  for (const l of t1.bus) { assert.equal(l.cases.length, 4, 'trajet le plus court'); l.cases.slice(1).forEach((c, k) => assert.ok(C[l.cases[k]].v.includes(c), 'trajet continu')); }
  assert.deepEqual(t1.tram, [], 'pas de tram sans deux stations');
  assert.equal(Math.round(t1.entretien - t0.entretien), 3 * 15, 'entretien des arrêts');
  const V1 = (c) => t1.V.get(j.quartiers.find(q => q.c === c)).transport, recu = (c) => j.quartiers.find(q => q.c === c).recu.trafic || 0;
  assert.ok(V1(cote) === V0(cote) + 300 * 2 && V1(chaine[2]) > V0(chaine[2]) && recu(chaine[2]) < 0, 'desserte : capacité et moins de trafic à 1 case de la ligne');
  assert.ok(S.chargeRoutes(m, j).get(chaine[1]) < charge0, 'la ligne allège la circulation');
  // le tram : plus cher, remplace le bus, dessert davantage ; les bus passent aussi par les stations de tram
  const busCote = V1(cote);
  for (const k of [0, 3]) assert.equal(S.poserArret(m, j, chaine[k], 'tram'), '', 'tram ' + k);
  assert.equal(j.tresor, tresor0 - 3 * 800 - 2 * 5000); assert.match(S.poserArret(m, j, chaine[0], 'bus'), /tram/);
  const t2 = j._t, V2 = (c) => t2.V.get(j.quartiers.find(q => q.c === c)).transport;
  assert.equal(t2.tram.length, 1); assert.equal(t2.bus.length, 2, 'les bus relient tous les arrêts');
  assert.ok(V2(chaine[2]) > V1(chaine[2]) && V2(cote) === busCote, 'le tram dessert davantage (le long de sa ligne seulement)');
  // sauvegarde : les arrêts restent, le réseau se refait ; une vieille sauvegarde sans arrêts se charge
  const sv = S.charger(S.sauver(m), carte); assert.equal(sv.iles[0]._t.tram.length, 1); assert.equal(S.sauver(sv), S.sauver(m));
  const vieux = JSON.parse(S.sauver(m)); for (const i of vieux.iles) for (const q of i.quartiers) delete q.arret;
  const mv = S.charger(JSON.stringify(vieux), carte); assert.deepEqual(mv.iles[0]._t.bus, []); S.avancer(mv); assert.ok(Number.isFinite(mv.iles[0].tresor), 'vieille sauvegarde jouable');
  // retirer : la ligne se redessine
  assert.equal(S.retirerArret(m, j, chaine[3]), ''); assert.match(S.retirerArret(m, j, chaine[3]), /Pas/);
  assert.deepEqual(j._t.tram, []); assert.deepEqual(j._t.bus.map(paire), [[chaine[0], chaine[6]].sort().join('-')], 'réseau refait sans l’arrêt retiré');
  assert.equal(S.demolir(m, j, chaine[6]), ''); assert.deepEqual(j._t.bus, [], 'un arrêt démoli : plus de ligne');
  const r = C[cote].v.find(n => C[n].ile === 0 && C[n].sol && !S.quartierEn(m, n)); S.poserRoute(m, j, r);
  assert.equal(S.demolir(m, j, r), ''); assert.ok(!j.routes.includes(r), 'démolir une route'); assert.match(S.demolir(m, j, r), /Rien/);
  console.log(`OK  bus et trams : transport du voisin ${V0(cote)} → ${busCote} (bus), ${V0(chaine[2])} → ${V2(chaine[2])} (tram)`);
}
