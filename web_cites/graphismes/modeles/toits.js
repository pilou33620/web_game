// ─────────────────────────────────────────────────────────────
//  Les toits plats d'un quartier dessiné : ses rectangles horizontaux à l'air libre (deux triangles d'une boîte), découpés en places de PAS de côté ; une place sous une cheminée, une enseigne ou un arbre est ôtée.
//  Quelques millisecondes par quartier : à demander une fois, pas à chaque image.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';

const M = new THREE.Matrix4(), V = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], PAS = 0.05, BAS = 0.09, MARGE = 0.006;
/** parts : [[BatchedMesh, instance]…] ; vitre(b) : ce lot est-il fait de fenêtres ? Rend [{ x, y, z, a (l'angle du toit), P : [[u, v]…] ses places, l, w }], du plus grand au plus petit. */
export function toitsPlats(cell, parts, vitre) {
  const T = [], R = new Map(); // (T : tout ce qui dépasse, 9 nombres par triangle ; R : les rectangles)
  for (const [b, id] of parts) {
    if (!b.getVisibleAt(id)) continue; // (pas encore construit, ou retiré pour une rue)
    const g = b.getGeometryRangeAt(b.getGeometryIdAt(id)), P = b.geometry.attributes.position, I = b.geometry.index, de = I ? g.indexStart : g.vertexStart, nb = I ? g.indexCount : g.vertexCount, verre = vitre(b); b.getMatrixAt(id, M);
    for (let k = de; k < de + nb; k += 3) {
      for (let j = 0; j < 3; j++) V[j].fromBufferAttribute(P, I ? I.getX(k + j) : k + j).applyMatrix4(M); const [A, B, C] = V; if (Math.max(A.y, B.y, C.y) - cell.h < BAS) continue;
      T.push([A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z]); if (verre || Math.abs(A.y - B.y) + Math.abs(A.y - C.y) > 0.002 || (B.z - A.z) * (C.x - A.x) - (B.x - A.x) * (C.z - A.z) < 1e-3) continue; // (vers le ciel, et pas trop petit)
      for (let j = 0; j < 3; j++) { // le coin droit du triangle : les deux autres sont en diagonale
        const O = V[j], X = V[(j + 1) % 3], Y = V[(j + 2) % 3], ux = X.x - O.x, uz = X.z - O.z, vx = Y.x - O.x, vz = Y.z - O.z, l = Math.hypot(ux, uz), w = Math.hypot(vx, vz); if (Math.min(l, w) < PAS || Math.abs(ux * vx + uz * vz) > 0.02 * l * w) continue;
        const x = (X.x + Y.x) / 2, z = (X.z + Y.z) / 2, r = l >= w ? { l, w, a: Math.atan2(-uz, ux) } : { l: w, w: l, a: Math.atan2(-vz, vx) }; if (Math.hypot(x - cell.x, z - cell.z) < 0.86) R.set(`${Math.round(x * 200)}|${Math.round(z * 200)}|${Math.round(O.y * 200)}`, { x, y: O.y, z, ...r }); break;
      }
    }
  }
  const L = []; for (const r of R.values()) {
    const co = Math.cos(r.a), si = Math.sin(r.a), nu = Math.floor((r.l - MARGE) / PAS), nv = Math.floor((r.w - MARGE) / PAS), hors = r.l / 2 + 0.03, P = []; if (!nu || !nv) continue;
    const pres = T.filter(t => Math.max(t[1], t[4], t[7]) > r.y + 0.004 && Math.min(t[0], t[3], t[6]) < r.x + hors && Math.max(t[0], t[3], t[6]) > r.x - hors && Math.min(t[2], t[5], t[8]) < r.z + hors && Math.max(t[2], t[5], t[8]) > r.z - hors);
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const u = (i - (nu - 1) / 2) * r.l / nu, v = (j - (nv - 1) / 2) * r.w / nv; if (![[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].some(([p, q]) => { const a = u + p * PAS * 0.4, b = v + q * PAS * 0.4, x = r.x + a * co + b * si, z = r.z - a * si + b * co; return pres.some(t => couvre(t, x, z)); })) P.push([u, v]); }
    if (P.length) L.push({ ...r, P });
  }
  return L.sort((a, b) => b.P.length - a.P.length || a.x - b.x);
}
function couvre(t, x, z) { let s = 0; for (let k = 0; k < 9; k += 3) { const n = (k + 3) % 9, d = (t[n] - t[k]) * (z - t[k + 2]) - (t[n + 2] - t[k + 2]) * (x - t[k]); if (Math.abs(d) < 1e-9) continue; if (s && Math.sign(d) !== s) return false; s = Math.sign(d); } return s !== 0; }
