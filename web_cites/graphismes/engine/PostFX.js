// ─────────────────────────────────────────────────────────────
//  Post-traitement : occlusion ambiante (GTAO, qualités Haute/Ultra), arêtes en espace écran (qualité edges), rayons de soleil,
//  halo (bloom), tonemapping, puis finition : saturation, teinte d'ambiance,
//  voile (sable/chaleur/froid), vignette, grain.
//  Flou de maquette (objectif à bascule) : net autour du point visé, flou devant et derrière.
//  Passes regroupées : une passe normales + profondeur pour l'occlusion et les arêtes, flou et rayons ensemble, sortie et finition ensemble.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { U, CHALEUR, FINESSE, NOISE_GLSL } from './shared.js';
import { EffectComposer } from '../three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from '../three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from '../three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from '../three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../three/examples/jsm/postprocessing/OutputPass.js';
import { GTAOPass } from '../three/examples/jsm/postprocessing/GTAOPass.js';
import { Pass, FullScreenQuad } from '../three/examples/jsm/postprocessing/Pass.js';

/** Le rendu de la scène dans la seule cible multiéchantillonnée, puis recopié (résolu) dans la chaîne, dont les cibles n'ont ni MSAA ni profondeur.
 *  Sa profondeur, résolue elle aussi, sert à l'occlusion, aux arêtes, à l'anticrénelage dans le temps et au flou ; l'alpha dit où est le feuillage (négatif). */
class MSAARenderPass extends RenderPass {
  constructor(scene, camera, ms, copie) { super(scene, camera); this.ms = ms; this.copie = copie; ms.depthTexture = new THREE.DepthTexture(1, 1); }
  setSize(w, h) { this.ms.setSize(w, h); }
  render(renderer, writeBuffer, readBuffer) {
    const h = U.uHFog.value; if (this.brume) U.uHFog.value *= 1 - PART; // (le reste est à BrumePass)
    U.uFeuillage.value = -4; super.render(renderer, writeBuffer, this.ms); U.uFeuillage.value = 1; U.uHFog.value = h;
    this.copie.render(renderer, readBuffer, this.ms); }
  dispose() { this.ms.depthTexture.dispose(); this.ms.dispose(); super.dispose(); }
}

/** GTAO à demi-résolution, sur la profondeur de la passe principale (où ni le ciel, ni les nuages, ni la plupart des objets transparents n'écrivent) et les normales de NormalesPass. */
class HexaAOPass extends GTAOPass {
  setSize(w, h) { super.setSize(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))); }
}
/** Arêtes en espace écran : courbure des normales (« cavité ») ; saillantes éclaircies, rentrantes assombries, rien sur le fond ni sur le
 *  feuillage (alpha nul dans NormalesPass), estompées au-delà de la mise au point (uFoc) pour ne pas cerner tout le décor lointain. */
