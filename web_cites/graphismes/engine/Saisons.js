// ─────────────────────────────────────────────────────────────
//  Les saisons au sol. L'automne : les feuilles tombent des arbres, couvrent peu à peu les pelouses et les trottoirs (U.uFeuilles, dessiné par shared.js) et s'entassent au bord des rues. Au printemps : les pétales des cerisiers, de la même façon (U.uPetales). Sous la neige : les
//  ornières des voitures dans les rues, les pas des passants sur les trottoirs. Les traces suivent la neige (U.uSnow), pas la saison : elles fondent avec elle ; les feuilles s'effacent dessous.
//  Tout est fait autour du point visé seulement (PORTEE), et rien de loin. e.saisons = e.add(new Saisons(e)), après e.roads, e.vehicles et e.particles.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { U, SAISON } from './shared.js';
import { Geo } from './models.js';
import { trottoirs, trajet, YAUTO } from './Avenues.js';
import { demiLargeurRoute } from './Buildings.js';

const PORTEE = 9, PRES = 16, TAS = 420, PAS_TAS = 0.55, CHUTE = 14; // cases autour du point visé ; distance de la caméra au-delà de laquelle rien n'est dessiné ; tas au plus ; un tas tous les… ; feuilles par seconde
const hasard = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
/** Un tas de feuilles : un petit dôme irrégulier, et des feuilles à plat autour et dessus. */
function tas(k, petales) {
  const g = new Geo(), C = petales ? [0xf0a8c4, 0xf8d0de, 0xe990b2, 0xfbe4ea, 0xf3b6cc] : [0xd9822b, 0xc99a34, 0xb5562a, 0x8f5a2a, 0xe0a83c], r = (n) => hasard(n + k * 31, k + 3);
  g.ball(1, petales ? 0xf0b4c8 : 0xa8602a, { y: -0.003, sx: 0.024, sy: 0.0085, sz: 0.0125 }, 2);
  for (let i = 0; i < 90; i++) { const a = r(i) * 6.2832, d = Math.sqrt(r(i + 60)) * 1.3, x = Math.cos(a) * d * 0.024, z = Math.sin(a) * d * 0.0125, h = Math.max(0, 1 - d * d), t = r(i + 120) * 6.2832; g.cyl(0.0031, 0.0031, 0.0005, 5, C[i % 5], { x, y: 0.0002 + Math.sqrt(h) * 0.0055, z, ry: t, rx: (r(i + 180) - 0.5) * 0.9, rz: (r(i + 240) - 0.5) * 0.9, sz: 0.62 }); }
  return g.build();
}
/** Ce qui assombrit la neige : ornières (vTrace 0) ou pas (1), multiplié à ce qui est dessous : juste de jour comme de nuit. */
const matTraces = () => new THREE.ShaderMaterial({
  uniforms: { uSnow: U.uSnow }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, toneMapped: false,
  vertexShader: 'attribute vec3 aT; varying vec3 vT; varying float vD; void main() { vT = aT; vec4 v = modelViewMatrix * vec4(position, 1.0); vD = -v.z; gl_Position = projectionMatrix * v; }',
  fragmentShader: `uniform float uSnow; varying vec3 vT; varying float vD; float h(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    void main() { float px = max(fwidth(vT.x), 1e-5), m;
      if (vT.z < 0.5) { float a = abs(vT.y), w = fwidth(vT.y), o = smoothstep(0.42 - w, 0.47 + w, a) * (1.0 - smoothstep(0.6 - w, 0.65 + w, a)), dents = 0.78 + 0.22 * smoothstep(0.3, 0.5, abs(fract(vT.x / 0.006 + a * 1.5) - 0.5) * 1.3); m = o * mix(0.9, dents, smoothstep(3.0, 6.0, 0.006 / px)) * (0.72 + 0.28 * sin(vT.x * 3.7) * sin(vT.x * 1.3 + 2.0)); }
      else { float s = vT.x / 0.0082, i = floor(s), c = mod(i, 2.0) * 2.0 - 1.0, L = vT.y - c * 0.3 - (h(i) - 0.5) * 0.2; vec2 q = vec2(fract(s) - 0.5, L * 0.62); float pied = 1.0 - smoothstep(0.75, 1.0, length(q / vec2(0.36, 0.17 + 0.06 * q.x))); m = mix(0.16 * (1.0 - smoothstep(0.3, 0.8, abs(vT.y))), pied * step(0.12, h(i + 7.0)), smoothstep(2.0, 5.0, 0.0082 / px)); }
      m *= smoothstep(0.25, 0.7, uSnow) * (1.0 - smoothstep(${(PRES - 5).toFixed(1)}, ${PRES.toFixed(1)}, vD)); gl_FragColor = vec4(mix(vec3(1.0), vT.z < 0.5 ? vec3(0.62, 0.66, 0.74) : vec3(0.56, 0.62, 0.74), m * 0.85), 1.0); }`,
});

