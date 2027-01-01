// ─────────────────────────────────────────────────────────────
//  Les lignes à haute tension, d'une centrale à un quartier électrique, le long de cases où l'on ne bâtit pas : un petit poste clôturé contre chaque quartier (sur une plate-forme en mer), de grands pylônes
//  en retrait, au coin des cases (jamais sur une rue, qui passe au milieu), des boules orange et blanches là où les fils passent au-dessus d'une rue.
//  tendre(reseaux, [[centrale, …les cases suivies…, quartier]]) ; case.ligne : la place que prennent les postes, les pylônes et les fils, [[x, z, rayon, 1 : des fils]] ; une case qui la porte n'a ni maison ni arbre.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { geoDe } from './models.js';

const PI3 = Math.PI / 3, ACIER = 0x8f99a3, BETON = 0xb8b2a6, FIL = 0x3a424a, R = 0.74, COTE = 0.31, CLE = (x, z) => Math.round(x * 20) + ',' + Math.round(z * 20);
const PRISES = [[0.463, 0.142], [0.553, 0.105]]; // (où les fils tiennent aux bras d'un pylône : hauteur, écart)

export const pylone = () => geoDe(g => { // les bras le long de x, les fils partent le long de z
  const C = ACIER, w = 0.05; g.box(0.13, 0.25, 0.13, BETON, { y: -0.23 }); for (const x of [-1, 1]) for (const z of [-1, 1]) g.seg([x * w, 0.02, z * w], [x * 0.01, 0.62, z * 0.01], 0.0055, C);
  for (const y of [0.16, 0.3, 0.43]) { const k = w * (1 - y / 0.75); for (const s of [-1, 1]) { g.seg([-k, y, s * k], [k, y, s * k], 0.004, C); g.seg([s * k, y, -k], [s * k, y, k], 0.004, C); } } for (const s of [-1, 1]) for (const [y0, y1] of [[0.02, 0.16], [0.16, 0.3], [0.3, 0.43]]) { const a = w * (1 - y0 / 0.75), b = w * (1 - y1 / 0.75); g.seg([-a, y0, s * a], [b, y1, s * b], 0.0032, C); g.seg([s * a, y0, a], [s * b, y1, -b], 0.0032, C); }
  for (const [y, l] of [[0.5, 0.15], [0.59, 0.11]]) { g.seg([-l, y, 0], [l, y, 0], 0.006, C); for (const s of [-1, 1]) { g.seg([s * l, y, 0], [0, y + 0.045, 0], 0.0035, C); g.cyl(0.006, 0.006, 0.035, 6, 0x4f7f6a, { x: s * l * 0.95, y: y - 0.037 }); } } g.cone(0.012, 0.05, 4, C, { y: 0.62 });
});
/** Le poste, le quartier vers +x : la clôture et son portail, le portique où les fils arrivent, les isolateurs, deux transformateurs, la cabane bleue, le caniveau des câbles. */
export const poste = () => geoDe(g => {
  const w = 0.38, d = 0.4, V = [-0.11, -0.037, 0.037, 0.11], rouge = (x, y, z, n) => { for (let j = 0; j < n; j++) g.cyl(0.0068, 0.0068, 0.004, 8, 0xb5583a, { x, y: y + j * 0.009, z }); };
  g.box(w, 0.06, d, 0xc9c4b8, { y: -0.05 }); g.box(w - 0.024, 0.0125, d - 0.024, 0xa9a69e);
  const n = 8, pieu = (x, z) => g.box(0.004, 0.05, 0.004, 0x6f7a83, { x, z, y: 0.008 }); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) pieu((i / n - 0.5) * w * 0.98, s * d * 0.49); for (let i = 1; i < n; i++) { const z = (i / n - 0.5) * d * 0.98; pieu(-w * 0.49, z); if (Math.abs(i / n - 0.5) > 0.12) pieu(w * 0.49, z); }
  for (const y of [0.02, 0.036, 0.054]) { for (const s of [-1, 1]) { g.box(w * 0.98, 0.0018, 0.0018, 0x7c868f, { y, z: s * d * 0.49 }); g.box(0.0018, 0.0018, d * 0.36, 0x7c868f, { y, x: w * 0.49, z: s * d * 0.31 }); } g.box(0.0018, 0.0018, d * 0.98, 0x7c868f, { y, x: -w * 0.49 }); }
  { const x = -0.12, l = 0.15, y0 = 0.012; for (const s of [-1, 1]) { for (const k of [-1, 1]) g.seg([x + k * 0.028, y0, s * l], [x, y0 + 0.27, s * l], 0.0062, ACIER); g.box(0.08, 0.012, 0.034, BETON, { x, y: y0, z: s * l }); g.cone(0.007, 0.05, 4, ACIER, { x, y: y0 + 0.27, z: s * l }); } for (const y of [0.24, 0.265]) g.seg([x, y0 + y, -l - 0.02], [x, y0 + y, l + 0.02], 0.005, ACIER);
    for (let k = 0; k < 10; k++) g.seg([x, y0 + (k % 2 ? 0.265 : 0.24), -l + k * 0.03], [x, y0 + (k % 2 ? 0.24 : 0.265), -l + (k + 1) * 0.03], 0.003, ACIER); for (const z of V) { g.cyl(0.0035, 0.0035, 0.04, 6, 0x4f7f6a, { x, y: 0.212, z }); for (let j = 0; j < 4; j++) g.cyl(0.0085, 0.0085, 0.004, 8, 0x4f7f6a, { x, y: 0.217 + j * 0.008, z }); } }
  V.forEach((z, i) => { g.box(0.014, 0.05, 0.014, ACIER, { x: -0.045, y: 0.012, z }); rouge(-0.045, 0.064, z, 4); g.seg([-0.12, 0.212, z], [-0.045, 0.104, z], 0.002, FIL); g.seg([-0.045, 0.104, z], [0.038, 0.13, (i < 2 ? -0.1 : 0.035) + (i % 2 ? 0.02 : -0.02)], 0.002, FIL); });
  for (const z of [-0.1, 0.035]) { const x = 0.05, y = 0.012; g.box(0.09, 0.01, 0.112, BETON, { x, y, z }); g.box(0.05, 0.056, 0.07, 0x6f7f86, { x, y: y + 0.01, z }); for (let k = 0; k < 6; k++) for (const s of [-1, 1]) g.box(0.014, 0.044, 0.005, 0x87979e, { x: x + s * 0.032, y: y + 0.014, z: z - 0.028 + k * 0.011 }); g.add(new THREE.CylinderGeometry(0.011, 0.011, 0.05, 10).rotateX(Math.PI / 2), 0x9aa8ae, { x: x + 0.004, y: y + 0.088, z }); for (const k of [-1, 0, 1]) rouge(x - 0.012, y + 0.068, z + k * 0.022, 6); }
  { const x = 0.105, y = 0.012, z = 0.145; g.box(0.1, 0.055, 0.065, 0xf0ebe0, { x, y, z }); g.box(0.108, 0.007, 0.073, 0x3b74b8, { x, y: y + 0.055, z }); g.box(0.02, 0.036, 0.003, 0x5c6872, { x: x + 0.022, y, z: z - 0.0335 }); g.box(0.026, 0.014, 0.003, 0x9fd0e6, { x: x - 0.02, y: y + 0.026, z: z - 0.0335 }); g.box(0.016, 0.014, 0.0035, 0xffd23a, { x: x + 0.022, y: y + 0.018, z: z - 0.034 }); }
  for (let k = 0; k < 6; k++) g.box(0.024, 0.0095, 0.062, k % 2 ? 0xb9b4a8 : 0xd6d0c4, { x: 0.2 + k * 0.026, z: 0 });
});
const plateforme = () => geoDe(g => { g.box(0.44, 0.02, 0.46, 0x9aa3aa, { y: -0.075 }); for (const x of [-0.18, 0.18]) for (const z of [-0.19, 0.19]) { g.cyl(0.014, 0.014, 0.6, 10, 0xf2b52e, { x, y: -0.66, z }); g.cyl(0.02, 0.02, 0.012, 10, 0xd8dde0, { x, y: -0.088, z }); } for (const z of [-0.19, 0.19]) g.seg([-0.18, -0.22, z], [0.18, -0.09, z], 0.006, 0xf2b52e); });
const boule = () => geoDe(g => g.ball(0.019, 0xffffff, {}, 2));
const matFil = new THREE.MeshBasicMaterial({ color: 0x2f363d }), matLoin = new THREE.LineBasicMaterial({ color: FIL, transparent: true, opacity: 0.75 });