const EdgeShader = {
  uniforms: { tDiffuse: { value: null }, tNormal: { value: null }, tDepth: { value: null }, uTexel: { value: new THREE.Vector2() },
    uNear: { value: 0.5 }, uFar: { value: 1000 }, uPx: { value: 2 }, uHi: { value: 0.55 }, uLo: { value: 0.45 }, uFoc: { value: 20 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `#include <packing>
    uniform sampler2D tDiffuse, tNormal, tDepth; uniform vec2 uTexel; uniform float uNear, uFar, uPx, uHi, uLo, uFoc; varying vec2 vUv;
    vec4 N(vec2 uv){ vec4 n = texture2D(tNormal, uv); return vec4(n.xyz * 2.0 - 1.0, step(0.5, n.a)); } // w = 0 : feuillage ou vide
    float D(vec2 uv){ return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, uNear, uFar); }
    void main(){
      vec4 base = texture2D(tDiffuse, vUv);
      vec2 ox = vec2(uTexel.x * uPx, 0.0), oy = vec2(0.0, uTexel.y * uPx);
      vec4 c = N(vUv), l = N(vUv - ox), r = N(vUv + ox), d = N(vUv - oy), u = N(vUv + oy);
      if (c.w * l.w * r.w * d.w * u.w < 0.5) { gl_FragColor = base; return; }
      float dc = D(vUv), dl = D(vUv - ox), dr = D(vUv + ox), dd = D(vUv - oy), du = D(vUv + oy);
      float curv = (r.x - l.x) + (u.y - d.y); // > 0 saillant, < 0 rentrant
      // une discontinuité de profondeur (silhouette) ne compte que du côté du premier plan, en liseré plus faible
      float jump = max(max(abs(dl - dc), abs(dr - dc)), max(abs(dd - dc), abs(du - dc))) / dc;
      float sil = smoothstep(0.004, 0.012, jump);
      float front = step(dc, min(min(dl, dr), min(dd, du)) + 0.0005 * dc);
      curv *= 1.0 - sil * (1.0 - 0.5 * front);
      if (sil > 0.5 && front > 0.5) curv = max(curv, 0.6);
      float far = 1.0 - smoothstep(uFoc * 1.1, uFoc * 2.2, dc);
      float hi = clamp(curv, 0.0, 1.0) * uHi * far, lo = clamp(-curv, 0.0, 1.0) * uLo * far;
      gl_FragColor = vec4((base.rgb * (1.0 + hi) + hi * 0.05) * (1.0 - lo), base.a);
    }`,
};

/** Les normales, déduites de la profondeur : sur une facette plane, 1/distance varie tout droit à l'écran, sa pente donne la normale. Chaque pixel prend, en largeur
 *  et en hauteur, le côté où la pente se prolonge (l'autre passe une arête). Alpha nul sur le vide et là où les matériaux l'ont demandé (uFeuillage de shared.js) : pas d'arêtes (l'occlusion, elle, les lit). */
const NORMALES = `uniform sampler2D tDiffuse, tDepth; uniform vec2 uPas, uTan; uniform float uRap;
    float w(int x, int y){ float d = texelFetch(tDepth, ivec2(gl_FragCoord.xy) + ivec2(x, y), 0).x; return 1.0 - d + d * uRap; } // (1/distance, à un facteur près)
    void main(){
      float c = w(0, 0), g = w(-1, 0), d = w(1, 0), b = w(0, -1), h = w(0, 1); if (c <= uRap) { gl_FragColor = vec4(0.5, 0.5, 1.0, 0.0); return; }
      vec2 p = vec2(abs(2.0 * g - w(-2, 0) - c) < abs(2.0 * d - w(2, 0) - c) ? c - g : d - c, abs(2.0 * b - w(0, -2) - c) < abs(2.0 * h - w(0, 2) - c) ? c - b : h - c) / (2.0 * uPas * uTan);
      gl_FragColor = vec4(normalize(vec3(-p, c - dot(p, (gl_FragCoord.xy * uPas * 2.0 - 1.0) * uTan))) * 0.5 + 0.5, step(0.5, texelFetch(tDiffuse, ivec2(gl_FragCoord.xy), 0).a));
    }`;
class NormalesPass extends Pass {
  constructor(engine, profondeur) {
    super(); this.needsSwap = false; this.e = engine; this.profondeur = profondeur;
    this.rt = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }); // (RGBA8)
    this.q = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, tDepth: { value: profondeur }, uPas: { value: new THREE.Vector2() }, uTan: { value: new THREE.Vector2() }, uRap: { value: 0 } }, vertexShader: TAA.vertexShader, fragmentShader: NORMALES }));
  }
  setSize(w, h) { this.rt.setSize(w, h); this.q.material.uniforms.uPas.value.set(1 / w, 1 / h); }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.q.material.uniforms, c = this.e.camera, E = c.projectionMatrix.elements; u.tDiffuse.value = readBuffer.texture; u.uTan.value.set(1 / E[0], 1 / E[5]); u.uRap.value = c.near / c.far;
    renderer.setRenderTarget(this.rt); this.q.render(renderer);
  }
  dispose() { this.rt.dispose(); this.q.material.dispose(); this.q.dispose(); }
}

/** La passe des arêtes : EdgeShader sur l'image, avec les normales de NormalesPass. */
class EdgePass extends Pass {
  constructor(engine, gb) {
    super();
    this.e = engine; this.gb = gb;
    this.q = new FullScreenQuad(new THREE.ShaderMaterial(EdgeShader));
    this.u = this.q.material.uniforms;
  }
  setSize(w, h) { this.u.uTexel.value.set(1 / w, 1 / h); }
  render(renderer, writeBuffer, readBuffer) {
    const { camera } = this.e, u = this.u;
    u.tDiffuse.value = readBuffer.texture; u.tNormal.value = this.gb.rt.texture; u.tDepth.value = this.gb.profondeur;
    u.uNear.value = camera.near; u.uFar.value = camera.far; u.uPx.value = Math.max(1, renderer.getPixelRatio() * 0.75);
    u.uFoc.value = camera.position.distanceTo(this.e.rig.target);
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.q.render(renderer);
  }
  dispose() { this.q.material.dispose(); this.q.dispose(); }
}
/** La distance d'un pixel, lue dans la profondeur de la passe principale (uProf : les plans proche et lointain). */
const PROFONDEUR = `uniform sampler2D tDepth; uniform vec2 uProf; float dist(vec2 uv){ return uProf.x * uProf.y / (uProf.y - textureLod(tDepth, uv, 0.0).x * (uProf.y - uProf.x)); }
`;
/** Brume de vallée en volume (niveau de ciel 2) : 12 pas le long du rayon, dans la couche de brume, jusqu'à l'objet (à demi-taille : 48 bruits calculés par pixel, soit
 *  12 par pixel de l'image, sans texture, puis 9 lectures pour la poser). Mêmes nappes que le brouillard des matériaux (atmosGLSL), dont elle prend la part PART ; sommets bosselés d'où sortent les
 *  tours ; le soleil la dore à contre-jour et la perce entre les ombres des nuages. Rend la lumière ajoutée, et en alpha ce qui reste de l'image. */
