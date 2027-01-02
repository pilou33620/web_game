// ─────────────────────────────────────────────────────────────
//  Les rues décorées pour les fêtes de l'année (les mêmes noms que celles de la place, QuartiersVie) : en décembre des guirlandes lumineuses en travers des rues et des étoiles aux
//  lampadaires ('noel') ; en juillet des fanions tricolores et des drapeaux aux façades ('fete') ; au carnaval et à la Fête de la musique, des fanions de couleur ('carnaval', 'musique').
//  Les guirlandes tiennent à des mâts ou, dans un quartier, aux façades (src/modeles/raccords.js dit où sont les murs).
//  Tout est fait autour du point visé seulement (PORTEE). e.fetes = e.add(new Fetes(e)), après e.roads ; e.fetes.set(genre) ('' : rien).
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { Geo } from './models.js';
import { CATALOG } from './Buildings.js';
import { U, surfaceMaterial } from './shared.js';

const PORTEE = 12, PRES = 34, PAS = 0.26, HAUT = 0.1, MUR = 0.07, MAX = 1400; // cases autour du point visé ; distance de la caméra au-delà de laquelle rien n'est dessiné ; une guirlande tous les… ; sa hauteur à un mât, à une façade ; pièces au plus, par sorte
const BLEU = 0x2b4fa8, BLANC = 0xf6f5f0, ROUGE = 0xd8323a, VIFS = [0xff5a5a, 0xffb52e, 0x3fae6a, 0x3a86e0, 0xe86fc0], MAT = 0x4a4654, OR = 0xffd37a;
const VILLE = new Set(['centre', 'residentiel', 'commerce', 'campus', 'culte', 'theatre', 'divertissement', 'hopital', 'tourisme', 'gouvernement', 'diplomatique', 'transports', 'gare', 'port']); // les quartiers qui pavoisent
/** Une guirlande en travers de la rue, de x = −0,5 à 0,5 (étirée à la largeur de la rue) : son fil qui pend, puis f(x, y, k) à chacune de ses n places. */
function guirlande(n, creux, f) {
  const fil = new Geo(), y = (x) => -creux * (1 - 4 * x * x); for (let k = 0; k < 10; k++) { const a = k / 10 - 0.5, b = a + 0.1; fil.seg([a, y(a), 0], [b, y(b), 0], 0.0007, MAT, 3); }
  for (let k = 0; k < n; k++) { const x = (k + 0.5) / n - 0.5; f(fil, x, y(x), k); } return fil;
}
const triangle = (g, x, y, l, h, c) => g.tris(new Float32Array([x - l, y, 0, x, y - h, 0.0012, x + l, y, 0]), c, {}); // (un fanion ; sa matière se voit des deux côtés)
const etoile = (g, r, c, x, y, z) => { for (let k = 0; k < 4; k++) g.box(r * (k % 2 ? 1.3 : 2), 0.0016, 0.0016, c, { x, y, z, rz: k * Math.PI / 4 }); };
/** Un drapeau tricolore sur sa hampe, penché au-dessus du trottoir (le mur est en −z). */
function drapeau() {
  const g = new Geo(), A = [0, 0, -0.002], B = [0, 0.018, 0.024]; g.seg(A, B, 0.0009, 0xb98a58, 4); g.ball(0.0018, 0xe2b84a, { x: 0, y: 0.0185, z: 0.0245 });
  const p = (u, v) => { const t = 0.98 - v * 0.62; return [u * 0.021, A[1] + (B[1] - A[1]) * t - u * 0.007, A[2] + (B[2] - A[2]) * t + Math.sin(u * 5) * 0.0022]; };
  [BLEU, BLANC, ROUGE].forEach((c, i) => { for (const [a, b] of [[i / 3, i / 3 + 1 / 6], [i / 3 + 1 / 6, (i + 1) / 3]]) g.tris(new Float32Array([...p(a, 0), ...p(a, 1), ...p(b, 1), ...p(a, 0), ...p(b, 1), ...p(b, 0)]), c, {}); }); return g;
}
const DESSINS = { // fil : éclairé comme la ville ; lueur : allumé la nuit
  noel() { const L = new Geo(), C = [0xffb52e, 0xff4a3a, OR, 0x3fd07a, 0xffb52e, 0x4aa0ff]; return { fil: guirlande(11, 0.02, (g, x, y, k) => L.ball(0.0046, C[k % 6], { x, y: y - 0.004, z: 0 }, 0)), lueur: (etoile(L, 0.0125, 0xfff0c0, 0, -0.038, 0), L) }; },
  fete: () => ({ fil: guirlande(9, 0.016, (g, x, y, k) => triangle(g, x, y, 0.05, 0.022, [BLEU, BLANC, ROUGE][k % 3])) }),
  carnaval: () => ({ fil: guirlande(9, 0.016, (g, x, y, k) => triangle(g, x, y, 0.05, 0.022, VIFS[k % 5])) }),
};
DESSINS.musique = DESSINS.carnaval;
const mat = () => { const g = new Geo(); g.cyl(0.0016, 0.0024, HAUT + 0.006, 6, MAT); g.cyl(0.005, 0.006, 0.004, 8, MAT); g.ball(0.0032, 0xe2b84a, { y: HAUT + 0.007 }); return g; };
/** L'étoile d'un lampadaire (sa tête est à 8,5 cm, vers +z). */
const astre = () => { const g = new Geo(); etoile(g, 0.015, 0xfff0c0, 0, 0.06, 0.008); for (let k = 0; k < 5; k++) g.ball(0.0021, [OR, 0xff6a5a][k % 2], { x: (k - 2) * 0.0045, y: 0.046 - Math.abs(k - 2) * -0.0016, z: 0.006 }); return g; };

