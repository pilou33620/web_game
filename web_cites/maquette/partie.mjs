// La partie de la maquette : huit ans joués par les îles de l'IA, puis Montpellier confiée au visiteur, les six merveilles et de quoi montrer chaque nouveauté (l'air nettoyé : on voit la ville).
//   node maquette/partie.mjs <partie.json>   (appelé par construire.mjs)
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { carteArchipel, ILES } from '../graphismes/archipel/carte.js';
import { tracerEaux } from '../graphismes/archipel/fleuves.js';
import * as S from '../graphismes/ville/simulation.js';
import { placeIA } from '../graphismes/ville/merveilles.js';
import { caseIA } from '../graphismes/ville/ia/urbaniste.js';
import { attribuer } from '../graphismes/ville/ia/dirigeants.js';
import { nommer } from '../graphismes/ville/maires.js';
import * as An from '../graphismes/ville/annee.js';
import { ajouterBrest } from '../js/brest.js';
import '../js/regles.js';

const grid = carteArchipel({ terrasses: true }); ajouterBrest(grid); tracerEaux(grid);
const fleuves = new Set(grid.chains.flat()), carte = S.carteDepuisGrille(grid, ILES, c => fleuves.has(c.i)), MOIS = 100, GRAINE = 11;
const m = S.creerMonde(carte, null, GRAINE, { catastrophes: 'rares', vie: true }), ile = (nom) => m.iles.find(i => i.nom === nom);
while (m.mois < MOIS) S.avancer(m);

// ── Les merveilles : les six, achevées, une par île
const OU = { louvre: 'Paris', observatoire: 'Nice', pontdugard: 'Montpellier', phare: 'Bayonne', millau: 'Clermont-Ferrand', iter: 'Marseille' };
for (const i of m.iles) i.quartiers = i.quartiers.filter(q => !S.MERVEILLES[q.type]);
m.merveilles = []; S.changer(m); for (const i of m.iles) S.calculer(m, i);
for (const [type, nom] of Object.entries(OU)) {
  const i = ile(nom); assert.ok(i, nom); i.tresor += 3e5; if (type === 'iter' && !i.techs.includes('fusion')) i.techs.push('fusion');
  const p = placeIA(m, i, type); assert.ok(p, `${type} : pas de place à ${nom}`);
  for (const c of p.route) S.poserRoute(m, i, c);
  assert.equal(S.construire(m, i, type, p.c), '', type);
  const q = S.merveilleDe(i); q.etat = 'actif'; delete q.etape; q.mois = 0; m.merveilles.push({ type, ile: i.id, c: q.c, mois: m.mois }); i.tresor -= 2e5;
}
// ── Les autres îles allégées : centre, merveille et les quartiers les plus proches (565 quartiers prenaient 2 Go de mémoire : un iPhone ferme la page)
const GARDES = Number(process.argv[3]) || 6;
for (const i of m.iles) if (i.nom !== 'Montpellier') {
  const C = carte.cases, but = C[(S.merveilleDe(i) || i.quartiers[0]).c], rang = (q) => (q.type === 'centre' || S.MERVEILLES[q.type] ? -1 : S.dist(C[q.c], but));
  i.quartiers = [...i.quartiers].sort((a, b) => rang(a) - rang(b)).slice(0, GARDES).sort((a, b) => (b.type === 'centre') - (a.type === 'centre'));
}
// ── Clermont-Ferrand : une centrale géothermique au pied du volcan
{ const i = ile('Clermont-Ferrand'), C = carte.cases, v = C[carte.iles[i.id].volcans[0]], pris = new Set([...i.quartiers.map(q => q.c), ...i.routes]); S.changer(m); S.calculer(m, i);
  const c = carte.iles[i.id].cases.filter(c => C[c].sol && !pris.has(c) && S.auPied(m, i, c)).sort((a, b) => S.dist(C[a], v) - S.dist(C[b], v) || S.dist(C[a], C[i.quartiers[0].c]) - S.dist(C[b], C[i.quartiers[0].c]))[0]; assert.ok(c != null, 'le pied du volcan');
  i.quartiers.push({ type: 'geothermie', c, niveau: 3, etat: 'actif', specs: [], bon: 0, malus: 0 }); S.changer(m); S.calculer(m, i);
  if (!i.quartiers.some(q => q.type === 'energie')) { const p = caseIA(m, i, 'energie'); assert.ok(p != null, 'un quartier électrique à Clermont'); i.quartiers.push({ type: 'energie', c: p, niveau: 2, etat: 'actif', specs: [], bon: 0, malus: 0 }); } }
