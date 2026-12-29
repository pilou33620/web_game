// ─────────────────────────────────────────────────────────────
//  Ce qui relie deux quartiers : les tuyaux (chaleur d'une usine, eau d'une station d'épuration), le digesteur d'une ferme qui fait du gaz, et les lignes à haute tension.
//  Ils suivent les bords des cases, où il n'y a ni rue ni maison ; un tuyau enjambe la rue qu'il croise, un pylône se dresse tous les deux coins.
//  set({ tuyaux: [{ de, vers: [cases], id: 'chaleur' | 'eau' | 'gaz' }], lignes: [[case, case]] })
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { geoDe } from './models.js';
import { CORNERS } from './hex.js';

const O = new THREE.Object3D(), PI3 = Math.PI / 3, GRIS = 0xaeb6bd, PIED = 0x6a727a;
const TUBES = { chaleur: [[-0.014, 0xc9826a], [0.014, 0xb9c1c8]], eau: [[0, 0x6fa3cf]] };
/** Un bord de case (1 de long, le long de z) : à ras de terre, ou en portique au-dessus d'une rue. */
const bord = (id, arche) => () => geoDe(g => {
  const r = 0.0085, B = 0.03, H = 0.17, Z = 0.17; for (const [x, c] of TUBES[id]) {
    if (!arche) g.seg([x, B, -0.5], [x, B, 0.5], r, c, 6); else { const P = [[-0.5, B], [-Z, B], [-Z, H], [Z, H], [Z, B], [0.5, B]]; for (let k = 0; k < 5; k++) g.seg([x, P[k][1], P[k][0]], [x, P[k + 1][1], P[k + 1][0]], r, c, 6); for (const z of [-Z, Z]) for (const y of [B, H]) g.ball(r * 1.15, c, { x, y, z }, 1); }
  }
  for (const z of [-0.42, -0.25, 0.25, 0.42]) { g.box(0.05, 0.006, 0.009, GRIS, { y: B - 0.02, z }); for (const s of [-1, 1]) g.box(0.004, 0.08, 0.006, PIED, { x: s * 0.021, y: B - 0.09, z }); }
});
/** Le bout : du coin de la case vers son quartier, et le petit local où le tuyau rentre. */
const bout = (id) => () => geoDe(g => { for (const [x, c] of TUBES[id]) g.seg([x, 0.03, 0], [x, 0.03, 0.1], 0.0085, c, 6); g.box(0.07, 0.042, 0.046, 0xf0ebe0, { y: 0.004, z: 0.115 }); g.box(0.076, 0.006, 0.052, 0x8a939b, { y: 0.046, z: 0.115 }); g.box(0.016, 0.028, 0.003, TUBES[id][0][1], { x: -0.016, y: 0.004, z: 0.139 }); g.cyl(0.006, 0.006, 0.034, 8, GRIS, { x: 0.02, y: 0.05, z: 0.115 }); });
const digesteur = () => geoDe(g => { // deux cuves à bâche bombée, la torchère, le petit local
  for (const [x, r, c] of [[-0.075, 0.066, 0x5fa85a], [0.07, 0.05, 0x78bd6a]]) { g.cyl(r, r, 0.036, 20, 0xe6e0d2, { x }); g.add(new THREE.SphereGeometry(r * 1.02, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 1), c, { x, y: 0.036 }); g.cyl(r * 1.03, r * 1.03, 0.006, 20, 0x3f7a42, { x, y: 0.033 }); }
  g.seg([-0.075, 0.02, 0.066], [0.07, 0.02, 0.066], 0.006, 0xf2c23a); g.box(0.05, 0.034, 0.03, 0xd8d2c4, { x: 0.0, z: 0.09 }); g.box(0.056, 0.006, 0.036, 0x3f7a42, { x: 0.0, y: 0.034, z: 0.09 }); g.cyl(0.005, 0.005, 0.12, 6, GRIS, { x: 0.14 }); g.cone(0.009, 0.026, 6, 0xffb03a, { x: 0.14, y: 0.12 });
});
const pylone = () => geoDe(g => { // les bras le long de x, les fils partent le long de z
  const C = 0x8f99a3, w = 0.05; g.box(0.13, 0.25, 0.13, 0xb8b2a6, { y: -0.23 }); for (const x of [-1, 1]) for (const z of [-1, 1]) g.seg([x * w, 0.02, z * w], [x * 0.01, 0.62, z * 0.01], 0.0055, C);
  for (const y of [0.16, 0.3, 0.43]) { const k = w * (1 - y / 0.75); for (const s of [-1, 1]) { g.seg([-k, y, s * k], [k, y, s * k], 0.004, C); g.seg([s * k, y, -k], [s * k, y, k], 0.004, C); } } for (const s of [-1, 1]) for (const [y0, y1] of [[0.02, 0.16], [0.16, 0.3], [0.3, 0.43]]) { const a = w * (1 - y0 / 0.75), b = w * (1 - y1 / 0.75); g.seg([-a, y0, s * a], [b, y1, s * b], 0.0032, C); g.seg([s * a, y0, a], [s * b, y1, -b], 0.0032, C); }
  for (const [y, l] of [[0.5, 0.15], [0.59, 0.11]]) { g.seg([-l, y, 0], [l, y, 0], 0.006, C); for (const s of [-1, 1]) { g.seg([s * l, y, 0], [0, y + 0.045, 0], 0.0035, C); g.cyl(0.006, 0.006, 0.035, 6, 0x4f7f6a, { x: s * l * 0.95, y: y - 0.037 }); } } g.cone(0.012, 0.05, 4, C, { y: 0.62 });
});

