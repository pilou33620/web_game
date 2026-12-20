// ─────────────────────────────────────────────────────────────────────────────
//  exporter_glb.mjs — Exporte les 184 modèles du catalogue quartiers en .GLB
//  (glTF 2.0 binaire avec vertex colors linéaires, emissiveFactor & alphaMode).
//  Usage : node exporter_glb.mjs
// ─────────────────────────────────────────────────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from '../../graphismes/three/three.module.js';
import { createCatalogue } from './catalogue.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, 'glb');
fs.mkdirSync(OUT_DIR, { recursive: true });

const cat = createCatalogue(THREE);

function exportObjectToGLB(root) {
  root.updateMatrixWorld(true);
  const chunks = [];
  let byteOffset = 0;
  const bufferViews = [];
  const accessors = [];
  const materials = [];
  const materialMap = new Map();
  const meshes = [];
  const nodes = [];

  function pushBytes(typedArray, target) {
    const src = new Uint8Array(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
    const pad = (4 - (src.byteLength % 4)) % 4;
    const viewIndex = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset, byteLength: src.byteLength, ...(target ? { target } : {}) });
    chunks.push(src);
    byteOffset += src.byteLength;
    if (pad > 0) { chunks.push(new Uint8Array(pad)); byteOffset += pad; }
    return viewIndex;
  }

  function addVec3Accessor(arr, minMax = false) {
    const clean = new Float32Array(arr.length);
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < arr.length; i += 3) {
      const x = Number.isFinite(arr[i]) ? arr[i] : 0;
      const y = Number.isFinite(arr[i + 1]) ? arr[i + 1] : 0;
      const z = Number.isFinite(arr[i + 2]) ? arr[i + 2] : 0;
      clean[i] = x; clean[i + 1] = y; clean[i + 2] = z;
      if (minMax) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
      }
    }
    const bv = pushBytes(clean, 34962);
    const acc = { bufferView: bv, componentType: 5126, count: clean.length / 3, type: 'VEC3' };
    if (minMax) { acc.min = [minX, minY, minZ]; acc.max = [maxX, maxY, maxZ]; }
    const idx = accessors.length;
    accessors.push(acc);
    return idx;
  }

  function getMat(mat) {
    if (materialMap.has(mat.uuid)) return materialMap.get(mat.uuid);
    const idx = materials.length;
    const gm = {
      name: mat.name || `Mat_${idx}`,
      pbrMetallicRoughness: {
        baseColorFactor: [mat.color.r, mat.color.g, mat.color.b, mat.transparent ? mat.opacity : 1.0],
        metallicFactor: mat.metalness ?? 0.05,
        roughnessFactor: mat.roughness ?? 0.8,
      },
      doubleSided: mat.side === THREE.DoubleSide,
    };
    if (mat.transparent && mat.opacity < 0.99) gm.alphaMode = 'BLEND';
    if (mat.emissive && mat.emissiveIntensity > 0) {
      gm.emissiveFactor = [
        Math.min(1, mat.emissive.r * mat.emissiveIntensity),
        Math.min(1, mat.emissive.g * mat.emissiveIntensity),
        Math.min(1, mat.emissive.b * mat.emissiveIntensity),
      ];
    }
    materials.push(gm);
    materialMap.set(mat.uuid, idx);
    return idx;
  }

  function visit(obj) {
    const node = { name: obj.name || 'Node' };
    const { position: p, quaternion: q, scale: s } = obj;
    if (p.x || p.y || p.z) node.translation = [p.x, p.y, p.z];
    if (q.x || q.y || q.z || q.w !== 1) node.rotation = [q.x, q.y, q.z, q.w];
    if (s.x !== 1 || s.y !== 1 || s.z !== 1) node.scale = [s.x, s.y, s.z];
    if (obj.isMesh && obj.geometry?.attributes?.position?.count > 0) {
      const geo = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry;
      if (!geo.attributes.normal) geo.computeVertexNormals();
      const attrs = {
        POSITION: addVec3Accessor(geo.attributes.position.array, true),
        NORMAL: addVec3Accessor(geo.attributes.normal.array, false),
      };
      if (geo.attributes.color) attrs.COLOR_0 = addVec3Accessor(geo.attributes.color.array, false);
      const mi = meshes.length;
      meshes.push({ name: obj.name || `Mesh_${mi}`, primitives: [{ attributes: attrs, material: getMat(obj.material), mode: 4 }] });
      node.mesh = mi;
    }
    const ni = nodes.length;
    nodes.push(node);
    if (obj.children?.length) node.children = obj.children.map(visit);
    return ni;
  }

  const rootIdx = visit(root);
  const binBuf = Buffer.concat(chunks.map((c) => Buffer.from(c.buffer, c.byteOffset, c.byteLength)));
  const json = {
    asset: { version: '2.0', generator: 'web_cites quartiers GLB Exporter' },
    scene: 0,
    scenes: [{ name: root.name || 'Scene', nodes: [rootIdx] }],
    nodes, meshes, materials, accessors, bufferViews,
    buffers: [{ byteLength: binBuf.byteLength }],
  };
  let jsonBytes = Buffer.from(JSON.stringify(json), 'utf8');
  const pad = (4 - (jsonBytes.byteLength % 4)) % 4;
  if (pad) jsonBytes = Buffer.concat([jsonBytes, Buffer.alloc(pad, 0x20)]);
  const total = 12 + 8 + jsonBytes.byteLength + 8 + binBuf.byteLength;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(total, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(jsonBytes.byteLength, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(binBuf.byteLength, 0); bh.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([header, jh, jsonBytes, bh, binBuf]);
}

const manifest = { generatedAt: new Date().toISOString(), threeVersion: THREE.REVISION, hexRadius: 0.998, models: [] };
let totalBytes = 0, totalTris = 0;

for (const item of cat.CATALOG) {
  const obj = cat.createById(item.id, 42);
  const stats = cat.measure(obj);
  const buf = exportObjectToGLB(obj);
  const file = `${item.id}.glb`;
  fs.writeFileSync(path.join(OUT_DIR, file), buf);
  totalBytes += buf.byteLength;
  totalTris += stats.triangles;
  manifest.models.push({ ...item, file: `glb/${file}`, bytes: buf.byteLength, ...stats });
}

fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`✓ ${manifest.models.length} fichiers .glb générés dans ${OUT_DIR}`);
console.log(`  Total : ${(totalBytes / 1024 / 1024).toFixed(2)} Mo | ${totalTris.toLocaleString('fr-FR')} triangles`);