S.changer(m); for (const i of m.iles) S.calculer(m, i);
// ── Votre île : ce que la visite montre
const j = ile('Montpellier'); j.tresor = 5e5; S.changer(m); S.calculer(m, j);
const avant = An.releve(m, j); // (le journal racontera ce qui suit)
const avoir = (type, n = 1) => { let q = j.quartiers.find(q => q.type === type && q.etat === 'actif') ?? j.quartiers.find(q => q.type === type && q.etat === 'chantier'); if (q?.etat === 'chantier') Object.assign(q, { etat: 'actif', mois: 0 }); // (un chantier s'achève)
  if (!q) { const c = caseIA(m, j, type); assert.ok(c != null, `${type} : pas de place`); assert.equal(S.construire(m, j, type, c), '', type); q = j.quartiers.at(-1); q.etat = 'actif'; q.mois = 0; }
  q.niveau = Math.max(q.niveau, n); S.changer(m); S.calculer(m, j); return q; };
avoir('securite', 2); avoir('hopital', 2); avoir('divertissement', 2); avoir('campus', 2); avoir('port', 3).bateaux = 6; if (!j.techs.includes('astronomie')) j.techs.push('astronomie'); avoir('spatioport', 2).lance = true; avoir('parc', 2); avoir('agricole', 2); j.poisson = 0.8; j.espace = { orbite: { meteo: m.mois + 40 }, reussis: 2, rates: 1, dernier: { id: 'meteo', ok: true, mois: m.mois - 4, cout: 8000 } };
const relais = [avoir('transports', 2), ...j.quartiers.filter(q => q.type === 'gare')].find(q => !S.peutRelais(j, q.c)); assert.ok(relais, 'parking relais'); assert.equal(S.poserRelais(m, j, relais.c), '');
// Le bord de mer, une station balnéaire, une usine et assez de courant : la mer qui monte, l'été, les vieilles usines, les coupures
avoir('tourisme', 3); avoir('industrie', 2);
{ const C = carte.cases, pose = (type, c, n) => { assert.equal(S.construire(m, j, type, c), '', type); Object.assign(j.quartiers.at(-1), { etat: 'actif', niveau: n, mois: 0 }); S.changer(m); S.calculer(m, j); };
  for (let k = 0; k < 2; k++) { const c = carte.iles[j.id].cases.filter(c => C[c].cote && S.seuilMer(m, c) <= 3 && !S.peutConstruire(m, j, 'residentiel', c) && C[c].v.some(v => j._t.serv.has(v))).sort((a, b) => S.seuilMer(m, a) - S.seuilMer(m, b) || S.dist(C[a], C[j.quartiers[0].c]) - S.dist(C[b], C[j.quartiers[0].c]))[0]; assert.ok(c != null, 'un quartier au bord de la mer'); pose('residentiel', c, 3); }
  for (let k = 0; k < 6 && j.quartiers.some(q => q.eteint); k++) pose(k % 2 ? 'energie' : 'solaire', caseIA(m, j, k % 2 ? 'energie' : 'solaire'), 3); assert.ok(!j.quartiers.some(q => q.eteint || q.inonde), 'du courant partout, au sec'); }
