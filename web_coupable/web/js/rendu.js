// ─────────────────────────────────────────────────────────────
//  Rendu 3D, dans le style de web_engine_3D : sol en piliers hexagonaux à flancs blancs,
//  low-poly, brume, ombres violettes et lumières chaudes, halo sur les lumières.
//  Rejoue la manche déjà calculée (sim.js) image par image, avec interpolation.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../lib/three/three.module.js';
import { EffectComposer } from '../lib/three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from '../lib/three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from '../lib/three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from '../lib/three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../lib/three/examples/jsm/postprocessing/OutputPass.js';
import { mergeGeometries } from '../lib/three/examples/jsm/utils/BufferGeometryUtils.js';
import { W, D, PALETTE, HZ, CANAUX, ANIM, hasard } from './donnees.js';

const G = 0.3; // hauteur du sol de la place
const K = 1.6; // échelle des bonshommes (R_AGENT de sim.js en tient compte)
const AMB = {
  noel_nuit: { ciel: '#2c2850', sol: ['#a9adc0', '#989cb2'], bord: '#f2f5fb', soleil: ['#ffd9b8', 1.7], hemi: ['#d2d8ff', '#6a5468', 2.1], bloom: 0.7, neige: true, nuit: true, arbres: 'sapin' },
  noel_jour: { ciel: '#f4dcc0', sol: ['#fbf0dc', '#f6c99c'], bord: '#f7f7fb', soleil: ['#fff1dc', 2.4], hemi: ['#ffffff', '#d9b48a', 1.25], bloom: 0.3, arbres: 'sapin' },
  plage: { ciel: '#bfe3ee', sol: ['#f3dcaa', '#ecd29b'], bord: '#efd49e', eau: true, soleil: ['#fff4dc', 2.8], hemi: ['#e6f6ff', '#d8b880', 1.2], bloom: 0.28, arbres: 'palmier' },
  gare: { ciel: '#c9d3dc', sol: ['#d8d3ca', '#cbc5bb'], bord: '#8b8f98', soleil: ['#fff4e6', 2.2], hemi: ['#ffffff', '#a89a88', 1.3], bloom: 0.3, arbres: null },
  parc: { ciel: '#cfe8f2', sol: ['#8cc56a', '#84bd62'], chemin: '#ead9ae', bord: '#76b356', soleil: ['#fff4dc', 2.5], hemi: ['#effaff', '#9ab870', 1.2], bloom: 0.28, arbres: 'rond' },
  stade: { ciel: '#bcd6ea', sol: ['#d2cdc5', '#c6c0b7'], bord: '#5fa04a', soleil: ['#fff4dc', 2.5], hemi: ['#ffffff', '#a8a090', 1.25], bloom: 0.3, arbres: null },
  rue: { ciel: '#c8d2dc', sol: ['#d3cec6', '#c8c3ba'], bord: '#a7a9b2', soleil: ['#fff4e6', 2.3], hemi: ['#ffffff', '#a89a88', 1.3], bloom: 0.3, arbres: null },
  festival: { ciel: '#4a2e60', sol: ['#a493b4', '#9584a6'], bord: '#7aaa58', soleil: ['#ffbf8a', 2.0], hemi: ['#d8c0ff', '#5a4450', 1.9], bloom: 0.65, nuit: true, arbres: 'sapin' },
};

const allee = (x, z) => Math.abs(x) < 0.75 || Math.abs(z - 4.8) < 0.6 || Math.abs(Math.hypot(x, z + 0.6) - 2.15) < 0.5; // chemins du parc
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const lambert = (c, extra = {}) => new THREE.MeshLambertMaterial({ color: c, ...extra });
const lumineux = (c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.2), toneMapped: false });
const M4 = () => new THREE.Matrix4();
const loc = (x, y, z, rx = 0, ry = 0, rz = 0) => M4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
const geoA = (geo, m) => geo.applyMatrix4(m);

const TETE = new Set(['tete', 'yeux', 'cheveux', 'cheveuxLongs', 'beret', 'lunettes', 'noel', 'noelBlanc', 'laine', 'pompon', 'casquette', 'chapeau', 'ruban']);
// ── Les pièces d'un bonhomme (repère local : pieds en 0, regard vers +z)
function pieces() {
  const cap = (r) => new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const P = [];
  const add = (nom, geo, couleur, cond = () => true, membre = 0) => P.push({ nom, geo, couleur, cond, membre, tete: TETE.has(nom) });
  add('corps', geoA(new THREE.CylinderGeometry(0.1, 0.14, 0.24, 9), loc(0, 0.2, 0)), l => PALETTE.corps[l.c]);
  add('tete', geoA(new THREE.SphereGeometry(0.115, 12, 9), loc(0, 0.405, 0)), l => PALETTE.peau[l.p]);
  add('yeux', mergeGeometries([geoA(new THREE.SphereGeometry(0.016, 6, 4), loc(-0.042, 0.42, 0.105)), geoA(new THREE.SphereGeometry(0.016, 6, 4), loc(0.042, 0.42, 0.105))]), () => '#1a1622');
  const jambe = () => geoA(new THREE.BoxGeometry(0.055, 0.1, 0.06), loc(0, -0.05, 0));
  add('jambeG', jambe(), l => PALETTE.bas[l.b ?? 0], () => true, -1);
  add('jambeD', jambe(), l => PALETTE.bas[l.b ?? 0], () => true, 1);
  const chap = l => PALETTE.chapeau[l.h];
  add('cheveux', geoA(cap(0.122), loc(0, 0.415, -0.012)), l => PALETTE.cheveux[l.h], l => l.t === 0);
  add('cheveuxLongs', mergeGeometries([geoA(cap(0.124), loc(0, 0.415, -0.012)), geoA(new THREE.BoxGeometry(0.2, 0.2, 0.07), loc(0, 0.34, -0.085))]), l => PALETTE.cheveux[l.h], l => l.t === 5);
  add('beret', mergeGeometries([geoA(new THREE.SphereGeometry(0.135, 12, 6).scale(1, 0.32, 1), loc(0.02, 0.5, -0.01, 0, 0, 0.25)), geoA(new THREE.CylinderGeometry(0.01, 0.01, 0.04, 4), loc(0.03, 0.55, -0.01))]), l => PALETTE.chapeau[l.h], l => l.t === 6);
  add('lunettes', mergeGeometries([geoA(new THREE.BoxGeometry(0.055, 0.032, 0.012), loc(-0.044, 0.425, 0.112)), geoA(new THREE.BoxGeometry(0.055, 0.032, 0.012), loc(0.044, 0.425, 0.112)), geoA(new THREE.BoxGeometry(0.04, 0.008, 0.01), loc(0, 0.432, 0.114))]), () => '#14121a', l => !!l.lunettes);
  add('echarpe', mergeGeometries([geoA(new THREE.TorusGeometry(0.095, 0.034, 6, 12), loc(0, 0.315, 0, Math.PI / 2)), geoA(new THREE.BoxGeometry(0.05, 0.12, 0.025), loc(0.05, 0.25, 0.1))]), l => PALETTE.chapeau[l.echarpe], l => l.echarpe >= 0);
  add('sac', geoA(new THREE.BoxGeometry(0.17, 0.19, 0.08), loc(0, 0.22, -0.15)), l => PALETTE.corps[l.sac], l => l.sac >= 0);
  add('sacoche', geoA(new THREE.BoxGeometry(0.05, 0.1, 0.13), loc(-0.165, 0.13, 0.02)), () => '#6b4a2a', l => !!l.sacoche);
  add('noel', geoA(new THREE.ConeGeometry(0.105, 0.22, 10), loc(0, 0.56, -0.03, -0.35)), chap, l => l.t === 1);
  add('noelBlanc', mergeGeometries([geoA(new THREE.TorusGeometry(0.1, 0.03, 6, 14), loc(0, 0.475, 0, Math.PI / 2)), geoA(new THREE.SphereGeometry(0.038, 8, 6), loc(0, 0.645, -0.1))]), () => '#ffffff', l => l.t === 1);
  add('laine', geoA(cap(0.128), loc(0, 0.43, -0.005)), chap, l => l.t === 2);
  add('pompon', geoA(new THREE.SphereGeometry(0.045, 8, 6), loc(0, 0.56, 0)), () => '#ffffff', l => l.t === 2);
  add('casquette', mergeGeometries([geoA(cap(0.124), loc(0, 0.44, 0)), geoA(new THREE.BoxGeometry(0.16, 0.016, 0.11), loc(0, 0.45, 0.12))]), chap, l => l.t === 3);
  add('chapeau', mergeGeometries([geoA(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 14), loc(0, 0.48, 0)), geoA(new THREE.CylinderGeometry(0.095, 0.105, 0.12, 12), loc(0, 0.55, 0))]), chap, l => l.t === 4);
  add('ruban', geoA(new THREE.CylinderGeometry(0.107, 0.107, 0.03, 12), loc(0, 0.505, 0)), () => '#2a2230', l => l.t === 4);
  add('parapluie', mergeGeometries([geoA(new THREE.ConeGeometry(0.34, 0.13, 8, 1, true), loc(0, 0.8, 0.02)), geoA(new THREE.SphereGeometry(0.02, 4, 3), loc(0, 0.88, 0.02))]), l => PALETTE.chapeau[l.u], l => l.u >= 0);
  add('manche', geoA(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 4), loc(0.02, 0.55, 0.06)), () => '#2a2230', l => l.u >= 0);
  add('mallette', geoA(new THREE.BoxGeometry(0.04, 0.11, 0.15), loc(0.17, 0.12, 0)), () => '#5a3a22', l => !!l.vip);
  for (const pc of P) pc.geo.scale(K, K, K);
  return P;
}

