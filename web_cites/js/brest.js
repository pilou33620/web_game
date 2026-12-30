// ─────────────────────────────────────────────────────────────
//  L'île de Brest (Finistère ; sa rivière, la Penfeld, vient de graphismes/archipel/fleuves.js), ajoutée à la carte du jeu (carteArchipel du moteur, en terrasses) sans toucher au moteur :
//  une quatorzième île-ville, jouable comme les autres (S.carteDepuisGrille la lit dans ILES).
//  Et completerSauvegarde : une partie sauvegardée avant elle reçoit l'île, tenue par une IA.
// ─────────────────────────────────────────────────────────────
import { ILES, PALIERS } from '../graphismes/archipel/carte.js';
import { hexDistance } from '../graphismes/engine/hex.js';
import { TYPES } from '../graphismes/ville/donnees.js';
import { TRAIN } from '../graphismes/ville/simulation.js';
import { makeNoise2D, fbm } from '../graphismes/engine/noise.js';

const ECH = 21, COS = Math.cos(46.2 * Math.PI / 180); // (la projection de graphismes/archipel/carte.js)
const place = (lon, lat) => ({ x: (lon - 1.8) * COS * ECH, z: (46.2 - lat) * ECH });

/** Ajoute Brest à la grille g de carteArchipel (avant creerVille) et à ILES (à la fin : les autres îles gardent leur rang). Rend l'île. */
export function ajouterBrest(g) {
  if (ILES.some(v => v.nom === 'Brest')) return ILES.find(v => v.nom === 'Brest');
  const v = { nom: 'Brest', pop: 0.14, rot: 0.35, asp: [1.15, 0.8], rad: 11.5, mont: [], ...place(-4.49, 48.39) };
  const bruit = makeNoise2D('maquette:brest'), cr = Math.cos(v.rot), sr = Math.sin(v.rot);
  // la terre : une ellipse bruitée, seulement sur la mer libre (aucune case d'une autre île)
  const terre = new Set();
  for (const c of g.cells) {
    const dx = c.x - v.x, dz = c.z - v.z, x = dx * cr + dz * sr, z = -dx * sr + dz * cr;
    const f = Math.hypot(x / v.asp[0], z / v.asp[1]) / v.rad * (1 + 0.42 * fbm(bruit, c.x * 0.2, c.z * 0.2, 3));
    if (f < 1 && c.h < 0 && !c.owner) { c.owner = v; c.f = f; c.h = 0; terre.add(c); }
  }
  if (!terre.size) return null;
  // distance à la mer (1 : la côte) : un palier de plus par anneau, deux voisines ne diffèrent jamais de plus d'un palier
  const dMer = new Map(), file = [];
  for (const c of terre) if (c.n.some(n => !n || n.h < 0)) { dMer.set(c, 1); file.push(c); }
  for (let k = 0; k < file.length; k++) for (const n of file[k].n) if (n && terre.has(n) && !dMer.has(n)) { dMer.set(n, dMer.get(file[k]) + 1); file.push(n); }
  for (const c of terre) {
    const d = dMer.get(c) ?? 3;
    c.h = PALIERS[Math.min(2, d - 1)]; c.coast = d === 1;
    c.biome = c.coast && fbm(bruit, c.x * 0.3, c.z * 0.3, 2) > -0.1 ? 'beach' : c.moist > 0.58 ? 'forest' : c.moist > 0.46 ? 'meadow' : 'grass';
  }
  // le centre : la case la plus haute la plus proche du milieu
  v.cell = [...terre].sort((a, b) => (dMer.get(b) - dMer.get(a)) * 4 + Math.hypot(a.x - v.x, a.z - v.z) - Math.hypot(b.x - v.x, b.z - v.z))[0];
  v.R = 3;
  // la mer autour : moins profonde près de la nouvelle terre (même pente que carteArchipel), sans récif collé au rivage
  const dist = new Map([...terre].map(c => [c, 0])), f2 = [...terre];
  for (let k = 0; k < f2.length; k++) for (const n of f2[k].n) if (n && n.h < 0 && !dist.has(n) && dist.get(f2[k]) < 9) { dist.set(n, dist.get(f2[k]) + 1); f2.push(n); }
  for (const [n, d] of dist) {
    if (!d || n.estuaire) continue;
    const h = -(d <= 3 ? 0.12 + 0.1 * (d - 1) : Math.min(2.2, 0.5 + 0.2 * (d - 4)));
    if (h > n.h || (n.biome === 'reef' && d < 5)) { n.h = h; n.biome = h > -0.5 ? 'shallow' : 'deep'; }
    if (d === 1) for (const m of n.n) if (m && terre.has(m)) m.coast = true;
  }
  ILES.push(v);
  return v;
}

/** Le texte d'une sauvegarde complété, sur la carte d'aujourd'hui (graphismes/archipel/fleuves.js), des îles qu'elle n'a pas (Brest, pour une partie d'avant) : chacune telle qu'au début d'une
 *  partie, tenue par une IA (S : la simulation, carte : S.carteDepuisGrille). */
