// ─────────────────────────────────────────────────────────────
//  Ce que cache le sous-sol, visible sur la carte : un affleurement par gisement (veine noire du charbon, roche rouge du fer, flaque de pétrole, croûte de sel du lithium…) et le fanion
//  du géologue. set([[case, matière]]) : les cases libres seulement ; les arbres qui poussaient dessus s'en vont.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { geoDe } from './models.js';
import { makeRng } from './noise.js';

const O = new THREE.Object3D(), R = 0.34, PI = Math.PI;
/** Par matière : la terre autour, la roche, sa veine, le fanion ; cristaux, flaque, tas. */
const M = {
  charbon: { terre: 0x6e665c, roche: 0x3c3a40, veine: 0x1c1c22, fanion: 0x2c2b31 }, fer: { terre: 0xb8714a, roche: 0xa04a30, veine: 0xd07a4a, fanion: 0xa8492e }, aluminium: { terre: 0xd8a878, roche: 0xc8683c, veine: 0xe8c8a0, fanion: 0xc8ced8, tas: true },
  petrole: { terre: 0x6a5a44, roche: 0x7a6a54, veine: 0x3a3230, fanion: 0x18181c, flaque: [0x3a3f52, 0x15151a] }, cuivre: { terre: 0xb8a080, roche: 0x4f9a86, veine: 0xe08a4a, fanion: 0xd9793a, cristal: 0x4fc0a8 },
  lithium: { terre: 0xeee8d8, roche: 0xf4f1ea, veine: 0xd8c8e8, fanion: 0xb09ad8, flaque: [0xdff0ec, 0x7fd0d0], cristal: 0xe8dcf8 }, uranium: { terre: 0xa8a070, roche: 0x77786a, veine: 0xc8d84a, fanion: 0xe8d23a, cristal: 0xc8f04a },
};
const galet = (r, rng, bosse = 0.18, n = 16) => { const P = [0, 0, 0]; const pts = Array.from({ length: n }, (_, i) => { const a = i / n * PI * 2, d = r * (1 - bosse + rng() * bosse * 2); return [Math.cos(a) * d, Math.sin(a) * d]; }), T = []; pts.forEach((p, i) => { const q = pts[(i + 1) % n]; T.push(...P, q[0], 0, q[1], p[0], 0, p[1]); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(T, 3)); g.computeVertexNormals(); return g; };
const affleurement = (id) => () => geoDe(g => {
  const d = M[id], r = makeRng('gisement ' + id); g.add(galet(R, r), d.terre, { y: 0.006 }); g.add(galet(R * 0.7, r), new THREE.Color(d.terre).multiplyScalar(0.86).getHex(), { y: 0.009 });
  if (d.flaque) { g.add(galet(R * 0.62, r, 0.12), d.flaque[0], { y: 0.012, x: 0.02 }); g.add(galet(R * 0.5, r, 0.12), d.flaque[1], { y: 0.0145, x: 0.02 }); for (let k = 0; k < 5; k++) g.ball(0.012 + r() * 0.008, d.flaque[id === 'petrole' ? 1 : 0], { x: 0.02 + (r() - 0.5) * 0.2, y: 0.014, z: (r() - 0.5) * 0.2 }, 1); }
  const n = d.flaque ? 9 : 12; for (let k = 0; k < n; k++) { const a = k * 2.4 + r(), q = d.flaque ? R * (0.68 + r() * 0.2) : R * Math.sqrt(k / n) * 0.78, s = d.flaque ? 0.026 + r() * 0.03 : 0.085 - k * 0.0045 + r() * 0.02, x = Math.cos(a) * q, z = Math.sin(a) * q; if (d.tas && k % 2) { g.cone(s * 1.3, s * 1.1, 9, d.roche, { x, y: 0, z }); continue; }
    g.add(new THREE.DodecahedronGeometry(s), k % 4 === 3 ? d.veine : d.roche, { x, y: s * 0.42, z, ry: r() * 6, sy: 0.85 }); if (k % 2 === 0) g.box(s * 1.5, s * 0.24, s * 1.36, d.veine, { x, y: s * 0.5, z, ry: a + 0.4, rz: 0.22 }); } // (la veine traverse la roche)
  if (d.cristal) for (let k = 0; k < 9; k++) { const a = k * 2.1 + 0.6, q = R * (0.25 + r() * 0.5), h = 0.05 + r() * 0.06; g.cone(0.011 + r() * 0.007, h, 5, d.cristal, { x: Math.cos(a) * q, y: 0.02 + (d.flaque ? 0 : 0.03), z: Math.sin(a) * q, rx: (r() - 0.5) * 0.7, rz: (r() - 0.5) * 0.7 }); }
  g.box(0.007, 0.24, 0.007, 0xd8b884, { x: R * 0.72, z: -R * 0.3 }); g.box(0.075, 0.045, 0.004, d.fanion, { x: R * 0.72 + 0.041, y: 0.19, z: -R * 0.3 }); g.box(0.075, 0.008, 0.005, 0xffffff, { x: R * 0.72 + 0.041, y: 0.208, z: -R * 0.3 });
});

export class Gisements {
  constructor(engine) { this.e = engine; this.group = new THREE.Group(); this.group.name = 'gisements'; engine.scene.add(this.group); this.geos = {}; this.vu = '[]'; }
  set(L = []) {
    const vu = JSON.stringify(L); if (vu === this.vu) return; this.vu = vu; for (const o of [...this.group.children]) { this.group.remove(o); o.dispose(); } const G = this.e.grid; if (!G) return; const B = this.e.buildings, rng = makeRng('gisements'), mat = B.bodyMat.userData.plain || B.bodyMat, S = new Set(L.map(([i]) => i));
    for (const c of G.cells) if (c.gisement !== S.has(c.i) && (c.gisement || S.has(c.i))) c.gisement = S.has(c.i); // (lu par src/modeles : rien ne pousse dessus)
    for (const id in M) { const C = L.filter(([, x]) => x === id); if (!C.length) continue; const m = new THREE.InstancedMesh(this.geos[id] ||= affleurement(id)(), mat, C.length); m.castShadow = m.receiveShadow = true; C.forEach(([i], k) => { const c = G.cells[i]; O.position.set(c.x, c.h + 0.004, c.z); O.rotation.set(0, (i % 6) * PI / 3, 0); O.scale.setScalar(0.95 + rng() * 0.25); O.updateMatrix(); m.setMatrixAt(k, O.matrix); }); m.computeBoundingSphere(); this.group.add(m); }
    const V = this.e.vegetation, reste = V.items.filter(it => !S.has(it.cell.i)); if (reste.length < V.items.length) { V.items = reste; V.rebuild(); }
  }
  update() { this.group.visible = !this.e.rig || this.e.rig.dist < 150; }
}
