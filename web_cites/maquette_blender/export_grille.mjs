// Exporte la grille de l'archipel (cases, hauteurs, biomes, fleuves, centres des villes) pour la maquette Blender.
import { carteArchipel, ILES } from '../graphismes/archipel/carte.js';
import { BIOMES } from '../graphismes/engine/biomes.js';
import { writeFileSync } from 'node:fs';
const g = carteArchipel({ terrasses: true });
const fleuve = new Set(g.chains.flat());
const cells = g.cells.map(c => [c.q, c.r, +c.x.toFixed(3), +c.z.toFixed(3), +c.h.toFixed(3), c.biome, fleuve.has(c.i) ? 1 : 0, c.owner ? ILES.indexOf(c.owner) : -1]);
const iles = ILES.map(v => ({ nom: v.nom, x: v.x, z: v.z, rad: v.rad, centre: v.cell ? [v.cell.x, v.cell.h, v.cell.z, v.cell.q, v.cell.r] : null, R: v.R }));
const biomes = Object.fromEntries(Object.entries(BIOMES).map(([k, b]) => [k, ['#' + b.top.toString(16).padStart(6, '0'), '#' + b.side.toString(16).padStart(6, '0')]]));
const chaines = g.chains.map(ch => ch.map(i => [g.cells[i].q, g.cells[i].r]));
writeFileSync(new URL('./archipel.json', import.meta.url), JSON.stringify({ cells, iles, biomes, chaines }));
console.log(cells.length, 'cases', iles.find(i => i.nom === 'Bordeaux'));