const PART = 0.6, BRUME = `varying vec2 vUv; ${PROFONDEUR} uniform vec3 uCam, uSunDir, uSunCol, uFogCol; uniform mat3 uVue; uniform vec2 uCloudOff; uniform float uDense, uHFogTop, uTime, uCloudShadow, uLoin;
    ${NOISE_GLSL}
    void main(){
      vec3 d = uVue * vec3(vUv * 2.0 - 1.0, 1.0); float haut = uHFogTop * 0.65, a = 0.3, b = min(dist(vUv), uLoin), y0 = (-0.15 - uCam.y) / d.y, y1 = (haut - uCam.y) / d.y; // (d : le rayon, pour une profondeur de 1)
      a = max(a, min(y0, y1)); b = min(b, max(y0, y1)); gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); if (b <= a) return;
      float pas = (b - a) / 12.0, t = a + pas * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), T = 1.0, l = length(d) * pas * uDense * 1.4; vec3 c = vec3(0.0);
      float s = pow(max(dot(normalize(d), uSunDir), 0.0), 3.0) * 0.3 + 0.03;
      for (int i = 0; i < 12; i++) { vec3 p = uCam + d * t; t += pas;
        float n = 0.3 + 1.1 * smoothstep(0.3, 0.75, vnoise(p.xz * 0.09 + vec2(uTime * 0.02, uTime * 0.013))), h = uHFogTop * (0.12 + 0.53 * vnoise(p.xz * 0.6 + vec2(p.y * 0.7 - uTime * 0.04, uTime * 0.03)));
        float k = 1.0 - exp(-l * n * (1.0 - smoothstep(0.0, h, p.y))); if (k < 1e-4) continue;
        c += T * k * (uFogCol * mix(0.92, 1.06, clamp(p.y / h, 0.0, 1.0)) + uSunCol * s * (1.0 - cloudShade(p.xz, uCloudOff, uCloudShadow))); T *= 1.0 - k; }
      gl_FragColor = vec4(c, T); }`;
/** La brume, à demi-taille, posée sur l'image : des quatre valeurs voisines, celles de la même distance comptent le plus (le bord d'une tour reste net). */
const POSER = `varying vec2 vUv; ${PROFONDEUR} uniform sampler2D tBrume;
    void main(){ vec2 R = vec2(textureSize(tBrume, 0)), q = vUv * R - 0.5, f = fract(q); float z = dist(vUv), S = 0.0; vec4 c = vec4(0.0);
      for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i & 1), float(i >> 1)), uv = (floor(q) + o + 0.5) / R; float w = (0.05 + abs(1.0 - o.x - f.x)) * (0.05 + abs(1.0 - o.y - f.y)) / (0.01 + abs(dist(uv) - z) / z); c += texture2D(tBrume, uv) * w; S += w; }
      gl_FragColor = c / S; }`;
class BrumePass extends Pass {
  constructor(engine, profondeur) {
    super(); this.needsSwap = false; this.e = engine; this.rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    const u = this.u = { ...U, tDepth: { value: profondeur }, uProf: { value: new THREE.Vector2() }, uCam: { value: new THREE.Vector3() }, uVue: { value: new THREE.Matrix3() }, uSunCol: { value: new THREE.Color() }, uFogCol: { value: new THREE.Color() }, uLoin: { value: 100 }, uDense: { value: 0 }, tBrume: { value: this.rt.texture } };
    this.q = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: u, vertexShader: TAA.vertexShader, fragmentShader: BRUME }));
    this.p = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: u, vertexShader: TAA.vertexShader, fragmentShader: POSER, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
  }
  setSize(w, h) { this.rt.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); }
  render(renderer, writeBuffer, readBuffer) {
    const c = this.e.camera, A = this.e.ambiance, u = this.u, E = c.projectionMatrix.elements, M = c.matrixWorld.elements, x = 1 / E[0], y = 1 / E[5]; if (!A) return;
    u.uProf.value.set(c.near, c.far); u.uCam.value.copy(c.position); u.uLoin.value = this.e.rig.dist * 3 + 20; u.uDense.value = U.uHFog.value + 0.3 * Math.max(0, 1 - Math.abs(A.hour - 6.5) / 1.8, this.e.weather?.s.storm || 0); // (à l'aube et sous l'orage, plus épaisse)
    u.uFogCol.value.copy(A.s.fog); u.uSunCol.value.copy(A.sun.color).multiplyScalar(A.sun.intensity);
    u.uVue.value.set(M[0] * x, M[4] * y, -M[8], M[1] * x, M[5] * y, -M[9], M[2] * x, M[6] * y, -M[10]);
    const ac = renderer.autoClear; renderer.setRenderTarget(this.rt); this.q.render(renderer); renderer.autoClear = false; renderer.setRenderTarget(readBuffer); this.p.render(renderer); renderer.autoClear = ac;
  }
  dispose() { this.rt.dispose(); for (const q of [this.q, this.p]) { q.material.dispose(); q.dispose(); } }
}

/** Anticrénelage dans le temps : la caméra est décalée d'une fraction de pixel à chaque image (PostFX.render) et l'image mêlée à la précédente,
 *  relue là où se trouvait chaque point (profondeur de la passe principale). Câbles, clôtures et fenêtres ne scintillent plus quand la caméra bouge. Contre les traînées :
 *  l'ancienne couleur est ramenée parmi celles des 9 pixels voisins ; plus elle en était loin (une voiture, un train), moins elle compte. */
