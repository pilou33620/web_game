// Exporte la scène du moteur (window.hexa) telle qu'elle est dessinée : géométrie, normales, couleurs de sommet, instances,
// réglages des matériaux. Sortie : un manifeste JSON et un fichier binaire, lus par maquette_blender/importer_jeu.py.
// Dans la page du jeu : const { exporter } = await import('/maquette_blender/exporter_scene.mjs'); await exporter(window.hexa);
// Coordonnées du moteur (y vers le haut), sans conversion.

const MAX = { Uint8Array: 255, Int8Array: 127, Uint16Array: 65535, Int16Array: 32767 };

/** Les valeurs d'un attribut (entrelacé ou non, normalisé ou non) pour les sommets ids, en Float32Array. */
function lire(attr, ids) {
  const k = attr.itemSize, inter = attr.isInterleavedBufferAttribute, arr = inter ? attr.data.array : attr.array;
  const st = inter ? attr.data.stride : k, of = inter ? attr.offset : 0, div = attr.normalized ? MAX[arr.constructor.name] || 1 : 1;
  const out = new Float32Array(ids.length * k);
  for (let j = 0; j < ids.length; j++) { const b = ids[j] * st + of; for (let c = 0; c < k; c++) out[j * k + c] = arr[b + c] / div; }
  return out;
}

/** Les sommets utilisés : l'index, ou tous les sommets d'un tampon préalloué sans les zéros de fin (tampons des bâtiments). */
function sommets(g) {
  if (g.index) return lire(g.index, Uint32Array.from({ length: g.index.count }, (_, i) => i)).map(Math.round);
  const p = g.attributes.position; let n = p.count;
  if (!p.isInterleavedBufferAttribute) while (n > 0 && !p.array[n * 3 - 1] && !p.array[n * 3 - 2] && !p.array[n * 3 - 3]) n--;
  n -= n % 3;
  return Uint32Array.from({ length: n }, (_, i) => i);
}

const srgb = (c) => Math.round(255 * Math.min(1, Math.max(0, c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)));

