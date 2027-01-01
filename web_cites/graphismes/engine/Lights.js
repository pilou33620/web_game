// ─────────────────────────────────────────────────────────────
//  La lumière de la ville la nuit : lampadaires, rues des quartiers et bâtiments.
//  Une carte de lumière vue du dessus, autour du point visé, lue par tous les matériaux patchés (shared.js : eclairement) : façades, arbres et voitures
//  prennent la couleur des lampes voisines. Au-delà de la carte, et partout en qualité Basse : des disques additifs instanciés au sol.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { U, LUM_BORD } from './shared.js';
import { CATALOG } from './Buildings.js';

const WARM = new THREE.Color(1.0, 0.68, 0.36);
const POOL = {
  ville: { r: 0.85, c: WARM, k: 0.4 }, industrie: { r: 0.85, c: new THREE.Color(1.0, 0.6, 0.3), k: 0.42 },
  science: { r: 0.8, c: new THREE.Color(0.6, 0.85, 1.0), k: 0.6 }, energie: { r: 0.75, c: new THREE.Color(1.0, 0.7, 0.45), k: 0.5 },
  agri: { r: 0.7, c: WARM, k: 0.35 },
};
const SPECIAL = { serre: new THREE.Color(0.75, 0.4, 1.0), reacteur: new THREE.Color(1.0, 0.45, 0.8), solaire: null, eolienne: null, champ: null, pivot: null, verger: null };

