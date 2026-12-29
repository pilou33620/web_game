// ─────────────────────────────────────────────────────────────
//  Le grand froid : des congères autour d'un quartier que personne n'a déneigé (elles barrent son entrée, un bonhomme de neige les garde), et des chasse-neige qui vont et viennent dans les rues.
//  set({ enneiges: [indices de cases], chasse: [indices de routes] }) ; la neige qui tombe et le sol blanc viennent de Weather.js.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { geoDe } from './models.js';
import { axeVers } from './Avenues.js';
import { makeRng } from './noise.js';

const PI3 = Math.PI / 3, O = new THREE.Object3D(), NEIGE = 0xf6fafd, OMBRE = 0xdfe9f2, ORANGE = 0xf08a24;
const congere = () => geoDe(g => { // un côté de case, le long de z : le tas du milieu barre la rue
  const r = makeRng('congere'); for (let k = 0; k < 13; k++) { const z = (k / 12 - 0.5) * 0.92, m = Math.exp(-z * z * 26), h = 0.012 + r() * 0.016 + m * 0.04; g.add(new THREE.SphereGeometry(1, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.045 + r() * 0.035 + m * 0.03, h, 0.05 + r() * 0.03), k % 3 ? NEIGE : OMBRE, { x: (r() - 0.5) * 0.08, z }); }
});
const bonhomme = () => geoDe(g => {
  g.ball(0.036, NEIGE, { y: 0.03 }); g.ball(0.026, NEIGE, { y: 0.08 }); g.ball(0.019, NEIGE, { y: 0.116 }); g.cone(0.005, 0.024, 6, 0xff8a2a, { y: 0.112, z: 0.028, rx: Math.PI / 2 }); g.cyl(0.021, 0.021, 0.004, 10, 0x2f3446, { y: 0.13 }); g.cyl(0.014, 0.014, 0.022, 10, 0x2f3446, { y: 0.132 });
  g.cyl(0.021, 0.021, 0.008, 10, 0xd8433a, { y: 0.096 }); for (const s of [-1, 1]) { g.ball(0.0032, 0x2f3446, { x: s * 0.007, y: 0.12, z: 0.0175 }, 0); g.seg([s * 0.02, 0.085, 0], [s * 0.062, 0.108, 0.006], 0.0024, 0x6a4a32); }
});
const chasseNeige = () => geoDe(g => { // la lame vers +z
  g.box(0.062, 0.012, 0.15, 0x3a4048, { y: 0.012 }); g.box(0.06, 0.05, 0.045, ORANGE, { y: 0.024, z: 0.04 }); g.box(0.054, 0.02, 0.047, 0x2b3646, { y: 0.05, z: 0.041 }); g.box(0.062, 0.006, 0.047, 0xf6f2e8, { y: 0.074, z: 0.04 });
  g.box(0.064, 0.04, 0.086, ORANGE, { y: 0.024, z: -0.034 }); g.box(0.054, 0.012, 0.074, NEIGE, { y: 0.062, z: -0.034 }); g.box(0.03, 0.02, 0.014, 0x5a6270, { y: 0.02, z: -0.084 });
  for (const s of [-1, 1]) { for (const z of [0.04, -0.012, -0.052]) g.cyl(0.013, 0.013, 0.012, 10, 0x22262c, { x: s * 0.03, y: 0.013, z, rz: Math.PI / 2 }); g.box(0.003, 0.012, 0.08, 0xffffff, { x: s * 0.0335, y: 0.04, z: -0.034 }); }
  g.box(0.116, 0.036, 0.008, 0xf6c52e, { y: 0.004, z: 0.086, ry: 0.32 }); for (const x of [-0.04, 0, 0.04]) g.box(0.014, 0.036, 0.009, 0xd8433a, { x, y: 0.004, z: 0.086 - x * 0.33, ry: 0.32 });
  for (let k = 0; k < 4; k++) g.ball(0.014 - k * 0.002, NEIGE, { x: 0.062 + k * 0.007, y: 0.008 + (k % 2) * 0.008, z: 0.07 - k * 0.018 }, 0);
});
const feu = () => geoDe(g => { g.cyl(0.007, 0.007, 0.01, 8, 0xffb03a, { y: 0.08, z: 0.04 }); });

