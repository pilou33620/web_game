// ─────────────────────────────────────────────────────────────
//  Les raccords des quartiers aux routes : au milieu de chaque côté où il y a une route, un quartier voisin ou une
//  ruelle de banlieue (et seulement là), un bout de chaussée de la même allure que les routes du jeu entre dans le quartier, jusqu'à sa rue
//  ou jusqu'à son premier bâtiment. Pour les quartiers dessinés par les modèles et les fusions ; ceux du moteur ont déjà leurs rues.
//  creerRaccords(e, monde) → { refaire(poses) } ; poses : [{ it, t }], t : le type posé (index.js, preparer).
//  rubanDeVille(eaux) : l'eau du moteur sur le fleuve d'un centre-ville.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { CATALOG, demiLargeurRoute, BORDURE_ROUTE } from '../engine/Buildings.js';

const COTE = 0.866, CHAUSSEE = 0x807b76, TROTTOIR = 0xe9e4d8, TIRETS = 0xf2c84a, PLAT = 0.05;
const quartier = (c) => (CATALOG[c?.building?.type]?.cat === 'quartiers' ? c.building : null);
/** Le moteur trace-t-il une ruelle de banlieue du quartier it vers la case v ? (Liaisons : mêmes conditions) */
const ruelle = (it, v) => (it.variant === 1 || it.variant === 2) && !v.building && !v.rail && !v.tram && !v.river && !v.reserve && !v.lava && v.h >= 0 && v.biome !== 'marsh' && !v.mont;

/** Dans la direction [dx, dz] du modèle, la distance au centre du premier obstacle en venant du bord (une fois par type et par direction). */
function obstacle(t, dx, dz, demi) {
  const cle = Math.round(dx * 9) + ',' + Math.round(dz * 9), M = t.obstacles ||= new Map(); if (M.has(cle)) return M.get(cle);
  let r0 = 0.3; const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); t.src.updateMatrixWorld(true);
  const inv = t.src.matrixWorld.clone().invert(), m = new THREE.Matrix4();
  t.src.traverse((o) => {
    if (!o.isMesh) return; for (let p = o; p; p = p.parent) if (t.garde.has(p)) return;
    const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count; m.multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < n; i += 3) {
      [A, B, C].forEach((v, k) => v.fromBufferAttribute(P, I ? I.getX(i + k) : i + k).applyMatrix4(m)); if (Math.max(A.y, B.y, C.y) < 0.05) continue;
      const g = Math.max(1, Math.ceil(Math.max(A.distanceTo(B), A.distanceTo(C), B.distanceTo(C)) / 0.025));
      for (let a = 0; a <= g; a++) for (let b = 0; a + b <= g; b++) { const u = a / g, v = b / g, w = 1 - u - v, x = A.x * w + B.x * u + C.x * v, z = A.z * w + B.z * u + C.z * v, r = x * dx + z * dz; if (r > r0 && r < 0.82 && Math.abs(x * dz - z * dx) < demi) r0 = r; }
    }
  });
  M.set(cle, r0); return r0;
}

export function creerRaccords(e, monde) {
  const W = demiLargeurRoute(), K = BORDURE_ROUTE, mesh = new THREE.Mesh(new THREE.BufferGeometry(), e.roads.decorMat); mesh.name = 'raccords'; mesh.receiveShadow = true; mesh.frustumCulled = false; monde.add(mesh);
  const cols = [TROTTOIR, CHAUSSEE, TIRETS].map(h => new THREE.Color(h));
  e.on('frame', () => { mesh.visible = !(e.rig?.dist > 150); });
  return { mesh, refaire(poses) {
    const P = [], N = [], C = [];
    for (const { it, t } of poses) {
      const c = it.cell, U = t.src.userData, co = Math.cos(it.rot), si = Math.sin(it.rot), sol = t.fusion ? 0.0245 : U.entree === 'anneau' ? 0.0262 : U.entree === 'rue' ? 0.0366 : 0.031;
      c.n.forEach((v, k) => {
        if (!v || v.h < 0 || Math.abs(v.h - c.h) >= PLAT) return;
        const nx = Math.cos(k * Math.PI / 3), nz = Math.sin(k * Math.PI / 3), dx = nx * co - nz * si, dz = nx * si + nz * co; // (la direction dans le repère du modèle)
        if (U.acces && !U.acces.some(([a, b]) => a * dx + b * dz > 0.95)) return; // (de l'eau de ce côté)
        const vq = quartier(v); let y0;
        if (v.road) y0 = v.h - c.h + 0.0145; else if (vq) y0 = Math.max(0, v.h - c.h) + 0.0262; else if (ruelle(it, v)) y0 = v.h - c.h + 0.0125; else return;
        const fin = U.entree === 'anneau' ? 0.725 : U.entree === 'rue' ? 0.728 : Math.min(0.78, obstacle(t, dx, dz, W + K) + 0.02);
        const pts = [[COTE + 0.004, y0], [0.81, Math.max(sol, y0)], [U.entree === 'anneau' ? 0.744 : fin, sol], ...(U.entree === 'anneau' ? [[fin, 0.0208]] : [])];
        const bande = (r0, y00, r1, y11, a, b, dy, col) => {
          const Q = [[r0, y00, a], [r0, y00, b], [r1, y11, b], [r1, y11, a]].map(([r, y, w]) => [c.x + nx * r - nz * w, c.h + y + dy, c.z + nz * r + nx * w]);
          for (const i of [0, 2, 1, 0, 3, 2]) { P.push(...Q[i]); N.push(0, 1, 0); C.push(col.r, col.g, col.b); }
        };
        for (let i = 1; i < pts.length; i++) { const [r0, a] = pts[i - 1], [r1, b] = pts[i]; if (r1 >= r0) continue; if (!(U.entree === 'anneau' && i === 3)) bande(r0, a, r1, b, -W - K, W + K, -0.0014, cols[0]); bande(r0, a, r1, b, -W, W, 0, cols[1]); }
        const y = (r) => { for (let i = 1; i < pts.length; i++) if (r >= pts[i][0]) { const [r0, a] = pts[i - 1], [r1, b] = pts[i]; return b + (a - b) * (r - r1) / (r0 - r1 || 1); } return sol; };
        for (let r = COTE - 0.012; r - 0.03 > Math.max(fin, 0.745); r -= 0.06) bande(r, y(r), r - 0.03, y(r - 0.03), -0.0025, 0.0025, 0.0012, cols[2]);
      });
    }
    mesh.geometry.dispose(); const g = mesh.geometry = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  } };
}

/** L'eau du jeu (courant, reflets, gel, crue, pollution) sur le fleuve d'un centre-ville : eaux, le userData du modèle (villes_plan.js). null : pas de fleuve. */
export function rubanDeVille(eaux) {
  if (!eaux?.length) return null;
  const P = [], N = [], F = [];
  for (const { q: [a, b, c, d], y: [ya, yb, yc, yd], de, a: fin, calme } of eaux) for (const [p, y, l, s] of [[a, ya, de, -1], [b, yb, de, 1], [c, yc, fin, 1], [a, ya, de, -1], [c, yc, fin, 1], [d, yd, fin, -1]]) { P.push(p[0], y + 0.0015, p[1]); N.push(0, 1, 0); F.push(l, calme ? 0 : s); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aFlow', new THREE.Float32BufferAttribute(F, 2));
  return g;
}
