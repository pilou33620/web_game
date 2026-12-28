// ─────────────────────────────────────────────────────────────
//  Ombrage gardé dans les modèles : combien de ciel voit chaque sommet (cours, ruelles, pieds de murs, dessous de toits), calculé une fois à
//  l'assemblage d'après un relevé des hauteurs du modèle. Écrit dans l'attribut « creux », que compacter range avec la couleur ; le shader des
//  surfaces (patchSurface) en assombrit la lumière du ciel, et un peu celle du soleil. Il se voit d'aussi loin qu'on veut, sans rien coûter par image.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';

const PAS = 0.025, COTE = 96, DEMI = COTE * PAS / 2; // le relevé : 96 × 96 cases autour du centre (un quartier fait 2 de large)
const RAYONS = [0.035, 0.08, 0.16], DIRS = Array.from({ length: 8 }, (_, i) => [Math.cos((i + 0.5) * Math.PI / 4), Math.sin((i + 0.5) * Math.PI / 4)]);
const FIN = 0.14; // le côté le plus long d'un triangle de sol : au-delà il est coupé, pour que l'ombre du pied des murs s'y dessine
const H = new Float32Array(COTE * COTE), ou = (v) => { const k = Math.floor((v + DEMI) / PAS); return k < 0 ? 0 : k >= COTE ? COTE - 1 : k; };
const haut = (x, z) => H[ou(z) * COTE + ou(x)];

function relever(P) {
  for (let p = 0; p < P.length; p += 9) {
    const ax = P[p], ay = P[p + 1], az = P[p + 2], bx = P[p + 3], by = P[p + 4], bz = P[p + 5], cx = P[p + 6], cy = P[p + 7], cz = P[p + 8];
    const i0 = ou(Math.min(ax, bx, cx)), i1 = ou(Math.max(ax, bx, cx)), j0 = ou(Math.min(az, bz, cz)), j1 = ou(Math.max(az, bz, cz)), D = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(D) < 1e-9 || (i0 === i1 && j0 === j1)) continue; // (un mur : son toit donne sa hauteur ; une miette : elle n'ombre rien)
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = (i + 0.5) * PAS - DEMI, z = (j + 0.5) * PAS - DEMI, u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / D, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / D;
      if (u < -0.01 || v < -0.01 || u + v > 1.01) continue;
      const y = u * ay + v * by + (1 - u - v) * cy, k = j * COTE + i; if (y > H[k]) H[k] = y;
    }
  }
}

/** Coupe en deux, par leur plus long côté, les grands triangles de sol : la règle ne regarde que ce côté, deux voisins le coupent donc au même endroit. */
function decouper(g) {
  const N = g.attributes.normal.array, P = g.attributes.position.array, C = g.attributes.color.array, L2 = FIN * FIN, sorties = { P: [], N: [], C: [] }, garde = [];
  const plat = (t) => N[9 * t + 1] > 0.98 && Math.abs(P[9 * t + 1]) < 0.12;
  const l2 = (T, a, b) => (T[a] - T[b]) ** 2 + (T[a + 1] - T[b + 1]) ** 2 + (T[a + 2] - T[b + 2]) ** 2;
  for (let t = 0; t < P.length / 9; t++) {
    const T0 = P.subarray(9 * t, 9 * t + 9); if (!plat(t) || Math.max(l2(T0, 0, 3), l2(T0, 3, 6), l2(T0, 6, 0)) <= L2) { garde.push(t); continue; }
    const pile = [[...T0]], n = N.subarray(9 * t, 9 * t + 3), c = C.subarray(9 * t, 9 * t + 3), uni = C[9 * t] === C[9 * t + 3] && C[9 * t] === C[9 * t + 6] && C[9 * t + 1] === C[9 * t + 4] && C[9 * t + 1] === C[9 * t + 7];
    if (!uni) { garde.push(t); continue; }
    while (pile.length) {
      const T = pile.pop(), d = [l2(T, 0, 3), l2(T, 3, 6), l2(T, 6, 0)], k = d[0] >= d[1] && d[0] >= d[2] ? 0 : d[1] >= d[2] ? 1 : 2;
      if (d[k] <= L2) { sorties.P.push(...T); for (let i = 0; i < 3; i++) { sorties.N.push(n[0], n[1], n[2]); sorties.C.push(c[0], c[1], c[2]); } continue; }
      const a = 3 * k, b = (a + 3) % 9, o = (a + 6) % 9, m = [(T[a] + T[b]) / 2, (T[a + 1] + T[b + 1]) / 2, (T[a + 2] + T[b + 2]) / 2], A = T.slice(a, a + 3), B = T.slice(b, b + 3), O = T.slice(o, o + 3);
      pile.push([...A, ...m, ...O], [...m, ...B, ...O]);
    }
  }
  if (!sorties.P.length) return;
  const joint = (s, x) => { const r = new Float32Array(9 * garde.length + x.length); garde.forEach((t, i) => r.set(s.subarray(9 * t, 9 * t + 9), 9 * i)); r.set(x, 9 * garde.length); return new THREE.BufferAttribute(r, 3); };
  const p = joint(P, sorties.P), n = joint(N, sorties.N), c = joint(C, sorties.C); g.setAttribute('position', p); g.setAttribute('normal', n); g.setAttribute('color', c);
}

/** geos : les géométries opaques d'un même modèle (sans index ; position, normal, color), posées dans le même repère. */
export function ombrager(geos) {
  H.fill(-1); for (const g of geos) { decouper(g); relever(g.attributes.position.array); }
  for (const g of geos) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3, out = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const o = 3 * i, nx = N[o], ny = N[o + 1], nz = N[o + 2], y = P[o + 1] + 0.004, x = P[o] + nx * 0.03, z = P[o + 2] + nz * 0.03; // (un pas devant la surface : le mur ne se cache pas lui-même)
      let ciel = 0, poids = 0;
      for (const [dx, dz] of DIRS) {
        const w = Math.max(0, ny) + Math.max(0, nx * dx + nz * dz); if (w <= 0) continue;
        let s = 0; for (const r of RAYONS) { const h = haut(x + dx * r, z + dz * r) - y; if (h > 0) s = Math.max(s, h / Math.hypot(h, r)); }
        ciel += w * (1 - s); poids += w;
      }
      let a = poids > 0 ? ciel / poids : 0.35; // (rien vers le ciel : un dessous)
      if (Math.abs(ny) < 0.7) { const sol = haut(x + nx * 0.04, z + nz * 0.04), d = y - sol; if (d >= 0 && d < 0.14) a *= 0.62 + 0.38 * d / 0.14; } // (le pied d'un mur, contre le sol)
      if (ny > 0.3 && haut(P[o], P[o + 2]) > y + 0.03) a = Math.min(a, 0.45); // (sous un auvent, un pont, un arbre)
      out[i] = Math.round(255 * (0.25 + 0.75 * a)); // (le fond d'une ruelle garde un peu de lumière, renvoyée par les murs)
    }
    g.setAttribute('creux', new THREE.BufferAttribute(out, 1));
  }
}