export class Fetes {
  constructor(engine) { this.e = engine; this.genre = ''; this.ou = new THREE.Vector3(1e9, 0, 0); this.lots = {}; this.group = new THREE.Group(); this.group.name = 'fetes'; engine.scene.add(this.group); }
  /** Décore les rues pour la fête (une clé de DESSINS), ou les range ; ici(case) : où l'on fête. */
  set(genre = '', ici = () => true) { this.ici = ici; if (!DESSINS[genre]) genre = ''; if (genre === this.genre) return; this.genre = genre; this.ou.x = 1e9; }
  lot(cle, faire, matiere, n) { let m = this.lots[cle]; if (!m) { m = this.lots[cle] = new THREE.InstancedMesh(faire(), matiere, MAX); m.name = 'fete-' + cle; m.frustumCulled = false; m.castShadow = matiere !== this.lueur; m.receiveShadow = m.castShadow; this.group.add(m); } m.count = n; m.visible = n > 0; return m; }
  poser() {
    const e = this.e, R = e.roads, T = e.rig.target, pres = (x, z) => Math.hypot(x - T.x, z - T.z) < PORTEE, G = [], M = [], D = [], S = []; this.ou.copy(T); this.traces = R.traces; this.version = e.modeles?.versionRues;
    const tendre = (a, b) => { G.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.atan2(-(b[2] - a[2]), b[0] - a[0]), Math.hypot(b[0] - a[0], b[2] - a[2])]); for (const p of [a, b]) if (!p[3]) M.push([p[0], p[1] - HAUT, p[2], 0, 1]); };
    for (const [c, X] of R.traces) if (pres(c.x, c.z) && this.ici(c)) { // les rues entre les quartiers : d'un trottoir à l'autre ; sous les fils d'un tram, rien en travers
      if (c.river) continue; for (const o of X.tronçons || []) { if (o.tram) continue; let reste = PAS / 2; const P = o.P;
        for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l; for (; reste < l; reste += PAS) {
          const u = reste / l, x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u, y = a[2] + (b[2] - a[2]) * u + 0.0115, d = o.pieton ? 0.13 : o.demi + o.trot * 0.88 + (b[5] || 0); // (b[5] : la piste cyclable)
          if (X.niveaux.some(N => Math.hypot(N.x - x, N.z - z) < N.d + 0.06) || X.tronçons.some(q => q !== o && q.P.some(p => Math.min(Math.hypot(p[0] - x + tz * d, p[1] - z - tx * d), Math.hypot(p[0] - x - tz * d, p[1] - z + tx * d)) < (q.demi || 0) + 0.02))) continue;
          tendre([x - tz * d, y + HAUT, z + tx * d], [x + tz * d, y + HAUT, z - tx * d]); } reste -= l; } }
    }
    for (const l of R.lamps) if (pres(l.x, l.z) && this.ici(e.grid.at(l.x, l.z))) S.push([l.x, l.y, l.z, l.ry, 1]);
    for (const it of e.buildings?.items.values() || []) { const c = it.cell; if (it.variant > 2 || !VILLE.has(CATALOG[it.type]?.quartier) || !pres(c.x, c.z) || !this.ici(c)) continue; // (chantier, ruine, friche, usines : pas de fête)
      const F = e.modeles?.facades?.(c); if (!F) continue; const y = c.h + 0.03;
      for (const [a, b] of F.paires) { const h = y + (a[2] && b[2] ? MUR : HAUT); tendre([c.x + a[0], h, c.z + a[1], a[2]], [c.x + b[0], h, c.z + b[1], b[2]]); }
      for (const [x, z, ry] of F.murs) D.push([c.x + x, y + 0.045, c.z + z, ry, 1]);
    }
    const O = new THREE.Object3D(), ecrire = (cle, faire, matiere, L) => { if (!L.length && !this.lots[cle]) return; const m = this.lot(cle, faire, matiere, Math.min(MAX, L.length)); L.slice(0, MAX).forEach(([x, y, z, ry, s], i) => { O.position.set(x, y, z); O.rotation.y = ry; O.scale.set(s, 1, 1); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); m.instanceMatrix.needsUpdate = true; };
    this.mat ||= Object.assign(surfaceMaterial({ roughness: 0.85 }), { side: THREE.DoubleSide }); this.lueur ||= new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    for (const k in this.lots) this.lots[k].visible = false; const g = this.genre, des = (cle) => () => (this['d_' + g] ||= DESSINS[g]())[cle].build();
    ecrire('fil-' + g, des('fil'), this.mat, G); ecrire('mat', () => mat().build(), this.mat, M);
    if (g === 'noel') { ecrire('lueur', des('lueur'), this.lueur, G); ecrire('astre', () => astre().build(), this.lueur, S); } if (g === 'fete') ecrire('drapeau', () => drapeau().build(), this.mat, D);
  }
  update(dt, t) {
    const e = this.e, T = e.rig?.target, on = !!this.genre && e.roads?.style === 'avenues' && e.rig.dist < PRES; this.group.visible = on; if (!on) return;
    if (this.traces !== e.roads.traces || this.version !== e.modeles?.versionRues || Math.hypot(T.x - this.ou.x, T.z - this.ou.z) > 3) this.poser();
    if (this.lueur) this.lueur.color.setScalar(0.75 + U.uNight.value * (0.75 + 0.12 * Math.sin(t * 2.2))); // (pâles le jour, elles brillent et palpitent la nuit)
  }
}