export class Hiver {
  constructor(engine) { this.e = engine; this.group = new THREE.Group(); this.group.name = 'hiver'; engine.scene.add(this.group); this.geos = {}; this.vu = '[[],[]]'; this.matFeu = new THREE.MeshBasicMaterial({ vertexColors: true }); }
  lots(nom, faire, n, mat = this.mat) { const m = new THREE.InstancedMesh(this.geos[nom] ||= faire(), mat, n); m.frustumCulled = false; m.castShadow = m.receiveShadow = nom !== 'feu'; this.group.add(m); return m; }
  set({ enneiges = [], chasse = [] } = {}) {
    const vu = JSON.stringify([enneiges, chasse]); if (vu === this.vu) return; this.vu = vu; for (const o of [...this.group.children]) { this.group.remove(o); o.dispose(); } this.engins = null; const G = this.e.grid; if (!G) return;
    const B = this.e.buildings, rng = makeRng('hiver'), S = new Set(enneiges); this.mat = B.bodyMat.userData.plain || B.bodyMat;
    const cotes = enneiges.flatMap(i => { const c = G.cells[i]; return c.n.flatMap((v, k) => (v && v.h >= 0 && (!S.has(v.i) || v.i > i) ? [[c, k, v]] : [])); });
    if (cotes.length) { const m = this.lots('congere', congere, cotes.length); cotes.forEach(([c, k, v], n) => { const a = k * PI3, d = S.has(v.i) ? 0.866 : 0.83; O.position.set(c.x + Math.cos(a) * d, c.h + 0.02, c.z + Math.sin(a) * d); O.rotation.set(0, -a + (rng() < 0.5 ? Math.PI : 0), 0); O.scale.set(1, 0.8 + rng() * 0.6, 1); O.updateMatrix(); m.setMatrixAt(n, O.matrix); });
      const b = this.lots('bonhomme', bonhomme, enneiges.length); O.scale.setScalar(1.25); enneiges.forEach((i, n) => { const c = G.cells[i], a = (n % 6) * PI3 + PI3 / 2; O.position.set(c.x + Math.cos(a) * 0.88, c.h + 0.02, c.z + Math.sin(a) * 0.88); O.rotation.set(0, Math.PI / 2 - a, 0); O.updateMatrix(); b.setMatrixAt(n, O.matrix); }); }
    const P = chasse.flatMap(i => { const c = G.cells[i], V = c.n.filter(v => v?.road); return V.length ? [{ c, v: V[(rng() * V.length) | 0], p: rng() * 2 }] : []; }); if (P.length) this.engins = { P, m: this.lots('engin', chasseNeige, P.length), f: this.lots('feu', feu, P.length, this.matFeu) };
    this.update(0, this.e.time || 0);
  }
  update(dt, t) {
    if (!(this.group.visible = this.group.children.length > 0 && (!this.e.rig || this.e.rig.dist < 90)) || !this.engins) return; const { P, m, f } = this.engins, R = this.e.roads; if (this.traces !== R.traces) { this.traces = R.traces; for (const b of P) b.axe = null; }
    P.forEach((b, n) => { // (d'une rue à la voisine, sur la voie de droite ; au bout, demi-tour)
      const s = (t * 0.09 + b.p) % 2, va = s < 1, A = b.axe ||= axeVers(R, b.c, b.v), { x, y, z, tx, tz } = A.at((va ? s : 2 - s) * (A.L - 1)), k = va ? 1 : -1, file = A.demi < 0.06 ? A.demi / 2 : 0.06; // (− 1 : le bout droit ajouté par axeVers)
      O.position.set(x - tz * file * k, y + 0.034, z + tx * file * k); O.rotation.set(0, Math.atan2(tx * k, tz * k), 0); O.scale.setScalar(1); O.updateMatrix(); m.setMatrixAt(n, O.matrix); O.scale.setScalar((t * 2 + n * 0.37) % 1 < 0.55 ? 1 : 0.001); O.updateMatrix(); f.setMatrixAt(n, O.matrix);
    });
    m.instanceMatrix.needsUpdate = f.instanceMatrix.needsUpdate = true;
  }
}
