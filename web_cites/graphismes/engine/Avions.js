// ─────────────────────────────────────────────────────────────
//  Avions : un avion de ligne par vol entre deux îles. set([[iA, iB, { genre: 'vacances' | 'affaires', piste }]…]) (index de cases) : il décolle de la piste de l'aéroport A, monte, vole jusqu'à B et s'y pose si B
//  a un aéroport (piste) ; sinon il en fait le tour, assez bas, et rentre. Pas de vol : rien. Avant en +z.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { geoDe } from './models.js';
import { Y0 } from './Quartiers.js';

const PI = Math.PI, BLANC = 0xd3d8dc, GRIS = 0xaab2bb, VITRE = 0x2f4258, ACIER = 0x8d969f, TEINTES = { vacances: [0xf2803a, 0xffc83d], affaires: [0x2f5fa8, 0x8fc3e8] };
const HAUT = 4.6, TOUR = 1.7, ESCALE = 4, LENT = 0.35, VITE = 2.6, GRAND = 1.7, PETIT = 0.55; // (l'altitude ; le tour d'une île sans piste ; secondes au sol ; unités par seconde au sol et en vol ; sa taille en vol et sur la piste)
/** L'avion : fuselage en anneaux, cockpit, ailes effilées et winglets, deux réacteurs, dérive à la couleur du vol. */
function avionGeo([vif, clair]) {
  const plaque = (g, P, e, c) => { const T = [], n = P.length, h = (k, s) => { const [x, y, z, k2 = 1] = P[k]; return [x, y + s * e * k2 / 2, z]; }; for (let k = 1; k < n - 1; k++) T.push(...h(0, 1), ...h(k, 1), ...h(k + 1, 1), ...h(0, 1), ...h(k + 1, 1), ...h(k, 1), ...h(0, -1), ...h(k + 1, -1), ...h(k, -1), ...h(0, -1), ...h(k, -1), ...h(k + 1, -1)); for (let k = 0; k < n; k++) { const q = (k + 1) % n; T.push(...h(k, -1), ...h(q, -1), ...h(q, 1), ...h(k, -1), ...h(q, 1), ...h(k, 1), ...h(k, -1), ...h(q, 1), ...h(q, -1), ...h(k, -1), ...h(k, 1), ...h(q, 1)); } g.tris(new Float32Array(T), c, {}); };
  const body = geoDe(g => {
    const R = [[-0.235, 0.004, 0.018], [-0.2, 0.013, 0.013], [-0.14, 0.024, 0.006], [-0.08, 0.03, 0.001], [0.12, 0.03, 0], [0.165, 0.0275, -0.001], [0.2, 0.019, -0.004], [0.222, 0.009, -0.007], [0.23, 0.001, -0.008]], N = 14, p = (k, i) => { const [z, r, y] = R[k], a = i / N * 2 * PI; return [Math.cos(a) * r, y + Math.sin(a) * r, z]; };
    for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < N; i++) { const c = k < 2 ? vif : k === 2 && i > N / 2 ? vif : Math.sin((i + 0.5) / N * 2 * PI) < -0.62 ? GRIS : BLANC; g.tris(new Float32Array([...p(k, i), ...p(k, i + 1), ...p(k + 1, i), ...p(k, i + 1), ...p(k + 1, i + 1), ...p(k + 1, i)]), c, {}); }
    for (const s of [-1, 1]) {
      g.box(0.0012, 0.0035, 0.27, vif, { x: s * 0.0296, y: -0.0062, z: 0 }); g.box(0.0014, 0.0016, 0.25, clair, { x: s * 0.0293, y: -0.0088, z: 0 });
      plaque(g, [[s * 0.02, -0.014, 0.062], [s * 0.225, 0.004, -0.045, 0.4], [s * 0.225, 0.004, -0.07, 0.4], [s * 0.09, -0.008, -0.045, 0.8], [s * 0.02, -0.014, -0.05]], 0.009, GRIS); plaque(g, [[s * 0.224, 0.004, -0.046], [s * 0.236, 0.034, -0.064], [s * 0.236, 0.034, -0.076], [s * 0.224, 0.004, -0.07]], 0.003, vif); // l'aile, son winglet
      g.cyl(0.0138, 0.0118, 0.05, 12, BLANC, { x: s * 0.088, y: -0.027, z: 0.005, rx: PI / 2 }); g.cyl(0.0142, 0.0142, 0.007, 12, vif, { x: s * 0.088, y: -0.027, z: 0.049, rx: PI / 2 }); g.cyl(0.0112, 0.0112, 0.001, 12, VITRE, { x: s * 0.088, y: -0.027, z: 0.0558, rx: PI / 2 }); g.cone(0.0035, 0.007, 8, GRIS, { x: s * 0.088, y: -0.027, z: 0.0562, rx: PI / 2 }); g.cyl(0.0084, 0.006, 0.012, 10, ACIER, { x: s * 0.088, y: -0.027, z: -0.007, rx: PI / 2 }); g.box(0.004, 0.012, 0.034, GRIS, { x: s * 0.087, y: -0.019, z: 0.018 });
      plaque(g, [[s * 0.006, 0.016, -0.17], [s * 0.078, 0.022, -0.212, 0.5], [s * 0.078, 0.022, -0.228, 0.5], [s * 0.006, 0.016, -0.215]], 0.005, GRIS);
      for (let k = 0; k < 17; k++) if (k !== 3 && k !== 12) g.box(0.0012, 0.0052, 0.0044, VITRE, { x: s * 0.0292, y: 0.0035, z: 0.118 - k * 0.0135 }); for (const z of [0.128, -0.102]) g.box(0.0014, 0.016, 0.009, 0xe2e6ea, { x: s * (z > 0 ? 0.0291 : 0.0276), y: -0.004, z });
      g.box(0.014, 0.0062, 0.012, VITRE, { x: s * 0.0084, y: 0.0125, z: 0.1815, rx: 0.62, rz: -s * 0.42 });
    }
    { const T = [], F = [[0.016, -0.135], [0.0165, -0.225], [0.098, -0.238], [0.098, -0.212]]; for (const s of [-1, 1]) { const q = ([y, z], e) => [s * e, y, z], [a, b, c, d] = [q(F[0], 0.0035), q(F[1], 0.0025), q(F[2], 0.0012), q(F[3], 0.0016)]; T.push(...(s > 0 ? [...a, ...b, ...c, ...a, ...c, ...d] : [...a, ...c, ...b, ...a, ...d, ...c])); } for (let k = 0; k < 4; k++) { const [y, z] = F[k], [y2, z2] = F[(k + 1) % 4], e = [0.0035, 0.0025, 0.0012, 0.0016]; T.push(-e[k], y, z, e[k], y, z, e[(k + 1) % 4], y2, z2, -e[k], y, z, e[(k + 1) % 4], y2, z2, -e[(k + 1) % 4], y2, z2, -e[k], y, z, e[(k + 1) % 4], y2, z2, e[k], y, z, -e[k], y, z, -e[(k + 1) % 4], y2, z2, e[(k + 1) % 4], y2, z2); } g.tris(new Float32Array(T), vif, {}); for (const s of [-1, 1]) g.cyl(0.013, 0.013, 0.0008, 14, clair, { x: s * 0.0024, y: 0.066, z: -0.216, rz: PI / 2 }); }
  });
  const roues = geoDe(g => { for (const [x, z] of [[0, 0.165], [-0.026, -0.022], [0.026, -0.022]]) { g.cyl(0.0022, 0.0022, 0.03, 6, ACIER, { x, y: -0.05, z }); for (const s of [-1, 1]) g.cyl(0.0068, 0.0068, 0.0045, 10, 0x2a2d33, { x: x + s * 0.0048 + 0.00225, y: -0.0502, z, rz: PI / 2 }); } });
  const feux = geoDe(g => { g.ball(0.0034, 0xff3020, { x: -0.236, y: 0.034, z: -0.066 }); g.ball(0.0034, 0x30e060, { x: 0.236, y: 0.034, z: -0.066 }); g.ball(0.0034, 0xffffff, { y: 0.02, z: -0.238 }); g.ball(0.004, 0xff4030, { y: 0.0315, z: 0 }); });
  return { body, roues, feux };
}
const YSOL = 0.057 * PETIT + 0.002, _a = new THREE.Vector3(), _b = new THREE.Vector3();

