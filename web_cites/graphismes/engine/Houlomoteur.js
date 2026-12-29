// ─────────────────────────────────────────────────────────────
//  Les machines à vagues, en mer : de longs serpents articulés que la houle plie, des bouées qui montent et descendent sur leur mât, des volets au ras de l'eau et la petite plateforme
//  d'où part le câble. set([[case, niveau de 1 à 3, 'actif' | 'chantier' | 'ferme', la houle de 0 à 1,4]]) : plus de machines à chaque niveau ; mer calme, elles bougent à peine.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { geoDe } from './models.js';

const O = new THREE.Object3D(), PI = Math.PI, ROUGE = 0xd8432f, JAUNE = 0xf2c23a, BLANC = 0xf4f6f8, FER = 0x4a5460, N = 5, L = 0.17;
const anneau = (g, r, x, y, z, col, axe = 'y') => g.cyl(r, r, 0.008, 14, col, { x, y, z, ...(axe === 'z' && { rx: PI / 2 }) });
const segment = () => geoDe(g => { // un maillon du serpent, le long de z
  g.cyl(0.03, 0.03, L - 0.034, 16, ROUGE, { z: -(L - 0.034) / 2, rx: PI / 2 }); for (const s of [-1, 1]) { g.cyl(0.0305, 0.0305, 0.012, 16, BLANC, { z: s * (L / 2 - 0.032) - 0.006, rx: PI / 2 }); g.cyl(0.021, 0.021, 0.02, 12, FER, { z: s * (L / 2 - 0.008) - 0.01, rx: PI / 2 }); }
  g.box(0.022, 0.004, L * 0.5, 0xb93a28, { y: 0.029 }); for (const z of [-0.03, 0, 0.03]) g.box(0.002, 0.012, 0.002, BLANC, { x: 0.01, y: 0.031, z }); g.box(0.002, 0.002, 0.064, BLANC, { x: 0.01, y: 0.042 });
});
const tete = () => geoDe(g => { g.cone(0.03, 0.05, 16, JAUNE, { z: 0, rx: PI / 2 }); g.cyl(0.003, 0.003, 0.06, 6, FER, { y: 0.02, z: 0.012 }); g.ball(0.006, 0xff5a3a, { y: 0.084, z: 0.012 }, 1); });
const mat = () => geoDe(g => { g.cyl(0.007, 0.01, 0.42, 10, BLANC, { y: -0.22 }); g.cyl(0.0102, 0.0102, 0.02, 10, ROUGE, { y: 0.15 }); g.box(0.03, 0.004, 0.03, FER, { y: 0.2 }); g.box(0.022, 0.003, 0.022, 0x2a5aa8, { y: 0.206, rx: 0.3 }); g.ball(0.006, 0xffd24a, { y: 0.218 }, 1); });
const flotteur = () => geoDe(g => { g.cyl(0.062, 0.05, 0.03, 20, JAUNE, { y: -0.012 }); g.cyl(0.052, 0.062, 0.016, 20, 0xf6d468, { y: 0.018 }); anneau(g, 0.0625, 0, 0.004, 0, ROUGE); g.cyl(0.02, 0.026, 0.026, 12, BLANC, { y: 0.034 }); for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; g.box(0.003, 0.016, 0.003, FER, { x: Math.cos(a) * 0.05, y: 0.032, z: Math.sin(a) * 0.05 }); } g.add(new THREE.TorusGeometry(0.05, 0.0018, 5, 24).rotateX(PI / 2), FER, { y: 0.05 }); });
const socle = () => geoDe(g => { for (const s of [-1, 1]) { g.cyl(0.012, 0.014, 0.26, 10, JAUNE, { x: s * 0.1, y: -0.2 }); g.box(0.03, 0.03, 0.03, FER, { x: s * 0.1, y: 0.03 }); } g.cyl(0.007, 0.007, 0.2, 8, FER, { x: 0.1, y: 0.045, rz: PI / 2 }); });
const volet = () => geoDe(g => { g.box(0.17, 0.1, 0.014, 0x3a8fb8, { y: -0.05 }); for (const x of [-0.06, 0, 0.06]) g.box(0.01, 0.104, 0.022, 0x2a6a90, { x, y: -0.052 }); g.cyl(0.013, 0.013, 0.18, 12, BLANC, { x: 0.09, y: 0.052, rz: PI / 2 }); });
const poste = () => geoDe(g => { // la petite plateforme électrique : quatre jambes, le poste, sa grue
  for (const x of [-1, 1]) for (const z of [-1, 1]) { g.cyl(0.011, 0.013, 0.34, 10, JAUNE, { x: x * 0.085, y: -0.2, z: z * 0.065 }); g.seg([x * 0.085, -0.02, z * 0.065], [-x * 0.085, 0.12, z * 0.065], 0.004, JAUNE); } g.box(0.22, 0.012, 0.18, FER, { y: 0.135 }); g.box(0.215, 0.003, 0.175, 0xb9bec4, { y: 0.147 });
  g.box(0.1, 0.06, 0.09, BLANC, { x: -0.04, y: 0.15 }); g.box(0.102, 0.014, 0.092, 0x3f8fd8, { x: -0.04, y: 0.186 }); g.box(0.108, 0.005, 0.098, 0xc8ced4, { x: -0.04, y: 0.21 }); for (const z of [-0.045, 0, 0.045]) { g.box(0.034, 0.036, 0.03, 0x7f8a94, { x: 0.06, y: 0.15, z }); for (const s of [-1, 1]) g.cyl(0.0035, 0.0045, 0.022, 6, 0xb8553c, { x: 0.06 + s * 0.009, y: 0.186, z }); }
  for (const z of [-0.088, 0.088]) g.box(0.215, 0.002, 0.002, JAUNE, { y: 0.17, z }); for (const x of [-0.106, 0.106]) g.box(0.002, 0.002, 0.176, JAUNE, { x, y: 0.17 }); for (let k = 0; k < 6; k++) for (const z of [-0.088, 0.088]) g.box(0.002, 0.022, 0.002, JAUNE, { x: (k / 5 - 0.5) * 0.21, y: 0.148, z });
  g.cyl(0.007, 0.008, 0.07, 8, JAUNE, { x: -0.09, y: 0.21, z: 0.07 }); g.seg([-0.09, 0.275, 0.07], [0.02, 0.33, 0.12], 0.004, JAUNE); g.seg([0.02, 0.33, 0.12], [0.02, 0.2, 0.12], 0.001, FER); g.box(0.03, 0.02, 0.07, 0xd8543c, { x: 0.15, y: -0.004 }); g.box(0.02, 0.018, 0.024, BLANC, { x: 0.15, y: 0.016, z: -0.012 }); // la vedette amarrée
});
const balise = () => geoDe(g => { g.cone(0.024, 0.07, 10, JAUNE, { y: 0.004 }); g.cyl(0.026, 0.022, 0.014, 10, JAUNE, { y: -0.008 }); g.box(0.0025, 0.03, 0.0025, FER, { y: 0.07 }); for (const r of [0.6, -0.6]) g.box(0.018, 0.003, 0.003, 0x2a2c30, { y: 0.1, rz: r }); });
const ecume = () => { const P = [], C = [], n = 14; const bout = (i) => { const u = i / n - 0.5, w = 0.02 * (1 - 4 * u * u); return [u * 0.62, u * u * 0.16, w]; }; for (let i = 0; i < n; i++) { const [x0, z0, w0] = bout(i), [x1, z1, w1] = bout(i + 1); P.push(x0, 0, z0 - w0, x0, 0, z0 + w0, x1, 0, z1 + w1, x0, 0, z0 - w0, x1, 0, z1 + w1, x1, 0, z1 - w1); } for (let i = 0; i < P.length / 3; i++) C.push(1, 1, 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g; };
/** Où vont les machines d'une case : serpents [x, z] (leur milieu), bouées, volets ; les premiers d'abord. */
const SERPENTS = [[-0.36, -0.2], [0.42, 0.18], [0.02, -0.5]], BOUEES = [[0.1, 0.2], [0.34, -0.4], [-0.12, 0.44], [-0.5, 0.34], [0.62, -0.18], [0.3, 0.6]], VOLETS = [[-0.42, 0.62], [-0.16, 0.7], [0.56, 0.52]], CAP = 0.35, ECUMES = 4;

export class Houlomoteur {
  constructor(engine) { this.e = engine; this.group = new THREE.Group(); this.group.name = 'houlomoteur'; engine.scene.add(this.group); this.geos = {}; this.vu = '[]'; this.matEcume = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }); }
  lots(nom, faire, n, mat = this.mat) { if (!n) return null; const m = new THREE.InstancedMesh(this.geos[nom] ||= faire(), mat, n); m.frustumCulled = false; m.castShadow = m.receiveShadow = nom !== 'ecume'; this.group.add(m); return m; }
  set(L = []) {
    const vu = JSON.stringify(L); if (vu === this.vu) return; this.vu = vu; for (const o of [...this.group.children]) { this.group.remove(o); o.dispose(); } this.P = null; const G = this.e.grid; if (!G || !L.length) return;
    const B = this.e.buildings, P = this.P = { s: [], b: [], v: [], p: [], e: [], m: {} }; this.mat = B.bodyMat.userData.plain || B.bodyMat;
    for (const [i, n, etat, h] of L) { const c = G.cells[i], f = etat === 'actif' ? 0.25 + 0.75 * h : 0.12, k = etat === 'chantier' ? 0 : n, at = ([x, z]) => ({ x: c.x + x, z: c.z + z, f, h }); P.p.push(at([0, 0])); P.s.push(...SERPENTS.slice(0, k).map(at)); P.b.push(...BOUEES.slice(0, k * 2).map(at)); P.v.push(...VOLETS.slice(0, k).map(at)); if (h > 0.35) for (let q = 0; q < ECUMES; q++) P.e.push({ ...at([0, 0]), q }); }
    const M = P.m; M.seg = this.lots('seg', segment, P.s.length * N); M.tete = this.lots('tete', tete, P.s.length); M.mat = this.lots('mat', mat, P.b.length); M.flot = this.lots('flot', flotteur, P.b.length); M.socle = this.lots('socle', socle, P.v.length); M.volet = this.lots('volet', volet, P.v.length); M.ecume = this.lots('ecume', ecume, P.e.length, this.matEcume);
    const poser = (m, V, ry = 0) => V.forEach((p, i) => { O.position.set(p.x, p.y || 0, p.z); O.rotation.set(0, ry, 0); O.scale.setScalar(1); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); poser(this.lots('poste', poste, P.p.length), P.p, 0.3); if (M.mat) poser(M.mat, P.b); if (M.socle) poser(M.socle, P.v, CAP);
    const C = P.p.flatMap(p => [0, 1, 2, 3, 4, 5].map(k => ({ x: p.x + Math.cos(k * PI / 3 + PI / 6) * 0.86, z: p.z + Math.sin(k * PI / 3 + PI / 6) * 0.86 }))); poser(this.lots('balise', balise, C.length), C); this.update(0, this.e.time || 0);
  }
  /** La hauteur de la houle, qui avance le long des serpents. */
  vague(x, z, t, f) { return Math.sin((x * Math.sin(CAP) + z * Math.cos(CAP)) * 9 - t * 1.7) * 0.034 * f; }
  update(dt, t) {
    if (!(this.group.visible = !!this.P && (!this.e.rig || this.e.rig.dist < 110)) || !this.P) return; const { s, b, v, e, m: M } = this.P, sx = Math.sin(CAP), cz = Math.cos(CAP); O.rotation.order = 'YXZ'; O.scale.setScalar(1);
    s.forEach((p, i) => { for (let k = 0; k <= N; k++) { const d = (k - (N - 1) / 2) * L, x = p.x + sx * d, z = p.z + cz * d, bout = k === N, w = bout ? d - L / 2 + 0.004 : d, y = this.vague(x, z, t, p.f), a = this.vague(x - sx * L / 2, z - cz * L / 2, t, p.f), c = this.vague(x + sx * L / 2, z + cz * L / 2, t, p.f); if (bout) { O.position.set(p.x + sx * w, a + 0.006, p.z + cz * w); } else O.position.set(x, y + 0.006, z); O.rotation.set(-Math.atan2(c - a, L), CAP, 0); O.updateMatrix(); if (bout) M.tete.setMatrixAt(i, O.matrix); else M.seg.setMatrixAt(i * N + k, O.matrix); } });
    b.forEach((p, i) => { O.position.set(p.x, this.vague(p.x, p.z, t, p.f * 1.5) + 0.012, p.z); O.rotation.set(0, 0, 0); O.updateMatrix(); M.flot.setMatrixAt(i, O.matrix); });
    v.forEach((p, i) => { O.position.set(p.x, 0.042, p.z); O.rotation.set(Math.sin(t * 1.7 - (p.x * sx + p.z * cz) * 9) * 0.6 * p.f, CAP, 0); O.updateMatrix(); O.matrix.multiply(BAS); M.volet.setMatrixAt(i, O.matrix); });
    e.forEach((p, i) => { const u = (t * 0.06 + p.q / ECUMES) % 1, d = (u - 0.5) * 1.5, l = ((p.q * 0.37) % 1 - 0.5) * 0.9; O.position.set(p.x + sx * d + cz * l, 0.012, p.z + cz * d - sx * l); O.rotation.set(0, CAP, 0); O.scale.set(1, 1, Math.sin(u * PI) * Math.min(1.4, p.h)); O.updateMatrix(); M.ecume.setMatrixAt(i, O.matrix); }); // (les crêtes blanches, quand la mer est formée)
    O.rotation.order = 'XYZ'; O.scale.setScalar(1); for (const m of Object.values(M)) if (m) m.instanceMatrix.needsUpdate = true;
  }
}
const BAS = new THREE.Matrix4().makeTranslation(0, -0.05, 0); // (le volet pend de son axe)
