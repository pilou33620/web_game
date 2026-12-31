// ─────────────────────────────────────────────────────────────
//  Les accidents de la route et les radars (routes en style 'avenues'). collision(case) : deux voitures se touchent, un triangle et des cônes derrière elles ; les autres passent au pas, à tour de rôle ;
//  la dépanneuse vient du quartier le plus proche, charge l'épave sur son plateau et s'en va, l'autre voiture repart. radars([cases]) : un radar au bord de chaque rue, qui flashe de temps en temps.
//  e.accidents = e.add(new Accidents(e)), après e.vehicles (qui lit `en` : case → l'accident).
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { Geo } from './models.js';
import { trajet, YAUTO } from './Avenues.js';
import { demiLargeurRoute } from './Buildings.js';

const GRIS = 0x59636e, CLAIR = 0xd9dcd8, NOIR = 0x1e2228, JAUNE = 0xf2c230, ORANGE = 0xff6a1a, BLANC = 0xf6f4ee, ROUGE = 0xd8302a, SEUL = 24, FIN = 75; // (secondes : sans dépanneuse, on dégage tout seul ; et jamais plus longtemps)
const doux = (x) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };
/** Le plus long chemin à travers la rue c, là où les voitures passent : { P, s, L }, ou null. */
function traversee(e, c) {
  const V = e.vehicles, R = e.roads, N = c.n.filter(v => v && V.passe(c, v)); let best = null;
  for (const a of N) for (const b of N) if (a !== b) { const T = trajet(R, c, a, b); if (T && (!best || T.L > best.L + 1e-3)) best = Object.assign({ a, b }, T); }
  return best;
}
/** Le point à la distance d du chemin T, et son cap : [x, z, y, tx, tz]. */
function lieu({ P, s }, d) { let i = 1; while (i < P.length - 1 && s[i] < d) i++; const a = P[i - 1], b = P[i], l = s[i] - s[i - 1] || 1, u = (d - s[i - 1]) / l; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; }

/** Un radar : son mât, sa tourelle à deux yeux, ses bandes qui brillent ; il regarde les voitures qui viennent (vers -z). */
export function radarGeo(g, o = {}) {
  const { x = 0, y = 0, z = 0, ry = 0 } = o, co = Math.cos(ry), si = Math.sin(ry), at = (a, h, b) => ({ x: x + a * co + b * si, y: y + h, z: z - a * si + b * co, ry });
  g.box(0.026, 0.005, 0.026, GRIS, at(0, 0, 0)); g.cyl(0.0046, 0.0056, 0.05, 10, CLAIR, at(0, 0.005, 0)); for (const h of [0.018, 0.03]) g.cyl(0.0059, 0.0059, 0.005, 10, JAUNE, at(0, h, 0)); // le pied, le mât et ses bandes
  g.box(0.024, 0.044, 0.02, GRIS, at(0, 0.055, 0.0015)); g.box(0.021, 0.041, 0.003, NOIR, at(0, 0.0565, -0.0095)); g.box(0.028, 0.004, 0.026, CLAIR, at(0, 0.099, 0)); // la tourelle, sa vitre noire, son toit
  for (const h of [0.069, 0.087]) { g.cyl(0.0074, 0.0074, 0.0035, 14, CLAIR, { ...at(0, h, -0.0112), rx: Math.PI / 2 }); g.cyl(0.0056, 0.0056, 0.0045, 14, 0x2f5f8a, { ...at(0, h, -0.0117), rx: Math.PI / 2 }); } // ses deux yeux
  g.box(0.0245, 0.0035, 0.0205, JAUNE, at(0, 0.0555, 0.0015)); for (const s of [-1, 1]) g.box(0.0012, 0.018, 0.012, 0x434b55, at(s * 0.0126, 0.066, 0.002)); // sa bande, ses grilles
  return g;
}
/** Derrière l'accident : le triangle rouge et trois cônes (z : vers l'accident). */
export function balises(g) {
  for (const [x, z] of [[-0.03, 0.02], [-0.012, -0.03], [0.012, -0.07]]) { g.box(0.018, 0.0025, 0.018, NOIR, { x, z }); g.cone(0.0072, 0.026, 10, ORANGE, { x, y: 0.0025, z }); g.cyl(0.0042, 0.0052, 0.0055, 10, BLANC, { x, y: 0.0115, z }); }
  for (let k = 0; k < 3; k++) { const a = k / 3 * 6.2832 + Math.PI / 2, b = a + 2.0944, r = 0.018; g.seg([0.004 + Math.cos(a) * r, 0.0125 + Math.sin(a) * r, -0.115], [0.004 + Math.cos(b) * r, 0.0125 + Math.sin(b) * r, -0.115], 0.0028, ROUGE, 6); }
  g.box(0.022, 0.002, 0.012, NOIR, { x: 0.004, z: -0.115 }); return g;
}

