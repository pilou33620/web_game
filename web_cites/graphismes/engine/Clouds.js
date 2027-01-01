// ─────────────────────────────────────────────────────────────
//  Nappes de brume basses et cumulus en altitude (panneaux toujours face caméra).
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { makeRng, clamp } from './noise.js';
import { U } from './shared.js';

const _blanc = new THREE.Color(); // (objet de travail de update)
const CUMULUS = 18, LARGE = 1.3; // (LARGE : demi-largeur d'un cumulus, en tailles S)

/** Bruit cellulaire en 3D, qui se répète (32³ : de grosses boules, R, et de petites, G) : les bourgeons des cumulus du niveau de ciel 2. */
function bourgeons() {
  const N = 32, D = new Uint8Array(N * N * N * 2), rng = makeRng('bourgeons');
  [4, 8].forEach((C, k) => {
    const pts = Array.from({ length: C * C * C }, () => [rng(), rng(), rng()]), m = (i) => (i + C) % C;
    for (let z = 0, o = k; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o += 2) {
      const X = x / N * C, Y = y / N * C, Z = z / N * C, i = Math.floor(X), j = Math.floor(Y), l = Math.floor(Z); let d = 9;
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const p = pts[(m(l + c) * C + m(j + b)) * C + m(i + a)]; d = Math.min(d, (i + a + p[0] - X) ** 2 + (j + b + p[1] - Y) ** 2 + (l + c + p[2] - Z) ** 2); }
      D[o] = 255 * Math.max(0, 1 - Math.sqrt(d));
    }
  });
  const t = new THREE.Data3DTexture(D, N, N, N); t.format = THREE.RGFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

