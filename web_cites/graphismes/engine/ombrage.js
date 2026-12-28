// ─────────────────────────────────────────────────────────────
//  Ombrage gardé dans les modèles : combien de ciel voit chaque sommet (cours, ruelles, pieds de murs, dessous de toits), calculé une fois à
//  l'assemblage d'après un relevé des hauteurs du modèle. Écrit dans l'attribut « creux », que compacter range avec la couleur ; le shader des
//  surfaces (patchSurface) en assombrit la lumière du ciel, et un peu celle du soleil. Il se voit d'aussi loin qu'on veut, sans rien coûter par image.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';

const PAS = 0.025, COTE = 96, DEMI = COTE * PAS / 2; // le relevé : 96 × 96 cases autour du centre (un quartier fait 2 de large)
const RAYONS = [0.035, 0.08, 0.16], DX = Float64Array.from({ length: 8 }, (_, i) => Math.cos((i + 0.5) * Math.PI / 4)), DZ = Float64Array.from({ length: 8 }, (_, i) => Math.sin((i + 0.5) * Math.PI / 4));
const FIN = 0.2, ECART = 0.3; // un côté de triangle de sol plus long que FIN est coupé si l'ombre en son milieu s'écarte d'autant de celle qu'on devinerait de ses bouts
const H = new Float32Array(COTE * COTE), SOL = new Float32Array(COTE * COTE), ou = (v) => { const k = Math.floor((v + DEMI) / PAS); return k < 0 ? 0 : k >= COTE ? COTE - 1 : k; };
const GROS = COTE / 8, AUTOUR = new Float32Array(GROS * GROS); // la plus grande hauteur à moins de 0,2 (8 cases) d'un pavé de 8 × 8 cases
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

/** Le ciel vu d'un point de la surface de normale (nx, ny, nz) : 1 tout, 0 rien. */
function creux(px, py, pz, nx, ny, nz) {
  const y = py + 0.004, x = px + nx * 0.03, z = pz + nz * 0.03; // (un pas devant la surface : le mur ne se cache pas lui-même)
  if (ny > 0.7 && y >= AUTOUR[(ou(z) >> 3) * GROS + (ou(x) >> 3)]) return 1; // (un toit que rien ne dépasse)
  let ciel = 0, poids = 0;
  for (let i = 0; i < 8; i++) {
    const dx = DX[i], dz = DZ[i], w = Math.max(0, ny) + Math.max(0, nx * dx + nz * dz); if (w <= 0) continue;
    let s = 0; for (let j = 0; j < 3; j++) { const r = RAYONS[j]; const h = haut(x + dx * r, z + dz * r) - y; if (h > 0) { const v = h / Math.sqrt(h * h + r * r); if (v > s) s = v; } }
    ciel += w * (1 - s); poids += w;
  }
  let a = poids > 0 ? ciel / poids : 0.35; // (rien vers le ciel : un dessous)
  if (Math.abs(ny) < 0.7) { const d = y - haut(px + nx * 0.07, pz + nz * 0.07); if (d >= 0 && d < 0.14) a *= 0.62 + 0.38 * d / 0.14; } // (le pied d'un mur, contre le sol)
  if (ny > 0.3 && haut(px, pz) > y + 0.03) a = Math.min(a, 0.45); // (sous un auvent, un pont, un arbre)
  return a;
}

