// ─────────────────────────────────────────────────────────────
//  Les gros orages : l'eau brune qui monte dans les rues d'un quartier et ce qu'elle emporte (planches, bacs, chaises, une voiture à demi noyée), puis la boue et les débris qu'elle laisse, l'équipe qui
//  nettoie (son camion-pompe, son tuyau, ses balais), et la citerne d'un quartier, un fût de bois au coin du trottoir. (Le grand bassin : modeles/bassin.js.)
//  set({ noyes: [cases], boue: [[case, ce qui reste de 0 à 1]…], equipes: [cases], citernes: [cases] })
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { geoDe } from './models.js';
import { makeRng } from './noise.js';

const PI = Math.PI, PI3 = PI / 3, O = new THREE.Object3D(), C = new THREE.Color(), BOIS = 0xb8905c, SOMBRE = 0x7d5c38, FER = 0x4b535e, BLANC = 0xf4f6f8, JAUNE = 0xf2c23a, ORANGE = 0xf08a24, BOUE = [0x7c5e3e, 0x8d6c47, 0x6b5034];
const CAISSES = [0xd8433a, 0x3f7fc8, 0xf4f1ea, 0xf2c23a, 0x3f9a6a, 0x5a6270];
const planche = (g, x, y, z, l, ry, o = {}) => g.box(0.009, 0.003, l, o.c || BOIS, { x, y, z, ry, rx: o.rx || 0, rz: o.rz || 0 });
const bac = (g, x, y, z, c, ry, rx = 0) => { g.box(0.018, 0.028, 0.018, c, { x, y, z, ry, rx }); if (!rx) { g.box(0.02, 0.004, 0.021, 0x3a4048, { x, y: y + 0.028, z, ry }); } else g.box(0.02, 0.021, 0.004, 0x3a4048, { x: x + Math.sin(ry) * 0.032, y, z: z + Math.cos(ry) * 0.032, ry }); };
const chaise = (g, x, y, z, c, ry, rz) => { g.box(0.013, 0.002, 0.013, c, { x, y: y + 0.011, z, ry, rz }); g.box(0.013, 0.014, 0.002, c, { x: x - Math.sin(ry) * 0.006, y: y + 0.013, z: z - Math.cos(ry) * 0.006, ry, rz }); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.box(0.0016, 0.011, 0.0016, c, { x: x + a * 0.0055, y, z: z + b * 0.0055, rz }); };
const branche = (g, x, y, z, ry) => { const s = Math.sin(ry), c = Math.cos(ry); g.seg([x - s * 0.032, y, z - c * 0.032], [x + s * 0.03, y + 0.007, z + c * 0.03], 0.0026, 0x6a4a30); for (const [t, d] of [[0.1, 0.5], [0.5, -0.6], [0.85, 0.3]]) { const u = (t - 0.3) * 0.05, a = [x + s * u, y + 0.004, z + c * u], b = [a[0] + Math.sin(ry + d) * 0.02, y + 0.012, a[2] + Math.cos(ry + d) * 0.02]; g.seg(a, b, 0.0014, 0x6a4a30); g.ball(0.009, t > 0.6 ? 0x7f9a4c : 0x93a653, { x: b[0], y: b[1], z: b[2] }); } };
const pneu = (g, x, y, z, rx = PI / 2) => g.add(new THREE.TorusGeometry(0.0085, 0.0036, 7, 14), 0x2b2e34, { x, y, z, rx });
const voiture = () => geoDe(g => { g.box(0.042, 0.017, 0.096, 0xffffff, { y: 0.01 }); g.box(0.037, 0.0145, 0.05, 0x33424f, { y: 0.026, z: -0.004 }); g.box(0.038, 0.003, 0.044, 0xffffff, { y: 0.0405, z: -0.004 }); g.box(0.043, 0.004, 0.097, 0x3a4048, { y: 0.0085 }); for (const s of [-1, 1]) { for (const z of [-0.028, 0.03]) { g.cyl(0.0098, 0.0098, 0.008, 12, 0x22262c, { x: s * 0.0185 + 0.004, y: 0.0098, z, rz: PI / 2 }); g.cyl(0.0048, 0.0048, 0.0086, 8, 0xc4ccd4, { x: s * 0.0185 + 0.0043, y: 0.0098, z, rz: PI / 2 }); } g.box(0.009, 0.005, 0.002, 0xfff2c0, { x: s * 0.014, y: 0.018, z: 0.048 }); g.box(0.009, 0.005, 0.002, 0xd8433a, { x: s * 0.014, y: 0.018, z: -0.048 }); } });
const camion = () => geoDe(g => { // le camion-pompe, l'avant vers +z
  g.box(0.052, 0.01, 0.15, 0x3a4048, { y: 0.014 }); g.box(0.054, 0.05, 0.036, BLANC, { y: 0.02, z: 0.057 }); g.box(0.055, 0.017, 0.03, 0x2f3f50, { y: 0.046, z: 0.0605 }); g.box(0.055, 0.007, 0.037, ORANGE, { y: 0.03, z: 0.057 }); g.box(0.044, 0.006, 0.002, 0x3a4048, { y: 0.026, z: 0.0755 }); for (const s of [-1, 1]) g.box(0.009, 0.006, 0.002, 0xfff2c0, { x: s * 0.019, y: 0.035, z: 0.0755 });
  g.cyl(0.0255, 0.0255, 0.092, 20, ORANGE, { y: 0.05, z: -0.062, rx: PI / 2 }); for (const z of [-0.06, -0.03, 0, 0.028]) g.cyl(0.0263, 0.0263, 0.003, 20, BLANC, { y: 0.05, z, rx: PI / 2 }); g.box(0.05, 0.012, 0.1, FER, { y: 0.02, z: -0.018 }); g.box(0.014, 0.003, 0.082, BLANC, { y: 0.075, z: -0.016 }); for (const z of [-0.04, 0.004]) g.cyl(0.0075, 0.0075, 0.006, 10, FER, { y: 0.076, z });
  g.cyl(0.006, 0.006, 0.026, 10, 0x8a929c, { x: 0.012, y: 0.036, z: -0.084, rx: PI / 2 }); g.box(0.02, 0.02, 0.014, JAUNE, { x: -0.012, y: 0.026, z: -0.07 }); for (const s of [-1, 1]) { for (const z of [0.054, -0.02, -0.048]) { g.cyl(0.0132, 0.0132, 0.011, 12, 0x22262c, { x: s * 0.0225 + 0.0055, y: 0.0132, z, rz: PI / 2 }); g.cyl(0.0062, 0.0062, 0.0118, 8, 0xc4ccd4, { x: s * 0.0225 + 0.0059, y: 0.0132, z, rz: PI / 2 }); } g.box(0.003, 0.008, 0.05, JAUNE, { x: s * 0.0265, y: 0.022, z: 0.006 }); }
  { let p = [0.012, 0.04, -0.08]; for (const q of [[0.016, 0.03, -0.098], [0.032, 0.01, -0.112], [0.056, 0.007, -0.104], [0.072, 0.007, -0.08], [0.084, 0.011, -0.052]]) { g.seg(p, q, 0.0042, 0x3f7fc8, 6); p = q; } g.seg(p, [0.09, 0.024, -0.04], 0.0048, 0x2b2e34, 6); } // (son tuyau, jusqu'à la boue)
  const homme = (x, z, ry, casque) => { const s = Math.sin(ry), c = Math.cos(ry), P = (dx, dz) => ({ x: x + dx * c + dz * s, z: z - dx * s + dz * c }); for (const k of [-1, 1]) g.box(0.0052, 0.014, 0.006, 0x3a5a8a, { ...P(k * 0.0034, 0), y: 0.002, ry }); g.box(0.014, 0.014, 0.0085, ORANGE, { ...P(0, 0), y: 0.0155, ry }); g.box(0.0144, 0.0022, 0.0089, 0xf4f6d0, { ...P(0, 0), y: 0.021, ry }); g.ball(0.0056, 0xf0c8a0, { ...P(0, 0), y: 0.0345 }, 1); g.cyl(0.0052, 0.0066, 0.004, 8, casque, { ...P(0, 0), y: 0.037 }); for (const k of [-1, 1]) { const a = P(k * 0.0078, 0), b = P(k * 0.002, 0.011); g.seg([a.x, 0.027, a.z], [b.x, 0.019, b.z], 0.002, ORANGE); } const m = P(0, 0.006), e = P(0, 0.028); g.seg([m.x, 0.028, m.z], [e.x, 0.0035, e.z], 0.0011, BOIS); g.box(0.017, 0.004, 0.005, 0x2f6fb0, { x: e.x, y: 0.001, z: e.z, ry }); };
  homme(0.082, 0.012, 2.3, BLANC); homme(-0.075, -0.05, -1.1, JAUNE); homme(-0.07, 0.05, -2.2, JAUNE); homme(0.098, -0.062, -0.5, BLANC);
  for (const [x, z] of [[-0.05, 0.1], [0.05, 0.105], [-0.052, -0.112], [0.0, -0.135]]) { g.box(0.011, 0.0015, 0.011, ORANGE, { x, z }); g.cone(0.0044, 0.016, 8, ORANGE, { x, z }); g.cyl(0.0028, 0.0034, 0.003, 8, BLANC, { x, y: 0.0065, z }); }
});
const FAIRE = {
  // ce qui flotte : trois paquets, posés au ras de l'eau
  flotA: () => geoDe(g => { planche(g, 0, 0, 0, 0.07, 0.4); planche(g, 0.012, 0.0015, 0.006, 0.05, -0.7, { c: 0xa07a4a }); bac(g, 0.04, -0.008, -0.02, 0x3f9a6a, 0.6, 1.25); g.ball(0.0075, 0xd8433a, { x: -0.034, y: 0.002, z: 0.022 }, 1); }),
  flotB: () => geoDe(g => { branche(g, 0, -0.001, 0, 0.8); g.box(0.022, 0.014, 0.017, 0xd0a060, { x: 0.036, y: -0.005, z: 0.02, ry: 0.5, rz: 0.2 }); g.box(0.0224, 0.0016, 0.005, 0xf4efe2, { x: 0.0355, y: 0.0085, z: 0.02, ry: 0.5, rz: 0.2 }); planche(g, -0.034, 0, -0.018, 0.05, -0.3, { c: 0x9a7444 }); }),
  flotC: () => geoDe(g => { chaise(g, 0, -0.006, 0, 0xf4f1ea, 0.5, 0.5); chaise(g, 0.035, -0.008, 0.018, 0x3f7fc8, 2.2, -0.7); g.cyl(0.0085, 0.0085, 0.022, 10, 0x3f7fc8, { x: -0.03, y: -0.004, z: 0.012, rz: 1.45, ry: 0.4 }); planche(g, 0.01, 0, -0.03, 0.06, 1.3); }),
  ride: () => geoDe(g => { for (const [d, l, w] of [[0, 0.05, 0.0024], [0.011, 0.034, 0.0018], [-0.012, 0.026, 0.0016]]) for (let i = 0; i < 6; i++) { const u = (i / 5 - 0.5) * l; g.box(w * (1 - Math.abs(i - 2.5) * 0.22), 0.0005, l / 5, 0xe8dcb8, { x: d + Math.cos(u * 40) * 0.003, z: u }); } }), // (les filets clairs du courant)
  voiture, camion,
  coulee: () => geoDe(g => { // une nappe de boue : ses bords mous, ses bosses, l'eau qui reste au creux
    const r = makeRng('coulee'), rond = (k, y, c, dx = 0, dz = 0) => { const n = 18, S = Array.from({ length: n }, (_, i) => { const a = i / n * PI * 2, d = k * (0.8 + 0.16 * Math.sin(i * 1.7) + 0.1 * Math.cos(i * 2.9 + 1)); return new THREE.Vector2(dx + Math.cos(a) * d, dz + Math.sin(a) * d * 0.72); }); g.add(new THREE.ExtrudeGeometry(new THREE.Shape(S), { depth: y, bevelEnabled: false }).rotateX(-PI / 2), c); };
    rond(0.075, 0.0095, BOUE[1]); rond(0.056, 0.0112, BOUE[0], 0.004, -0.003); rond(0.026, 0.0119, 0xa8946c, -0.012, 0.006); for (let i = 0; i < 9; i++) { const a = r() * 6.28, d = 0.025 + r() * 0.035; g.add(new THREE.SphereGeometry(1, 7, 4, 0, PI * 2, 0, PI / 2).scale(0.008 + r() * 0.009, 0.004 + r() * 0.006, 0.008 + r() * 0.007), BOUE[i % 3], { x: Math.cos(a) * d, y: 0.0095, z: Math.sin(a) * d * 0.7 }); }
    for (let i = 0; i < 7; i++) { const a = r() * 6.28, d = 0.02 + r() * 0.05; g.ball(0.0025 + r() * 0.002, 0xb0a890, { x: Math.cos(a) * d, y: 0.011, z: Math.sin(a) * d * 0.7 }); }
  }),
  tasA: () => geoDe(g => { g.add(new THREE.SphereGeometry(1, 9, 5, 0, PI * 2, 0, PI / 2).scale(0.044, 0.01, 0.034), BOUE[0]); planche(g, 0, 0.008, 0, 0.076, 0.3, { rx: 0.12 }); planche(g, 0.008, 0.012, 0.004, 0.062, -0.8, { c: 0xa07a4a, rx: -0.2 }); planche(g, -0.012, 0.014, -0.004, 0.056, 1.4, { c: 0x94703e, rx: 0.28 }); g.box(0.034, 0.0085, 0.052, 0xe6dcc8, { x: 0.012, y: 0.012, z: -0.012, ry: 0.5, rz: 0.42 }); for (const k of [-0.014, 0, 0.014]) g.box(0.0346, 0.0088, 0.003, 0x9ab0c4, { x: 0.012 + Math.sin(0.5) * k, y: 0.012, z: -0.012 + Math.cos(0.5) * k, ry: 0.5, rz: 0.42 }); pneu(g, -0.03, 0.008, 0.018); pneu(g, -0.026, 0.0135, 0.02, 1.9); chaise(g, 0.036, 0.006, 0.02, 0xd8433a, 0.8, 0.9); }),
  tasB: () => geoDe(g => { g.add(new THREE.SphereGeometry(1, 9, 5, 0, PI * 2, 0, PI / 2).scale(0.04, 0.009, 0.036), BOUE[2]); branche(g, -0.01, 0.01, 0, 0.3); branche(g, 0.012, 0.012, 0.008, 1.9); g.box(0.022, 0.042, 0.02, 0xeef1f4, { x: 0.012, y: 0.004, z: -0.024, rz: 1.2, ry: 0.4 }); g.box(0.0225, 0.0012, 0.0205, 0xa8b2bc, { x: 0.0, y: 0.018, z: -0.024, rz: 1.2, ry: 0.4 }); bac(g, -0.032, 0.004, -0.018, 0x3f9a6a, 2.2, 1.45); bac(g, 0.036, 0.004, 0.018, 0x3f7fc8, 0.4, 1.4); planche(g, 0, 0.018, 0.012, 0.066, 1.1, { rx: 0.16 }); }),
  gyro: () => geoDe(g => { for (const s of [-1, 1]) g.cyl(0.0042, 0.0042, 0.007, 8, 0xffb03a, { x: s * 0.016, y: 0.0705, z: 0.056 }); }),
  // la citerne : un fût de bois cerclé, son couvercle vert, le tuyau de descente et le robinet
  citerne: () => geoDe(g => { g.box(0.03, 0.006, 0.03, 0xb9b2a4); g.lathe([[0.0105, 0], [0.0132, 0.012], [0.0132, 0.02], [0.011, 0.032]].map(([r, y]) => [r, y + 0.006]), 14, 0x9a7248); for (const y of [0.0115, 0.0315]) g.cyl(0.0128, 0.0128, 0.0018, 14, FER, { y }); g.cyl(0.0112, 0.012, 0.003, 14, 0x5a8a4a, { y: 0.038 }); g.cyl(0.003, 0.003, 0.003, 8, 0x47703a, { y: 0.041 }); g.cyl(0.0015, 0.0015, 0.05, 6, 0x9aa4ae, { x: -0.0145, y: 0.006 }); g.seg([-0.0145, 0.045, 0], [-0.004, 0.041, 0], 0.0015, 0x9aa4ae, 6); g.box(0.0022, 0.0022, 0.006, JAUNE, { y: 0.013, z: 0.0145 }); }),
};