export async function exporter(e, { url = 'http://127.0.0.1:8766/', nom = 'scene' } = {}) {
  // tout le détail, partout (la végétation cache l'herbe et simplifie les arbres au loin)
  for (const s of Object.values(e.vegetation?.secteurs || {})) { if (s.k.herbe) s.crown.visible = true; if (s.k.lo) s.crown.geometry = s.k.crown; }
  // les détails de tous les quartiers (le moteur ne les montre qu'aux plus proches de la caméra), sans la carte des quartiers des vues lointaines
  const B = e.buildings;
  if (B?.items) { B.proches = new Set(B.items.values()); for (const t in B.meshes) for (const m of B.meshes[t]) if (m?.det.length && m.list) m.list.forEach((_, i) => { for (const o of m.det) o.setVisibleAt(i, true); }); }
  if (e.quartiersVie?.carte) e.quartiersVie.carte.visible = false;
  e.scene.updateMatrixWorld(true);
  const items = [], chunks = []; let off = 0;
  const pousser = (ta) => {
    const pad = (4 - off % 4) % 4; if (pad) { chunks.push(new Uint8Array(pad)); off += pad; }
    chunks.push(new Uint8Array(ta.buffer, ta.byteOffset, ta.byteLength)); const o = off; off += ta.byteLength; return o;
  };
  const exclus = [];
  /** Un élément : les sommets ids de la géométrie g ; insts : null (maillage simple, passé dans le monde) ou les instances à poser (matrice et couleur de chacune). */
  const ajouter = (o, m, nomO, g, ids, insts) => {
    if (!ids.length) return;
    const pos = lire(g.attributes.position, ids), n = ids.length;
    const nrm = g.attributes.normal ? lire(g.attributes.normal, ids) : null;
    if (!insts && !o.matrixWorld.equals(IDENTITE)) { // (dans le monde ; les instances gardent leur repère, avec leurs matrices)
      const M = o.matrixWorld.elements, N = new o.matrixWorld.constructor().copy(o.matrixWorld).invert().transpose().elements;
      for (let i = 0; i < n; i++) {
        const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
        pos[i * 3] = M[0] * x + M[4] * y + M[8] * z + M[12]; pos[i * 3 + 1] = M[1] * x + M[5] * y + M[9] * z + M[13]; pos[i * 3 + 2] = M[2] * x + M[6] * y + M[10] * z + M[14];
        if (nrm) { const a = nrm[i * 3], b = nrm[i * 3 + 1], c = nrm[i * 3 + 2]; nrm[i * 3] = N[0] * a + N[4] * b + N[8] * c; nrm[i * 3 + 1] = N[1] * a + N[5] * b + N[9] * c; nrm[i * 3 + 2] = N[2] * a + N[6] * b + N[10] * c; }
      }
    }
    const it = {
      nom: nomO, n, inst: insts ? insts.length : 0, ombre: o.castShadow,
      mat: { type: m.type, couleur: m.color ? [m.color.r, m.color.g, m.color.b] : [1, 1, 1], rugosite: m.roughness ?? 1, metal: m.metalness ?? 0,
        emissif: m.emissive ? [m.emissive.r, m.emissive.g, m.emissive.b] : [0, 0, 0], emissifK: m.emissiveIntensity ?? 0, opacite: m.opacity, transparent: m.transparent, vc: !!m.vertexColors, side: m.side, uuid: m.uuid, cle: (k => typeof k === 'string' && k.startsWith('surf') ? k : '')(m.customProgramCacheKey?.()) }, // (cle : les options de patchSurface, shared.js)
      pos: pousser(pos),
    };
    if (nrm) {
      const q = new Int8Array(n * 3);
      for (let i = 0; i < n; i++) { const a = nrm[i * 3], b = nrm[i * 3 + 1], c = nrm[i * 3 + 2], l = Math.hypot(a, b, c) || 1; q[i * 3] = Math.round(a / l * 127); q[i * 3 + 1] = Math.round(b / l * 127); q[i * 3 + 2] = Math.round(c / l * 127); }
      it.nrm = pousser(q);
    }
    if (g.attributes.color && m.vertexColors) {
      const c = lire(g.attributes.color, ids), k = g.attributes.color.itemSize, q = new Uint8Array(n * 3);
      for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) q[i * 3 + j] = srgb(c[i * k + j]);
      it.col = pousser(q);
    }
    if (g.attributes.aSoil) it.soil = pousser(Uint8Array.from(lire(g.attributes.aSoil, ids), Math.round)); // (texture de sol : 1 herbe, 2 sable…)
    if (insts) {
      const mats = new Float32Array(insts.length * 16), W = o.matrixWorld, T = new o.matrixWorld.constructor(), C = m.color ? m.color.clone() : null;
      const cols = o.isBatchedMesh ? (o._colorsTexture ? new Float32Array(insts.length * 3) : null) : o.instanceColor ? new Float32Array(insts.length * 3) : null;
      insts.forEach((i, j) => {
        o.getMatrixAt(i, T); T.premultiply(W); mats.set(T.elements, j * 16);
        if (cols && o.isBatchedMesh) { o.getColorAt(i, C); cols.set([C.r, C.g, C.b], j * 3); }
        else if (cols) cols.set(o.instanceColor.array.subarray(i * 3, i * 3 + 3), j * 3);
      });
      it.mats = pousser(mats); if (cols) it.icol = pousser(cols);
    }
    items.push(it);
  };
  e.scene.traverse((o) => {
    if (!o.isMesh) return;
    for (let p = o; p; p = p.parent) if (!p.visible) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material, nomO = (o.parent?.name || '') + '/' + o.name, g = o.geometry;
    if (!m || m.isShaderMaterial || m.isRawShaderMaterial || /terrain\/(water)?$/.test(nomO) || (m.transparent && m.opacity < 0.5) || (o.isInstancedMesh && !o.count)) { exclus.push(nomO + ':' + m?.type); return; }
    if (o.isBatchedMesh) { // (les quartiers : un tampon de modèles, posés chacun par sa matrice ; un élément par modèle employé)
      const par = new Map();
      o._instanceInfo.forEach((ii, i) => { if (ii.active && ii.visible) (par.get(ii.geometryIndex) || par.set(ii.geometryIndex, []).get(ii.geometryIndex)).push(i); });
      for (const [gi, insts] of par) {
        const G = o._geometryInfo[gi]; if (!G.active) continue;
        const ids = G.indexStart >= 0 && g.index ? lire(g.index, Uint32Array.from({ length: G.indexCount }, (_, i) => G.indexStart + i)).map(Math.round)
          : Uint32Array.from({ length: G.vertexCount }, (_, i) => G.vertexStart + i);
        ajouter(o, m, nomO, g, ids, insts);
      }
      return;
    }
    ajouter(o, m, nomO, g, sommets(g), o.isInstancedMesh ? Array.from({ length: o.count }, (_, i) => i) : null);
  });
  const manifeste = { items, exclus, octets: off, camera: { pos: e.camera.position.toArray(), quat: e.camera.quaternion.toArray(), fov: e.camera.fov } };
  const envoyer = async (corps, fichier) => (await fetch(url + '?bin&nom=' + fichier, { method: 'POST', body: corps })).text();
  const r1 = await envoyer(new Blob(chunks), nom + '.bin');
  const r2 = await envoyer(JSON.stringify(manifeste), nom + '.json');
  return { r1, r2, objets: items.length, sommets: items.reduce((s, i) => s + i.n, 0), instances: items.reduce((s, i) => s + i.inst, 0), exclus };
}
const IDENTITE = { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] };
