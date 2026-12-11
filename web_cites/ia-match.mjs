#!/usr/bin/env node
// Partie sans affichage pour l'entraîneur de web_ia (protocole « ia-match », voir web_ia/PROTOCOLE.md) : les douze îles sont tenues
// par l'IA ; chaque camp de la demande (personnalité + gènes) dirige quelques îles (île k → camp k % nombre de camps).
//   echo '{"graine":1,"tours_max":120,"camps":[{"personnalite":"batisseur"},{"personnalite":"marchand"}]}' | node ia-match.mjs
import { carteArchipel, ILES } from './graphismes/archipel/carte.js';
import * as S from './js/simulation.js';
import { PROFIL_DE } from './js/donnees.js';

let texte = '';
for await (const morceau of process.stdin) texte += morceau;
const d = JSON.parse(texte), camps = d.camps?.length ? d.camps : [{ personnalite: 'batisseur' }];
const grid = carteArchipel(), fl = new Set(grid.chains.flat());
const carte = S.carteDepuisGrille(grid, ILES, (c) => fl.has(c.i));
const m = S.creerMonde(carte, 0, d.graine || 1, { catastrophes: 'normales' });
const j = m.iles[m.joueur]; j.ia = true; j.profil = PROFIL_DE[j.nom] || 'industrie'; // (l'île du joueur jouée par l'IA, elle aussi)
m.iles.forEach((ile, k) => { const c = camps[k % camps.length]; ile.dirigeant = { cle: c.personnalite, genes: { ...(c.genes || {}) } }; });
const mois = d.tours_max || 120;
for (let k = 0; k < mois; k++) S.avancer(m);
const score = (i) => i.pop + i.tresor / 4; // (le classement du jeu)
const res = camps.map((c, n) => {
  const iles = m.iles.filter((_, k) => k % camps.length === n);
  return { personnalite: c.personnalite, score: Math.round(iles.reduce((s, i) => s + score(i), 0) / iles.length),
    vivant: true, famines: iles.filter((i) => i.bonheur < 30).length, faillites: iles.filter((i) => i.tresor < -20000).length };
});
const vainqueur = res.reduce((b, c, n) => (c.score > res[b].score ? n : b), 0);
console.log(JSON.stringify({ tours: mois, vainqueur, victoire: 'score', camps: res }));