export function completerSauvegarde(texte, carte, S) {
  const m = S.renumeroter(JSON.parse(texte), carte), n = m.iles?.length ?? 0;
  if (!n) return texte;
  const neuf = JSON.parse(S.sauver(S.creerMonde(carte, m.joueur, m.alea || 1, { difficulte: m.difficulte, catastrophes: m.catastrophes, militaire: m.militaire, stades: m.stades, vie: m.vie })));
  for (let k = n; k < carte.iles.length; k++) {
    const ile = neuf.iles[k]; delete ile.dirigeant; m.iles.push(ile); // (son dirigeant : tiré au chargement, comme pour une partie d'avant les dirigeants)
    for (let a = 0; a < k; a++) m.rel[S.cle(a, k)] ??= neuf.rel[S.cle(a, k)] ?? 0;
  }
  deplacerVilles(m, carte);
  return JSON.stringify(m);
}

// ── Les parties sauvegardées avant ce tracé ──────────────────
/** Une partie d'avant (m : la sauvegarde lue, pas encore chargée), sur la carte d'aujourd'hui : le centre rejoint sa nouvelle case (son occupant
 *  prend l'ancienne), ce qui se trouverait dans l'eau va sur la case libre la plus proche, des routes gardent relié ce qui l'était. Une ligne de
 *  train coupée, ou un quartier sans place, est remboursé. Rien à changer : la partie reste telle quelle. */
export function deplacerVilles(m, carte) {
  const C = carte.cases, ecart = (a, b) => hexDistance(C[a], C[b]);
  m.iles.forEach((ile, k) => {
    const centre = ile.quartiers[0], ancien = centre.c, neuf = carte.iles[k].centre, defenses = ile.armee?.defenses || [], poses = [...ile.quartiers, ...defenses], va = new Map();
    const praticable = (c) => C[c].ile === k && (C[c].sol || C[c].fleuve), perdu = (o) => o !== centre && !C[o.c].sol && !(TYPES[o.type]?.enjambe && C[o.c].enjambe); // (un pont géant est chez lui sur la rivière)
    if (ancien === neuf && !poses.some(perdu) && !ile.routes.some(c => !praticable(c))) return;
    const relies = () => { const occ = new Set([...ile.quartiers.map(q => q.c), ...ile.routes]), vu = new Set([centre.c]); for (const c of vu) for (const n of C[c].v) if (occ.has(n)) vu.add(n); return vu; };
    const avant = relies(), servis = ile.quartiers.filter(q => avant.has(q.c));
    if (ancien !== neuf) {
      const o = poses.find(o => o.c === neuf); if (o) { o.c = ancien; va.set(neuf, ancien); }
      centre.c = neuf; va.set(ancien, neuf); ile.routes = ile.routes.filter(c => c !== neuf);
    }
    ile.routes = ile.routes.filter(praticable);
    const terre = new Set([centre.c]); for (const c of terre) for (const n of C[c].v) if (praticable(n)) terre.add(n); // (ce qu'une route peut atteindre)
    for (const o of poses.filter(perdu)) {
      const T = TYPES[o.type] || {}, pris = new Set([...poses.map(x => x.c), ...ile.routes]), prix = (c) => ecart(c, o.c) + (C[c].v.some(n => pris.has(n) && n !== o.c && C[n].sol) ? 0 : 3)
        + ((T.cote && !C[c].cote) || (T.fleuve && !C[c].bordFleuve) || (T.fertile && !C[c].fertile) ? 50 : 0);
      const l = [...terre].filter(c => C[c].sol && !pris.has(c)); if (!l.length) { // (une île pleine : remboursé)
        ile.tresor += T.cout || 0; for (const liste of [ile.quartiers, defenses, poses, servis]) if (liste.includes(o)) liste.splice(liste.indexOf(o), 1); continue;
      }
      const c = l.reduce((a, b) => (prix(b) < prix(a) ? b : a)); va.set(o.c, c); o.c = c;
    }
    for (const q of servis) { // un chemin jusqu'à la ville, par le moins de routes neuves
      const vu = relies(); if (vu.has(q.c)) continue;
      const de = new Map([[q.c, null]]); let but = null;
      for (const c of de.keys()) { if (vu.has(c)) { but = c; break; } for (const n of C[c].v) if (!de.has(n) && (n === centre.c || praticable(n)) && !defenses.some(d => d.c === n)) de.set(n, c); }
      for (let c = but; c != null; c = de.get(c)) if (!vu.has(c) && !poses.some(o => o.c === c) && !ile.routes.includes(c)) ile.routes.push(c);
    }
    const bati = new Set(ile.quartiers.map(q => q.c));
    ile.trains = (ile.trains || []).filter(l => { if (!va.has(l.a) && !va.has(l.b) && l.cases.every(c => c === l.a || c === l.b || (praticable(c) && !bati.has(c)))) return true; ile.tresor += TRAIN.base + l.cases.length * TRAIN.parCase; return false; });
    for (const x of m.missions || []) for (const f of ['de', 'vers']) if (va.has(x[f])) x[f] = va.get(x[f]);
    for (const x of m.evenements || []) if (x.ile === k && va.has(x.c)) x.c = va.get(x.c);
  });
}
