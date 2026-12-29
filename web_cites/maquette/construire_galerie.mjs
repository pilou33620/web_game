// La galerie des nouveaux rendus, en un dossier à mettre en ligne tel quel.
//   node maquette/construire_galerie.mjs <dossier> [dossier de web_engine_3D, pour son esbuild]
import { cpSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const ICI = fileURLToPath(new URL('.', import.meta.url)), JEU = ICI + '../', [OUT, MOTEUR = JEU + '../../web_engine_3D'] = process.argv.slice(2);
if (!OUT) throw new Error('usage : node maquette/construire_galerie.mjs <dossier>');
mkdirSync(OUT + '/js', { recursive: true });
createRequire(MOTEUR + '/package.json')('esbuild').buildSync({ entryPoints: [ICI + 'galerie/galerie.js'], bundle: true, format: 'esm', minify: true, outfile: OUT + '/js/galerie.js', logLevel: 'warning' });
cpSync(JEU + 'graphismes/assets', OUT + '/assets', { recursive: true }); cpSync(ICI + 'galerie/vignettes', OUT + '/vignettes', { recursive: true });
writeFileSync(OUT + '/index.html', readFileSync(ICI + 'galerie/index.html', 'utf8').replace('/*TAILLE*/3e6', String(statSync(OUT + '/js/galerie.js').size)));