export class Avions {
  constructor(engine) { this.e = engine; this.group = new THREE.Group(); this.group.name = 'avions'; engine.scene.add(this.group); this.liste = []; this.geos = {}; this.vu = '[]'; }
  /** Remplace les vols ; ceux qui restent continuent leur route. */
  set(L = []) {
    const vu = JSON.stringify(L); if (vu === this.vu) return; this.vu = vu; const G = this.e.grid, cles = new Set(L.map(l => JSON.stringify(l))), mat = this.e.buildings.bodyMat.userData.plain || this.e.buildings.bodyMat;
    this.liste = this.liste.filter(x => cles.delete(x.cle) || (this.group.remove(x.g), false));
    this.matFeux ||= new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); this.matTrace ||= new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false }); this.trace ||= geoDe(g => { for (const s of [-1, 1]) g.cone(0.009, 1.5, 6, 0xffffff, { x: s * 0.088, y: -0.027, z: -0.02, rx: -PI / 2 }); });
    for (const cle of cles) {
      const [a, b, { genre = 'affaires', piste = false } = {}] = JSON.parse(cle), A = G?.cells[a], B = G?.cells[b]; if (!A || !B) continue; const geo = this.geos[genre] ||= avionGeo(TEINTES[genre]), g = new THREE.Group(), parts = [new THREE.Mesh(geo.body, mat), new THREE.Mesh(geo.roues, mat), new THREE.Mesh(geo.feux, this.matFeux), new THREE.Mesh(this.trace, this.matTrace)];
      parts[0].castShadow = true; g.rotation.order = 'YXZ'; g.add(...parts); this.group.add(g); const C = { A, B, piste, cles: null }, n = this.liste.length; const x = { cle, g, parts, ...C, d: 0, attente: 0 }; this.tracer(x); x.d = x.L * ((n * 0.37) % 1); this.liste.push(x);
    }
    this.e.vols = new Set( /* (les aéroports d'où partent de vrais vols : l'avion de décor quitte leur piste) */ this.liste.flatMap(x => (x.piste ? [x.A.i, x.B.i] : [x.A.i])));
    this.update(0, 0);
  }
  /** La piste de l'aéroport c : ses deux bouts dans le sens du décollage (sans modèle posé, celle de specialites/transports.js : le long de x, à 0,3 du centre). */
  piste(c) { const L = this.e.modeles?.piste?.(c); if (L) return L.map(p => p.setY(p.y + YSOL)); const r = c.building?.rot || 0, co = Math.cos(r), si = Math.sin(r), p = (x) => new THREE.Vector3(c.x + x * co + 0.3 * si, c.h + Y0 + 0.006 + YSOL, c.z - x * si + 0.3 * co); return [p(-0.55), p(0.55)]; }
  /** Aller et retour en une boucle : { P (points espacés également), L, sols : les distances où il s'arrête }. */
  route(A, B, piste) {
    const [a0, a1] = this.piste(A), va = _a.copy(a1).sub(a0).normalize().clone(), pts = [a0, a0.clone().lerp(a1, 0.5), a1], monter = (p, v, d, y) => p.clone().addScaledVector(v, d).setY(y), ouest = new THREE.Vector3(B.x - A.x, 0, B.z - A.z).normalize(), cote = new THREE.Vector3(-ouest.z, 0, ouest.x), D = Math.hypot(B.x - A.x, B.z - A.z), y1 = Math.min(HAUT, 1.4 + D * 0.12);
    const croisiere = (de, vers, s) => [0.3, 0.5, 0.7].map(t => new THREE.Vector3(de.x + (vers.x - de.x) * t, y1, de.z + (vers.z - de.z) * t).addScaledVector(cote, s * 1.2));
    pts.push(monter(a1, va, 1.1, A.h + 0.42), monter(a1, va, 2.6, A.h + 1.3), ...croisiere(A, B, 1)); let escale = null;
    if (piste) { const [b0, b1] = this.piste(B), vb = b1.clone().sub(b0).normalize(); pts.push(monter(b0, vb, -2.8, B.h + 1.25), monter(b0, vb, -1.1, B.h + 0.34)); escale = pts.length + 2; pts.push(b0, b0.clone().lerp(b1, 0.5), b1, monter(b1, vb, 1.1, B.h + 0.42), monter(b1, vb, 2.6, B.h + 1.3)); }
    else { const a = Math.atan2(A.z - B.z, A.x - B.x); for (const t of [-1.1, -2.2, -3.3, -4.4, -5.2]) pts.push(new THREE.Vector3(B.x + Math.cos(a + t) * TOUR, Math.max(B.h, 0) + 1.5, B.z + Math.sin(a + t) * TOUR)); }
    pts.push(...croisiere(B, A, 1), monter(a0, va, -2.8, A.h + 1.25), monter(a0, va, -1.1, A.h + 0.34));
    const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal'), L = curve.getLength(), n = Math.ceil(L / 0.08), P = curve.getSpacedPoints(n), pres = (q) => P.reduce((m, p, i) => (p.distanceToSquared(q) < P[m].distanceToSquared(q) ? i : m), 0) * L / n; return { P, L, sols: [0, ...(escale != null ? [pres(pts[escale])] : [])] };
  }
  /** Trace la route de x, ou la refait si un aéroport a été redessiné (il s'est tourné vers sa rue, il a grandi) : l'avion garde sa place. */
  tracer(x) { const k = [x.A, x.B].map(c => this.e.modeles?.cleMurs(c) ?? c.building?.rot); if (x.cles?.every((q, i) => q === k[i])) return; const f = x.L ? x.d / x.L : 0; Object.assign(x, this.route(x.A, x.B, x.piste), { cles: k }); x.d = f * x.L; }
  ou(x, d, v) { const n = x.P.length - 1, u = (((d % x.L) + x.L) % x.L) / x.L * n, i = Math.min(n - 1, Math.floor(u)); return v.lerpVectors(x.P[i], x.P[i + 1], u - i); }
  update(dt, t) {
    if (!this.liste.length) return; for (const x of this.liste) {
      this.tracer(x);
      const p = this.ou(x, x.d, _a), sol = p.y - YSOL - Math.max(...x.sols.map(s => this.ou(x, s, _b).distanceTo(p) < 4 ? _b.y - YSOL : -9)), h = Math.max(0, Math.min(1, (sol - 0.02) / 1.2)), v = LENT + (VITE - LENT) * Math.sqrt(h) + (h ? 0.35 : 0);
      if (x.attente > 0) x.attente -= dt; else { const avant = x.d; x.d += Math.min(dt, 0.1) * v; for (const s of x.sols) { const but = s || x.L; if (avant < but && x.d >= but) { x.d = but; x.attente = ESCALE; } } if (x.d >= x.L) x.d -= x.L; } // (il s'arrête une fois posé, avant de repartir)
      this.ou(x, x.d, x.g.position); const a = this.ou(x, x.d + 0.16, _a), b = this.ou(x, x.d + 0.7, _b), dx = a.x - x.g.position.x, dz = a.z - x.g.position.z, cap = Math.atan2(dx, dz); let vire = Math.atan2(b.x - a.x, b.z - a.z) - cap; vire = Math.atan2(Math.sin(vire), Math.cos(vire));
      x.g.rotation.set(-Math.atan2(a.y - x.g.position.y, Math.hypot(dx, dz)) * 0.9, cap, -Math.max(-0.6, Math.min(0.6, vire * 0.9)) * h); x.g.scale.setScalar(PETIT + (GRAND - PETIT) * h); x.parts[1].visible = h < 0.35; x.parts[2].visible = Math.sin(t * 5 + x.L) > -0.4; x.parts[3].visible = h >= 1 && x.g.position.y > 2.6;
    }
  }
}