export class Clouds {
  constructor(engine) {
    this.e = engine;
    this.nLow = 80; this.nHigh = 108; this.ciel = 0;
    const n = this.nLow + this.nHigh;
    const base = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index; g.attributes.position = base.attributes.position; g.attributes.uv = base.attributes.uv;
    this.iPos = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.iData = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); // taille, graine, alpha, type
    g.setAttribute('iPos', this.iPos); g.setAttribute('iData', this.iData);
    g.instanceCount = this.nLow + this.nHigh; this.geo = g;
    this.u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uLit: { value: new THREE.Color() }, uShade: { value: new THREE.Color() },
      uLitHi: { value: new THREE.Color(1, 1, 1) }, uShadeHi: { value: new THREE.Color(0.6, 0.68, 0.82) },
      uLow: { value: 0.4 }, uHigh: { value: 0.7 }, uTime: { value: 0 }, uSunDir: U.uSunDir, uRim: { value: new THREE.Color() },
    }]);
    // niveau de ciel (define CIEL) 1 : cumulus en volume (éclairés du côté du soleil, liseré quand il est derrière), sombres la nuit et
    // sous l'orage ; 2 : les panneaux des cumulus laissent la place à de vrais volumes (volumes())
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, fog: true, defines: { CIEL: 0 },
      vertexShader: `attribute vec3 iPos; attribute vec4 iData; varying vec2 vUv; varying vec4 vData; varying float vCamD;
        #if CIEL >= 1
          uniform vec3 uSunDir; varying vec3 vSun;
        #endif
        #include <fog_pars_vertex>
        void main(){ vUv = uv; vData = iData;
          #if CIEL >= 1
            vSun = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
          #endif
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          float squash = iData.w > 0.5 ? 0.62 : 0.5;
          vec3 wp = iPos + (right * position.x + up * position.y * squash) * iData.x;
          vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
          gl_Position = projectionMatrix * mvPosition; vCamD = -mvPosition.z;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform vec3 uLit, uShade, uLitHi, uShadeHi; uniform float uLow, uHigh, uTime; varying vec2 vUv; varying vec4 vData; varying float vCamD;
        #if CIEL >= 1
          uniform vec3 uRim; varying vec3 vSun;
        #endif
        #include <fog_pars_fragment>
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
        float fbm(vec2 p){ return vn(p) * 0.55 + vn(p * 2.1) * 0.28 + vn(p * 4.3) * 0.17; }
        void main(){
          vec2 p = vUv - 0.5;
          float high = step(0.5, vData.w);
          float n = fbm(vUv * (high > 0.5 ? 3.2 : 2.4) + vData.y * 17.0 + vec2(uTime * 0.02, 0.0));
          float r = length(p * vec2(1.0, high > 0.5 ? 1.25 : 1.0)) * 2.0;
          float m = smoothstep(1.0, 0.3, r + (n - 0.5) * (high > 0.5 ? 1.1 : 0.9));
          if (high > 0.5) m = smoothstep(0.0, 0.35, m);
          vec3 c = mix(uShade, uLit, smoothstep(0.05, 0.85, vUv.y + (n - 0.5) * 0.3));
          if (high > 0.5) {
            // Cumulus : dessous bleuté, sommet blanc éclatant, liseré lumineux
            float ty = vUv.y + (n - 0.5) * 0.45;
            c = mix(uShadeHi, uLitHi, smoothstep(0.12, 0.72, ty));
            c += uLitHi * 0.14 * smoothstep(0.62, 0.95, ty) * smoothstep(0.2, 0.6, m);
            #if CIEL >= 1
              // Volume : normale d'une boule bosselée par le bruit, éclairée par le soleil (en espace vue) ; liseré quand il est derrière
              vec2 q = p * 2.0 * vec2(1.0, 1.25) + (vec2(n, vn(vUv * 4.0 + vData.y * 9.0)) - 0.5) * 0.7;
              vec3 nb = normalize(vec3(q, sqrt(max(0.0, 1.0 - dot(q, q))) + 0.2));
              float lam = clamp(dot(nb, vSun) * 0.5 + 0.5, 0.0, 1.0);
              c *= mix(0.8, 1.08, lam) * mix(0.92, 1.0, smoothstep(0.1, 0.5, ty));
              c += uRim * pow(1.0 - nb.z, 2.0) * max(-vSun.z, 0.0) * smoothstep(0.1, 0.5, m);
            #endif
          }
          float a = m * vData.z * mix(uLow, uHigh, high) * smoothstep(vData.x * 0.4, vData.x * 1.6, vCamD);
          if (a < 0.003) discard;
          gl_FragColor = vec4(c, a);
          #ifdef USE_FOG
            float fogF = smoothstep(fogNear, fogFar, vFogDepth);
            gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogF * (high > 0.5 ? 0.12 : 1.0));
          #endif
        }`,
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    this.mesh.userData.noAO = true;
    engine.scene.add(this.mesh);
  }

  /** Les cumulus du niveau de ciel 2 : un volume chacun (un ellipsoïde à base plate, creusé par les bourgeons), traversé en PAS pas sur un panneau face à la
   *  caméra ; à chaque pas, deux lectures vers le soleil donnent l'ombre propre. Au plus 30 lectures de bruit par pixel de nuage, rien ailleurs. */
  volumes() {
    const b = new THREE.PlaneGeometry(2, 2), g = this.vol = new THREE.InstancedBufferGeometry(); g.index = b.index; g.attributes.position = b.attributes.position; g.instanceCount = CUMULUS;
    this.vPos = new THREE.InstancedBufferAttribute(new Float32Array(CUMULUS * 3), 3).setUsage(THREE.DynamicDrawUsage); this.vData = new THREE.InstancedBufferAttribute(new Float32Array(CUMULUS * 4), 4); // taille, graine, genre (hauteur), angle
    g.setAttribute('iPos', this.vPos); g.setAttribute('iData', this.vData);
    const mat = new THREE.ShaderMaterial({ uniforms: { ...this.u, uSunDir: U.uSunDir, uNight: U.uNight, tBruit: { value: bourgeons() } }, transparent: true, depthWrite: false, fog: true,
      vertexShader: `attribute vec3 iPos; attribute vec4 iData; varying vec3 vP; varying vec4 vData; varying vec3 vC;
        #include <fog_pars_vertex>
        void main(){ vData = iData; vC = iPos;
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vP = iPos + (right * position.x + up * position.y) * iData.x * ${(LARGE * 1.2).toFixed(2)};
          vec4 mvPosition = viewMatrix * vec4(vP, 1.0); gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `precision highp sampler3D; uniform sampler3D tBruit; uniform vec3 uLitHi, uShadeHi, uRim, uSunDir; uniform float uHigh, uTime, uNight; varying vec3 vP; varying vec4 vData; varying vec3 vC;
        #include <fog_pars_fragment>
        vec3 E; float base(vec3 p){ vec3 q = p / E; q.y *= q.y < 0.0 ? 2.6 : 1.0; return 1.0 - length(q); } // (le dessous, aplati)
        float dens(vec3 p){ float b = base(p); if (b < 0.0) return 0.0; vec2 n = texture(tBruit, p * 0.62 + vData.y * 7.0 + vec3(uTime * 0.004, 0.0, 0.0)).rg; return clamp((b * 1.5 + n.r * 0.75 + n.g * 0.3 - 0.95) * 5.0, 0.0, 1.0); }
        void main(){
          E = vec3(${LARGE.toFixed(2)}, vData.z, 0.85); float ca = cos(vData.w), sa = sin(vData.w); mat3 M = mat3(ca, 0.0, -sa, 0.0, 1.0, 0.0, sa, 0.0, ca);
          vec3 rd = normalize(vP - cameraPosition), d = M * rd, o = M * (cameraPosition - vC) / vData.x, l = M * uSunDir, oq = o / E, dq = d / E;
          float a = dot(dq, dq), b = dot(oq, dq), h = b * b - a * (dot(oq, oq) - 1.0); if (h <= 0.0) discard; h = sqrt(h);
          float t = max((-b - h) / a, 0.0), fin = (-b + h) / a, pas = (fin - t) / 10.0, T = 1.0; if (fin <= t) discard; vec3 c = vec3(0.0);
          t += pas * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); // (départ tramé : pas de tranches)
          float rim = pow(max(dot(rd, uSunDir), 0.0), 6.0), bas = 1.0 - smoothstep(0.1, 0.5, uSunDir.y), dore = bas * (1.0 - uNight);
          vec3 clair = mix(uLitHi, uLitHi * uLitHi * vec3(1.5, 1.35, 1.25), dore), ombre = uShadeHi * 0.86 * mix(vec3(1.0), vec3(0.95, 0.72, 0.85), dore); // (soleil bas : dorés d'un côté, mauves de l'autre)
          for (int i = 0; i < 10; i++) { vec3 p = o + d * t; t += pas; float k = dens(p); if (k <= 0.0) continue;
            float s = exp(-(dens(p + l * 0.13) * 1.3 + dens(p + l * 0.32) * 1.8)), y = smoothstep(-0.35, 0.9, p.y / E.y); k = 1.0 - exp(-k * pas * 20.0);
            c += T * k * (mix(ombre, clair, clamp(s * 1.05 + y * 0.3 - 0.1, 0.0, 1.0)) * mix(0.88, 1.08, y) + uRim * rim * s * 2.0 * T); T *= 1.0 - k; if (T < 0.03) break; }
          float al = 1.0 - T; if (al < 0.004) discard; c /= al;
          #ifdef USE_FOG
            c = mix(c, fogColor * 1.1, smoothstep(fogNear, fogFar, vFogDepth) * 0.12 + 0.4 * bas - 0.28 * dore); // (soleil bas : ils prennent la teinte de l'horizon)
          #endif
          gl_FragColor = vec4(c, al * (0.55 + 0.45 * uHigh));
        }` });
    const m = this.volume = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 8; m.name = 'cumulus'; this.e.scene.add(m);
  }
  /** Où sont les cumulus du niveau 2 : les mêmes que les panneaux, un sur trois monte en tour, un sur trois s'étale. */
  poserVolumes() {
    const P = this.vPos.array, D = this.vData.array, E = this.E;
    for (let i = 0; i < CUMULUS; i++) { const cr = makeRng(this.graine + ':cumulus' + i), a = i / CUMULUS * Math.PI * 2 + cr() * 0.3, r = E * (1.35 + cr() * 1.2), S = 14 + cr() * 14, y0 = 4.5 + cr() * 6; P.set([this.cx + Math.cos(a) * r, y0, this.cz + Math.sin(a) * r], i * 3); D.set([S, cr(), [0.75, 1.05, 0.55][i % 3], a + Math.PI / 2], i * 4); }
    this.vPos.needsUpdate = this.vData.needsUpdate = true;
  }

  layout(grid, seed = 'nuages') {
    const rng = makeRng(seed);
    const E = grid.extent, cx = this.cx = grid.cx || 0, cz = this.cz = grid.cz || 0;
    this.E = E; this.graine = seed; if (this.volume) this.poserVolumes();
    const P = this.iPos.array, D = this.iData.array;
    for (let i = 0; i < this.nLow + this.nHigh; i++) {
      const high = i >= this.nLow;
      if (!high) {
        // Brume basse : de préférence au-dessus des terres basses et de l'eau
        let x, z, tries = 0;
        do { x = cx + (rng() * 2 - 1) * E; z = cz + (rng() * 2 - 1) * E; tries++; }
        while (tries < 6 && (grid.at(x, z)?.h ?? 0) > 1.0);
        P[i * 3] = x; P[i * 3 + 1] = 0.7 + rng() * 1.2; P[i * 3 + 2] = z;
        D[i * 4] = 5 + rng() * 9; D[i * 4 + 2] = 0.3 + rng() * 0.45;
      } else {
        // Cumulus en grappes de 6 boules (gros nuages bien formés)
        const k = i - this.nLow, ci = Math.floor(k / 6), j = k % 6;
        const cr = makeRng(seed + ':cumulus' + ci);
        const a = ci / 18 * Math.PI * 2 + cr() * 0.3, r = E * (1.35 + cr() * 1.2), S = 14 + cr() * 14, y0 = 4.5 + cr() * 6;
        const ox = (cr() - 0.5) * 2, oz = (cr() - 0.5) * 2; void ox; void oz;
        const spread = [[0, 0, 1], [-0.55, -0.1, 0.75], [0.55, -0.08, 0.78], [-0.25, 0.32, 0.7], [0.3, 0.3, 0.66], [0.05, 0.55, 0.5]][j];
        const ang = a + Math.PI / 2;
        P[i * 3] = cx + Math.cos(a) * r + Math.cos(ang) * spread[0] * S;
        P[i * 3 + 1] = y0 + spread[1] * S;
        P[i * 3 + 2] = cz + Math.sin(a) * r + Math.sin(ang) * spread[0] * S;
        D[i * 4] = S * spread[2] * (0.9 + rng() * 0.2); D[i * 4 + 2] = 0.85 + rng() * 0.15;
      }
      D[i * 4 + 1] = rng(); D[i * 4 + 3] = high ? 1 : 0;
    }
    this.iPos.needsUpdate = true; this.iData.needsUpdate = true;
  }

  update(dt, t) {
    const A = this.e.ambiance?.s, W = this.e.weather?.s;
    if (!this.E) return;
    const ciel = this.e.q.ciel ?? 0;
    if (ciel !== this.ciel) { this.ciel = this.mesh.material.defines.CIEL = ciel; this.mesh.material.needsUpdate = true; this.geo.instanceCount = this.nLow + (ciel >= 2 ? 0 : this.nHigh); if (ciel >= 2 && !this.volume) { this.volumes(); this.poserVolumes(); } if (this.volume) this.volume.visible = ciel >= 2; }
    this.u.uTime.value = t;
    if (A) {
      const flash = this.e.ambiance.flash || 0; // éclair : les nuages s'illuminent de l'intérieur
      this.u.uLit.value.copy(A.fog).lerp(A.sun, 0.25).multiplyScalar(0.95 + this.e.ambiance.sun.intensity * 0.03 + flash * 2.5);
      this.u.uShade.value.copy(A.fog).multiplyScalar(0.9 + flash * 1.5).lerp(A.hg, 0.08);
      const sunK = this.e.ambiance.sun.intensity;
      this.u.uLitHi.value.setRGB(1, 1, 1).lerp(A.sun, 0.5).multiplyScalar(Math.min(1.15, 0.35 + sunK * 0.25) + flash * 2.5);
      this.u.uShadeHi.value.copy(A.zen).lerp(A.fog, 0.45).lerp(_blanc.setRGB(1, 1, 1).multiplyScalar(1 - A.night * 0.75), 0.45).multiplyScalar(0.85 + flash * 1.5);
      if (this.ciel) { // nuits : nuages éteints, gris bleuté ; pluie et orage : ventres sombres
        const sombre = (1 - A.night * 0.45) * (1 - (W?.rain || 0) * 0.15 - (W?.storm || 0) * 0.2);
        this.u.uLitHi.value.multiplyScalar(sombre); this.u.uShadeHi.value.multiplyScalar(sombre * (1 - (W?.rain || 0) * 0.1) + flash);
        this.u.uRim.value.copy(A.sun).multiplyScalar(0.5 * (1 - A.night) * (1 - (W?.cloud || 0) * 0.6));
      }
    }
    const fog = W ? W.fog : 0, cloud = W ? W.cloud : 0.2;
    this.u.uLow.value = clamp(0.32 + fog * 0.6 + (W ? W.rain * 0.2 + W.dust * 0.35 + W.snow * 0.15 : 0), 0, 1) * (ciel >= 2 ? 0.5 : 1); // (niveau 2 : la brume en volume de PostFX.js fait le reste)
    const low = this.e.ambiance?.low || 0; // vue rasante : cumulus bien visibles à l'horizon
    this.u.uHigh.value = clamp(0.45 + cloud * 0.55 + low * 0.45, 0, 1);
    // Dérive avec le vent, rebouclage aux bords
    const wind = W ? W.wind : 0.4, wa = W ? W.windDir : 0.6;
    const vx = Math.cos(wa) * (0.15 + wind) * 0.6 * dt, vz = Math.sin(wa) * (0.15 + wind) * 0.6 * dt;
    const E = this.E, bouge = (P, i, haut) => {
      const lim = haut ? E * 2.7 : E * 1.05;
      P[i * 3] += vx * (haut ? 1.6 : 1); P[i * 3 + 2] += vz * (haut ? 1.6 : 1);
      const cx = this.cx || 0, cz = this.cz || 0;
      if (P[i * 3] - cx > lim) P[i * 3] -= 2 * lim; if (P[i * 3] - cx < -lim) P[i * 3] += 2 * lim;
      if (P[i * 3 + 2] - cz > lim) P[i * 3 + 2] -= 2 * lim; if (P[i * 3 + 2] - cz < -lim) P[i * 3 + 2] += 2 * lim;
    };
    for (let i = 0; i < this.geo.instanceCount; i++) bouge(this.iPos.array, i, i >= this.nLow);
    this.iPos.needsUpdate = true; if (this.ciel >= 2) { for (let i = 0; i < CUMULUS; i++) bouge(this.vPos.array, i, true); this.vPos.needsUpdate = true; }
  }
}