export class Orages {
  constructor(engine) {
    this.e = engine; this.group = new THREE.Group(); this.group.name = 'orages'; engine.scene.add(this.group); this.geos = {}; this.vu = ''; this.flots = [];
    this.matEau = new THREE.MeshStandardMaterial({ color: 0xc2a670, roughness: 0.12, metalness: 0, transparent: true, vertexColors: true, depthWrite: false, side: THREE.DoubleSide }); this.matFeu = new THREE.MeshBasicMaterial({ vertexColors: true });
  }
  lots(nom, L, teinte) { // L : [x, y, z, angle, échelle = 1, roulis = 0]…
    if (!L.length) return null; const m = new THREE.InstancedMesh(this.geos[nom] ||= FAIRE[nom](), nom === 'gyro' ? this.matFeu : this.mat, L.length); m.frustumCulled = false; m.castShadow = nom !== 'coulee' && nom !== 'gyro' && nom !== 'ride'; m.receiveShadow = nom !== 'gyro';
    L.forEach((p, i) => { this.poser(m, i, p); if (teinte) m.setColorAt(i, C.setHex(teinte(i))); }); this.group.add(m); return m;
  }
  poser(m, i, [x, y, z, a, s = 1, rz = 0], dy = 0, da = 0) { O.position.set(x, y + dy, z); O.rotation.set(0, a + da, rz, 'YXZ'); O.scale.setScalar(s); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }
  set(etat = {}) {
    const { noyes = [], boue = [], equipes = [], citernes = [] } = this.etat = etat; this.rues = this.e.modeles?.versionRues;
    const vu = JSON.stringify([noyes, boue, equipes, citernes, noyes.length + boue.length + equipes.length + citernes.length && this.rues]); if (vu === this.vu) return; this.vu = vu; for (const o of [...this.group.children]) { this.group.remove(o); if (o.isInstancedMesh) o.dispose(); else o.geometry.dispose(); }
    this.flots = []; this.feux = null; const G = this.e.grid; if (!G) return; const B = this.e.buildings; this.mat = B.bodyMat.userData.plain || B.bodyMat;
    // une place dans les rues du quartier, au hasard r : à l'écart e du milieu de la chaussée (1 : son bord) ; sans rue connue, dans celle qui fait le tour de la case
    const rue = (c, r, e, y = 0.018) => {
      const V = (this.e.modeles?.rues(c) || []).flatMap(({ pts, demi }) => pts.slice(1).map((q, i) => [pts[i], q, demi, Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1])])).filter(v => v[3] > 1e-4), L = V.reduce((t, v) => t + v[3], 0);
      for (let n = 0; n < 9 && L; n++) { let u = r() * L; const [p, q, d, l] = V.find(v => (u -= v[3]) <= 0) || V[0], f = r(), nx = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l; if (Math.hypot(p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f) < 0.8) return [c.x + p[0] + (q[0] - p[0]) * f + nx * d * e, c.h + y, c.z + p[1] + (q[1] - p[1]) * f + nz * d * e, Math.atan2(q[0] - p[0], q[1] - p[1])]; }
      const a = Math.floor(r() * 6) * PI3, w = (r() - 0.5) * 0.7, d = 0.706 + e * 0.03; return [c.x + Math.cos(a) * d - Math.sin(a) * w, c.h + y, c.z + Math.sin(a) * d + Math.cos(a) * w, -a];
    }, part = (c) => Math.min(1, (this.e.modeles?.rues(c) || []).reduce((t, { pts }) => t + pts.slice(1).reduce((l, q, i) => l + Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]), 0), 0) / 3 || 1), // (peu de rues : moins de débris, pas un tas)
      hasard = (c, sel) => makeRng(sel + c.i);
    const N = noyes.map(i => G.cells[i]).filter(Boolean); if (N.length) {
      const cases = new Set(N); for (const c of N) for (const v of c.n) if (v?.road && !v.river && v.h >= 0 && v.h <= c.h + 0.03) cases.add(v); // (l'eau descend dans les rues d'à côté, jamais plus haut)
      this.eau = new THREE.Mesh(this.e.littoral.nappe([...cases], new Set([...cases].map(c => c.i))), this.matEau); this.eau.renderOrder = 3; this.group.add(this.eau);
      const F = { flotA: [], flotB: [], flotC: [] }, V = [], W = []; for (const c of N) { const r = hasard(c, 'flot'), n = part(c); for (let k = 0; k < 14 * n; k++) { const p = rue(c, r, (r() - 0.5) * 2.4, 0.055); p[3] = r() * 6.28; p[4] = 0.95 + r() * 0.35; F[['flotA', 'flotB', 'flotC'][k % 3]].push(p); } for (let k = 0; k < 26 * n; k++) { const p = rue(c, r, (r() - 0.5) * 3, 0.0555); p[4] = 0.8 + r() * 0.9; W.push(p); } for (let k = 0; k < 3 * n; k++) { const p = rue(c, r, (r() - 0.5) * 0.8, 0.031); p[3] += (r() - 0.5) * 1.4; p[5] = 0.16 + r() * 0.12; p[4] = 1; V.push(p); } }
      this.lots('ride', W);
      for (const k in F) this.flots.push([F[k], this.lots(k, F[k])]); this.flots.push([V, this.lots('voiture', V, i => CAISSES[i % CAISSES.length])]);
    }
    const D = boue.map(([i, f]) => [G.cells[i], Math.min(1, Math.max(0.15, f))]).filter(([c]) => c); if (D.length) {
      const M = [], T = { tasA: [], tasB: [] }, V = []; for (const [c, f] of D) { const r = hasard(c, 'boue'), n = part(c) * f; // (les mêmes places d'un mois à l'autre : la rue se vide peu à peu)
        for (let k = 0; k < 34; k++) { const p = rue(c, r, (r() - 0.5) * 1.7, 0.0165); p[3] += PI / 2 + (r() - 0.5) * 0.8; p[4] = 0.7 + r() * 0.65; if (k < 34 * n) M.push(p); }
        for (let k = 0; k < 8; k++) { const p = rue(c, r, (k % 4 < 2 ? 1 : -1) * (0.45 + r() * 0.35), 0.02); p[3] = r() * 6.28; p[4] = 0.75 + r() * 0.3; if (k < 8 * n) T[k % 2 ? 'tasB' : 'tasA'].push(p); }
        if (f > 0.6) { const p = rue(c, r, 0, 0.064); p[3] += 0.5; p[4] = 1; p[5] = PI + 0.12; V.push(p); } // (celle-là s'est retournée)
      }
      this.lots('coulee', M); for (const k in T) this.lots(k, T[k]); this.lots('voiture', V, i => CAISSES[(i * 2 + 1) % CAISSES.length]);
    }
    const E = equipes.map(i => G.cells[i]).filter(Boolean).map(c => rue(c, hasard(c, 'equipe'), 0.1, 0.022)); this.lots('camion', E); if (E.length) this.feux = [E, this.lots('gyro', E)];
this.lots('citerne', citernes.map(i => G.cells[i]).filter(Boolean).map(c => { const M = this.e.modeles?.mur(c); if (M) return [c.x + M[0], c.h + 0.022, c.z + M[1], PI - M[2]]; const p = rue(c, hasard(c, 'citerne'), 1.55, 0.022); return p; })); // (au pied d'un mur, sous sa gouttière)
    this.update(0, this.e.time || 0);
  }
  update(dt, t) {
    if (this.etat && this.rues !== this.e.modeles?.versionRues) return this.set(this.etat); // (les rues viennent d'être retracées)
    if (!(this.group.visible = this.group.children.length > 0 && (!this.e.rig || this.e.rig.dist < 90))) return;
    for (const [L, m] of this.flots) { if (!m) continue; L.forEach((p, i) => this.poser(m, i, p, Math.sin(t * 1.3 + i * 1.7) * 0.0022, Math.sin(t * 0.4 + i) * 0.14)); m.instanceMatrix.needsUpdate = true; }
    if (this.feux) this.feux[1].visible = (t * 2) % 1 < 0.55;
  }
}