export class Accidents {
  constructor(engine) { this.e = engine; this.en = new Map(); this.liste = []; this.cases = []; this.R = []; this.k = ''; }
  mesh(geo, mat = this.e.vehicles.bodyMat) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = mat === this.e.vehicles.bodyMat; return m; }
  /** Deux voitures se touchent dans la rue c ; faux si ce n'est pas une rue où l'on passe, ou s'il y a déjà un accident. */
  collision(c) {
    const e = this.e, V = e.vehicles, R = e.roads; if (R?.style !== 'avenues' || !R.traces?.get(c) || this.en.has(c)) return false; const T = traversee(e, c); if (!T) return false;
    const k = demiLargeurRoute() / 0.105, g = new THREE.Group(), auto = (v) => { const G = V.variante('van', v), o = new THREE.Group(); o.add(this.mesh(G.body)); if (G.win) o.add(this.mesh(G.win, V.winMat)); o.scale.setScalar(k); g.add(o); return o; };
    const autos = [...Array(16).keys()].filter(v => !V.variante('van', v).camion), pose = (o, d, tour, cote) => { const [x, z, y, tx, tz] = lieu(T, d), a = Math.atan2(tx, tz); o.position.set(x - tz * cote, y + YAUTO, z + tx * cote); o.rotation.y = a + tour; }, m = Math.min(T.L - 0.06, T.L / 2 + 0.05);
    const A = auto(autos[c.i % autos.length]), B = auto(autos[(c.i + 3) % autos.length]), S = this.mesh(this.gBalises ||= balises(new Geo()).build()); S.scale.setScalar(k); g.add(S); pose(A, m, 0.75, 0.006); pose(B, m - 0.115 * k * 1.1, -0.16, 0); pose(S, Math.max(0.12 * k, m - 0.3 * k), 0, 0); e.scene.add(g);
    const [, , , tx, tz] = lieu(T, m), X = { c, T, g, A, B, S, m, tx, tz, t: 0, tour: 1, attend: 0, D: null }; this.en.set(c, X); this.liste.push(X);
    X.D = V.depanneuse(c, { g: A }) || null; return true;
  }
  /** La voiture c.c arrive à l'accident X : au pas, et une seule file à la fois ; rend sa vitesse. */
  passer(X, c, v, dt) {
    const p = c.g.position, long = (p.x - X.A.position.x) * X.tx + (p.z - X.A.position.z) * X.tz, sens = Math.sin(c.g.rotation.y) * X.tx + Math.cos(c.g.rotation.y) * X.tz > 0 ? 1 : -1, reste = -long * sens;
    if (X.libre || reste < -0.2) return v; if (reste > 0.26 && reste < 0.4 && X.tour !== sens && (c.patience = (c.patience || 0) + dt) < 7) return 0; if (reste < 0.26) c.patience = 0; return v * 0.5;
  }
  /** La voiture c, sur la voie de l'épave, la contourne par la gauche. */
  eviter(X, c) {
    const p = c.g.position, q = X.A.position, dx = p.x - q.x, dz = p.z - q.z, long = dx * X.tx + dz * X.tz, lat = dz * X.tx - dx * X.tz; if (X.libre || Math.abs(long) > 0.32 || Math.abs(lat) > 0.045) return; // (lat : vers la droite de l'épave)
    const s = demiLargeurRoute() * 0.95 * (1 - doux((Math.abs(long) - 0.12) / 0.2)); p.x += X.tz * s; p.z -= X.tx * s;
  }
  retirer(X) { this.e.scene.remove(X.g); this.en.delete(X.c); this.liste.splice(this.liste.indexOf(X), 1); }
  clear() { for (const X of [...this.liste]) this.retirer(X); }

  radars(cases) { const k = cases.join(); if (k === this.k) return; this.k = k; this.cases = [...cases]; this.traces = null; }
  refaire() {
    const e = this.e, R = e.roads; this.traces = R.traces; for (const o of [this.mats, this.flash]) if (o) { e.scene.remove(o); o.geometry.dispose(); o.dispose?.(); } this.mats = this.flash = null; this.R = []; if (!this.cases.length || R.style !== 'avenues') return;
    const g = new Geo(); for (const i of this.cases) {
      const c = e.grid.cells[i], T = R.traces.get(c) && traversee(e, c); if (!T) continue; const S = R.traces.get(c), [x, z, y, tx, tz] = lieu(T, T.L * 0.62), a = (S.main?.demi || 0.05) / 2 + (S.main?.piste ? 0.045 : 0) + 0.028, X = { c, x: x - tz * a, y: y + 0.012, z: z + tx * a, tx, tz, t: 2 };
      radarGeo(g, { x: X.x, y: X.y, z: X.z, ry: Math.atan2(tx, tz) }); this.R.push(X);
    }
    if (!this.R.length) return; this.mats = new THREE.Mesh(g.build(), R.decorMat); this.mats.castShadow = this.mats.receiveShadow = true; this.mats.name = 'radars'; this.flash = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), this.matF ||= new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }), this.R.length); this.flash.frustumCulled = false; this.flash.visible = false; e.scene.add(this.mats, this.flash);
  }
  update(dt) {
    const e = this.e, V = e.vehicles, P = e.particles;
    for (const X of [...this.liste]) {
      X.t += dt; if (e.roads.traces.get(X.c) == null || X.t > FIN) { this.retirer(X); continue; } if ((X.attend += dt) > 5) { X.attend = 0; X.tour = -X.tour; } // (à tour de rôle)
      const D = X.D, p = X.A.position; if (P && !X.leve && Math.random() < dt * 10) P.emit('exhaust', p.x, p.y + 0.02, p.z, 0, 0.07, 0); if (P && X.t < 0.5 && Math.random() < dt * 60) P.emit('soudure', p.x, p.y + 0.02, p.z, 0, 0.1, 0);
      if (D ? !X.parti && (D.fait || Math.hypot(D.g.position.x - p.x, D.g.position.z - p.z) < 0.75) : X.t > SEUL) { X.parti = true; X.g.remove(X.B); V.repartir(X.c, X.T.a, X.T.b, Math.max(0.01, X.m - 0.13)); } // (l'autre voiture repart)
      if (!D) { if (X.parti) this.retirer(X); continue; } if (!D.fait) continue;
      if (!X.leve) X.leve = { p: p.clone(), a: X.A.rotation.y }; const u = D.arret > 0 ? doux((9 - D.arret - 1.5) / 5.5) : 1, a = D.g.rotation.y, k = demiLargeurRoute() / 0.105, L = X.leve; let da = (a - L.a) % 6.2832; if (da > Math.PI) da -= 6.2832; if (da < -Math.PI) da += 6.2832;
      const bx = D.g.position.x - Math.sin(a) * 0.042 * k, bz = D.g.position.z - Math.cos(a) * 0.042 * k; p.set(L.p.x + (bx - L.p.x) * u, L.p.y + (D.g.position.y + 0.036 * k - L.p.y) * u + Math.sin(u * Math.PI) * 0.035, L.p.z + (bz - L.p.z) * u); X.A.rotation.set(D.g.rotation.x * u, L.a + da * u, 0, 'YXZ');
      if (u >= 1 && !X.libre) { X.libre = true; X.g.remove(X.S); this.en.delete(X.c); } if (D.parti || !V.cars.includes(D)) this.retirer(X);
    }
    if (this.traces !== e.roads?.traces) this.refaire(); if (!this.flash) return; const C = e.camera.position; let vu = false;
    this.R.forEach((X, i) => { // un éclair quand une voiture passe, toutes les cinq secondes au plus
      X.t += dt; if (X.t > 5 && (X.x - C.x) ** 2 + (X.y - C.y) ** 2 + (X.z - C.z) ** 2 < 400) for (const c of V.parCase?.get(X.c) || []) { const p = c.g.position; if ((p.x + X.tx * 0.12 - X.x) ** 2 + (p.z + X.tz * 0.12 - X.z) ** 2 < 0.007) { X.t = 0; break; } }
      const s = X.t < 0.16 ? 0.012 + 0.03 * Math.sin(X.t / 0.16 * Math.PI) : 0; if (s) vu = true; this.flash.setMatrixAt(i, (this.M ||= new THREE.Matrix4()).makeScale(s, s, s).setPosition(X.x - X.tx * 0.016, X.y + 0.08, X.z - X.tz * 0.016));
    });
    this.flash.visible = vu; if (vu) this.flash.instanceMatrix.needsUpdate = true;
  }
}
