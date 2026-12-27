// Refait les vignettes des quartiers (img/apercus/*.webp, 480 × 270) et leur liste (VUES, js/apercus.js) : le jeu lui-même, dans Chromium,
// pose chaque quartier à chaque niveau, avec chaque spécialité et chaque paire qu'il propose (js/regles.js), et le photographie.
// À relancer quand les modèles changent (graphismes/modeles).
//   node outils/apercus.mjs [débuts de noms, séparés par des virgules : seulement ces vues, sans toucher à la liste]
import { createRequire } from 'module';
import { createServer } from 'http';
import { readFile, writeFile, readdir, unlink } from 'fs/promises';
import { extname, join, normalize } from 'path';
import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright');
const RACINE = fileURLToPath(new URL('..', import.meta.url)), SORTIE = join(RACINE, 'img/apercus'), seulement = process.argv[2] || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.glb': 'model/gltf-binary' };
const PAGE = '<!doctype html><meta charset="utf-8"><style>html,body{margin:0;height:100%}#app{position:fixed;inset:0}</style><div id="app"></div><script type="module" src="/outils/apercus_page.js"></script>';
const srv = createServer(async (q, r) => {
  const p = decodeURIComponent(q.url.split('?')[0]); if (p === '/apercus') { r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end(PAGE); }
  try { const d = await readFile(join(RACINE, normalize(p))); r.writeHead(200, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(d); } catch { r.writeHead(404); r.end(); }
});
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 960, height: 540 } }), erreurs = [];
p.on('pageerror', e => erreurs.push(String(e.stack || e))); p.setDefaultTimeout(120000);
await p.goto(`http://127.0.0.1:${srv.address().port}/apercus`); await p.waitForFunction(() => window.vues);
const vues = (await p.evaluate(() => window.vues)).filter(v => seulement.split(',').some(d => v.startsWith(d)));
for (const [k, v] of vues.entries()) {
  let img, n = 0; do img = Buffer.from((await p.evaluate((v) => window.photo(v), v)).split(',')[1], 'base64'); while (img.length < 5000 && ++n < 4); // (sans GPU, une photo sort parfois vide)
  if (img.length < 5000) erreurs.push(`vignette vide : ${v}`); else await writeFile(join(SORTIE, v + '.webp'), img);
  if (k % 20 === 0) console.log(`${k + 1}/${vues.length} ${v}`);
}
await b.close(); srv.close();
if (erreurs.length) { console.error(erreurs.slice(0, 3).join('\n')); process.exit(1); }
if (!seulement) { // la liste, et les vignettes de ce qui n'existe plus
  for (const f of await readdir(SORTIE)) if (f.endsWith('.webp') && !vues.includes(f.slice(0, -5))) await unlink(join(SORTIE, f));
  const f = join(RACINE, 'js/apercus.js'), lignes = ['']; for (const v of [...vues].sort()) { const m = `'${v}', `; if ((lignes.at(-1) + m).length > 150) lignes.push(''); lignes[lignes.length - 1] += m; }
  await writeFile(f, (await readFile(f, 'utf8')).replace(/const VUES = new Set\(\[[\s\S]*?\]\);/, () => `const VUES = new Set([\n${lignes.map(l => '  ' + l.trim()).join('\n').replace(/,$/, '')}\n]);`));
}
console.log(`${vues.length} vignettes`);
