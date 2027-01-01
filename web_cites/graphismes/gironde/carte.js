// ─────────────────────────────────────────────────────────────
//  La carte de la Gironde en hexagones (cases de 3 km), celle de GridMaster (web_power) : océan, estuaire, bassin d'Arcachon, lacs,
//  fleuves et affluents, pins des Landes, vignobles, 52 villes dont les 28 communes de Bordeaux Métropole, et quelques lieux connus.
//  Les données (donnees.js) se refont par outils/gironde.mjs.
// ─────────────────────────────────────────────────────────────
import { rectGrid } from '../engine/hex.js';
import { makeRng } from '../engine/noise.js';
import { GIRONDE as G } from './donnees.js';

/** Les villes de la carte : { nom, pop, cases: [[indice de case, quartier du moteur]…] }, le centre d'abord. */
const QUARTIER = { centre: 'centre', residentiel: 'residentiel', affaires: 'commerce', industriel: 'industrie', hopital: 'hopital', aeroport: 'aerodrome', port: 'port' };
export const VILLES_GIRONDE = G.villes.map(v => ({ nom: v.nom, pop: v.pop, cases: v.q.map(([i, q]) => [i, QUARTIER[q]]) }));
/** Les lieux hors des villes : nom, latitude, longitude, quartier du moteur (aucun : le relief suffit). */
export const LIEUX_GIRONDE = [['Dune du Pilat', 44.59, -1.213], ['Phare de Cordouan', 45.586, -1.173, 'phare'], ['Citadelle de Blaye', 45.14, -0.67, 'citadelle'], ['Centrale du Blayais', 45.256, -0.69, 'nucleaire']];

const BIOME = { m: 'shallow', l: 'shallow', f: 'forest', c: 'grass', p: 'grass', v: 'meadow', g: 'meadow', d: 'beach', '.': 'meadow' }, HAUT = { c: 0.42, d: 0.5 };
const TEINTE = { coniferes: 0x4f7036, feuillue: 0x678a3a, vigne: 0xa59a4c }, DEHORS = 0xcfc39c; // (le sol, pour lire de loin forêts et vignobles ; beige hors du département)

/** La grille de la carte (rectGrid : cellules h, biome, lake, coast, nature, teinte, sol, lon, lat), ses fleuves dans grid.chains (pour Rivers.build). */
export function carteGironde() {
  const g = rectGrid(G.cols, G.rows, 'gironde'), rng = makeRng('gironde');
  for (const c of g.cells) {
    const s = c.sol = G.sol[c.i], r = Math.floor(c.i / G.cols), k = rng();
    c.lon = G.lon0 + (c.i % G.cols + (r & 1) / 2) * G.dx; c.lat = G.lat1 - r * G.dy;
    c.h = HAUT[s] ?? 0.14; c.biome = BIOME[s]; c.lake = s === 'l'; c.temp = c.lake ? 0.1 : 0.5; c.moist = 0.5;
    c.nature = s === 'f' ? (c.lon > -0.39 && c.lat > 44.53 && k < 0.6 ? 'feuillue' : 'coniferes') : s === 'v' ? (k < 0.7 ? 'vigne' : 'prairie') : s === 'c' ? 'feuillue' : s === 'p' ? 'ble' : s === 'g' ? (k < 0.7 ? 'prairie' : 'verger') : ''; // (pins dans les Landes et le Médoc, feuillus à l'est de la Garonne)
    c.teinte = s === '.' ? DEHORS : TEINTE[c.nature];
  }
  // l'eau : −0,29 au bord et dans les lacs, puis de plus en plus profonde au large
  const eau = (c) => c.sol === 'm' || c.sol === 'l', large = new Map(g.cells.filter(c => !eau(c)).map(c => [c, 0]));
  for (const c of large.keys()) for (const n of c.n) if (n && !large.has(n)) large.set(n, large.get(c) + 1); // (une Map parcourt aussi ce qu'on lui ajoute)
  for (const c of g.cells) if (eau(c)) { const d = large.get(c); c.h = c.lake || d === 1 && c.n.some(n => n && !eau(n) && n.sol !== '.') ? -0.29 : -Math.min(1.6, 0.3 + 0.3 * d); if (c.h < -0.5) c.biome = 'deep'; }
  // un affluent s'arrête là où il rejoint un cours d'eau plus gros, un fleuve à la mer
  const pris = new Set();
  g.chains = [...G.fleuves].sort((a, b) => b.debit - a.debit).map(f => {
    const n = f.cases.findIndex(i => eau(g.cells[i]) || pris.has(i)), ch = n < 0 ? [...f.cases] : f.cases.slice(0, n + 1);
    for (const i of ch) { const c = g.cells[i]; if (eau(c)) continue; pris.add(i); c.h = 0.14; if (c.sol === 'f' || c.sol === 'c') c.biome = 'meadow'; }
    return Object.assign(ch, { nom: f.nom, large: f.debit > 300 ? 2 : f.debit > 50 ? 1.4 : 1 }); // (large : Rivers élargit les grands fleuves)
  });
  for (const c of g.cells) c.coast = c.h >= 0 && c.n.some(n => n && n.h < 0);
  return g;
}

/** La case d'un lieu (latitude, longitude), ou null hors de la carte. */
export function caseGironde(grid, lat, lon) {
  let b = null, bd = 0.5; // (plus loin qu'une demi-case : dehors)
  for (const c of grid.cells) { const d = ((c.lon - lon) / G.dx) ** 2 + 0.75 * ((c.lat - lat) / G.dy) ** 2; if (d < bd) { bd = d; b = c; } }
  return b;
}

/** Pose dans e.ville les quartiers des villes, les lieux et les fermes (la grille vient de carteGironde) ; rend les lieux { nom, cell, pop } où aller. */
export function villesGironde(e, grid) {
  const C = grid.cells, rng = makeRng('fermes'), rives = new Set(grid.chains.flat()), villes = new Set(VILLES_GIRONDE.flatMap(v => v.cases.map(([i]) => i)));
  const libre = (c) => c && c.h >= 0 && c.sol !== '.' && !rives.has(c.i) && !villes.has(c.i) && !c.building, lieux = [];
  for (const { nom, pop, cases } of VILLES_GIRONDE) {
    for (const [i, q] of cases) e.ville.poser(C[i], q, { etat: 'niveau' + (q === 'centre' ? (pop > 5e4 ? 3 : pop > 15e3 ? 2 : 1) : pop > 2e5 ? 2 : 1), animer: false });
    lieux.push({ nom, pop, cell: C[cases[0][0]] });
  }
  for (const [nom, lat, lon, q] of LIEUX_GIRONDE) {
    const ici = caseGironde(grid, lat, lon), autour = [ici, ...ici.n], cell = q === 'phare' ? ici : q ? autour.find(libre) : C.find(c => c.sol === 'd');
    if (q === 'phare') { cell.h = 0.14; cell.biome = 'beach'; cell.nature = ''; cell.coast = true; e.terrain.build(grid); } // (un îlot de sable au large)
    if (q) e.ville.poser(cell, q, { etat: 'niveau3', animer: false });
    lieux.push({ nom, pop: 0, cell });
  }
  for (const c of C) { const k = rng(); if (libre(c) && c.sol !== 'd' && k < ({ v: 0.4, p: 0.4, g: 0.15 }[c.sol] || 0) && !c.n.some(n => n && villes.has(n.i))) e.ville.poser(c, 'agricole', { etat: 'niveau1', specialites: c.sol === 'v' ? ['vignoble'] : [], animer: false }); }
  return lieux;
}