// Le sous-sol et le courant : une mine, une centrale à charbon loin du quartier électrique, des machines à vagues au large, une usine près des logements
{ const C = carte.cases, o = C[j.quartiers[0].c], poste = C[j.quartiers.find(q => q.type === 'energie').c], pres = (a, b) => S.dist(C[a], o) - S.dist(C[b], o), pose = (type, c) => { assert.ok(c != null, `${type} : pas de place`); assert.equal(S.construire(m, j, type, c), '', type); Object.assign(j.quartiers.at(-1), { etat: 'actif', niveau: 3, mois: 0 }); S.changer(m); S.calculer(m, j); return j.quartiers.at(-1); };
  j.tresor += 1e5; const ici = carte.iles[j.id].cases, mine = pose('mine', ici.filter(c => S.gisementEn(m, c) && !S.peutConstruire(m, j, 'mine', c)).sort(pres)[0]); mine.reste = 300;
  { const pris = new Set([...j.quartiers.map(q => q.c), ...j.routes]), de = new Map([[mine.c, null]]), file = [mine.c]; let but = null; // (la rue la plus courte jusqu'à la ville)
    while (file.length && but == null) { const c = file.shift(); for (const n of C[c].v) { if (de.has(n) || C[n].ile !== j.id) continue; if (j._t.serv.has(n) || j.routes.includes(n)) { but = c; break; } if (!pris.has(n) && (C[n].sol || C[n].fleuve)) { de.set(n, c); file.push(n); } } }
    assert.ok(but != null, 'la mine : pas de rue possible'); for (let c = but; c !== mine.c; c = de.get(c)) assert.equal(S.poserRoute(m, j, c), ''); assert.ok(j._t.serv.has(mine.c), 'la mine est reliée'); }
  pose('thermique', ici.filter(c => !S.gisementEn(m, c) && !S.peutConstruire(m, j, 'thermique', c) && S.cheminLigne(m, j, c).length >= 3).sort((a, b) => S.cheminLigne(m, j, a).length - S.cheminLigne(m, j, b).length || pres(a, b))[0]);
  pose('vagues', caseIA(m, j, 'vagues'));
  if (!j.quartiers.some(q => q.type === 'industrie' && !S.refusBoucle(m, j, q))) pose('industrie', ici.filter(c => !S.peutConstruire(m, j, 'industrie', c) && j.quartiers.some(q => q.type === 'residentiel' && S.dist(C[q.c], C[c]) <= 2)).sort(pres)[0]);
  const ferme = j.quartiers.find(q => q.type === 'agricole'); if (!j.quartiers.some(q => q.type === 'epuration' && !S.refusBoucle(m, j, q))) pose('epuration', ici.filter(c => !S.peutConstruire(m, j, 'epuration', c) && S.dist(C[ferme.c], C[c]) <= 3).sort(pres)[0]);
  pose('entrepot', ici.filter(c => !S.peutConstruire(m, j, 'entrepot', c)).sort(pres)[0]); const rives = (c) => j.quartiers.filter(q => C[q.c].bordFleuve && q.type !== 'centre' && S.dist(C[q.c], C[c]) <= S.INONDABLE.portee).length;
  if (!j.quartiers.some(q => q.type === 'agricole' && C[q.c].bordFleuve)) pose('agricole', ici.filter(c => C[c].bordFleuve && !S.peutConstruire(m, j, 'agricole', c)).sort((a, b) => rives(b) - rives(a) || pres(a, b))[0]); }
