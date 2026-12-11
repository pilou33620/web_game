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

// l'éducation et la santé : l'école (spécialité résidentielle) sert son quartier et ses voisins ; niveau 2 → 3 avec une école ET un campus
// ou un hôpital à portée ; éducation supérieure (école + campus) : recherche, travailleurs qualifiés de l'industrie de pointe
{
  const m = S.creerMonde(carte, 0, 21), j = m.iles[0], C = carte.cases; j.tresor = 1e6;
  const libre = (f = () => true) => { for (const q of [...j.quartiers].reverse()) for (const n of C[q.c].v) if (C[n].ile === 0 && C[n].sol && !S.quartierEn(m, n) && !S.railEn(m, n) && f(n)) return n; };
  const poser = (type, c) => { assert.equal(S.construire(m, j, type, c), '', type); const q = j.quartiers.at(-1); q.etat = 'actif'; return q; };
  const a = poser('residentiel', libre()), b = poser('residentiel', libre(n => S.dist(C[n], C[a.c]) === 1)), d = poser('residentiel', libre(n => S.dist(C[n], C[a.c]) >= 2));
  for (const t of ['transports', 'transports', 'reserve']) poser(t, libre(n => S.dist(C[n], C[a.c]) >= 4 || !libre(x => S.dist(C[x], C[a.c]) >= 4))).niveau = 3;
  for (const q of [a, b, d]) q.niveau = 2;
  for (const res of ['elec', 'eau', 'dechets']) m.contrats.push({ id: 8000 + m.idc++, de: 1, vers: 0, res, qte: 500, prix: 0, mois: 999 }); // (de quoi grandir)
  const mois = (n) => { for (let k = 0; k < n; k++) { for (const q of [a, b, d]) if (q.etat === 'ruine') q.etat = 'actif'; j.bonheur = 100; // (un incendie au hasard ne fausse pas le test)
    j.pop = Math.round(j._t.logement * 0.9); j.tresor = 1e6; m.rel['0|1'] = 50; S.avancer(m); } };
  S.calculer(m, j);
  assert.equal(S.niveauEducation(a), 0); assert.match(S.raisonNiveau3(a), /école/); assert.match(S.ameliorer(m, j, a.c), /école/, 'raison du refus');
  mois(12); assert.equal(a.niveau, 2, 'sans école, pas de niveau 3'); assert.ok(j._t.educ.sansEcole >= 1);
  assert.equal(S.specialiser(m, j, a.c, 'ecole'), '', 'l’école prend l’emplacement du niveau 2'); assert.equal(S.slots(a) - a.specs.length, 0);
  a.etat = 'actif'; S.calculer(m, j);
  assert.deepEqual([a, b, d].map(S.niveauEducation), [1, 1, 0], 'éducation de base : le quartier et ses voisins');
  assert.match(S.raisonNiveau3(a), /campus/); assert.equal(S.raisonNiveau3(d).includes('école'), true);
  mois(12); assert.equal(a.niveau, 2, 'école seule : pas de niveau 3'); assert.ok(a.cadre >= 2 && j.ratio.elec >= 1 && j._t.congestion < 1.15, 'bloqué par la seule règle de l’école');
  const h = poser('hopital', libre(n => S.dist(C[n], C[a.c]) <= 3 && S.dist(C[n], C[a.c]) >= 2)); h.niveau = 1; S.calculer(m, j);
  assert.ok(a._eq.hopital && !S.raisonNiveau3(a) && S.niveauEducation(a) === 1, 'école + hôpital : débloqué, éducation encore de base');
  let n = 0; while (a.niveau < 3 && n++ < 40) mois(1);
  assert.equal(a.niveau, 3, 'école + hôpital : le niveau 3');
  // le campus : éducation supérieure, et un peu de recherche par quartier
  const ca = poser('campus', libre(n => S.dist(C[n], C[a.c]) <= 3 && S.dist(C[n], C[a.c]) >= 2)); a.etat = 'actif'; S.calculer(m, j);
  assert.equal(S.niveauEducation(a), 2, 'école + campus : supérieure');
  const sup = j.quartiers.filter(q => q.etat === 'actif' && S.niveauEducation(q) === 2).length, r1 = j._t.recherche;
  assert.equal(S.despecialiser(m, j, a.c, 'ecole'), ''); S.calculer(m, j);
  assert.ok(Math.abs(r1 - j._t.recherche - S.EDUC.recherche * sup) < 1e-9, `recherche des quartiers en éducation supérieure (${sup})`);
  mois(3); assert.equal(a.niveau, 3, 'un quartier au niveau 3 le garde sans école');
  // l'industrie de pointe : chimie et 3e niveau à 50 % sans 30 % de logements en éducation supérieure
  const ind = { type: 'industrie', c: -1, niveau: 3, etat: 'actif', specs: ['chimie'], bon: 0, malus: 0 };
  j.evts = {}; j._qualifies = 0; const v0 = S.valeurs(ind, j); j._qualifies = 0.5; const v1 = S.valeurs(ind, j); // (sans grève en cours : elle baisserait la production)
  assert.ok(S.pointeBridee(ind, { _qualifies: 0 }) && !S.pointeBridee(ind, { _qualifies: 0.3 }) && !S.pointeBridee({ ...ind, niveau: 2, specs: [] }, { _qualifies: 0 }));
  assert.deepEqual([v0.prod.chimie, v1.prod.chimie, v0.prod.biens, v1.prod.biens], [4, 8, 25, 30], 'industrie de pointe à 50 %');
  // une vieille sauvegarde (sans école, des logements déjà au niveau 3) se relit et garde ses niveaux
  const v = JSON.parse(S.sauver(m)); for (const q of v.iles[0].quartiers) q.specs = q.specs.filter(x => x !== 'ecole');
  const mv = S.charger(JSON.stringify(v), carte), av = mv.iles[0].quartiers.find(q => q.c === a.c);
  for (let k = 0; k < 3; k++) S.avancer(mv);
  assert.ok(av.niveau === 3 && S.niveauEducation(av) === 0 && Number.isFinite(mv.iles[0].pop), 'vieille sauvegarde');
  console.log(`OK  éducation : niveau 3 en ${n} mois avec école + hôpital, ${sup} quartier(s) en supérieure, hôpital à ${S.dist(C[h.c], C[a.c])} cases, campus à ${S.dist(C[ca.c], C[a.c])}`);
}