const CADEAU = { boite: new THREE.BoxGeometry(0.15, 0.13, 0.15).scale(K, K, K), ruban: mergeGeometries([new THREE.BoxGeometry(0.155, 0.135, 0.035), new THREE.BoxGeometry(0.035, 0.135, 0.155), geoA(new THREE.TorusGeometry(0.03, 0.012, 4, 8), loc(0, 0.075, 0))]).scale(K, K, K) };

export class Rendu {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.canvas = canvas;
    this.camera = new THREE.PerspectiveCamera(30, 1, 1, 200);
    this.scene = null;
    this.secousse = 0;
    new ResizeObserver(() => this.taille()).observe(canvas);
  }

  taille() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.cadrer();
    if (this.composer) { this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, h); }
  }

  /** Recule la caméra jusqu'à voir toute la place (vue plongeante, comme dans les vidéos). */
  cadrer() {
    const cam = this.camera, el = THREE.MathUtils.degToRad(54), cible = new THREE.Vector3(0, G, 0.9);
    const coins = [[-W / 2 + 0.4, -D / 2], [W / 2 - 0.4, -D / 2], [-W / 2 + 0.4, D / 2], [W / 2 - 0.4, D / 2]].map(([x, z]) => new THREE.Vector3(x, G, z));
    let d = 8;
    for (; d < 120; d += 0.25) {
      cam.position.set(0, G + Math.sin(el) * d, cible.z + Math.cos(el) * d); cam.lookAt(cible); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      if (coins.every(c => { const p = c.clone().project(cam); return Math.abs(p.x) <= 1.06 && p.y > -0.9 && p.y < 0.8; })) break;
    }
    this.base = cam.position.clone(); this.cible = cible;
    if (this.scene?.fog) { this.scene.fog.near = this.brume ? d - 3 : d + 4; this.scene.fog.far = this.brume ? d + 11 : d + 45; } // (brouillard : le haut de la place se perd)
  }

  /** Construit la scène d'une manche (ses images arrivent du moteur au fil du jeu). */
  charger(P) {
    this.P = P;
    const A = this.amb = AMB[P.decor], M = P.meteo;
    this.nuit = A.nuit || M === 'nuit'; this.brume = M === 'brouillard';
    const ciel = new THREE.Color(A.ciel); let hemi = A.hemi[2], soleil = A.soleil[1], cSoleil = A.soleil[0];
    if (M === 'nuit') { ciel.set('#0d0b1c'); hemi *= 0.3; soleil *= 0.12; cSoleil = '#8aa0ff'; }
    else if (M === 'pluie') { ciel.lerp(new THREE.Color('#6a7488'), 0.7); hemi *= 0.8; soleil *= 0.35; }
    else if (M === 'brouillard') { ciel.lerp(new THREE.Color('#d8dce2'), 0.85); soleil *= 0.55; }
    this.scene?.traverse(o => { // la manche d'avant : sans cela la mémoire du GPU grossit à chaque manche
      o.geometry?.dispose(); o.dispose?.();
      for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); }
    });
    const s = this.scene = new THREE.Scene();
    s.background = ciel;
    s.fog = new THREE.Fog(ciel, 30, 70);
    s.add(new THREE.HemisphereLight(A.hemi[0], A.hemi[1], hemi));
    const sun = new THREE.DirectionalLight(cSoleil, soleil);
    sun.position.set(-7, 14, 6); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 13, bottom: -13, near: 1, far: 40 });
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
    s.add(sun);
    this.rnd = hasard(P.seed * 13 + 5);
    this.sol(); this.decor(); this.foule(); this.effets();
    this.post();
    this.taille();
  }

  // ── Sol : piliers hexagonaux, damier sur la place, bordure plus haute et irrégulière
  sol() {
    const A = this.amb, r = 0.42, s3 = Math.sqrt(3), rnd = this.rnd;
    const cells = [];
    for (let q = -18; q <= 18; q++) for (let k = -22; k <= 22; k++) {
      const x = 1.5 * r * q, z = s3 * r * (k + (q & 1) / 2);
      const hors = Math.max(Math.abs(x) - W / 2 - 0.1, Math.abs(z) - D / 2 - 0.1);
      if (hors > 9) continue;
      let h = G, c;
      if (hors <= 0) { c = new THREE.Color(A.chemin && allee(x, z) ? A.chemin : A.sol[(q + k) & 1]).offsetHSL(0, 0, (rnd() - 0.5) * 0.025); h = G + (rnd() - 0.5) * 0.012; }
      else if (A.eau && x < -W / 2) { c = new THREE.Color(rnd() < 0.15 ? '#9fe3e6' : '#3fb5c8'); h = 0.12; cells.push({ x, z, h, c, eau: true }); continue; }
      else { c = new THREE.Color(A.bord).offsetHSL(0, 0, (rnd() - 0.5) * 0.05); h = G + 0.06 + rnd() * 0.45 * Math.min(1, hors / 2.5); }
      cells.push({ x, z, h, c, bord: hors > 0.6 });
    }
    const pil = new THREE.CylinderGeometry(r * 0.985, r * 0.985, 1, 6).rotateY(Math.PI / 6).translate(0, -0.5, 0);
    const dessus = new THREE.CylinderGeometry(r * 0.985, r * 0.985, 0.035, 6).rotateY(Math.PI / 6).translate(0, -0.0175, 0);
    const m1 = new THREE.InstancedMesh(pil, lambert('#f4eee8'), cells.length), m2 = new THREE.InstancedMesh(dessus, lambert('#ffffff'), cells.length);
    const m = M4(), p = new THREE.Vector3(), q4 = new THREE.Quaternion(), sc = new THREE.Vector3();
    cells.forEach((c, i) => {
      m.compose(p.set(c.x, c.h - 0.034, c.z), q4, sc.set(1, c.h + 3, 1)); m1.setMatrixAt(i, m);
      m.compose(p.set(c.x, c.h, c.z), q4, sc.set(1, 1, 1)); m2.setMatrixAt(i, m); m2.setColorAt(i, c.c);
    });
    m1.receiveShadow = m2.receiveShadow = true; m1.castShadow = true;
    this.scene.add(m1, m2);
    // Arbres de la bordure
    const bords = A.arbres ? cells.filter(c => c.bord && !c.eau && rnd() < (A.arbres === 'palmier' ? 0.07 : 0.16)) : [];
    for (const c of bords) { const a = A.arbres === 'palmier' ? palmier(rnd, 0.6) : A.arbres === 'rond' ? arbre(0.7 + rnd() * 0.4) : sapinPetit(rnd, A.neige); a.position.set(c.x, c.h, c.z); a.rotation.y = rnd() * 6; this.scene.add(a); }
  }

  // ── Décor de la place
  decor() {
    const A = this.amb, rnd = this.rnd, s = this.scene, nuit = this.nuit;
    const bulbes = []; // guirlandes : petites lumières instanciées
    let lumieres = 0;
    for (const o of this.P.plan.objets) {
      let g = null;
      switch (o.type) {
        case 'sapin': g = sapin(o.grand ? 1.35 : 1.05); break;
        case 'tapis': g = mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.025, 28), '#c62b3a', 0, 0.012, 0); break;
        case 'chalet': g = chalet(o.teinte, bulbes); break;
        case 'table': g = table(nuit); break;
        case 'lampe': case 'mat': g = lampe(o.type === 'mat' ? 2.1 : 1.45); if (nuit && lumieres < (this.P.meteo === 'nuit' ? 6 : 4)) { const l = new THREE.PointLight('#ffb36a', 2.2, 5, 1.6); l.position.y = o.type === 'mat' ? 2.0 : 1.4; g.add(l); lumieres++; } break;
        case 'bonhomme': g = bonhomme(); break;
        case 'banc': g = banc(); break;
        case 'sucre': g = sucre(); break;
        case 'cadeau_deco': g = cadeau(PALETTE.cadeau[o.couleur], 1.4); break;
        case 'buvette': g = buvette(); break;
        case 'palmier': g = palmier(rnd, 1.4); break;
        case 'parasol': g = parasol(PALETTE.cadeau[o.couleur]); break;
        case 'serviette': g = mesh(new THREE.BoxGeometry(0.42, 0.012, 0.8), PALETTE.corps[(o.couleur * 3) % 12], 0, 0.006, 0); break;
        case 'scene': g = scene(bulbes); break;
        case 'camion': g = camion(PALETTE.corps[(o.couleur * 5 + 1) % 12]); break;
        case 'train': g = train(); break;
        case 'quai': g = mesh(new THREE.BoxGeometry(W, 0.012, 0.16), '#f2c94c', 0, 0.006, 0); break;
        case 'panneau': g = panneau(); break;
        case 'horloge': g = horloge(); break;
        case 'distributeur': g = groupe(mesh(new THREE.BoxGeometry(0.7, 1.1, 0.5), '#c8323a', 0, 0.55, 0), mesh(new THREE.BoxGeometry(0.4, 0.3, 0.02), '#8fd0ff', 0, 0.8, 0.26, lumineux('#6ab8ff'))); break;
        case 'fontaine': g = fontaine(); break;
        case 'kiosque': g = kiosque(); break;
        case 'arbre': g = arbre(o.taille); break;
        case 'stade': g = stade(); break;
        case 'portique': g = groupe(mesh(new THREE.BoxGeometry(0.45, 0.9, 0.55), '#8a8f99', 0, 0.45, 0), mesh(new THREE.BoxGeometry(0.5, 0.06, 0.6), '#3a6fd8', 0, 0.93, 0)); break;
        case 'barriere': g = barriere(o.long); break;
        case 'drapeau': g = groupe(mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 5), '#e8e8ee', 0, 1.1, 0), mesh(new THREE.BoxGeometry(0.02, 0.45, 0.7), PALETTE.chapeau[o.couleur], 0, 1.95, 0.36)); break;
        case 'etal': g = etal(); break;
        case 'route': g = route(); break;
        case 'passage': g = passage(); break;
        case 'boutique': g = boutique(o.couleur, nuit); break;
        case 'guirlande': {
          const hA = this.P.decor === 'festival' ? 1.95 : 1.35, n = Math.max(6, Math.round(Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z) / 0.28));
          for (let k = 0; k <= n; k++) { const f = k / n; bulbes.push({ x: o.a.x + (o.b.x - o.a.x) * f, y: G + hA - Math.sin(f * Math.PI) * 0.35, z: o.a.z + (o.b.z - o.a.z) * f, c: k % 4 }); }
          break;
        }
      }
      if (!g) continue;
      g.position.x = o.x; g.position.z = o.z; g.position.y += G;
      if (o.rot) g.rotation.y = o.rot;
      g.traverse(m => { if (m.isMesh && m.material.toneMapped !== false) { m.castShadow = true; m.receiveShadow = true; } });
      s.add(g);
    }
    if (this.P.meteo === 'nuit') {
      const tex = halo(), mat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color('#ffb36a').multiplyScalar(0.9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      for (const l of this.P.plan.lampes) { const m = new THREE.Mesh(new THREE.CircleGeometry(1.8, 24).rotateX(-Math.PI / 2), mat); m.position.set(l.x, G + 0.012, l.z); s.add(m); }
    }
    if (this.P.mode === 'poison' && this.P.table) { const tb = this.P.table; s.add(groupe(mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.16, 10), '#dff2ff', 0, 0, 0, lambert('#dff2ff', { transparent: true, opacity: 0.6 })), mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.1, 10), '#c8324a', 0, -0.025, 0)).translateX(tb.x).translateZ(tb.z).translateY(G + 0.53)); }
    if (bulbes.length) {
      const cols = ['#ff4a4a', '#ffd23f', '#4ad66a', '#5aa8ff'].map(c => new THREE.Color(c).multiplyScalar(nuit ? 3 : 1.6));
      const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 6, 4), new THREE.MeshBasicMaterial({ toneMapped: false }), bulbes.length);
      const m = M4();
      bulbes.forEach((b, i) => { im.setMatrixAt(i, m.makeTranslation(b.x, b.y, b.z)); im.setColorAt(i, cols[b.c]); });
      s.add(im);
    }
  }

  /** Les pièces de la foule (une InstancedMesh chacune) ; refaites quand une nouvelle apparence arrive du moteur. */
  refaireFoule() {
    const P = this.P, ag = P.agents;
    for (const pc of this.parts || []) { this.scene.remove(pc.im); pc.im.dispose(); }
    this.vLooks = P.vLooks;
    this.parts = pieces().map(pc => {
      const qui = []; // une instance par apparence : avant (q = -1) / après (q = 1) un changement, ou toujours (q = 0)
      for (const a of ag) {
        if (a.look2) { if (pc.cond(a.look)) qui.push({ i: a.i, l: a.look, q: -1, tc: a.tLook2 }); if (pc.cond(a.look2)) qui.push({ i: a.i, l: a.look2, q: 1, tc: a.tLook2 }); }
        else if (pc.cond(a.look)) qui.push({ i: a.i, l: a.look, q: 0 });
      }
      const im = new THREE.InstancedMesh(pc.geo, lambert('#ffffff', pc.nom === 'parapluie' ? { side: THREE.DoubleSide } : {}), Math.max(1, qui.length));
      im.count = qui.length; im.castShadow = true; im.frustumCulled = false;
      qui.forEach((e, k) => im.setColorAt(k, new THREE.Color(pc.couleur(e.l))));
      this.scene.add(im);
      return { ...pc, im, qui, local: pc.membre ? null : M4() };
    });
  }

  // ── La foule : une InstancedMesh par pièce
  foule() {
    const P = this.P;
    this.parts = null; this.refaireFoule();
    // Objets portés puis posés (cadeaux) ou posés puis emportés (articles de l'étal)
    const n = 64; this.nObj = 0; // (la manche se calcule en direct : des cadeaux apparaissent en cours de route)
    this.cBoite = new THREE.InstancedMesh(CADEAU.boite, lambert('#ffffff'), n); this.cRuban = new THREE.InstancedMesh(CADEAU.ruban, lambert('#f2c94c'), n);
    for (const m of [this.cBoite, this.cRuban]) { m.count = 0; m.castShadow = true; m.frustumCulled = false; this.scene.add(m); }
    // Voitures de la rue
    this.voitures = null;
    if (P.voitures) {
      const nv = P.voitures.length;
      const caisse = new THREE.InstancedMesh(mergeGeometries([new THREE.BoxGeometry(0.95, 0.42, 1.8).translate(0, 0.38, 0), new THREE.BoxGeometry(0.85, 0.34, 0.95).translate(0, 0.74, -0.1)]), lambert('#ffffff'), nv);
      const vitres = new THREE.InstancedMesh(mergeGeometries([new THREE.BoxGeometry(0.87, 0.26, 0.97).translate(0, 0.75, -0.1), new THREE.BoxGeometry(0.7, 0.08, 0.02).translate(0, 0.45, 0.91), new THREE.BoxGeometry(0.7, 0.08, 0.02).translate(0, 0.45, -0.91)]), lambert('#22283a', { emissive: '#ffd27a', emissiveIntensity: 0.15 }), nv);
      const roues = new THREE.InstancedMesh(mergeGeometries([[-0.48, 0.55], [0.48, 0.55], [-0.48, -0.55], [0.48, -0.55]].map(([x, z]) => new THREE.CylinderGeometry(0.17, 0.17, 0.1, 10).rotateZ(Math.PI / 2).translate(x, 0.17, z))), lambert('#1a1a20'), nv);
      P.voitures.forEach((c, j) => caisse.setColorAt(j, new THREE.Color(PALETTE.corps[c.couleur])));
      this.voitures = [caisse, vitres, roues];
      for (const m of this.voitures) { m.castShadow = true; m.frustumCulled = false; this.scene.add(m); }
    }
    // Flaque sous la victime, anneaux de surbrillance
    this.flaque = mesh(new THREE.CircleGeometry(0.3, 18).rotateX(-Math.PI / 2), '#c8182c', 0, 0, 0); this.flaque.visible = false; this.scene.add(this.flaque);
    this.anneaux = Array.from({ length: 8 }, () => { const a = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 24).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd23f').multiplyScalar(2), toneMapped: false })); a.visible = false; this.scene.add(a); return a; }); // (jusqu'à 3 cibles + 5 suspects)
  }

  effets() {
    // Neige qui tombe
    this.neige = null;
    if (this.amb.neige) {
      const n = 700, pos = new Float32Array(n * 3), rnd = this.rnd;
      for (let i = 0; i < n; i++) { pos[i * 3] = (rnd() - 0.5) * 24; pos[i * 3 + 1] = rnd() * 9; pos[i * 3 + 2] = (rnd() - 0.5) * 30; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.neige = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 0.07, transparent: true, opacity: 0.85, depthWrite: false }));
      this.scene.add(this.neige);
    }
    // Pluie : traits qui tombent
    this.pluie = null;
    if (this.P.meteo === 'pluie') {
      const n = 900, pos = new Float32Array(n * 6), rnd = this.rnd;
      for (let i = 0; i < n; i++) { const x = (rnd() - 0.5) * 24, y = rnd() * 10, z = (rnd() - 0.5) * 30; pos.set([x, y, z, x + 0.05, y + 0.35, z], i * 6); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.pluie = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#cfe0f0', transparent: true, opacity: 0.55 }));
      this.scene.add(this.pluie);
      if (this.neige) this.neige.visible = false;
    }
    // Explosion : boules de fumée, éclair, lumière
    const nb = 40;
    this.fumee = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.42, 0), lambert('#ffffff', { flatShading: true }), nb);
    this.fumee.count = 0; this.fumee.frustumCulled = false; this.scene.add(this.fumee);
    const r = hasard(this.P.seed + 99);
    this.boules = Array.from({ length: nb }, (_, k) => ({ a: r() * Math.PI * 2, v: 0.6 + r() * 1.6, up: 0.4 + r() * 1.8, s: 0.5 + r() * 0.9, d: r() * 0.25, gris: 0.25 + r() * 0.55 }));
    const vert = this.P.mode === 'poison'; // (l'empoisonnement fait un petit nuage vert)
    this.boules.forEach((b, k) => this.fumee.setColorAt(k, vert ? new THREE.Color(0.3 + b.gris * 0.3, 0.85, 0.35) : new THREE.Color(b.gris, b.gris, b.gris * 1.05)));
    this.eclair = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb04a').multiplyScalar(3), toneMapped: false, transparent: true }));
    this.eclair.visible = false; this.scene.add(this.eclair);
    this.lumBoom = new THREE.PointLight('#ff9a3a', 0, 9, 1.4); this.scene.add(this.lumBoom);
  }

  post() {
    const r = this.renderer, size = r.getDrawingBufferSize(new THREE.Vector2());
    this.composer?.passes.forEach(p => p.dispose?.()); // (le bloom garde ses propres cibles de rendu)
    this.composer?.dispose?.();
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
    const c = this.composer = new EffectComposer(r, rt);
    c.addPass(new RenderPass(this.scene, this.camera));
    c.addPass(new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), this.P.meteo === 'nuit' ? 0.95 : this.amb.bloom, 0.5, this.nuit ? 0.82 : 0.97));
    c.addPass(new OutputPass());
    this.grade = new ShaderPass(GRADE); c.addPass(this.grade);
  }

  /** Pose la foule telle qu'elle était au temps t (secondes) de la manche. anneaux : [{ i } ou { x, z, r }, c]. */
  poser(t, { anneaux = [], explosion = -1, sombre = 0 } = {}) {
    if (this.P.vLooks !== this.vLooks) this.refaireFoule(); // (une nouvelle apparence est arrivée du moteur)
    const P = this.P, H = P.histo, f = Math.min(H.length - 1.001, Math.max(0, t * HZ)), k = Math.floor(f), al = f - k;
    const a0 = H[k], a1 = H[k + 1];
    const B = M4(), L = M4(), tmp = M4(), q = new THREE.Quaternion(), e = new THREE.Euler(), eh = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), un = new THREE.Vector3(1, 1, 1), sc = new THREE.Vector3();
    const bases = this._bases ||= [], hy = 0.405 * K;
    for (const ag of P.agents) {
      const i = ag.i, o = i * CANAUX;
      const x = a0[o] + (a1[o] - a0[o]) * al, z = a0[o + 1] + (a1[o + 1] - a0[o + 1]) * al;
      let dc = a1[o + 2] - a0[o + 2]; dc = Math.atan2(Math.sin(dc), Math.cos(dc));
      const cap = a0[o + 2] + dc * al, v = a0[o + 3] + (a1[o + 3] - a0[o + 3]) * al;
      const regard = a0[o + 4] + (a1[o + 4] - a0[o + 4]) * al, anim = a0[o + 5];
      const marche = Math.min(1, v / 0.45), ph = t * 10 + i * 1.7;
      const chute = ag.mort >= 0 && t >= ag.mort ? Math.min(1, (t - ag.mort) / 0.35) : 0;
      const ang = chute * chute * Math.PI / 2;
      let lean = 0, roll = 0, saut = 0, tete = 0;
      if (anim === ANIM.agite) { saut = Math.abs(Math.sin(t * 16)) * 0.14; roll = Math.sin(t * 16) * 0.25; }
      else if (anim === ANIM.sursaut) lean = -0.35;
      else if (anim === ANIM.verse) lean = 0.3;
      else if (anim === ANIM.boit) { lean = -0.12; tete = -0.55; }
      B.compose(p.set(x, G + (Math.abs(Math.sin(ph)) * 0.025 * marche * (1 - chute) + Math.sin(ang) * 0.135 + saut) * K, z), q.setFromEuler(e.set(0, cap, 0, 'XYZ')), sc.setScalar(ag.look.taille || 1));
      if (ang) B.multiply(tmp.makeRotationX(ang));
      if (lean || roll) B.multiply(tmp.makeRotationFromEuler(e.set(lean, 0, roll, 'XYZ')));
      const b = (bases[i] ||= M4()).copy(B);
      b.swing = Math.sin(ph) * 0.65 * marche * (1 - chute);
      (b.corps ||= M4()).copy(B).multiply(tmp.makeScale(ag.look.larg || 1, 1, ag.look.larg || 1)); // (carrure)
      b.pos = [x, z, cap];
      // la tête tourne (coups d'œil, regard vers une cible) et s'incline (boire)
      const ht = b.tete ||= M4();
      if (regard || tete) ht.copy(B).multiply(L.makeTranslation(0, hy, 0)).multiply(tmp.makeRotationFromEuler(eh.set(tete, regard, 0, 'YXZ'))).multiply(L.makeTranslation(0, -hy, 0));
      else ht.copy(B);
    }
    for (const pc of this.parts) {
      pc.qui.forEach((en, n) => {
        if (en.q && (en.q < 0) === (t >= en.tc)) { pc.im.setMatrixAt(n, ZERO); return; } // (apparence pas encore / plus portée)
        const b = bases[en.i];
        if (pc.membre) { L.makeTranslation(pc.membre * 0.05 * K, 0.1 * K, 0).multiply(tmp.makeRotationX(b.swing * pc.membre)); pc.im.setMatrixAt(n, tmp.multiplyMatrices(b, L)); }
        else pc.im.setMatrixAt(n, pc.tete ? b.tete : pc.nom === 'corps' ? b.corps : b);
      });
      pc.im.instanceMatrix.needsUpdate = true;
    }
    // Objets : portés devant soi, ou posés (par terre, sur l'étal)
    for (; this.nObj < Math.min(64, P.objets.length); this.nObj++) this.cBoite.setColorAt(this.nObj, new THREE.Color(PALETTE.cadeau[P.objets[this.nObj].couleur]));
    if (this.cBoite.instanceColor) this.cBoite.instanceColor.needsUpdate = true;
    this.cBoite.count = this.cRuban.count = this.nObj;
    P.objets.slice(0, 64).forEach((c, n) => {
      const st = t < c.t ? c.avant : c.apres;
      if (st.porte !== undefined) { L.makeTranslation(0, 0.2 * K, 0.17 * K); tmp.multiplyMatrices(bases[st.porte], L); }
      else { const so = st.sol, petit = so.y ? 0.7 : 1; tmp.compose(p.set(so.x, G + so.y + 0.065 * K * petit, so.z), q.setFromEuler(e.set(0, n * 1.3, 0, 'XYZ')), sc.setScalar(petit)); }
      this.cBoite.setMatrixAt(n, tmp); this.cRuban.setMatrixAt(n, tmp);
    });
    this.cBoite.instanceMatrix.needsUpdate = this.cRuban.instanceMatrix.needsUpdate = true;
    // Voitures
    if (this.voitures) {
      const v0 = P.histoV[k], v1 = P.histoV[k + 1] || v0;
      P.voitures.forEach((c, j) => {
        const z = Math.abs(v1[j] - v0[j]) > 5 ? v1[j] : v0[j] + (v1[j] - v0[j]) * al; // (pas d'interpolation quand elle réapparaît de l'autre côté)
        tmp.compose(p.set(c.x, G, z), q.setFromEuler(e.set(0, c.sens > 0 ? 0 : Math.PI, 0, 'XYZ')), un);
        for (const m of this.voitures) m.setMatrixAt(j, tmp);
      });
      for (const m of this.voitures) m.instanceMatrix.needsUpdate = true;
    }
    // Flaque de la victime (meurtre)
    const vi = P.victime;
    if (P.mode === 'meurtre' && vi >= 0 && P.agents[vi].mort >= 0 && t > P.agents[vi].mort + 0.25) {
      const b = bases[vi].pos, g = Math.min(1, (t - P.agents[vi].mort - 0.25) / 1.2);
      this.flaque.visible = true; this.flaque.position.set(b[0] + Math.sin(b[2]) * 0.35, G + 0.004, b[1] + Math.cos(b[2]) * 0.35); this.flaque.scale.setScalar((0.3 + g * 0.7) * 1.4);
    } else this.flaque.visible = false;
    // Anneaux : cible, sélection, suspects
    const puls = 1 + Math.sin(performance.now() / 180) * 0.08;
    this.anneaux.forEach((r, n) => {
      const a = anneaux[n]; r.visible = a !== undefined;
      if (!r.visible) return;
      const b = a.i !== undefined ? bases[a.i].pos : [a.x, a.z];
      r.position.set(b[0], G + 0.02, b[1]); r.material.color.set(a.c).multiplyScalar(2); r.scale.setScalar((a.r || 0.42) / 0.42 * puls);
    });
    // Explosion (bombe) ou petit nuage vert (empoisonnement)
    if (explosion >= 0) this.boom(explosion);
    else if (P.mode === 'poison' && P.tEvenement > 0 && t > P.tEvenement - 0.6 && t < P.tEvenement + 2.5) this.boom(t - P.tEvenement + 0.6, P.table, 0.22);
    else { this.fumee.count = 0; this.eclair.visible = false; this.lumBoom.intensity = 0; }
    this.grade.uniforms.uSombre.value = sombre;
    this._t = t; this._bases = bases;
  }

  boom(te, c = this.P.objets.find(o => o.bombe)?.apres.sol || { x: 0, z: 0 }, ech = 1) {
    const m = M4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), e = new THREE.Euler();
    const y0 = ech < 1 ? 0.55 : 0.2;
    this.fumee.count = this.boules.length;
    this.boules.forEach((b, k) => {
      const tt = Math.max(0, te - b.d), r = (1 - Math.exp(-tt * 2.5)) * b.v * 1.6 * ech, s = b.s * ech * Math.min(1, tt * 5) * (1 + tt * 0.25) * (tt > 3 ? Math.max(0, 1 - (tt - 3)) : 1);
      m.compose(p.set(c.x + Math.cos(b.a) * r, G + y0 + ((1 - Math.exp(-tt * 2)) * b.up + tt * 0.15) * ech, c.z + Math.sin(b.a) * r), q.setFromEuler(e.set(tt, b.a, 0)), sc.setScalar(Math.max(0.001, s)));
      this.fumee.setMatrixAt(k, m);
    });
    this.fumee.instanceMatrix.needsUpdate = true;
    if (ech < 1) { this.eclair.visible = false; this.lumBoom.intensity = 0; return; }
    const fl = te < 0.5 ? te / 0.5 : 0;
    this.eclair.visible = te < 0.5; this.eclair.position.set(c.x, G + 0.4, c.z); this.eclair.scale.setScalar(0.3 + fl * 2.2); this.eclair.material.opacity = 1 - fl;
    this.lumBoom.position.set(c.x, G + 1, c.z); this.lumBoom.intensity = Math.max(0, 30 * (1 - te / 1.2));
    this.secousse = Math.max(0, 0.25 * (1 - te / 0.8));
  }

  /** Le bonhomme le plus proche d'un point touché à l'écran (pixels CSS), ou -1. */
  choisir(sx, sy) {
    const v = new THREE.Vector3(), w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    let best = -1, bd = 36 * 36;
    for (const ag of this.P.agents) {
      if (ag.mort >= 0 && this._t >= ag.mort) continue;
      const b = this._bases?.[ag.i]?.pos; if (!b) continue;
      v.set(b[0], G + 0.3 * K, b[1]).project(this.camera);
      const dx = (v.x + 1) / 2 * w - sx, dy = (1 - v.y) / 2 * h - sy, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = ag.i; }
    }
    return best;
  }

  /** Position à l'écran (pixels CSS) d'un point de la place. */
  ecranPt(x, z, h = 0) {
    const v = new THREE.Vector3(x, G + h, z).project(this.camera);
    return { x: (v.x + 1) / 2 * this.canvas.clientWidth, y: (1 - v.y) / 2 * this.canvas.clientHeight };
  }

  /** Position à l'écran (pixels CSS) au-dessus de la tête d'un bonhomme. */
  ecran(i) {
    const b = this._bases?.[i]?.pos; if (!b) return null;
    const v = new THREE.Vector3(b[0], G + 0.62 * K, b[1]).project(this.camera);
    return { x: (v.x + 1) / 2 * this.canvas.clientWidth, y: (1 - v.y) / 2 * this.canvas.clientHeight };
  }

  rendre(dt) {
    if (!this.scene) return;
    const t = performance.now() / 1000;
    if (this.neige) {
      const a = this.neige.geometry.attributes.position, arr = a.array;
      for (let i = 0; i < arr.length; i += 3) { arr[i + 1] -= dt * (0.6 + (i % 7) * 0.05); arr[i] += Math.sin(t + i) * dt * 0.1; if (arr[i + 1] < G) arr[i + 1] = 9; }
      a.needsUpdate = true;
    }
    if (this.pluie) {
      const arr = this.pluie.geometry.attributes.position.array;
      for (let i = 0; i < arr.length; i += 6) { const dy = dt * 9; arr[i + 1] -= dy; arr[i + 4] -= dy; if (arr[i + 1] < G) { arr[i + 1] += 10; arr[i + 4] += 10; } }
      this.pluie.geometry.attributes.position.needsUpdate = true;
    }
    const c = this.camera, sh = this.secousse;
    c.position.copy(this.base);
    if (!this.calme) this._derive = Math.sin(t * 0.25) * 0.15; // (caméra immobile pendant la question : les lettres ne bougent pas)
    c.position.x += (this._derive || 0) + (sh ? (Math.random() - 0.5) * sh : 0);
    c.position.y += sh ? (Math.random() - 0.5) * sh : 0;
    c.lookAt(this.cible);
    this.composer.render(dt);
  }
}