for (const c of j.routes.filter(c => !S.peutElargir(m, j, c)).slice(0, 4)) S.elargir(m, j, c);
for (const c of j.routes.filter(c => !S.peutPietonniser(m, j, c)).sort((a, b) => S.dist(carte.cases[a], carte.cases[j.quartiers[0].c]) - S.dist(carte.cases[b], carte.cases[j.quartiers[0].c])).slice(0, 4)) S.pietonniser(m, j, c);
assert.ok(j.avenues.length, 'avenue'); assert.ok(j.pietonnes?.length, 'rue piétonne'); assert.equal(nommer(j, j.quartiers.find(q => q.type === 'campus' && q.etat === 'actif').c, 'savant'), '');
const ages = j.quartiers.filter(q => q.type === 'residentiel' || q.type === 'commerce'); assert.ok(ages.length > 3); ages.forEach((q, k) => { if (k % 3 === 1) q.age = 330 + 30 * (k % 5); }); // (quelques vieux quartiers, pour la carte de l'état des bâtiments)
// ── La nature : une réserve au bord de l'eau, puis d'autres à côté ; les animaux qui y trouvent leur place
{ const C = carte.cases, libre = (c) => S.peutConstruire(m, j, 'reserve', c) === '', prendre = (c) => { assert.equal(S.construire(m, j, 'reserve', c), '', 'réserve'); const q = j.quartiers.at(-1); Object.assign(q, { etat: 'actif', niveau: 2, mois: 0 }); S.changer(m); S.calculer(m, j); };
  const L = carte.iles[j.id].cases.filter(libre), voisines = (c) => L.filter(n => n !== c && S.dist(C[n], C[c]) <= 2).length, rive = L.filter(c => C[c].bordFleuve || C[c].cote).sort((a, b) => Math.min(voisines(b), 2) - Math.min(voisines(a), 2) || S.dist(C[a], C[j.quartiers[0].c]) - S.dist(C[b], C[j.quartiers[0].c]))[0]; prendre(rive);
  for (let k = 0; k < 2; k++) { const c = carte.iles[j.id].cases.filter(n => libre(n) && S.dist(C[n], C[rive]) <= 2)[0]; if (c != null) prendre(c); }
  j.especes = Object.keys(S.ESPECES).filter(id => S.ESPECES[id].ou(m, j) != null); j.faune = Object.fromEntries(j.especes.map(id => [id, 24])); assert.ok(j.especes.length >= 3, 'animaux : ' + j.especes); }
for (const i of m.iles) if (i !== j) S.modRel(m, j.id, i.id, 15); // (des amies à convaincre au conseil)
j.etudiants ||= 300; delete j.choix; j.prochainChoix = m.mois + 14;
m.grand = { type: 'jeux', phase: 'candidatures', fin: m.mois + 6, candidats: [ile('Paris').id, ile('Lyon').id] };
m.epidemie = null; for (const i of m.iles) { i.epidemie = { taux: 0, immun: 0, morts: 0, pic: 0 }; i.mesures = {}; } // (pas d'épidémie pendant la visite)
Object.assign(m, { joueur: j.id, graine: GRAINE, alertes: [], feux: [], meteo: 'clair', faillite: false, victoireVue: true }); m.env.air = {}; m.env.eau = {}; j.ia = false; j.tresor = 150000; j.evts = {}; j.degats = undefined;
attribuer(m); for (const i of m.iles) S.calculer(m, i);
{ const t = m.mois; m.mois = t - t % 12; j.debutAn = { ...avant, mois: m.mois - 12, pop: avant.pop - 3200, bonheur: avant.bonheur - 4, tresor: 96000 }; An.mois(m, j); m.mois = t; m.evenements = m.evenements.filter(x => x.type !== 'annee'); assert.ok(j.annees[0].faits.length > 2 && j.annees[0].mieux, 'journal : ' + JSON.stringify(j.annees)); }
const texte = S.sauver(m); S.avancer(S.charger(texte, carte)); // (elle se recharge, et le mois suivant passe)
writeFileSync(process.argv[2], texte);
console.log(`${m.mois} mois, ${m.iles.reduce((n, i) => n + i.quartiers.length, 0)} quartiers, ${Math.round(texte.length / 1024)} Ko ; Montpellier : ${j.pop} hab., ☺ ${Math.round(j.bonheur)}, ${j.quartiers.length} quartiers, lignes ${j._t.lignes.map(l => l.genre).join()}, avenues ${j.avenues.length}, forêt ${carte.iles[j.id].cases.filter(c => carte.cases[c].foret).length}`);