/** Coupe en deux, par leur plus long côté, les grands triangles de sol où l'ombre change. */
function decouper(g) {
  const N = g.attributes.normal.array, P = g.attributes.position.array, C = g.attributes.color.array, L2 = FIN * FIN, sP = [], sN = [], sC = [], garde = [];
  const l2 = (T, a, b) => (T[a] - T[b]) ** 2 + (T[a + 1] - T[b + 1]) ** 2 + (T[a + 2] - T[b + 2]) ** 2, ciel = (x, y, z) => { const k = ou(z) * COTE + ou(x); return SOL[k] >= 0 ? SOL[k] : (SOL[k] = creux(x, y, z, 0, 1, 0)); }; // (un sol : une fois par case)
  const change = (T, a, b) => { // (l'ombre, le long de ce côté)
    const l = l2(T, a, b); if (l <= L2) return false; const u = ciel(T[a], T[a + 1], T[a + 2]), v = ciel(T[b], T[b + 1], T[b + 2]), n = Math.min(8, Math.ceil(Math.sqrt(l) / FIN));
    for (let k = 1; k < n; k++) { const t = k / n; if (Math.abs(ciel(T[a] + (T[b] - T[a]) * t, T[a + 1] + (T[b + 1] - T[a + 1]) * t, T[a + 2] + (T[b + 2] - T[a + 2]) * t) - u - (v - u) * t) > ECART) return true; }
    return false;
  };
  for (let t = 0; t < P.length / 9; t++) {
    const o9 = 9 * t, uni = [0, 1, 2].every(i => C[o9 + i] === C[o9 + 3 + i] && C[o9 + i] === C[o9 + 6 + i]); if (N[o9 + 1] < 0.98 || Math.abs(P[o9 + 1]) > 0.12 || !uni) { garde.push(t); continue; }
    const pile = [P.slice(o9, o9 + 9)]; let coupe = false;
    while (pile.length) {
      const T = pile.pop(), d = [l2(T, 0, 3), l2(T, 3, 6), l2(T, 6, 0)], k = d[0] >= d[1] && d[0] >= d[2] ? 0 : d[1] >= d[2] ? 1 : 2;
      if (!change(T, 0, 3) && !change(T, 3, 6) && !change(T, 6, 0)) { if (!coupe) garde.push(t); else for (let i = 0; i < 9; i++) { sP.push(T[i]); sN.push(N[o9 + i % 3]); sC.push(C[o9 + i % 3]); } continue; }
      coupe = true; const a = 3 * k, b = (a + 3) % 9, o = (a + 6) % 9, m = [0, 1, 2].map(i => Math.fround((T[a + i] + T[b + i]) / 2)), S = (k) => [T[k], T[k + 1], T[k + 2]];
      pile.push([...S(a), ...m, ...S(o)], [...m, ...S(b), ...S(o)]);
    }
  }
  if (!sP.length) return;
  for (const [nom, src, x] of [['position', P, sP], ['normal', N, sN], ['color', C, sC]]) { const r = new Float32Array(9 * garde.length + x.length); garde.forEach((t, i) => r.set(src.subarray(9 * t, 9 * t + 9), 9 * i)); r.set(x, 9 * garde.length); g.setAttribute(nom, new THREE.BufferAttribute(r, 3)); }
}

/** geos : les géométries opaques d'un même modèle (sans index ; position, normal, color), posées dans le même repère. */
export function ombrager(geos) {
  H.fill(-1); SOL.fill(-1); for (const g of geos) relever(g.attributes.position.array);
  AUTOUR.fill(-1); for (let j = 0; j < COTE; j++) for (let i = 0; i < COTE; i++) { const h = H[j * COTE + i], a = i >> 3, b = j >> 3; for (let v = Math.max(0, b - 1); v <= Math.min(GROS - 1, b + 1); v++) for (let u = Math.max(0, a - 1); u <= Math.min(GROS - 1, a + 1); u++) if (h > AUTOUR[v * GROS + u]) AUTOUR[v * GROS + u] = h; }
  for (const g of geos) {
    decouper(g); const P = g.attributes.position.array, N = g.attributes.normal.array, out = new Uint8Array(P.length / 3);
    const val = (o) => Math.round(255 * (0.25 + 0.75 * creux(P[o], P[o + 1], P[o + 2], N[o], N[o + 1], N[o + 2]))); // (le fond d'une ruelle garde un peu de lumière, renvoyée par les murs)
    for (let i = 0, o = 0; i < out.length; i += 3, o += 9) {
      const petit = Math.abs(P[o] - P[o + 3]) < PAS && Math.abs(P[o] - P[o + 6]) < PAS && Math.abs(P[o + 1] - P[o + 4]) < PAS && Math.abs(P[o + 1] - P[o + 7]) < PAS && Math.abs(P[o + 2] - P[o + 5]) < PAS && Math.abs(P[o + 2] - P[o + 8]) < PAS;
      if (petit) { out[i] = out[i + 1] = out[i + 2] = i && Math.abs(P[o] - P[o - 9]) < PAS / 2 && Math.abs(P[o + 1] - P[o - 8]) < PAS / 2 && Math.abs(P[o + 2] - P[o - 7]) < PAS / 2 && N[o] === N[o - 9] && N[o + 1] === N[o - 8] && N[o + 2] === N[o - 7] ? out[i - 1] : val(o); continue; } // (plus petit qu'une case du relevé : une seule valeur)
      for (let k = 0; k < 3; k++) {
        const c = i + k, p = 3 * c; let v = 0;
        for (let j = c - 1, q = p - 3; j >= 0 && j > c - 6; j--, q -= 3) if (P[q] === P[p] && P[q + 2] === P[p + 2] && P[q + 1] === P[p + 1] && N[q] === N[p] && N[q + 1] === N[p + 1] && N[q + 2] === N[p + 2]) { v = out[j]; break; } // (le même sommet, juste avant)
        out[c] = v || val(p);
      }
    }
    g.setAttribute('creux', new THREE.BufferAttribute(out, 1));
  }
}