const GRADE = {
  uniforms: { tDiffuse: { value: null }, uSombre: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uSombre; varying vec2 vUv;
    void main(){
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, col * vec3(0.84, 0.82, 1.2) + vec3(0.02, 0.008, 0.06), (1.0 - smoothstep(0.0, 0.45, l)) * 0.85); // ombres violettes
      col = mix(col, col * vec3(1.05, 1.02, 0.9), smoothstep(0.5, 1.0, l) * 0.85); // lumières chaudes
      col = mix(vec3(l), col, 1.1);
      vec2 d = vUv - 0.5; col *= 1.0 - 0.32 * smoothstep(0.08, 0.5, dot(d, d));
      col = mix(col, col * vec3(0.45, 0.42, 0.6), uSombre);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }`,
};

// ── Petits modèles low-poly du décor
function mesh(geo, c, x, y, z, mat) { const m = new THREE.Mesh(geo, mat || lambert(c)); m.position.set(x, y, z); return m; }
function groupe(...l) { const g = new THREE.Group(); g.add(...l); return g; }

function sapin(k) {
  const g = groupe(mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.5, 7), '#7a4a2a', 0, 0.25, 0));
  const verts = ['#2f8a4a', '#2a7d44', '#33945a', '#2c8550'], cols = ['#e0303a', '#ffd23f', '#f0f0f0', '#5aa8ff'];
  for (let n = 0; n < 4; n++) {
    const r = 1.15 - n * 0.24, y = 0.5 + n * 0.55, nb = 9 - n * 2;
    g.add(mesh(new THREE.ConeGeometry(r, 0.95, 10), verts[n], 0, y + 0.45, 0));
    for (let b = 0; b < nb; b++) { const a = b / nb * Math.PI * 2 + n, c = cols[(b + n) % 4]; g.add(mesh(new THREE.SphereGeometry(0.075, 8, 6), c, Math.cos(a) * r * 0.82, y + 0.12, Math.sin(a) * r * 0.82, lambert(c, { emissive: c, emissiveIntensity: 0.35 }))); }
  }
  g.add(mesh(new THREE.OctahedronGeometry(0.2, 0), '#ffd23f', 0, 3.2, 0, lumineux('#ffd23f')));
  g.scale.setScalar(k);
  return g;
}
function sapinPetit(rnd, neige) {
  const g = groupe(mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.2, 6), '#6a4026', 0, 0.1, 0));
  for (let n = 0; n < 3; n++) g.add(mesh(new THREE.ConeGeometry(0.42 - n * 0.11, 0.5, 7), n === 2 && neige ? '#f4f7fb' : '#2f7a46', 0, 0.38 + n * 0.3, 0));
  g.scale.setScalar(0.7 + rnd() * 0.6);
  return g;
}
function palmier(rnd, k = 1) {
  const g = new THREE.Group(); let y = 0, x = 0;
  for (let n = 0; n < 6; n++) { g.add(mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.32, 6), n % 2 ? '#a07a4a' : '#8a6a40', x, y + 0.16, 0)); y += 0.3; x += 0.04 * n * 0.4; }
  for (let f = 0; f < 7; f++) { const a = f / 7 * Math.PI * 2, fe = mesh(new THREE.ConeGeometry(0.16, 1.1, 4).rotateZ(-Math.PI / 2).translate(0.55, 0, 0).scale(1, 0.25, 1), f % 2 ? '#3f9a4a' : '#4fae55', x, y + 0.05, 0); fe.rotation.set(0, a, -0.35); g.add(fe); }
  g.add(mesh(new THREE.SphereGeometry(0.08, 6, 4), '#6a4a2a', x, y - 0.05, 0.08));
  g.scale.setScalar(k * (0.8 + rnd() * 0.4));
  return g;
}
function chalet(teinte = 0, bulbes) {
  const bois = ['#b07a4a', '#a06a3e', '#c08a58'][teinte % 3];
  const g = groupe(mesh(new THREE.BoxGeometry(2, 0.95, 1.05), bois, 0, 0.475, -0.05));
  const toit = mesh(new THREE.CylinderGeometry(0.75, 0.75, 2.25, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), '#c8323a', 0, 1.18, -0.05); toit.scale.set(1, 0.62, 1.05); g.add(toit);
  g.add(mesh(new THREE.BoxGeometry(2.05, 0.06, 0.25), '#f4f4f4', 0, 1.0, 0.55)); // neige du bord du toit
  g.add(mesh(new THREE.BoxGeometry(1.7, 0.08, 0.32), '#7a4a2a', 0, 0.58, 0.58)); // comptoir
  g.add(mesh(new THREE.BoxGeometry(1.6, 0.42, 0.02), '#ffcf7a', 0, 0.8, 0.475, lumineux('#ffb050')));
  for (let k = 0; k < 4; k++) g.add(mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), PALETTE.cadeau[(k + teinte) % 5], -0.6 + k * 0.4, 0.69, 0.6));
  return g;
}
function table(nuit) {
  const g = groupe(mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 12), '#d0a070', 0, 0.42, 0), mesh(new THREE.CylinderGeometry(0.05, 0.12, 0.4, 7), '#5a3a22', 0, 0.2, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.08, 7), '#f0e0c0', 0.1, 0.48, 0.05), mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.08, 7), '#c84a3a', -0.1, 0.48, -0.06));
  if (nuit) g.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), '#ffd27a', 0, 0.5, 0, lumineux('#ffb050')));
  return g;
}
function lampe(h) {
  return groupe(mesh(new THREE.CylinderGeometry(0.035, 0.05, h, 6), '#2f3446', 0, h / 2, 0), mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.06, 6), '#2f3446', 0, h + 0.03, 0),
    mesh(new THREE.SphereGeometry(0.09, 8, 6), '#ffd27a', 0, h - 0.04, 0, lumineux('#ffc070')));
}
function bonhomme() {
  return groupe(mesh(new THREE.SphereGeometry(0.3, 12, 9), '#ffffff', 0, 0.28, 0), mesh(new THREE.SphereGeometry(0.21, 12, 9), '#ffffff', 0, 0.68, 0),
    mesh(new THREE.ConeGeometry(0.035, 0.18, 6).rotateX(Math.PI / 2), '#ff8a3d', 0, 0.68, 0.26), mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.2, 10), '#1e1e24', 0, 0.95, 0),
    mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 12), '#1e1e24', 0, 0.86, 0), mesh(new THREE.TorusGeometry(0.17, 0.04, 6, 12).rotateX(Math.PI / 2), '#d8243a', 0, 0.52, 0));
}
function banc() {
  const v = '#2f8f6a', g = groupe(mesh(new THREE.BoxGeometry(1.2, 0.06, 0.36), v, 0, 0.3, 0), mesh(new THREE.BoxGeometry(1.2, 0.3, 0.05), v, 0, 0.5, -0.17));
  for (const x of [-0.5, 0.5]) g.add(mesh(new THREE.BoxGeometry(0.06, 0.3, 0.34), '#2a3a34', x, 0.15, 0));
  return g;
}
function sucre() {
  const g = new THREE.Group();
  for (let k = 0; k < 9; k++) g.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.2, 8), k % 2 ? '#ffffff' : '#d8243a', 0, 0.1 + k * 0.2, 0));
  g.add(mesh(new THREE.SphereGeometry(0.13, 10, 8), '#ffd23f', 0, 1.9, 0, lumineux('#ffd23f')));
  return g;
}
function cadeau(c, k = 1) { const g = groupe(mesh(CADEAU.boite, c, 0, 0.065, 0), mesh(CADEAU.ruban, '#f2c94c', 0, 0.065, 0)); g.scale.setScalar(k); return g; }
function buvette() {
  const g = groupe(mesh(new THREE.BoxGeometry(2.6, 0.9, 1.2), '#f4efe2', 0, 0.45, -0.2), mesh(new THREE.BoxGeometry(2.7, 0.08, 1.4), '#3fb5c8', 0, 0.94, -0.1));
  for (let k = 0; k < 7; k++) { const s = mesh(new THREE.BoxGeometry(0.38, 0.04, 0.55), k % 2 ? '#ffffff' : '#e0503a', -1.15 + k * 0.38, 1.35, 0.55); s.rotation.x = 0.35; g.add(s); }
  for (const x of [-1.25, 1.25]) g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 5), '#ffffff', x, 1.15, 0.75));
  g.add(mesh(new THREE.BoxGeometry(2.3, 0.07, 0.3), '#c8a070', 0, 0.62, 0.45));
  return g;
}
function parasol(c) {
  return groupe(mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 5), '#f0f0f0', 0, 0.65, 0), mesh(new THREE.ConeGeometry(0.75, 0.3, 8, 1, true), c, 0, 1.3, 0, lambert(c, { side: THREE.DoubleSide })),
    mesh(new THREE.SphereGeometry(0.04, 6, 4), '#ffffff', 0, 1.47, 0));
}
function scene(bulbes) {
  const g = groupe(mesh(new THREE.BoxGeometry(5.4, 0.45, 2.4), '#2a2434', 0, 0.225, -0.2), mesh(new THREE.BoxGeometry(5.4, 2.2, 0.15), '#3a3050', 0, 1.5, -1.3));
  for (const x of [-2.6, 2.6]) { g.add(mesh(new THREE.BoxGeometry(0.15, 2.8, 0.15), '#9a9aa8', x, 1.4, 0.9)); g.add(mesh(new THREE.BoxGeometry(0.5, 0.8, 0.45), '#1a1622', x * 0.85, 0.85, 0.6)); }
  g.add(mesh(new THREE.BoxGeometry(5.35, 0.15, 0.15), '#9a9aa8', 0, 2.8, 0.9));
  for (let k = 0; k < 6; k++) { const c = ['#ff4ad0', '#5aa8ff', '#ffd23f'][k % 3]; g.add(mesh(new THREE.ConeGeometry(0.11, 0.2, 8).rotateX(Math.PI), c, -2 + k * 0.8, 2.63, 0.9, lumineux(c))); }
  for (let k = 0; k < 4; k++) g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 6), '#1a1622', -1.2 + k * 0.8, 0.65, -0.3));
  return g;
}
function camion(c) {
  const g = groupe(mesh(new THREE.BoxGeometry(1.0, 0.9, 1.9), c, 0, 0.62, 0), mesh(new THREE.BoxGeometry(0.95, 0.6, 0.55), '#f4f4f4', 0, 0.47, 1.15));
  g.add(mesh(new THREE.BoxGeometry(0.02, 0.4, 1.2), '#ffd27a', 0.51, 0.75, 0, lumineux('#ffb050')));
  const auvent = mesh(new THREE.BoxGeometry(0.45, 0.04, 1.4), '#ffffff', 0.7, 1.05, 0); auvent.rotation.z = -0.3; g.add(auvent);
  for (const [x, z] of [[-0.5, 0.75], [0.5, 0.75], [-0.5, -0.6], [0.5, -0.6]]) g.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 10).rotateZ(Math.PI / 2), '#1e1e24', x, 0.17, z));
  g.rotation.y = -Math.PI / 2; return groupe(g); // la vitrine (côté +x) regarde vers +z, comme la façade des chalets
}

function train() {
  const g = groupe(mesh(new THREE.BoxGeometry(16, 0.06, 0.12), '#5a5a64', 0, 0.03, -0.45), mesh(new THREE.BoxGeometry(16, 0.06, 0.12), '#5a5a64', 0, 0.03, 0.45));
  for (const x of [-5.2, 0, 5.2]) {
    g.add(mesh(new THREE.BoxGeometry(4.9, 1.05, 1.15), '#f2f2f6', x, 0.65, 0), mesh(new THREE.BoxGeometry(4.92, 0.12, 1.17), '#3a6fd8', x, 0.42, 0));
    g.add(mesh(new THREE.BoxGeometry(4.4, 0.26, 1.17), '#2a3046', x, 0.85, 0, lambert('#2a3046', { emissive: '#ffd27a', emissiveIntensity: 0.25 })));
  }
  return g;
}
function panneau() {
  const g = groupe(mesh(new THREE.BoxGeometry(0.08, 1.6, 0.08), '#4a4e58', -0.55, 0.8, 0), mesh(new THREE.BoxGeometry(0.08, 1.6, 0.08), '#4a4e58', 0.55, 0.8, 0), mesh(new THREE.BoxGeometry(1.5, 0.7, 0.12), '#1a1c26', 0, 1.6, 0));
  for (let k = 0; k < 4; k++) g.add(mesh(new THREE.BoxGeometry(1.2 - (k % 2) * 0.3, 0.05, 0.02), '#ffb050', -0.05, 1.82 - k * 0.14, 0.07, lumineux('#ffa040')));
  return g;
}
function horloge() {
  const g = groupe(mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 8), '#2f3446', 0, 1.1, 0));
  const cadran = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 20).rotateX(Math.PI / 2), '#2f3446', 0, 2.35, 0);
  g.add(cadran, mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.13, 20).rotateX(Math.PI / 2), '#fbf6ea', 0, 2.35, 0));
  g.add(mesh(new THREE.BoxGeometry(0.03, 0.2, 0.14), '#1a1622', 0, 2.42, 0), mesh(new THREE.BoxGeometry(0.15, 0.03, 0.14), '#1a1622', 0.06, 2.35, 0));
  return g;
}
function fontaine() {
  const g = groupe(mesh(new THREE.CylinderGeometry(1.3, 1.35, 0.32, 24), '#cfc8bc', 0, 0.16, 0), mesh(new THREE.CylinderGeometry(1.14, 1.14, 0.06, 24), '#5ab8d8', 0, 0.28, 0, lambert('#5ab8d8', { emissive: '#2a6a90', emissiveIntensity: 0.4 })));
  g.add(mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.7, 10), '#cfc8bc', 0, 0.6, 0), mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.1, 14), '#cfc8bc', 0, 0.95, 0));
  g.add(mesh(new THREE.ConeGeometry(0.16, 0.6, 8), '#d8f2ff', 0, 1.3, 0, lambert('#d8f2ff', { transparent: true, opacity: 0.7 })));
  return g;
}
function kiosque() {
  const g = groupe(mesh(new THREE.CylinderGeometry(1.3, 1.35, 0.28, 8), '#f0ebe0', 0, 0.14, 0), mesh(new THREE.ConeGeometry(1.5, 0.8, 8), '#2a8a4a', 0, 2.05, 0));
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + Math.PI / 8; g.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 5), '#ffffff', Math.cos(a) * 1.15, 0.98, Math.sin(a) * 1.15)); }
  g.add(mesh(new THREE.SphereGeometry(0.1, 8, 6), '#f2c94c', 0, 2.5, 0));
  return g;
}
function arbre(k = 1) {
  const g = groupe(mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.8, 7), '#7a4a2a', 0, 0.4, 0));
  for (const [x, y, z, r, c] of [[0, 1.1, 0, 0.6, '#4fa04a'], [0.25, 1.4, 0.1, 0.42, '#5ab052'], [-0.22, 1.35, -0.12, 0.4, '#468f42']]) g.add(mesh(new THREE.IcosahedronGeometry(r, 0), c, x, y, z, lambert(c, { flatShading: true })));
  g.scale.setScalar(k);
  return g;
}
function stade() {
  const g = groupe(mesh(new THREE.BoxGeometry(15, 3.2, 1.6), '#e4e0d8', 0, 1.6, 0), mesh(new THREE.BoxGeometry(15.1, 0.3, 1.7), '#3a6fd8', 0, 2.6, 0), mesh(new THREE.BoxGeometry(15.1, 0.18, 1.7), '#d8243a', 0, 2.95, 0));
  for (const x of [-4.6, -1.55, 1.55, 4.6]) g.add(mesh(new THREE.BoxGeometry(1.1, 1.6, 0.1), '#2a2834', x, 0.8, 0.81));
  for (const x of [-6.6, 6.6]) { g.add(mesh(new THREE.BoxGeometry(0.15, 2.5, 0.15), '#9a9aa8', x, 4.4, 0), mesh(new THREE.BoxGeometry(0.9, 0.4, 0.2), '#fff6d8', x, 5.7, 0.1, lumineux('#fff2c0'))); }
  return g;
}
function barriere(long) {
  const g = groupe(mesh(new THREE.BoxGeometry(0.05, 0.05, long), '#a8aab4', 0, 0.75, 0), mesh(new THREE.BoxGeometry(0.05, 0.05, long), '#a8aab4', 0, 0.35, 0));
  for (let z = -long / 2; z <= long / 2 + 0.01; z += 1) g.add(mesh(new THREE.BoxGeometry(0.06, 0.8, 0.06), '#8a8c96', 0, 0.4, z));
  return g;
}
function etal() {
  const g = groupe(mesh(new THREE.BoxGeometry(1.7, 0.6, 0.62), '#b07a4a', 0, 0.3, 0.05), mesh(new THREE.BoxGeometry(1.7, 1.3, 0.06), '#8a5a34', 0, 0.95, -0.28));
  for (const x of [-0.82, 0.82]) g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 5), '#ffffff', x, 0.75, 0.32));
  for (let k = 0; k < 6; k++) { const b = mesh(new THREE.BoxGeometry(0.3, 0.035, 0.85), k % 2 ? '#e6dfd2' : '#2a8a4a', -0.75 + k * 0.3, 1.55, 0.08); b.rotation.x = 0.3; g.add(b); }
  return g;
}
/** Halo radial (texture) pour les flaques de lumière des lampadaires. */
function halo() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,0.85)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function route() {
  const g = groupe(mesh(new THREE.BoxGeometry(4.6, 0.02, 30), '#4b4d57', 0, 0.01, 0));
  for (const x of [-2.32, 2.32]) g.add(mesh(new THREE.BoxGeometry(0.16, 0.09, 30), '#dcd8d0', x, 0.045, 0));
  for (let z = -14; z <= 14; z += 2) g.add(mesh(new THREE.BoxGeometry(0.1, 0.012, 0.9), '#f4f2ea', 0, 0.026, z));
  return g;
}
function passage() {
  const g = new THREE.Group();
  for (let x = -1.95; x <= 1.96; x += 0.65) g.add(mesh(new THREE.BoxGeometry(0.38, 0.014, 1.35), '#f6f4ee', x, 0.027, 0));
  return g;
}
function boutique(k = 0, nuit = false) {
  const murs = ['#e8c7a0', '#b9d3c4', '#d9a9a0', '#c9c2df', '#f0dfa8', '#a9c4dc', '#e2b7c8', '#cfd8b0'], auvent = ['#c8323a', '#2a8a4a', '#3a6fd8', '#e08a2a', '#7a4ab0', '#1f7a6d', '#c62b6a', '#5a6a2a'];
  const g = groupe(mesh(new THREE.BoxGeometry(2.9, 2.5, 1.0), murs[k % 8], 0, 1.25, 0), mesh(new THREE.BoxGeometry(3.0, 0.12, 1.08), '#8a8580', 0, 2.56, 0));
  g.add(mesh(new THREE.BoxGeometry(1.7, 1.0, 0.04), '#a8d8f0', -0.35, 0.95, 0.51, nuit ? lumineux('#ffd9a0') : lambert('#a8d8f0', { emissive: '#4a7a9a', emissiveIntensity: 0.25 })));
  g.add(mesh(new THREE.BoxGeometry(0.55, 1.25, 0.04), '#5a3a26', 0.95, 0.63, 0.51));
  for (let j = 0; j < 6; j++) { const b = mesh(new THREE.BoxGeometry(0.46, 0.035, 0.7), j % 2 ? '#f2eee6' : auvent[k % 8], -1.15 + j * 0.46, 1.72, 0.78); b.rotation.x = 0.35; g.add(b); }
  g.add(mesh(new THREE.BoxGeometry(1.6, 0.3, 0.06), '#2a2834', 0, 2.15, 0.52), mesh(new THREE.BoxGeometry(1.2, 0.12, 0.02), auvent[(k + 3) % 8], 0, 2.15, 0.56, lumineux(auvent[(k + 3) % 8])));
  return g;
}
