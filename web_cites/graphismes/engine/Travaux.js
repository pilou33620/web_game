// ─────────────────────────────────────────────────────────────
//  Les rues usées (des trous, des fissures, des rustines) et les rues en travaux : la tranchée et ses tuyaux, les barrières, les cônes, les ouvriers, la pelle qui pivote et le rouleau qui va et
//  vient ; la nuit, des projecteurs éclairent les équipes de nuit. set({ usees: [cases], chantiers: [[case, de nuit]] })
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { geoDe } from './models.js';
import { voie } from './Buildings.js';
import { axeVers } from './Avenues.js';
import { mergeGeometries } from '../three/examples/jsm/utils/BufferGeometryUtils.js';

const O = new THREE.Object3D(), PI = Math.PI, JAUNE = 0xf2b83a, FER = 0x4b535e, ORANGE = 0xff7a2a, BLANC = 0xf6f4ee, ROUGE = 0xd8392f, Y = 0.034;
const cone = (g, x, z) => { g.box(0.017, 0.002, 0.017, 0x2f3238, { x, z }); g.cone(0.0065, 0.024, 8, ORANGE, { x, y: 0.002, z }); g.cyl(0.0033, 0.0043, 0.005, 8, BLANC, { x, y: 0.011, z }); };
const barriere = (g, x, z, w) => { for (const s of [-1, 1]) { g.box(0.003, 0.034, 0.003, FER, { x: x + s * w * 0.4, z }); g.box(0.003, 0.003, 0.022, FER, { x: x + s * w * 0.4, z }); } for (const y of [0.018, 0.029]) for (let k = 0; k < 6; k++) g.box(w / 6, 0.007, 0.003, k % 2 ? BLANC : ROUGE, { x: x + ((k + 0.5) / 6 - 0.5) * w, y, z }); };
const ouvrier = (g, x, z, ry = 0) => { g.box(0.009, 0.012, 0.006, 0x2f4a78, { x, z, ry }); g.box(0.011, 0.013, 0.008, ORANGE, { x, y: 0.012, z, ry }); g.box(0.0114, 0.0025, 0.0084, 0xf4f08a, { x, y: 0.017, z, ry }); g.ball(0.0052, 0xf0c8a0, { x, y: 0.03, z }, 1); g.cyl(0.0056, 0.006, 0.0035, 8, JAUNE, { x, y: 0.0325, z }); };
/** Une branche de rue en travaux, du milieu de la case (z = 0) vers sa voisine : la moitié droite est fermée. */
const zone = () => geoDe(g => {
  const X = 0.029; g.box(0.05, 0.0022, 0.24, 0x6a4a34, { x: X, z: 0.36 }); g.box(0.024, 0.0026, 0.21, 0x3a2a20, { x: X + 0.003, z: 0.36 }); for (const [x, c] of [[X - 0.004, 0x3f8fd8], [X + 0.009, 0xd97b38]]) g.cyl(0.004, 0.004, 0.2, 8, c, { x, y: 0.004, z: 0.26, rx: PI / 2 }); for (let k = 0; k < 7; k++) g.ball(0.006 + (k % 3) * 0.002, [0x7a5a40, 0x8f6a4a][k % 2], { x: X - 0.021, y: 0.002, z: 0.265 + k * 0.03 }, 1); // la tranchée et ses tuyaux
  g.box(0.05, 0.0024, 0.17, 0x26272b, { x: X, z: 0.575 }); g.box(0.05, 0.0028, 0.02, 0x3f3f46, { x: X, z: 0.5 }); // l'enrobé tout neuf
  barriere(g, X, 0.15, 0.056); barriere(g, X, 0.7, 0.056); for (let k = 0; k < 8; k++) cone(g, 0, 0.17 + k * 0.074); for (const z of [0.115, 0.735]) for (const s of [-1, 1]) cone(g, X + s * 0.018, z);
  ouvrier(g, X - 0.012, 0.225, 0.4); ouvrier(g, X + 0.016, 0.475, 2.2); ouvrier(g, X - 0.012, 0.495, -0.6); ouvrier(g, 0.012, 0.105, PI); g.box(0.0016, 0.02, 0.0016, 0xc89a64, { x: X + 0.01, y: 0.008, z: 0.467, rx: 0.5 });
  g.cone(0.017, 0.016, 9, 0xb8b0a0, { x: 0.078, z: 0.41 }); g.cone(0.014, 0.013, 9, 0x8a8078, { x: 0.079, z: 0.44 }); for (let k = 0; k < 5; k++) g.cyl(0.0042, 0.0042, 0.06, 8, 0x9ab0c0, { x: 0.07 + (k % 3) * 0.0086 + (k > 2 ? 0.0043 : 0), y: 0.004 + (k > 2 ? 0.0075 : 0), z: 0.5, rx: PI / 2 }); // du sable, des tuyaux qui attendent sur le trottoir
  g.box(0.003, 0.05, 0.003, FER, { x: 0.07, z: 0.08 }); g.add(new THREE.CylinderGeometry(0.02, 0.02, 0.003, 3).rotateX(PI / 2), ROUGE, { x: 0.07, y: 0.056, z: 0.078 }); g.add(new THREE.CylinderGeometry(0.0135, 0.0135, 0.0036, 3).rotateX(PI / 2), 0xffe27a, { x: 0.07, y: 0.056, z: 0.078 }); g.box(0.003, 0.009, 0.0042, 0x26262a, { x: 0.07, y: 0.052, z: 0.078 }); // le panneau
});
const pelle = () => geoDe(g => { for (const s of [-1, 1]) g.box(0.012, 0.012, 0.058, 0x2a2c30, { x: s * 0.017 }); g.box(0.036, 0.02, 0.04, JAUNE, { y: 0.013, z: -0.006 }); g.box(0.017, 0.022, 0.02, JAUNE, { x: -0.009, y: 0.03, z: 0.006 }); g.box(0.0175, 0.012, 0.0205, 0x2f3a48, { x: -0.009, y: 0.036, z: 0.006 }); g.box(0.02, 0.01, 0.014, FER, { x: 0.0, y: 0.032, z: -0.02 }); g.seg([0.01, 0.028, 0.014], [0.01, 0.075, 0.05], 0.0042, JAUNE); g.seg([0.01, 0.075, 0.05], [0.01, 0.036, 0.088], 0.0035, JAUNE); g.box(0.017, 0.014, 0.014, FER, { x: 0.01, y: 0.02, z: 0.088 }); });
const rouleau = () => geoDe(g => { for (const z of [-0.026, 0.026]) { g.cyl(0.0125, 0.0125, 0.042, 14, 0x9aa4ae, { x: 0.021, y: 0.0125, z, rz: PI / 2 }); } g.box(0.03, 0.012, 0.05, JAUNE, { y: 0.02 }); g.box(0.004, 0.026, 0.004, FER, { x: -0.013, y: 0.032, z: -0.012 }); g.box(0.004, 0.026, 0.004, FER, { x: 0.013, y: 0.032, z: -0.012 }); g.box(0.034, 0.003, 0.034, JAUNE, { y: 0.057, z: -0.006 }); g.box(0.01, 0.014, 0.008, ORANGE, { y: 0.032, z: -0.006 }); g.ball(0.0052, 0xf0c8a0, { y: 0.049, z: -0.006 }, 1); });
const projo = () => geoDe(g => { for (const [x, z] of [[0.074, 0.2], [0.074, 0.64]]) { g.box(0.022, 0.012, 0.016, JAUNE, { x, z }); g.cyl(0.0022, 0.003, 0.12, 6, FER, { x, y: 0.012, z }); g.box(0.005, 0.02, 0.04, FER, { x: x - 0.002, y: 0.125, z }); } });
const lampes = () => geoDe(g => { for (const z of [0.2, 0.64]) for (const s of [-1, 1]) g.box(0.003, 0.014, 0.014, 0xfff4cc, { x: 0.069, y: 0.128, z: z + s * 0.01 }); for (const z of [0.15, 0.7]) for (const s of [-1, 1]) g.ball(0.0042, 0xffa02a, { x: 0.029 + s * 0.024, y: 0.04, z }, 1); });
const halo = () => { const P = [], C = [], n = 24; for (const [z, r] of [[0.24, 0.17], [0.6, 0.17]]) for (let i = 0; i < n; i++) { const a = i / n * PI * 2, b = (i + 1) / n * PI * 2; P.push(0.03, 0.006, z, 0.03 + Math.cos(b) * r, 0.006, z + Math.sin(b) * r, 0.03 + Math.cos(a) * r, 0.006, z + Math.sin(a) * r); C.push(1, 0.9, 0.62, 0, 0, 0, 0, 0, 0); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
/** Une branche de rue usée : nids-de-poule et flaques, fissures, rustines. */
const trous = () => geoDe(g => {
  for (const [x, z, r] of [[0.026, 0.16, 0.015], [-0.03, 0.27, 0.012], [0.036, 0.4, 0.01], [-0.02, 0.49, 0.015], [0.022, 0.62, 0.012]]) { g.cyl(r, r, 0.0016, 9, 0x8f8a84, { x, z, sx: 1.25 }); g.cyl(r * 0.8, r * 0.8, 0.0022, 9, 0x2a2826, { x, z, sx: 1.25 }); g.cyl(r * 0.45, r * 0.45, 0.0026, 9, 0x7fa0b4, { x: x + 0.002, z, sx: 1.25 }); for (let k = 0; k < 4; k++) g.ball(0.0034, 0x6a6560, { x: x + Math.cos(k * 1.7) * r * 1.5, y: 0.001, z: z + Math.sin(k * 1.7) * r * 1.2 }, 0); }
  for (const [x0, z0, L] of [[0.02, 0.05, [[0.012, 0.05], [-0.008, 0.09], [0.014, 0.15]]], [-0.042, 0.36, [[0.012, 0.03], [0.002, 0.08], [0.02, 0.12]]], [0.02, 0.3, [[0.018, 0.03], [0.03, 0.08]]]]) { let p = [x0, 0.0016, z0]; for (const [dx, dz] of L) { const q = [x0 + dx, 0.0016, z0 + dz]; g.seg(p, q, 0.0016, 0x35322f, 4); p = q; } } g.box(0.04, 0.0018, 0.05, 0x45424a, { x: -0.03, z: 0.13, ry: 0.1 }); g.box(0.034, 0.0018, 0.036, 0x4c4850, { x: 0.028, z: 0.29, ry: -0.1 });
});

export class Travaux {
  constructor(engine) { this.e = engine; this.group = new THREE.Group(); this.group.name = 'travaux'; engine.scene.add(this.group); this.geos = {}; this.vu = ''; this.matLampe = new THREE.MeshBasicMaterial({ vertexColors: true }); this.matHalo = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); }
  /** Le dessin nom sur chacune des branches L, courbé le long de la rue. */
  long(nom, faire, L, mat = this.mat) {
    const G = this.geos[nom] ||= faire(), pos = G.attributes.position, nor = G.attributes.normal, m = new THREE.Mesh(mergeGeometries(L.map(b => {
      const e = Math.min(1, b.axe.demi / 0.06), g = G.clone(), P = g.attributes.position, N = g.attributes.normal;
      for (let i = 0; i < P.count; i++) { const x = pos.getX(i) * e, q = b.axe.at(pos.getZ(i)); P.setXYZ(i, q.x + q.tz * x, q.y + Y + pos.getY(i), q.z - q.tx * x); if (N) { const u = nor.getX(i), w = nor.getZ(i); N.setXYZ(i, q.tz * u + q.tx * w, nor.getY(i), q.tz * w - q.tx * u); } } return g;
    })), mat); m.castShadow = m.receiveShadow = mat === this.mat && nom !== 'trous'; this.group.add(m); return m;
  }
  engins(nom, faire, n) { const m = new THREE.InstancedMesh(this.geos[nom] ||= faire(), this.mat, n); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.group.add(m); return m; }
  /** Pose O sur la branche b, à (x, z) de son milieu. */
  sur(b, x = 0, z = 0, ry = 0) { const q = b.axe.at(z); x *= Math.min(1, b.axe.demi / 0.06); O.position.set(q.x + q.tz * x, q.y + Y, q.z - q.tx * x); O.rotation.set(0, Math.atan2(q.tx, q.tz) + ry, 0); O.updateMatrix(); return O.matrix; }
  set(quoi = {}) {
    const vu = JSON.stringify([quoi.usees, quoi.chantiers]); if (vu === this.vu) return; this.vu = vu; this.quoi = quoi; this.poser();
  }
  poser() {
    const { usees = [], chantiers = [] } = this.quoi || {}, G = this.e.grid, R = this.e.roads; this.traces = R?.traces; for (const o of [...this.group.children]) { this.group.remove(o); if (o.isInstancedMesh) o.dispose(); else o.geometry.dispose(); } this.C = null; if (!G || !R) return;
    const bras = (i) => { const c = G.cells[i]; return c.n.filter(v => v && voie(c, v)).sort((a, b) => (b.road ? 1 : 0) - (a.road ? 1 : 0)).map(v => ({ c, v, axe: axeVers(R, c, v) })); }, U = usees.flatMap(bras), C = chantiers.flatMap(([i, nuit]) => bras(i).slice(0, 1).map(b => ({ ...b, nuit }))), B = this.e.buildings; this.mat = B.bodyMat.userData.plain || B.bodyMat; O.scale.setScalar(1);
    if (U.length) this.long('trous', trous, U); if (!C.length) return; this.long('zone', zone, C); const P = C.filter(b => b.nuit);
    this.C = { C, p: this.engins('pelle', pelle, C.length), r: this.engins('rouleau', rouleau, C.length), f: P.length ? [this.long('projo', projo, P) && this.long('lampes', lampes, P, this.matLampe), this.long('halo', halo, P, this.matHalo)] : [] }; this.update(0, this.e.time || 0);
  }
  update(dt, t) {
    if (this.vu && this.traces !== this.e.roads?.traces) this.poser(); // (les rues ont été retracées)
    if (!(this.group.visible = this.group.children.length > 0 && (!this.e.rig || this.e.rig.dist < 90)) || !this.C) return; const { C, p, r, f } = this.C, nuit = this.e.ambiance?.s?.night || 0; O.scale.setScalar(1);
    C.forEach((b, i) => { const k = b.nuit || nuit < 0.5 ? t : 0; p.setMatrixAt(i, this.sur(b, 0.034, 0.325, Math.sin(k * 0.6 + i) * 0.45)); r.setMatrixAt(i, this.sur(b, 0.029, 0.58 + Math.sin(k * 0.45 + i * 2) * 0.055)); }); p.instanceMatrix.needsUpdate = r.instanceMatrix.needsUpdate = true; // (sans équipe de nuit, les engins dorment)
    for (const m of f) m.visible = nuit > 0.3; this.matHalo.opacity = nuit * 0.55;
  }
}