// le quartier agricole : terre fertile, niveaux bloqués par la recherche, saisons et météo, engrais ou agriculture biologique, vignoble,
// et le chai des vieilles sauvegardes (retiré de l'industrie, remboursé)
{
  const C = carte.cases;
  const monde = (graine) => {
    const m = S.creerMonde(carte, 0, graine), j = m.iles[0], centre = j.quartiers[0].c; j.tresor = 1e6; m.meteo = 'clair';
    const f = C.filter(c => c.ile === 0 && c.sol && c.fertile && !S.quartierEn(m, c.i)).sort((a, b) => S.dist(a, C[centre]) - S.dist(b, C[centre]))[0].i;
    for (const c of S.voieTrain(m, j, f, centre).slice(1, -1)) S.poserRoute(m, j, c); // (reliée au centre)
    assert.equal(S.construire(m, j, 'agricole', f), '', 'ferme sur terre fertile'); const q = j.quartiers.at(-1); q.etat = 'actif';
    return { m, j, q };
  };
  const { m, j, q } = monde(31);
  const sterile = C.find(c => c.ile === 0 && c.sol && !c.fertile && !S.quartierEn(m, c.i)).i;
  assert.match(S.peutConstruire(m, j, 'agricole', sterile), /fertile/, 'terre non fertile refusée');
  assert.equal(S.peutConstruire(m, j, 'residentiel', sterile), '', 'les autres quartiers s’y posent');
  // la recherche : Mécanisation pour le niveau 2, Agriculture verticale pour le 3
  assert.match(S.raisonTech(q, j), /Mécanisation/); assert.match(S.ameliorer(m, j, q.c), /niveau 2, il faut la recherche « Mécanisation »/);
  assert.match(S.choisirRecherche(j, 'agriverticale'), /Indisponible/, 'agriculture verticale après la mécanisation');
  j.techs.push('mecanisation'); assert.equal(S.raisonTech(q, j), ''); q.niveau = 2; assert.match(S.raisonTech(q, j), /Agriculture verticale/);
  j.techs.push('agriverticale'); assert.equal(S.raisonTech(q, j), ''); q.niveau = 1;
  // les saisons et la météo
  const recolte = (mois, meteo = 'clair') => { m.mois = mois; m.meteo = meteo; S.calculer(m, j); return j._t.V.get(q).prod.alimentation; };
  const hiver = recolte(0), printemps = recolte(3), ete = recolte(6), automne = recolte(9), canicule = recolte(6, 'canicule'), gel = recolte(0, 'gel');
  assert.ok(hiver < 0.15 * automne && ete > printemps && automne > printemps, `saisons : hiver ${hiver}, printemps ${printemps}, été ${ete}, automne ${automne}`);
  assert.ok(Math.abs((hiver + printemps + ete + automne) / 4 - 16) < 0.5, 'sur l’année, la récolte de base');
  assert.ok(canicule < ete * 0.6 && gel < hiver, 'canicule et gel : des pertes');
  m.mois = 0; m.meteo = 'clair'; S.calculer(m, j);
  assert.ok(j.ratio.alimentation < 1 && j._meteo.textes.some(x => /récoltes/.test(x)), 'l’hiver, l’alimentation manque');
  // l'irrigation et les serres : moins de pertes l'hiver (au niveau 2, avec l'agronomie)
  q.niveau = 2; j.techs.push('agronomie');
  const sans = recolte(0); assert.equal(S.specialiser(m, j, q.c, 'irrigation'), ''); q.etat = 'actif';
  const avec = recolte(0), conso = j._t.V.get(q).conso;
  assert.ok(avec > 4 * sans && conso.eau > 20 && conso.elec > 4, `irrigation : hiver ${sans} → ${avec}, plus d’eau et d’électricité`);
  // le niveau 3 : à l'abri du temps, gourmand en électricité
  q.niveau = 3; assert.equal(recolte(0, 'gel'), recolte(9)); assert.ok(j._t.V.get(q).conso.elec >= 24, 'les tours : de l’électricité');
  // les engrais du niveau 2 : sol et fleuve pollués ; l'agriculture biologique les supprime (moins de rendement)
  const engrais = (bio) => {
    const { m, j, q } = monde(32); q.niveau = 2; if (bio) { assert.equal(S.specialiser(m, j, q.c, 'bio'), ''); q.etat = 'actif'; }
    for (let k = 0; k < 24; k++) { S.calculer(m, j); E.moisEnvironnement(m, () => 0.5); }
    S.calculer(m, j); return { sol: E.environnementEn(m, q.c).sol, eau: Object.values(S.environnement(m).eau).reduce((a, b) => a + b, 0), prod: j._t.V.get(q).prod.alimentation };
  };
  const chimique = engrais(false), bio = engrais(true);
  assert.ok(chimique.sol > 0.05 && bio.sol === 0, `engrais : sol ${chimique.sol} (bio ${bio.sol})`);
  assert.ok(chimique.eau > bio.eau, `engrais : eau ${chimique.eau.toFixed(1)} (bio ${bio.eau.toFixed(1)})`);
  assert.ok(bio.prod < chimique.prod * 0.85, 'le bio rend moins');
  // le vignoble : du vin, que la pollution d'un pôle chimique voisin fait baisser
  const vin = (avecChimie) => {
    const { m, j, q } = monde(33); q.niveau = 2; m.mois = 9;
    assert.equal(S.specialiser(m, j, q.c, 'vignoble'), ''); q.etat = 'actif';
    if (avecChimie) { const c = C[q.c].v.find(n => C[n].ile === 0 && C[n].sol && !S.quartierEn(m, n)); S.construire(m, j, 'industrie', c); const i = j.quartiers.at(-1); i.etat = 'actif'; i.niveau = 2; assert.equal(S.specialiser(m, j, c, 'chimie'), ''); i.etat = 'actif'; }
    for (let k = 0; k < 30; k++) { S.calculer(m, j); E.moisEnvironnement(m, () => 0.5); } // (la pollution de l'air s'accumule)
    j.pop = 20000; S.calculer(m, j); return j._t.prod.vin;
  };
  const vinPropre = vin(false), vinPollue = vin(true);
  assert.ok(vinPropre > 0 && vinPollue < vinPropre, `la pollution fait baisser le vin du vignoble (${vinPropre.toFixed(1)} → ${vinPollue.toFixed(1)})`);
  // les silos : l'été, la moitié du surplus va au stock (plafonné) ; l'hiver, le stock comble le manque
  {
    const { m, j, q } = monde(35); q.niveau = 2; assert.equal(S.specialiser(m, j, q.c, 'silos'), ''); q.etat = 'actif';
    m.mois = 6; j.pop = 500; S.calculer(m, j); const e = j._t.silos;
    assert.ok(e.cap === S.SILO && e.entree > 0 && e.sortie === 0, `l'été : au stock ${JSON.stringify(e)}`);
    S.avancer(m); assert.ok(j.stock > 0 && j.stock <= S.SILO, `stock après un mois d'été : ${j.stock}`);
    j.stock = S.SILO; m.mois = 0; j.pop = 20000; S.calculer(m, j); const r1 = j.ratio.alimentation;
    j.stock = 0; S.calculer(m, j); const r0 = j.ratio.alimentation;
    assert.ok(r1 > r0, `l'hiver, le stock couvre le manque (${r0.toFixed(2)} → ${r1.toFixed(2)})`);
    j.stock = 999; S.calculer(m, j); assert.equal(j._t.silos.stock, S.SILO, 'plafonné');
    j.stock = 50; q.etat = 'chantier'; S.calculer(m, j); assert.ok(j._t.silos.cap === S.SILO && j._t.silos.stock === 50, 'des travaux ne vident pas les silos');
  }
  // une vieille sauvegarde : le chai quitte la zone industrielle, son coût est remboursé, le journal le dit
  const mc = S.creerMonde(carte, 0, 34), jc = mc.iles[0], c = C[jc.quartiers[0].c].v.find(n => C[n].ile === 0 && C[n].sol);
  jc.quartiers.push({ type: 'industrie', c, niveau: 3, etat: 'actif', specs: ['chimie', 'chai'], bon: 0, malus: 0 });
  const t0 = jc.tresor, mv = S.charger(S.sauver(mc), carte), jv = mv.iles[0];
  assert.deepEqual(jv.quartiers.at(-1).specs, ['chimie'], 'le chai est retiré'); assert.equal(jv.tresor, t0 + 3000, 'son coût remboursé');
  assert.match(mv.journal[0].texte, /chai/); S.avancer(mv); assert.ok(Number.isFinite(jv.tresor));
  assert.equal(S.sauver(S.charger(S.sauver(mv), carte)), S.sauver(mv), 'converti une seule fois');
  console.log(`OK  agricole : hiver ${hiver.toFixed(1)}, printemps ${printemps.toFixed(1)}, été ${ete.toFixed(1)}, automne ${automne.toFixed(1)} 🥖 ; irrigation l’hiver ${sans.toFixed(1)} → ${avec.toFixed(1)} ; engrais sol ${chimique.sol} ; vin ${vinPropre.toFixed(1)} → ${vinPollue.toFixed(1)} avec la chimie`);
}
// la politique (graphismes/ville/politique.js) : après dix ans, l'opinion des îles de l'IA ni effondrée ni bloquée à 100 ; deux élections passées
{
  const ops = ia.map(i => i.opinion), moy = ops.reduce((a, b) => a + b, 0) / ops.length;
  console.log(`OK  politique, 10 ans d'IA : opinion ${Math.min(...ops)} à ${Math.max(...ops)} (moyenne ${moy.toFixed(0)}), ${ia.filter(i => i.mandat.bloque).length} mandat(s) bloqué(s), lois : ${ia.map(i => i.lois.join('+') || '—').join(' · ')}`);
  assert.ok(ia.every(i => i.mandat.mois === 96 && i.opinion > 15 && i.opinion < 95) && moy > 45 && moy < 85, 'opinion des IA équilibrée');
  assert.ok(ia.some(i => i.lois.length), 'les IA votent des lois');
}
// voter une loi coûte chaque mois et agit ; une élection perdue bloque le mandat (pas de nouvelle loi, impôts −15 %) ; la sauvegarde garde tout
{
  const P = await import('../graphismes/ville/politique.js');
  const m = S.creerMonde(carte, 0, 51), j = m.iles[0]; j.tresor = 1e6;
  const c = C[j.quartiers[0].c].v.find(n => C[n].ile === 0 && C[n].sol); assert.equal(S.construire(m, j, 'industrie', c), ''); const q = j.quartiers.at(-1); q.etat = 'actif';
  j.pop = 20000; S.calculer(m, j); const biens0 = j._t.prod.biens, op0 = j._opinion.quartiers[j._t.actifs.indexOf(q)];
  assert.equal(P.voter(j, 'subventions_industrie'), ''); S.calculer(m, j);
  assert.ok(j._t.prod.biens > biens0 * 1.1, `subventions : production ${biens0} → ${j._t.prod.biens}`);
  assert.ok(j._opinion.quartiers[j._t.actifs.indexOf(q)] > op0, 'l’industrie aime la loi');
  assert.equal(P.voter(j, 'police_proximite'), ''); S.calculer(m, j); assert.ok(q.recu.securite >= 1.5, 'sécurité partout');
  const cout = P.coutLois(j.lois, j.pop); S.avancer(m); assert.equal(j.finances.lois, -cout, 'coût mensuel'); assert.ok(j.finances.lois < 0);
  // une ancienne sauvegarde (sans lois ni mandat) se recharge
  const vieux = JSON.parse(S.sauver(m)); for (const i of vieux.iles) { delete i.lois; delete i.opinion; delete i.mandat; }
  const mv = S.charger(JSON.stringify(vieux), carte); assert.deepEqual([mv.iles[0].lois, mv.iles[0].mandat.bloque], [[], false], 'ancienne sauvegarde');
  // l'élection (mois 48) perdue
  m.mois = 47; j.opinion = 5; S.avancer(m);
  assert.ok(j.mandat.bloque && j.mandat.score < 50 && m.journal.some(x => /battu/.test(x.texte)), `élection perdue ${JSON.stringify(j.mandat)}`);
  assert.match(P.voter(j, 'patrimoine'), /bloqué/); assert.equal(P.abroger(j, 'police_proximite'), '', 'abroger reste permis');
  const libre = S.charger(S.sauver(m), carte); libre.iles[0].mandat.bloque = false; S.avancer(m); S.avancer(libre);
  assert.equal(j.finances.impots, Math.round(libre.iles[0].finances.impots * 0.85), `impôts −15 % (${libre.iles[0].finances.impots} → ${j.finances.impots})`);
  assert.deepEqual(S.charger(S.sauver(m), carte).iles[0].mandat, j.mandat, 'mandat sauvegardé');
  console.log(`OK  politique : lois ${j.lois.join(', ')} ${-libre.iles[0].finances.lois} €/mois, élection perdue (${j.mandat.score} %) : impôts ${libre.iles[0].finances.impots} → ${j.finances.impots} €`);
}