export class Reseaux {
  constructor(engine) { this.e = engine; this.group = new THREE.Group(); this.group.name = 'reseaux'; engine.scene.add(this.group); this.geos = {}; this.vu = '[[],[],""]'; this.matFil = new THREE.LineBasicMaterial({ color: 0x3a424a, transparent: true, opacity: 0.75 }); }
  lots(nom, faire, L) { if (!L.length) return; const m = new THREE.InstancedMesh(this.geos[nom] ||= faire(), this.mat, L.length); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; L.forEach(([x, y, z, ry, rx = 0, s = 1], i) => { O.position.set(x, y, z); O.rotation.set(rx, ry, 0, 'YXZ'); O.scale.setScalar(s); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); this.group.add(m); }
  /** Le coin k de la case c : { x, z, y, cases } (partagé par trois cases, posé sur la plus haute). */
  coin(c, k) { const V = [c, c.n[(k + 5) % 6], c.n[k]].filter(Boolean); return { x: c.x + CORNERS[k][0], z: c.z + CORNERS[k][1], y: Math.max(0.01, ...V.map(v => v.h)), V, cle: Math.round((c.x + CORNERS[k][0]) * 40) + ',' + Math.round((c.z + CORNERS[k][1]) * 40) }; }
  /** Le plus court chemin de bord en bord, d'un coin de a à un coin de b : [coins] (vide : trop loin, ou coupé par la mer ou la montagne). */
  chemin(a, b, mer = false) {
    const buts = new Set(CORNERS.map((_, k) => this.coin(b, k).cle)), vus = new Map(), file = []; for (let k = 0; k < 6; k++) { const s = this.coin(a, k); s.de = null; if (!vus.has(s.cle)) { vus.set(s.cle, s); file.push(s); } }
    for (let i = 0; i < file.length && i < 6000; i++) {
      const s = file[i]; if (buts.has(s.cle)) { const L = []; for (let x = s; x; x = x.de) L.push(x); return L.reverse(); }
      for (const c of s.V) for (let k = 0; k < 6; k++) { const o = this.coin(c, k), d = Math.hypot(o.x - s.x, o.z - s.z); if (d > 1.02 || d < 0.5 || vus.has(o.cle)) continue; if (!mer && o.V.some(v => v.h < 0) && o.V.filter(v => v.h < 0).length > 1) continue; if (o.V.every(v => v.mont)) continue; o.de = s; vus.set(o.cle, o); file.push(o); }
    }
    return [];
  }
  set({ tuyaux = [], lignes = [] } = {}) {
    const G = this.e.grid, rues = G ? tuyaux.flatMap(t => [t.de, ...t.vers]).map(i => G.cells[i].n.map(v => (v?.road ? 1 : v?.building ? 2 : 0)).join('')).join() : '', vu = JSON.stringify([tuyaux, lignes, rues]); if (vu === this.vu) return; this.vu = vu; // (une rue de plus : un portique de plus)
    for (const o of [...this.group.children]) { this.group.remove(o); if (o.isInstancedMesh) o.dispose(); else o.geometry.dispose(); } if (!G) return; const B = this.e.buildings; this.mat = B.bodyMat.userData.plain || B.bodyMat;
    for (const id in TUBES) {
      const plats = [], arches = [], bouts = [], faits = new Set(), poses = new Set(), vers = (c, s) => { const k = c.i + ':' + s.cle; if (poses.has(k)) return; poses.add(k); bouts.push([s.x, c.h + 0.025, s.z, Math.atan2(c.x - s.x, c.z - s.z)]); };
      for (const t of tuyaux) if (t.id === id) for (const i of t.vers) { const a = G.cells[t.de], b = G.cells[i], L = this.chemin(a, b); if (!L.length) continue; vers(a, L[0]); vers(b, L.at(-1)); for (let k = 1; k < L.length; k++) this.troncon(L[k - 1], L[k], faits, plats, arches); }
      this.lots(id, bord(id, false), plats); this.lots(id + 'Arche', bord(id, true), arches); this.lots(id + 'Bout', bout(id), bouts);
    }
    this.lots('gaz', digesteur, tuyaux.filter(t => t.id === 'gaz').map(t => { const c = G.cells[t.de], gene = (v) => (!v ? 0 : v.road ? 2 : v.building ? 1 : 0); let k = 0; for (let j = 1; j < 6; j++) if (gene(c.n[j]) < gene(c.n[k])) k = j; const a = k * PI3; return [c.x + Math.cos(a) * 0.8 - Math.sin(a) * 0.31, c.h + 0.026, c.z + Math.sin(a) * 0.8 + Math.cos(a) * 0.31, -a - Math.PI / 2, 0, 0.75]; }));
    this.tendre(lignes);
  }
  /** Un bord de case entre deux coins : en portique si une rue y passe. */
  troncon(s, o, faits, plats, arches) {
    const k = [s.cle, o.cle].sort().join(); if (faits.has(k)) return; faits.add(k); const [a, b] = s.V.filter(v => o.V.includes(v)), rue = a && b && (a.road || b.road) && (a.road || a.building) && (b.road || b.building), y = Math.max(a?.h ?? 0, b?.h ?? 0, 0) + 0.02;
    (rue ? arches : plats).push([(s.x + o.x) / 2, y, (s.z + o.z) / 2, Math.atan2(o.x - s.x, o.z - s.z)]);
  }
  /** Les lignes à haute tension : un pylône tous les deux coins (et aux deux bouts), quatre fils qui pendent entre eux. */
  tendre(lignes) {
    const G = this.e.grid, pyl = new Map(), F = [], tendus = new Set();
    for (const [i, j] of lignes) {
      const L = this.chemin(G.cells[i], G.cells[j], true); if (!L.length) continue; const P = L.filter((_, k) => k % 2 === 0 || k === L.length - 1); if (P.length === 1) { pyl.set(P[0].cle, pyl.get(P[0].cle) || { ...P[0], a: 0 }); continue; }
      P.forEach((s, k) => { const u = P[Math.max(0, k - 1)], v = P[Math.min(P.length - 1, k + 1)]; if (!pyl.has(s.cle)) pyl.set(s.cle, { ...s, a: Math.atan2(v.x - u.x, v.z - u.z) }); });
      for (let k = 1; k < P.length; k++) { const a = pyl.get(P[k - 1].cle), b = pyl.get(P[k].cle), t = [a.cle, b.cle].sort().join(); if (tendus.has(t)) continue; tendus.add(t); const sens = Math.cos(a.a - b.a) < 0 ? -1 : 1;
        for (const [h, l] of [[0.463, 0.142], [0.553, 0.105]]) for (const s of [-1, 1]) { const A = [a.x + Math.cos(a.a) * l * s, a.y + h, a.z - Math.sin(a.a) * l * s], B = [b.x + Math.cos(b.a) * l * s * sens, b.y + h, b.z - Math.sin(b.a) * l * s * sens]; let p = A; for (let n = 1; n <= 6; n++) { const u = n / 6, q = [0, 1, 2].map(x => A[x] + (B[x] - A[x]) * u); q[1] -= 4 * u * (1 - u) * 0.09; F.push(...p, ...q); p = q; } } }
    }
    this.lots('pylone', pylone, [...pyl.values()].map(p => [p.x, p.y + 0.01, p.z, p.a])); if (F.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(F, 3)); this.group.add(new THREE.LineSegments(g, this.matFil)); }
  }
  update() { this.group.visible = !this.e.rig || this.e.rig.dist < 130; }
}