const TAA = {
  uniforms: { tDiffuse: { value: null }, tAvant: { value: null }, tDepth: { value: null }, uPas: { value: new THREE.Vector2() }, uVers: { value: new THREE.Matrix4() }, uNeuf: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse, tAvant, tDepth; uniform vec2 uPas; uniform mat4 uVers; uniform float uNeuf; varying vec2 vUv;
    vec3 yc(vec3 c){ c = max(c, 0.0); c /= 1.0 + max(c.r, max(c.g, c.b)); return vec3(dot(c, vec3(0.25, 0.5, 0.25)), dot(c, vec3(0.5, 0.0, -0.5)), dot(c, vec3(-0.25, 0.5, -0.25))); } // (clartés tassées : un éclat ne domine pas ses voisins)
    vec3 rvb(vec3 y){ vec3 c = max(vec3(y.x + y.y - y.z, y.x + y.z, y.x - y.y - y.z), 0.0); return c / max(1.0 - max(c.r, max(c.g, c.b)), 1e-3); }
    vec3 lire(vec2 uv){ // Catmull-Rom en 5 lectures : relue 60 fois par seconde, une image ne doit pas devenir floue
      vec2 p = uv / uPas, c = floor(p - 0.5) + 0.5, f = p - c, w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w12 = w1 + w2;
      vec2 a = (c - 1.0) * uPas, b = (c + w2 / w12) * uPas, d = (c + 2.0) * uPas;
      float h = w12.x * w0.y, g = w0.x * w12.y, m = w12.x * w12.y, r = w3.x * w12.y, s = w12.x * w3.y;
      return max((texture2D(tAvant, vec2(b.x, a.y)).rgb * h + texture2D(tAvant, vec2(a.x, b.y)).rgb * g + texture2D(tAvant, b).rgb * m + texture2D(tAvant, vec2(d.x, b.y)).rgb * r + texture2D(tAvant, vec2(b.x, d.y)).rgb * s) / (h + g + m + r + s), 0.0);
    }
    void main(){
      vec4 base = texture2D(tDiffuse, vUv); vec3 ici = yc(base.rgb), m1 = ici, m2 = ici * ici; float z = texture2D(tDepth, vUv).x; vec2 ou = vec2(0.0);
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { if (x == 0 && y == 0) continue; vec2 o = vec2(float(x), float(y)) * uPas; vec3 c = yc(texture2D(tDiffuse, vUv + o).rgb); m1 += c; m2 += c * c; float d = texture2D(tDepth, vUv + o).x; if (d < z) { z = d; ou = o; } } // (le plus proche des voisins : le bord d'un objet suit l'objet)
      vec4 q = uVers * vec4(vec3(vUv + ou, z) * 2.0 - 1.0, 1.0); vec2 uv = q.xy / q.w * 0.5 + 0.5 - ou;
      if (uNeuf > 0.5 || uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) { gl_FragColor = base; return; }
      m1 /= 9.0; vec3 e = sqrt(max(m2 / 9.0 - m1 * m1, 0.0)) * 1.25 + 0.002, vieux = yc(lire(uv)), k = (vieux - m1) / e; float loin = max(abs(k.x), max(abs(k.y), abs(k.z)));
      if (loin > 1.0) vieux = m1 + (vieux - m1) / loin;
      gl_FragColor = vec4(rvb(mix(vieux, ici, mix(0.08, 0.3, clamp((loin - 1.0) * 0.5, 0.0, 1.0)))), base.a);
    }`,
};
/** La recopie du résultat dans la chaîne, avec le piqué que le mélange a adouci : bornée par les quatre voisins, sans liseré. */
const PIQUE = `uniform sampler2D tDiffuse; uniform vec2 uPas; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); vec3 g = texture2D(tDiffuse, vUv - vec2(uPas.x, 0.0)).rgb, d = texture2D(tDiffuse, vUv + vec2(uPas.x, 0.0)).rgb, b = texture2D(tDiffuse, vUv - vec2(0.0, uPas.y)).rgb, h = texture2D(tDiffuse, vUv + vec2(0.0, uPas.y)).rgb;
      gl_FragColor = vec4(clamp(c.rgb + (c.rgb * 4.0 - g - d - b - h) * 0.14, min(c.rgb, min(min(g, d), min(b, h))), max(c.rgb, max(max(g, d), max(b, h)))), c.a); }`;
const HALTON = Array.from({ length: 8 }, (_, i) => [2, 3].map((b) => { let f = 1, r = 0; for (let n = i + 1; n > 0; n = Math.floor(n / b)) { f /= b; r += f * (n % b); } return r - 0.5; }));
class TAAPass extends Pass {
  constructor(engine, profondeur) {
    super(); this.e = engine; this.profondeur = profondeur; this.n = 0; this.repos = 0; this.neuf = true; this.vp = new THREE.Matrix4(); this.fixe = new THREE.Matrix4();
    this.rt = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }));
    this.q = new FullScreenQuad(new THREE.ShaderMaterial({ ...TAA, uniforms: THREE.UniformsUtils.clone(TAA.uniforms) })); this.u = this.q.material.uniforms;
    this.p = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, uPas: this.u.uPas }, vertexShader: TAA.vertexShader, fragmentShader: PIQUE }));
  }
  setSize(w, h) { for (const t of this.rt) t.setSize(w, h); this.u.uPas.value.set(1 / w, 1 / h); this.neuf = true; }
  /** Décale la caméra pour l'image à venir ; remettre() la rend droite (le reste du jeu vise avec elle). Vue immobile, le décalage s'éteint en une demi-seconde :
   *  de loin, les détails plus fins qu'un pixel changeraient sinon à chaque image. */
  decaler() {
    const c = this.e.camera, E = c.projectionMatrix.elements, [x, y] = HALTON[this.n = (this.n + 1) % 8], V = this.vp.elements; this.fixe.copy(c.projectionMatrix); c.userData.fixe = this.fixe;
    this.repos = _m.multiplyMatrices(this.fixe, c.matrixWorldInverse).elements.every((v, i) => Math.abs(v - V[i]) < 1e-4) ? this.repos + 1 : 0;
    const k = 2 * Math.min(1, Math.max(0, (40 - this.repos) / 24)); E[8] += x * k * this.u.uPas.value.x; E[9] += y * k * this.u.uPas.value.y; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }
  remettre() { const c = this.e.camera; c.projectionMatrix.copy(this.fixe); c.projectionMatrixInverse.copy(this.fixe).invert(); c.userData.fixe = null; }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.u, c = this.e.camera, [a, b] = this.rt; _m.multiplyMatrices(this.fixe, c.matrixWorldInverse);
    u.uVers.value.copy(_m).invert().premultiply(this.vp); this.vp.copy(_m);
    u.tDiffuse.value = readBuffer.texture; u.tAvant.value = a.texture; u.tDepth.value = this.profondeur; u.uNeuf.value = this.neuf ? 1 : 0; this.neuf = false;
    renderer.setRenderTarget(b); this.q.render(renderer); this.rt.reverse(); this.p.material.uniforms.tDiffuse.value = b.texture; renderer.setRenderTarget(writeBuffer); this.p.render(renderer);
  }
  dispose() { for (const t of this.rt) t.dispose(); for (const q of [this.q, this.p]) { q.material.dispose(); q.dispose(); } }
}
/** Le flou d'un pixel, en pixels : |1 − mise au point / distance|, négatif devant le point visé. */
const DISTANCE = `uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uFocus, uAmt; varying vec2 vUv; ${PROFONDEUR}
    float flou(float z){ float e = 1.0 - uFocus / z; return (e < 0.0 ? -0.6 : 1.0) * uAmt * smoothstep(0.06, 0.8, abs(e)) * uRes.y * 0.017; }
    vec2 tour(){ float a = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); return vec2(cos(a), sin(a)); } // le motif tourne d'un pixel à l'autre : pas de contours répétés
    vec2 spirale(float i, float n, vec2 t){ float a = i * 2.39996; return sqrt((i + 0.5) / n) * vec2(cos(a) * t.x - sin(a) * t.y, sin(a) * t.x + cos(a) * t.y); }`;
/** Le flou d'un pixel, les contours de ce qui est flou devant élargis de deux pixels : la couleur (lissée, balancée par le vent) y déborde de la profondeur,
 *  et restait en liseré net autour des objets flous. */
const BORD = `float bord(vec2 p){ vec2 o = 2.0 / uRes; float z = dist(p), c = flou(min(z, min(min(dist(p + o), dist(p - o)), min(dist(p + vec2(o.x, -o.y)), dist(p + vec2(-o.x, o.y)))))); return c < -1.0 ? c : flou(z); }`;
/** Jusqu'où déborde le flou de ce qui est devant (au huitième de la taille) : un objet net y est en partie couvert. */
const DEVANT = `${DISTANCE}
    void main(){ float R = uAmt * uRes.y * 0.017, m = 0.0; vec2 t = tour();
      for (int i = 0; i < 24; i++) { vec2 o = spirale(float(i), 24.0, t) * R; float c = -flou(dist(vUv + o / uRes)); if (c >= length(o)) m = max(m, c); }
      gl_FragColor = vec4(m, 0.0, 0.0, 1.0); }`;
/** L'image floue (à demi-taille), en deux couches : ce qui est derrière le point visé, puis ce qui est devant, par-dessus selon la place qu'il y prend. Un point
 *  ne déborde que de son propre flou : le net ne bave pas dans le flou, ni le fond flou sur le net. Couleur multipliée par l'alpha, nul où tout est net. */
const MELANGE = `${DISTANCE}${BORD}
    uniform sampler2D tDevant; uniform float uPoints;
    void main(){
      float z = dist(vUv), c = bord(vUv), R = max(abs(c), texture2D(tDevant, vUv).r); gl_FragColor = vec4(0.0); if (R < 0.6) return;
      vec4 loin = c < 0.0 ? vec4(0.0) : vec4(texture2D(tDiffuse, vUv).rgb, 1.0), pres = vec4(0.0); vec2 t = tour();
      for (int i = 0; i < 160; i++) { // (uPoints : 32 en jeu, plus pour un film)
        if (float(i) >= uPoints) break; vec2 o = spirale(float(i), uPoints, t) * R, uv = vUv + o / uRes; float d = dist(uv), k = flou(d), r = length(o); vec3 s = texture2D(tDiffuse, uv).rgb;
        if (k < 0.0) pres += vec4(s, 1.0) * clamp(1.0 - k - r, 0.0, 1.0) * R * R / max(k * k, 1.0); // (étalé sur un disque de rayon k)
        else loin += vec4(s, 1.0) * (clamp(1.0 + (d > z ? min(k, max(c, 0.0)) : k) - r, 0.0, 1.0) + 0.001);
      }
      float a = pres.a > 0.0 ? (loin.a > 0.0 ? min(pres.a / uPoints, 1.0) : 1.0) : 0.0, l = (1.0 - a) * min(abs(c), 1.0); // (un point net ne prend que ce qui le couvre)
      gl_FragColor = vec4(pres.rgb / max(pres.a, 1e-4) * a + loin.rgb / max(loin.a, 1e-4) * l, a + l); }`;
/** Flou de maquette et rayons de soleil, posés en une passe (une image plein écran de moins à écrire et relire) : l'image floue de FxPass là où le pixel est
 *  flou ou couvert par le flou de ce qui est devant (uAmt 0 : coupé) ; les rayons ajoutés d'après l'image de FxPass (uStrength 0 : coupés). */
const FxShader = {
  uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, tDevant: { value: null }, tFlou: { value: null }, uProf: { value: new THREE.Vector2(1, 1000) },
    uFocus: { value: 40 }, uAmt: { value: 0 }, uPoints: { value: 32 }, uRes: { value: new THREE.Vector2(1, 1) },
    tRayons: { value: null }, uStrength: { value: 0 }, uColor: { value: new THREE.Color(1, 0.9, 0.7) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `${DISTANCE}${BORD}
    uniform vec3 uColor; uniform float uStrength; uniform sampler2D tRayons, tDevant, tFlou;
    void main(){
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 col = base.rgb;
      if (uAmt > 0.0) {
        float k = clamp((abs(bord(vUv)) - 0.5) / 3.0, 0.0, 1.0), d = clamp((texture2D(tDevant, vUv).r - 0.5) / 3.0, 0.0, 1.0);
        if (max(k, d) > 0.0) { // quatre lectures entre les pixels de l'image floue : son tramage s'y fond
          vec2 p = 1.5 / uRes; vec4 f = (texture2D(tFlou, vUv + p) + texture2D(tFlou, vUv - p) + texture2D(tFlou, vUv + vec2(p.x, -p.y)) + texture2D(tFlou, vUv + vec2(-p.x, p.y))) * 0.25;
          if (f.a > 0.0) col = mix(col, f.rgb / f.a, max(k, f.a * d));
        }
      }
      if (uStrength >= 0.005) col += uColor * texture2D(tRayons, vUv).r * uStrength * 0.055;
      gl_FragColor = vec4(col, base.a);
    }`,
};
/** Les rayons de soleil : diffusion le long de la direction du soleil, seulement sur les zones très claires de l'image non floutée. Un halo flou, calculé à
 *  demi-taille d'après ses clartés à demi-taille : en pleine taille, ses 24 lectures éparpillées par pixel prenaient à elles seules un quart de l'image. */
const CLARTE = `uniform sampler2D tDiffuse; uniform vec2 uPas; varying vec2 vUv;
    float l(vec2 o){ return clamp(dot(texture2D(tDiffuse, vUv + o * uPas).rgb, vec3(0.333)) - 0.85, 0.0, 0.4); } // (plafonné : un seul éclat de soleil sur l'eau jetait un faisceau blanc sur toute l'image)
    void main(){ gl_FragColor = vec4((l(vec2(-0.5)) + l(vec2(0.5)) + l(vec2(-0.5, 0.5)) + l(vec2(0.5, -0.5))) * 0.25, 0.0, 0.0, 1.0); }`;
const RAYONS = `uniform sampler2D tDiffuse; uniform vec2 uSun; varying vec2 vUv;
    void main(){
        vec2 d = (uSun - vUv); float L = length(d); d = d / max(L, 1e-4) * min(L, 0.9) / 24.0;
        vec2 uv = vUv + d * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); // départ tramé par pixel : pas de bandes
        float w = 1.0, acc = 0.0;
        for (int i = 0; i < 24; i++) { uv += d; acc += texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).r * w; w *= 0.92; }
        gl_FragColor = vec4(acc, 0.0, 0.0, 1.0);
    }`;
class FxPass extends ShaderPass {
  constructor(profondeur) {
    super(FxShader);
    const rt = (format = THREE.RedFormat) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, format, depthBuffer: false }), q = (uniforms, fragmentShader) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader: FxShader.vertexShader, fragmentShader }));
    this.clair = rt(); this.rayons = rt(); this.uniforms.tRayons.value = this.rayons.texture;
    this.qc = q({ tDiffuse: { value: null }, uPas: { value: new THREE.Vector2() } }, CLARTE); this.qr = q({ tDiffuse: { value: this.clair.texture }, uSun: { value: new THREE.Vector2(0.5, 1.5) } }, RAYONS);
    this.soleil = this.qr.material.uniforms.uSun.value;
    const u = this.uniforms; u.tDepth.value = profondeur; this.devant = rt(); this.flou = rt(THREE.RGBAFormat); u.tDevant.value = this.devant.texture; u.tFlou.value = this.flou.texture;
    this.qd = q(u, DEVANT); this.qm = q(u, MELANGE);
  }
  setSize(w, h) { this.qc.material.uniforms.uPas.value.set(1 / w, 1 / h); for (const t of [this.clair, this.rayons, this.flou]) t.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); this.devant.setSize(Math.max(1, w >> 3), Math.max(1, h >> 3)); }
  render(renderer, writeBuffer, readBuffer, ...a) {
    if (this.uniforms.uStrength.value >= 0.005) {
      this.qc.material.uniforms.tDiffuse.value = readBuffer.texture;
      renderer.setRenderTarget(this.clair); this.qc.render(renderer); renderer.setRenderTarget(this.rayons); this.qr.render(renderer);
    }
    if (this.uniforms.uAmt.value > 0) { this.uniforms.tDiffuse.value = readBuffer.texture; renderer.setRenderTarget(this.devant); this.qd.render(renderer); renderer.setRenderTarget(this.flou); this.qm.render(renderer); }
    super.render(renderer, writeBuffer, readBuffer, ...a);
  }
  dispose() { super.dispose(); for (const t of [this.clair, this.rayons, this.devant, this.flou]) t.dispose(); for (const q of [this.qc, this.qr, this.qd, this.qm]) { q.material.dispose(); q.dispose(); } }
}

const _m = new THREE.Matrix4(), _v = new THREE.Color(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
/** Les réglages de la finition : saturation, contraste, teinte d'ambiance, voile, vignette, grain. */
const FINITION = {
  uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) },
  uSat: { value: 1.08 }, uContrast: { value: 1.06 }, uTint: { value: new THREE.Color(1, 1, 1) }, uTintAmt: { value: 0.08 },
  uVig: { value: 0.22 }, uGrain: { value: 0.012 },
  uVeil: { value: new THREE.Color(1, 1, 1) }, uVeilAmt: { value: 0 }, uSplit: { value: 0.35 },
  uOmb: { value: new THREE.Vector3(0.84, 0.82, 1.2) }, uClair: { value: new THREE.Vector3(1.05, 1.02, 0.9) }, uSaison: { value: new THREE.Vector4(1, 1, 1, 1) }, // l'étalonnage de l'heure et de la saison (Ambiance.js)
};

/** La sortie de three.js (tonemapping, sRGB) suivie de la finition, dans le même shader : une image plein écran de moins à écrire et relire. */
class FinishPass extends OutputPass {
  constructor() {
    super();
    Object.assign(this.uniforms, THREE.UniformsUtils.clone(FINITION));
    const f = this.material.fragmentShader, MAIN = 'void main() {', fin = f.lastIndexOf('}');
    if (!f.includes(MAIN)) throw new Error('[PostFX] OutputShader de three.js inattendu : finition impossible');
    this.material.fragmentShader = f.slice(0, fin).replace(MAIN, `uniform float uTime, uSat, uContrast, uTintAmt, uVig, uGrain, uVeilAmt, uSplit; uniform vec3 uTint, uVeil, uOmb, uClair; uniform vec4 uSaison; uniform vec2 uRes;
      ${MAIN}`) + `
      vec3 col = gl_FragColor.rgb;
      vec2 d = vUv - 0.5; float r2 = dot(d, d);
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      // Étalonnage : le ton des ombres et celui des lumières, selon l'heure, puis le filtre de la saison
      col = mix(col, col * uOmb + vec3(0.02, 0.008, 0.06), (1.0 - smoothstep(0.0, 0.45, l)) * uSplit);
      col = mix(col, col * uClair, smoothstep(0.15, 0.8, l) * uSplit) * uSaison.rgb;
      col = mix(vec3(l), col, uSat);
      col = (col - 0.5) * uContrast + 0.5;
      col = mix(col, col * uTint * 1.12, uTintAmt);
      // Voile atmosphérique (sable, chaleur, froid), plus dense vers le haut de l'écran
      col = mix(col, uVeil, uVeilAmt * (0.75 + 0.35 * vUv.y));
      col *= 1.0 - uVig * smoothstep(0.08, 0.5, r2);
      float g = fract(sin(dot(floor(vUv * uRes) + fract(uTime) * 91.7, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      col += g * uGrain;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }`;
  }
}

export class PostFX {
  constructor(engine, q) {
    this.e = engine;
    this.q = q;
    this.build();
  }

  build() {
    const { renderer, scene, camera } = this.e;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    for (const p of this.composer?.passes || []) p.dispose(); // (les cibles de rendu des passes : un changement de réglage les refait)
    this.composer?.dispose?.();
    const { msaa, ao: occ, edges: ar, taa, dof } = this.q, prof = msaa || occ || ar || taa || dof || this.q.ciel >= 2; // (prof : une cible à part, dont la profondeur se lit)
    this.composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, depthBuffer: !prof }));
    const sc = prof ? new MSAARenderPass(scene, camera, new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: msaa || 0 }), this.composer.copyPass) : new RenderPass(scene, camera);
    this.composer.addPass(sc);
    const ao = this.q.ao && this.aoEnabled !== false, edges = this.q.edges && this.edgesEnabled !== false;
    const gb = ao || edges ? new NormalesPass(this.e, sc.ms.depthTexture) : null;
    this.normales = gb; if (gb) this.composer.addPass(gb);
    this.ao = null;
    if (ao) {
      this.ao = new HexaAOPass(scene, camera, size.x, size.y, { depthTexture: gb.profondeur, normalTexture: gb.rt.texture });
      this.ao.output = GTAOPass.OUTPUT.Default;
      this.ao.blendIntensity = 1.0;
      this.ao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.4, thickness: 1.2, scale: 1, samples: this.q.taa ? 6 : 12, distanceFallOff: 1 });
      this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: this.q.taa ? 8 : 12 }); // (taa : les images se complètent, et les modèles gardent déjà leur ombrage)
      this.composer.addPass(this.ao);
    }
    this.edge = edges ? new EdgePass(this.e, gb) : null;
    if (this.edge) this.composer.addPass(this.edge);
    this.brume = this.q.ciel >= 2 ? new BrumePass(this.e, sc.ms.depthTexture) : null;
    if (this.brume) { this.composer.addPass(this.brume); sc.brume = true; }
    this.taa = this.q.taa ? new TAAPass(this.e, sc.ms.depthTexture) : null;
    if (this.taa) this.composer.addPass(this.taa);
    this.dofOn = !!this.q.dof && this.dofEnabled !== false;
    this.raysOn = !!this.q.rays && this.raysEnabled !== false;
    this.fx = new FxPass(sc.ms?.depthTexture);
    this.fx.enabled = this.dofOn || this.raysOn;
    this.composer.addPass(this.fx);
    this.bloom = this.q.bloom ? new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.35, 0.55, 0.92) : null; // (coupé : pas de cibles)
    if (this.bloom) this.composer.addPass(this.bloom);
    this.finish = new FinishPass();
    this.composer.addPass(this.finish);
    this.resize();
  }

  resize() {
    const { renderer } = this.e;
    const css = renderer.getSize(new THREE.Vector2());
    this.composer.setPixelRatio(renderer.getPixelRatio());
    this.composer.setSize(css.x, css.y);
    const px = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.finish.uniforms.uRes.value.copy(px); this.fx.uniforms.uRes.value.copy(px);
    this.dpr = renderer.getPixelRatio(); FINESSE.h = px.y;
  }

  render(dt, t) {
    const amb = this.e.ambiance?.s;
    const fu = this.finish.uniforms;
    fu.uTime.value = t;
    if (amb) {
      if (this.bloom) this.bloom.strength = amb.bloom;
      fu.uSat.value = amb.sat;
      fu.uTint.value.copy(amb.tint); fu.uOmb.value.copy(amb.omb); fu.uClair.value.copy(amb.clair); fu.uSaison.value.copy(amb.saison); fu.uSplit.value = amb.ton;
      const W = this.e.weather?.s;
      if (W) {
        const dust = W.dust, heat = W.heat * CHALEUR, frost = W.frost, n = amb.night;
        const amt = dust * 0.42 + heat * 0.07 + frost * 0.06;
        fu.uVeil.value.setRGB(0, 0, 0)
          .add(_v.setRGB(0.86, 0.64, 0.4).multiplyScalar(dust))
          .add(_v.setRGB(1, 0.95, 0.82).multiplyScalar(heat))
          .add(_v.setRGB(0.88, 0.94, 1).multiplyScalar(frost))
          .multiplyScalar(1 / Math.max(0.001, dust + heat + frost) * (1 - n * 0.7));
        fu.uVeilAmt.value = amt;
      }
      this.e.renderer.toneMappingExposure = amb.exp;
      // Rayons : projetés depuis la direction du soleil (point de fuite hors écran)
      let fort = 0;
      if (this.raysOn) {
        const amb2 = this.e.ambiance, rig = this.e.rig, cam = this.e.camera;
        const sd = amb2.sunDir, tg = rig.target;
        _a.set(tg.x, tg.y, tg.z).project(cam); _b.set(tg.x + sd.x * 10, tg.y, tg.z + sd.z * 10).project(cam);
        let dx = _b.x - _a.x, dy = _b.y - _a.y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
        this.fx.soleil.set(0.5 + dx * 1.4, 0.5 + dy * 1.4);
        const golden = Math.max(0, 1 - Math.abs(amb2.hour - 17.8) / 2.5) + Math.max(0, 1 - Math.abs(amb2.hour - 7) / 2.2);
        const haze = (W ? W.fog * 0.8 + W.dust * 0.5 : 0) + (U.uHFog?.value || 0) * 0.6;
        const clouds = W ? W.cloud : 0;
        fort = (1 - amb.night) * (0.25 + golden * 0.7) * (0.5 + haze) * (1 - clouds * 0.7);
        this.fx.uniforms.uColor.value.copy(amb.sun);
      }
      this.fx.uniforms.uStrength.value = fort;
    }
    const xu = this.fx.uniforms;
    xu.uAmt.value = this.dofOn ? this.dofAmount ?? 1 : 0;
    this.fx.enabled = xu.uAmt.value > 0 || xu.uStrength.value >= 0.005; // (rien à faire : la passe n'est pas dessinée)
    if (xu.uAmt.value > 0) {
      const cam = this.e.camera; xu.uProf.value.set(cam.near, cam.far); xu.uFocus.value = cam.position.distanceTo(this.e.rig.target);
    }
    this.taa?.decaler(); this.composer.render(dt); this.taa?.remettre();
  }
}