export class Saisons {
  constructor(engine) { this.e = engine; this.ou = new THREE.Vector3(1e9, 0, 0); this.lieux = []; this.reste = 0; }
  /** Refait les tas et les traces autour du point visé. */
  semer(traces, feuilles) {
    const e = this.e, R = e.roads, T = e.rig.target, pres = (c) => Math.hypot(c.x - T.x, c.z - T.z) < PORTEE; this.ou.copy(T); this.vu = R.traces; this.avecTraces = traces; this.avecTas = feuilles;
    if (this.bords !== R.traces) { this.bords = R.traces; this.trottoirs = trottoirs(R); }
    const L = this.trottoirs.filter(x => pres(x.c)), W = demiLargeurRoute();
    // les tas : contre la bordure, là où le vent les pousse
    if (!this.tas) { this.tas = [0, 1].map(k => { const m = new THREE.InstancedMesh(tas(k), R.decorMat, TAS); m.userData.g = [m.geometry, tas(k, true)]; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = 'feuilles-mortes'; m.count = 0; e.scene.add(m); return m; }); }
    const O = new THREE.Object3D(), n = [0, 0]; this.lieux = [];
    if (feuilles) for (const x of L) { let s = 0, reste = hasard(x.P[0][0], x.P[0][1]) * PAS_TAS; for (let i = 1; i < x.P.length; i++) { const a = x.P[i - 1], b = x.P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6; s += l; if (s < reste) continue; s = 0; const h = hasard(b[0] * 3, b[1] * 7); reste = PAS_TAS * (0.6 + h * 0.9); if (h < 0.35 || !pres({ x: b[0], z: b[1] }) || R.traces.get(e.grid.at(b[0], b[1]))?.tronçons?.some(o => o.P.some(p => Math.hypot(p[0] - b[0], p[1] - b[1]) < o.demi + 0.003))) continue; // (jamais au milieu d'une rue qu'on traverse)
      const k = h > 0.68 ? 1 : 0, bord = (x.pieton ? 0 : 0.006) * (h > 0.5 ? 1 : -1); this.lieux.push([b[0], b[2], b[1]]); if (n[k] >= TAS) continue; O.position.set(b[0] - (b[1] - a[1]) / l * bord, b[2], b[1] + (b[0] - a[0]) / l * bord); O.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.PI / 2 + (h - 0.5) * 0.7; O.scale.setScalar(0.6 + h * 0.5); O.updateMatrix(); this.tas[k].setMatrixAt(n[k]++, O.matrix); } }
    this.tas.forEach((m, k) => { m.geometry = m.userData.g[U.uPetales.value]; m.count = n[k]; m.instanceMatrix.needsUpdate = true; });
    // les traces : des rubans le long des trajets (deux sens) et des trottoirs
    const P = [], A = [], ruban = (pts, large, genre, dy) => { let s = 0, av = null; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[Math.max(0, i - 1)], r = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1, nx = -(r[1] - q[1]) / l * large, nz = (r[0] - q[0]) / l * large; if (i) s += Math.hypot(p[0] - q[0], p[1] - q[1]); const c = [[p[0] + nx, p[2] + dy, p[1] + nz, s, 1], [p[0] - nx, p[2] + dy, p[1] - nz, s, -1]]; if (av) for (const v of [av[0], c[0], av[1], av[1], c[0], c[1]]) { P.push(v[0], v[1], v[2]); A.push(v[3], v[4], genre); } av = c; } };
    if (traces) {
      for (const [c] of R.traces) if (!c.pieton && pres(c)) for (const a of c.n) for (const b of c.n) if (a && b && a !== b && e.vehicles.passe(c, a) && e.vehicles.passe(c, b)) { const t = trajet(R, c, a, b); if (t) ruban(t.P.filter((_, i, l) => i % 2 === 0 || i === l.length - 1), W * 0.62, 0, YAUTO - 0.0004); }
      for (const x of L) for (const o of [-1, 1]) ruban(x.P.map((p, i, l) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / d * o * 0.0065, p[1] + (b[0] - a[0]) / d * o * 0.0065, p[2]]; }), 0.0048, 1, 0.0012);
    }
    this.rubans ||= (() => { const m = new THREE.Mesh(new THREE.BufferGeometry(), matTraces()); m.frustumCulled = false; m.renderOrder = 2; m.name = 'traces-neige'; e.scene.add(m); return m; })();
    this.rubans.geometry.dispose(); const g = this.rubans.geometry = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(A, 3)); this.rubans.userData.n = P.length;
  }
  update(dt) {
    const e = this.e, R = e.roads, T = e.rig?.target, neige = U.uSnow.value, printemps = SAISON.v === 1, tombe = printemps || SAISON.v === 3, F = U.uFeuilles; if (!T) return;
    if (!F.value) U.uPetales.value = printemps ? 1 : 0; const max = !tombe || U.uPetales.value !== (printemps ? 1 : 0) ? 0 : printemps ? 0.6 : 1; // (les feuilles s'en vont d'abord, les pétales viennent ensuite ; moins de pétales que de feuilles)
    F.value = F.value < max ? Math.min(max, F.value + dt * 0.04) : Math.max(max, F.value - dt * 0.15); // (elles tombent en une demi-minute, disparaissent en quelques secondes)
    const pres = R?.style === 'avenues' && R.traces && e.rig.dist < PRES, traces = pres && neige > 0.25, feuilles = pres && U.uFeuilles.value > 0.25 && neige < 0.6;
    if ((traces || feuilles) && (this.vu !== R.traces || this.avecTraces !== traces || this.avecTas !== feuilles || Math.hypot(T.x - this.ou.x, T.z - this.ou.z) > 2.5)) this.semer(traces, feuilles);
    if (this.rubans) this.rubans.visible = traces && this.rubans.userData.n > 0; if (this.tas) for (const m of this.tas) m.visible = feuilles && m.count > 0;
    // les feuilles qui tombent, des arbres des rues, des parcs et des bois
    if (!tombe || neige > 0.2 || !e.particles || !(e.rig.dist < PRES)) return; this.reste += dt * CHUTE;
    for (; this.reste >= 1; this.reste--) {
      const r = Math.min(6, 1 + e.rig.dist * 0.5), a = Math.random() * 6.2832, d = Math.sqrt(Math.random()) * r, l = Math.random() < 0.6 && this.lieux.length ? this.lieux[Math.floor(Math.random() * this.lieux.length)] : null, x = l ? l[0] + (Math.random() - 0.5) * 0.1 : T.x + Math.cos(a) * d, z = l ? l[2] + (Math.random() - 0.5) * 0.1 : T.z + Math.sin(a) * d; if (Math.hypot(x - T.x, z - T.z) > r) continue;
      const c = e.grid?.at(x, z); if (!c || c.h < 0 || (!l && !((!printemps && c.biome === 'forest') || (printemps ? /parc|campus|residentiel/ : /parc|reserve|residentiel/).test(c.building?.type || '')))) continue; e.particles.emit(printemps ? 'petale' : 'feuille', x, (l ? l[1] : c.h + 0.03) + 0.1 + Math.random() * 0.12, z);
    }
  }
}