const FORCE = 2.2; // la clarté des lampes sur ce qu'elles éclairent
const CARTE = 1024, HAUT = 0.15, PAS_LAMPE = 0.24; // côté de la carte (8 Mo) ; hauteur d'une lampe au-dessus de son halo ; l'écart des lampes le long des rues d'un quartier
const DISQUE = 'pow(max(1.0 - length(vUv - 0.5) * 2.0, 0.0), 1.8)';
/** Le matériau des halos au sol ; loin : seulement là où la carte de lumière ne va pas. */
const halos = (loin) => new THREE.ShaderMaterial({
  uniforms: { uNight: U.uNight, uLum: U.uLum },
  vertexShader: `varying vec2 vUv, vP; varying vec3 vCol; ${LUM_BORD}
    void main(){ vUv = uv; vCol = vec3(1.0);
      #ifdef USE_INSTANCING_COLOR
        vCol = instanceColor;
      #endif
      vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.0); vP = p.xz; gl_Position = projectionMatrix * viewMatrix * p;
      ${loin ? 'if (uLum.w > 0.0) { vec2 b = abs((modelMatrix * instanceMatrix[3]).xz - uLum.xy) + instanceMatrix[0][0]; if (max(b.x, b.y) < 0.8 * uLum.z) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }' : ''} }`, // (un disque tout entier dans la carte n'est pas tracé)
  fragmentShader: `uniform float uNight; varying vec2 vUv, vP; varying vec3 vCol; ${LUM_BORD}
    void main(){ float a = ${DISQUE} * smoothstep(0.15, 0.6, uNight)${loin ? ' * (uLum.w > 0.0 ? 1.0 - lumBord(vP) : 1.0)' : ''};
      if (a < 0.003) discard; gl_FragColor = vec4(vCol * a, 1.0); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  polygonOffset: true, polygonOffsetFactor: -3,
});

export class LightPools {
  constructor(engine) {
    this.e = engine;
    this.mat = halos(false); this.matLoin = halos(true); // (mat : aussi les taches de lumière de src/rendu/nuit.js, qui ne sont pas sur la carte)
    this.geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.mesh = null;
    // la carte : les mêmes disques, additionnés dans une texture (rgb : la lumière ; a : sa clarté × la hauteur de la lampe)
    this.sceneCarte = new THREE.Scene(); this.camCarte = new THREE.Camera(); this.cadre = null;
    this.matCarte = new THREE.ShaderMaterial({
      uniforms: { uLum: U.uLum },
      vertexShader: `uniform vec4 uLum; varying vec2 vUv; varying vec4 vCol;
        void main(){ vUv = uv; vec4 p = instanceMatrix * vec4(position, 1.0); vec3 c = pow(instanceColor, vec3(1.5)); vCol = vec4(c, dot(c, vec3(0.3, 0.59, 0.11)) * (p.y + ${HAUT})); gl_Position = vec4((p.xz - uLum.xy) / uLum.z, 0.0, 1.0); }`, // (teintes appuyées : un halo au sol s'ajoute au blanc de l'image, la carte éclaire des couleurs)
      fragmentShader: `varying vec2 vUv; varying vec4 vCol; void main(){ gl_FragColor = vCol * ${DISQUE}; }`,
      side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    });
    this.extra = []; // halos donnés par un jeu : { x, y, z, r, c (THREE.Color), k }
    const re = () => { this.dirty = true; };
    engine.on('roads', re); engine.on('buildings', re); engine.on('contextrestored', () => { this.cadre = null; });
  }

  /** Les halos d'un jeu (bâtiments qui ne sont pas au catalogue du moteur) : { x, y, z, r, c, k }. */
  setExtra(list) { this.extra = list; this.dirty = true; }

  /** Un lot de disques : { x, y, z, r, c, k }. */
  disques(src, mat) {
    const im = new THREE.InstancedMesh(this.geo, mat, src.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    src.forEach((o, i) => { m4.compose(p.set(o.x, o.y, o.z), q, s.set(o.r, 1, o.r)); im.setMatrixAt(i, m4); im.setColorAt(i, col.copy(o.c).multiplyScalar(o.k)); });
    im.frustumCulled = false; im.renderOrder = 4;
    return im;
  }

  rebuild() {
    this.dirty = false; this.cadre = null; const M = this.e.modeles; this.rues = M?.versionRues;
    for (const m of [this.mesh, this.sceneCarte.children[0]]) if (m) { m.removeFromParent(); m.dispose(); } this.mesh = null;
    const src = [...this.extra], rues = []; // (rues : l'éclairage public des quartiers, sur la carte seulement)
    for (const l of this.e.roads?.lamps || []) src.push({ x: l.x + Math.sin(l.ry) * 0.08, y: l.y + 0.012, z: l.z + Math.cos(l.ry) * 0.08, r: l.r || 0.42, c: WARM, k: l.k || 1 });
    for (const it of this.e.buildings?.items.values() || []) {
      const def = CATALOG[it.type]; const sp = SPECIAL[it.type];
      if (sp === null || (def.cat === 'quartiers' && it.variant > 2) || it.eteint) continue; // (chantier, ruine, friche : pas âme qui vive)
      const P = POOL[def.cat] || POOL.ville, { x, z, h } = it.cell;
      src.push({ x, y: h + 0.042, z, r: P.r, c: sp || P.c, k: P.k });
      for (const { pts, demi } of (def.cat === 'quartiers' && M?.rues?.(it.cell)) || []) for (let i = 1, d = PAS_LAMPE / 2; demi > 0.02 && i < pts.length; i++) {
        const [a, b] = pts[i - 1], dx = pts[i][0] - a, dz = pts[i][1] - b, l = Math.hypot(dx, dz);
        for (; d < l; d += PAS_LAMPE) rues.push({ x: x + a + dx * d / l, y: h + 0.03, z: z + b + dz * d / l, r: 0.34, c: WARM, k: 0.5 }); d -= l;
      }
    }
    if (!src.length) return;
    this.e.scene.add(this.mesh = this.disques(src, this.matLoin)); this.sceneCarte.add(this.disques([...src, ...rues], this.matCarte));
  }

  /** La carte de lumière suit le point visé : redessinée quand la vue sort de sa marge, grandit ou se resserre, ou quand les lampes changent. */
  suivre() {
    const e = this.e, L = U.uLum.value, force = THREE.MathUtils.smoothstep(U.uNight.value, 0.15, 0.6), r = e.renderer, T = e.rig?.target;
    if (!force || !this.mesh || !r || !T || e.qualityId === 'basse') { L.w = 0; return; }
    const h = Math.min(e.rig.dist * 0.8 + 5, (e.grid?.extent || 100) * 1.2), C = this.cadre;
    if (!C || Math.max(Math.abs(T.x - C.x), Math.abs(T.z - C.z)) > C.h * 0.15 || h > C.h || h < C.h * 0.5) {
      const c = this.cadre = { x: T.x, z: T.z, h: h * 1.25 }, avant = r.getRenderTarget(), fond = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(); L.set(c.x, c.z, c.h, 0);
      this.rt ||= new THREE.WebGLRenderTarget(CARTE, CARTE, { type: THREE.HalfFloatType, depthBuffer: false }); U.uLumTex.value = this.rt.texture;
      r.setClearColor(0, 0); r.setRenderTarget(this.rt); r.render(this.sceneCarte, this.camCarte); r.setRenderTarget(avant); r.setClearColor(fond, a);
    }
    L.w = force * FORCE;
  }

  update() {
    if (this.dirty || this.rues !== this.e.modeles?.versionRues) this.rebuild();
    if (this.mesh) this.mesh.visible = U.uNight.value > 0.1;
    this.suivre();
  }
}