/** Où se dresse le pylône du bord k de la case c, côté s : un peu en dedans du coin ; un canal qui passe par là le repousse. */
function pied(Re, c, k, s) {
  const d = c.n[k], a = k * PI3, canal = (v, j) => Re.bords.get(v.i)?.has((j + 6) % 6), devant = canal(c, k) ? 0.16 : 0, cote = canal(c, k + s) || canal(d, k + 3 - s) ? 0.33 : 0.42, u = 0.866 - devant;
  return { x: c.x + Math.cos(a) * u - Math.sin(a) * cote * s, z: c.z + Math.sin(a) * u + Math.cos(a) * cote * s, y: Math.max(0.01, c.h, d.h) };
}
/** Un poste clôturé dans la case c, contre son bord k, du côté s ; il se range de l'autre côté si un canal ou un autre poste le gêne. */
function clore(Re, c, k, s, faits) {
  const cle = c.i + ':' + k; if (faits.has(cle)) return faits.get(cle); const a = k * PI3, r = R - (Re.bords.get(c.i)?.has(k) ? 0.2 : 0), lieu = (s) => ({ c, k, s, a, x: c.x + Math.cos(a) * r - Math.sin(a) * COTE * s, z: c.z + Math.sin(a) * r + Math.cos(a) * COTE * s, y: c.h < 0 ? 0.17 : Math.max(0.01, c.h) + 0.004 });
  const gene = (P) => Re.bords.get(c.i)?.has((k + P.s + 6) % 6) || [...faits.values()].some(o => o.c === c && Math.hypot(o.x - P.x, o.z - P.z) < 0.42), P = [s, -s].map(lieu).find(P => !gene(P)) || lieu(s);
  P.prises = [-0.11, -0.037, 0.037, 0.11].map(v => [P.x - Math.cos(a) * 0.12 - Math.sin(a) * v, P.y + 0.212, P.z - Math.sin(a) * 0.12 + Math.cos(a) * v]); faits.set(cle, P); return P;
}
export function tendre(Re, lignes) {
  const G = Re.e.grid, T = Re.e.roads?.traces, postes = new Map(), pyl = new Map(), tendus = new Set(), fils = [], boules = [], places = new Map(), place = (c, ...p) => { if (!places.has(c)) places.set(c, []); if (p.length) places.get(c).push(p); };
  for (const ids of lignes) {
    const L = ids.map(i => G.cells[i]), n = L.length - 2, K = L.slice(1).map((c, i) => L[i]?.n.indexOf(c)); if (n < 1 || K.some(k => !(k >= 0))) continue; const D = L.slice(1, -1); for (const c of D) { Re.suivis.add(c); place(c); }
    const k0 = (K[0] + 3) % 6, k1 = K[n]; let P = []; // (les pylônes : à gauche ou à droite de chaque bord franchi, au plus court)
    if (n === 1) { const c = D[0], [x, z] = (k1 - k0 + 6) % 6 === 3 ? [-Math.sin(k1 * PI3), Math.cos(k1 * PI3)] : [-Math.cos(k0 * PI3) - Math.cos(k1 * PI3), -Math.sin(k0 * PI3) - Math.sin(k1 * PI3)], l = Math.hypot(x, z) / 0.46; P = [{ x: c.x + x / l, z: c.z + z / l, y: Math.max(0.01, c.h) }]; }
    else { let rang = null; for (let i = 1; i < n; i++) { const O = [-1, 1].map(s => { const p = pied(Re, L[i], K[i], s), deja = pyl.has(CLE(p.x, p.z)) ? -0.3 : 0, av = rang ? rang.map(o => ({ o, d: o.d + Math.hypot(o.p.x - p.x, o.p.z - p.z) })) : [{ o: null, d: Math.hypot(L[0].x - p.x, L[0].z - p.z) }], m = av.reduce((a, b) => (b.d < a.d - 1e-6 ? b : a)); return { p, de: m.o, d: m.d + deja + (i === n - 1 ? Math.hypot(L.at(-1).x - p.x, L.at(-1).z - p.z) : 0) }; }); rang = O; } for (let o = rang[1].d < rang[0].d - 1e-6 ? rang[1] : rang[0]; o; o = o.de) P.unshift(o.p); }
    const cote = (c, k, p) => ((p.z - c.z) * Math.cos(k * PI3) - (p.x - c.x) * Math.sin(k * PI3) < 0 ? -1 : 1), A = clore(Re, D[0], k0, cote(D[0], k0, P[0]), postes), B = clore(Re, D.at(-1), k1, cote(D.at(-1), k1, P.at(-1)), postes);
    P = P.map((p, i) => { const cle = CLE(p.x, p.z), u = P[i - 1] || A, v = P[i + 1] || B; if (!pyl.has(cle)) { const a = Math.atan2(v.x - u.x, v.z - u.z); pyl.set(cle, { ...p, cle, a, prises: PRISES.flatMap(([h, l]) => [-1, 1].map(s => [p.x + Math.cos(a) * l * s, p.y + 0.01 + h, p.z - Math.sin(a) * l * s])) }); } return pyl.get(cle); });
    const S = [A, ...P, B]; for (let i = 1; i < S.length; i++) {
      const a = S[i - 1], b = S[i], t = [a.cle || a.c.i + ':' + a.k, b.cle || b.c.i + ':' + b.k].sort().join('|'); if (tendus.has(t)) continue; tendus.add(t); const vx = b.x - a.x, vz = b.z - a.z, l = Math.hypot(vx, vz);
      const rangs = (o) => [...o.prises].sort((p, q) => (p[0] - q[0]) * -vz + (p[2] - q[2]) * vx), U = rangs(a), V = rangs(b); // (de gauche à droite de la travée : les fils ne se croisent pas)
      let rue = null; for (const c of D) for (const piece of (c.road && T?.get(c)?.pieces) || []) for (let k = 1; k < piece.length && rue == null; k++) { const [x, z] = piece[k - 1], ex = piece[k][0] - x, ez = piece[k][1] - z, d = vx * ez - vz * ex; if (Math.abs(d) < 1e-9) continue; const u = ((x - a.x) * ez - (z - a.z) * ex) / d, w = ((x - a.x) * vz - (z - a.z) * vx) / d; if (u > 0 && u < 1 && w >= 0 && w <= 1) rue = u; }
      const creux = 0.052 * l, at = (p, q, u) => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - 4 * u * (1 - u) * creux, p[2] + (q[2] - p[2]) * u];
      U.forEach((p, j) => { fils.push(Array.from({ length: 9 }, (_, k) => at(p, V[j], k / 8))); if (rue != null) for (const o of [-0.17, 0, 0.17]) { const u = Math.min(0.94, Math.max(0.06, rue + o / l)); boules.push([...at(p, V[j], u), 0, 0, 1, (j + Math.round(o * 6)) % 2 ? 0xffffff : 0xf0592a]); } });
    }
    for (let i = 1, T = [A, ...P, B]; i < T.length; i++) for (let k = 0; k <= 7; k++) { const x = T[i - 1].x + (T[i].x - T[i - 1].x) * k / 7, z = T[i - 1].z + (T[i].z - T[i - 1].z) * k / 7; for (const c of D) if (Math.hypot(c.x - x, c.z - z) < 1.05) place(c, x, z, 0.15, 1); }
    for (const p of P) for (const c of D) if (Math.hypot(c.x - p.x, c.z - p.z) < 1.1) place(c, p.x, p.z, 0.08); for (const p of [A, B]) for (const [u, v] of [[-0.1, -0.1], [-0.1, 0.1], [0.1, -0.1], [0.1, 0.1], [0, 0]]) place(p.c, p.x + u * Math.cos(p.a) - v * Math.sin(p.a), p.z + u * Math.sin(p.a) + v * Math.cos(p.a), 0.13);
  }
  Re.lots('pylone', pylone, [...pyl.values()].map(p => [p.x, p.y + 0.01, p.z, p.a])); const Q = [...postes.values()].map(p => [p.x, p.y, p.z, -p.a]); Re.lots('poste', poste, Q); Re.lots('plateforme', plateforme, Q.filter((_, i) => [...postes.values()][i].c.h < 0)); Re.lots('boule', boule, boules);
  if (fils.length) { // de près, des fils ronds ; de loin, un trait d'un pixel, pour qu'ils ne clignotent pas
    const X = [], I = [], S = [], r = 0.0024; for (const F of fils) { const a = F[0], b = F.at(-1), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = -(b[2] - a[2]) / l * r, nz = (b[0] - a[0]) / l * r; F.forEach((p, k) => { const o = X.length / 3; X.push(p[0] + nx, p[1] - r * 0.6, p[2] + nz, p[0] - nx, p[1] - r * 0.6, p[2] - nz, p[0], p[1] + r, p[2]); if (!k) return; S.push(...F[k - 1], ...p); for (const [u, v] of [[0, 1], [1, 2], [2, 0]]) I.push(o - 3 + u, o - 3 + v, o + u, o + u, o - 3 + v, o + v); }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(X, 3)); g.setIndex(I); const m = new THREE.Mesh(g, matFil); m.userData.noAO = true; const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(S, 3)); Re.group.add(m, new THREE.LineSegments(t, matLoin));
  }
  // la place prise au sol : le décor, les maisons et les arbres d'alentour se refont quand elle change
  const cle = JSON.stringify([...places].map(([c, P]) => [c.i, P.map(p => p.map(x => Math.round(x * 100)))])); if (cle === (Re.places ?? '[]')) return; Re.places = cle; for (const c of Re.sous || []) delete c.ligne; Re.sous = [...places.keys()]; for (const [c, P] of places) c.ligne = P;
  const { roads, liaisons, vegetation } = Re.e; if (roads) roads.decorSale = true; if (liaisons) { liaisons.dirty = true; liaisons.attente = 3; } if (vegetation?.items?.length) vegetation.rebuild();
}
