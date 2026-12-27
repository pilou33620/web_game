// La maquette des nouveautés, en un dossier à mettre en ligne tel quel : le jeu en un seul fichier, sa partie, les vignettes.
//   node maquette/construire.mjs <dossier> [dossier de web_engine_3D, pour son esbuild]
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const ICI = fileURLToPath(new URL('.', import.meta.url)), JEU = ICI + '../', [OUT, MOTEUR = JEU + '../../web_engine_3D'] = process.argv.slice(2);
if (!OUT) throw new Error('usage : node maquette/construire.mjs <dossier>');
const { buildSync } = createRequire(MOTEUR + '/package.json')('esbuild');
mkdirSync(OUT + '/js', { recursive: true });
buildSync({ entryPoints: [ICI + 'visite.js'], bundle: true, format: 'esm', minify: true, outfile: OUT + '/js/maquette.js', logLevel: 'warning' });
execFileSync('node', [ICI + 'partie.mjs', OUT + '/partie.json'], { stdio: 'inherit' });
cpSync(JEU + 'img/apercus', OUT + '/img/apercus', { recursive: true }); cpSync(JEU + 'graphismes/assets', OUT + '/assets', { recursive: true }); cpSync(ICI + 'attente.webp', OUT + '/attente.webp');
let h = readFileSync(JEU + 'index.html', 'utf8');
const remplacer = (a, b) => { if (h.split(a).length !== 2) throw new Error('introuvable, ou plusieurs fois : ' + a); h = h.replace(a, () => b); };
remplacer("<title>Cités de l'archipel</title>", `<title>Les nouveautés de l’archipel</title>
<meta name="claude:search" content="Maquette jouable d'un city builder en 3D : une visite guidée des nouveautés d'un jeu de villes sur un archipel. On y voit la mer qui monte, des coupures de courant, de vieilles usines transformées, l'été à la plage, des choix difficiles, le climat qui se réchauffe, le conseil des îles, la ville la nuit, les animaux qui reviennent et la vie étudiante, puis six merveilles et leur chantier étape par étape, des lignes de tram à régler, une tempête et ses secours, un feu de forêt, les courbes de la ville, les Jeux et les maires de quartier. Démo interactive, carte hexagonale en diorama.">
<link rel="stylesheet" href="visite.css">`);
remplacer(', viewport-fit=cover', ''); // (sans marges de sécurité, l'app Claude mettrait sa barre par-dessus celle du jeu)
remplacer('<script type="module" src="js/intro.js"></script>\n', ''); remplacer('<script type="module" src="js/jeu.js"></script>', `<script>addEventListener('load', () => setTimeout(() => import('./js/maquette.js'), 100)); // (la page d'abord, le jeu ensuite : l'app Claude abandonne une page qui tarde à répondre)</script>`);
writeFileSync(OUT + '/index.html', h); cpSync(ICI + 'visite.css', OUT + '/visite.css');
