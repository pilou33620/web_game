// ─────────────────────────────────────────────────────────────
//  Les feux intelligents (routes en style 'avenues') : à chaque entrée du carrefour, une ligne d'arrêt, un mât avec son feu et sa caméra. Les voitures s'arrêtent au rouge, en file ; le feu passe au vert là où l'on attend le plus.
//  set([cases]) ; roads.carrefours = Map case → { E : ses entrées (côté → N) } : Avenues.trajet les ajoute aux arrêts d'un chemin, Vehicles.rouler y range les files (N.clos : rouge).
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { Geo } from './models.js';
import { trajet, devant } from './Avenues.js';

const BLANC = 0xcfd2d0, SOMBRE = 0x2b3038, FER = 0x59636e, MIN = 3, MAX = 9, ORANGE = 1.1, VIDE = 8; // (secondes : vert au moins, vert au plus s'il y a du monde ailleurs, orange ; une file qui ne bouge plus est oubliée)
const TEINTES = { rouge: [0xff2a1a, 0x4a1512], orange: [0xffb020, 0x4a3410], vert: [0x30ff70, 0x0f4a22] };

export class Carrefours {
  constructor(engine) { this.e = engine; this.cases = []; this.liste = []; this.vu = ''; }
  set(cases = []) { const k = cases.join(); if (k === this.k) return; this.k = k; this.cases = [...cases]; this.traces = null; }
  refaire() {
    const R = this.e.roads, G = this.e.grid; this.traces = R.traces; for (const o of [this.mats, this.lampes]) if (o) { this.e.scene.remove(o); o.geometry.dispose(); o.dispose?.(); } this.mats = this.lampes = null; this.liste = [];
    const avant = R.carrefours, C = R.carrefours = new Map(); for (const c of avant?.keys() || []) R.traces.get(c)?.cache.clear(); if (!this.cases.length || R.style !== 'avenues') return;
    const geo = new Geo(), L = []; for (const i of this.cases) {
      const c = G.cells[i], S = R.traces.get(c); if (!S) continue; const K = [...S.att.keys()]; if (K.length < 3) continue;
      const pied = [...S.sorties.values()].filter(o => o.P.pied).map(o => o.P.pied), J = S.rond || !pied.length ? [[c.x, c.z]] : pied, r = S.rond ? S.rond.r + S.rond.l / 2 + 0.05 : S.main?.tram ? 0.24 : 0.16, // (J : là où les rues se rejoignent)
        X = { c, J, r, E: new Map(), groupe: 0, t: MIN, orange: 0 }; C.set(c, X); this.liste.push(X);
      for (const k of K) { // (une entrée : là où le chemin qui vient de ce côté arrive à r du milieu)
        const N = { clos: true, ferme: 0, files: [[]], rue: true, groupe: S.axe?.includes(k) ? 0 : S.axe ? 1 : K.indexOf(k) % 2 }, vers = K.find(q => q !== k && c.n[q] !== c.n[k]), T = trajet(R, c, c.n[k], c.n[vers]); X.E.set(k, N); const P = T?.P; if (!P) continue; let q = this.entree(X, T); if (q < 1) q = 1;
        const [x, z, y] = P[q], [x0, z0] = P[q - 1], l = Math.hypot(x - x0, z - z0) || 1, tx = (x - x0) / l, tz = (z - z0) / l, o = S.sorties.get(k) || S.main, d = (o?.demi || 0.05) / 2, ry = Math.atan2(-tx, -tz), a = d + (o?.piste ? 0.045 : 0) + 0.014, bx = x - tz * a, bz = z + tx * a, h = y + 0.012;
        geo.box(d * 1.8, 0.0012, 0.008, BLANC, { x: x + tx * 0.008, y: y + 0.0142, z: z + tz * 0.008, ry }); // la ligne d'arrêt
        geo.cyl(0.0075, 0.009, 0.006, 8, FER, { x: bx, y: h, z: bz }); geo.cyl(0.0026, 0.0032, 0.098, 8, FER, { x: bx, y: h, z: bz }); geo.box(0.017, 0.043, 0.0095, SOMBRE, { x: bx - tx * 0.006, y: h + 0.052, z: bz - tz * 0.006, ry }); geo.box(0.0205, 0.0465, 0.0016, BLANC, { x: bx - tx * 0.0025, y: h + 0.0503, z: bz - tz * 0.0025, ry });
        for (let j = 0; j < 3; j++) geo.box(0.0125, 0.0014, 0.006, SOMBRE, { x: bx - tx * 0.0135, y: h + 0.0625 + j * 0.0133, z: bz - tz * 0.0135, ry }); // les visières
        geo.box(0.009, 0.0075, 0.013, BLANC, { x: bx - tx * 0.005, y: h + 0.1005, z: bz - tz * 0.005, ry, rx: 0.3 }); geo.cyl(0.0028, 0.0028, 0.002, 8, 0x2f7fd0, { x: bx - tx * 0.0118, y: h + 0.1025, z: bz - tz * 0.0118, ry, rx: Math.PI / 2 }); // la caméra qui compte les voitures
        geo.box(0.011, 0.016, 0.007, 0x4f8f6a, { x: bx + tx * 0.004, y: h + 0.02, z: bz + tz * 0.004, ry }); N.i = L.length; for (let j = 0; j < 3; j++) L.push([bx - tx * 0.0113, h + 0.0585 + j * 0.0133, bz - tz * 0.0113]); // (de bas en haut : vert, orange, rouge)
      }
    }
    for (const X of this.liste) R.traces.get(X.c).cache.clear(); // (les chemins d'avant ne connaissent pas les feux)
    if (!L.length) return; this.mats = new THREE.Mesh(geo.build(), R.decorMat); this.mats.castShadow = this.mats.receiveShadow = true; this.mats.name = 'carrefours'; this.lampes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0043, 10, 8), this.matL ||= new THREE.MeshBasicMaterial({ toneMapped: false }), L.length); this.lampes.frustumCulled = false; this.lampes.name = 'feux'; const m = new THREE.Matrix4(); L.forEach((p, i) => this.lampes.setMatrixAt(i, m.makeTranslation(...p)));
    this.e.scene.add(this.mats, this.lampes); for (const X of this.liste) this.peindre(X);
  }
  /** Le rang du point où le chemin T entre dans le carrefour X. */
  entree(X, T) { const i = devant(X, T.P); return i < 0 ? T.P.length >> 1 : i; }
  peindre(X) { const c = Carrefours.c ||= new THREE.Color(); for (const N of X.E.values()) { N.clos = N.groupe !== X.groupe || X.orange > 0; if (N.i == null) continue; const etat = N.groupe !== X.groupe ? 'rouge' : X.orange > 0 ? 'orange' : 'vert'; ['vert', 'orange', 'rouge'].forEach((k, j) => this.lampes.setColorAt(N.i + j, c.setHex(TEINTES[k][+(k !== etat)]).multiplyScalar(k === etat ? 1.6 : 1))); } this.lampes.instanceColor.needsUpdate = true; }
  update(dt) {
    if (this.traces !== this.e.roads?.traces) this.refaire(); if (!this.lampes) return;
    for (const X of this.liste) {
      X.t += dt; let ici = 0, la = 0; for (const N of X.E.values()) { const n = N.files[0].length; if (N.groupe === X.groupe) ici += n; else la += n; if (!N.clos && n && (N.vide = (N.vide || 0) + dt) > VIDE) { N.files[0].length = 0; N.vide = 0; } else if (N.clos) N.vide = 0; }
      if (X.orange > 0) { if ((X.orange -= dt) <= 0) { X.orange = 0; X.groupe = 1 - X.groupe; X.t = 0; this.peindre(X); } } else if (la && X.t > MIN && (la > ici || X.t > MAX)) { X.orange = ORANGE; this.peindre(X); } // (personne en face : il reste vert)
    }
  }
}
