// ─────────────────────────────────────────────────────────────────────────────
//  exporter_glb.mjs — Exporte tous les modèles de arbres_forets.js en .GLB
//  (glTF 2.0 binaire autonome, matériaux PBR + vertex colors linéaires).
//  Usage : node exporter_glb.mjs
// ─────────────────────────────────────────────────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from '../../graphismes/three/three.module.js';
import { createTreeLibrary } from './arbres_forets.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, 'glb');
fs.mkdirSync(OUT_DIR, { recursive: true });

const lib = createTreeLibrary(THREE);

/** Encode un objet THREE.Object3D (Group/Mesh) en Buffer glTF 2.0 binaire (.glb). */
function exportObjectToGLB(root) {
  root.updateMatrixWorld(true);

  const chunks = []; // Uint8Array aligned to 4 bytes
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
    bufferViews.push({
      buffer: 0,
      byteOffset,
      byteLength: src.byteLength,
      ...(target ? { target } : {}),
    });
    chunks.push(src);
    byteOffset += src.byteLength;
    if (pad > 0) {
      chunks.push(new Uint8Array(pad));
      byteOffset += pad;
    }
    return viewIndex;
  }

  function addVec3Accessor(floatArr, computeMinMax = false) {
    // Sanitize NaN/Infinity
    const clean = new Float32Array(floatArr.length);
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < floatArr.length; i += 3) {
      const x = Number.isFinite(floatArr[i]) ? floatArr[i] : 0;
      const y = Number.isFinite(floatArr[i + 1]) ? floatArr[i + 1] : 0;
      const z = Number.isFinite(floatArr[i + 2]) ? floatArr[i + 2] : 0;
      clean[i] = x; clean[i + 1] = y; clean[i + 2] = z;
      if (computeMinMax) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
      }
    }
    const bv = pushBytes(clean, 34962 /* ARRAY_BUFFER */);
    const acc = {
      bufferView: bv,
      componentType: 5126 /* FLOAT */,
      count: clean.length / 3,
      type: 'VEC3',
    };
    if (computeMinMax) {
      acc.min = [minX, minY, minZ];
      acc.max = [maxX, maxY, maxZ];
    }
    const idx = accessors.length;
    accessors.push(acc);
    return idx;
  }

  function getMaterialIndex(mat) {
    const key = mat.uuid;
    if (materialMap.has(key)) return materialMap.get(key);
    const idx = materials.length;
    const gltfMat = {
      name: mat.name || `Mat_${idx}`,
      pbrMetallicRoughness: {
        baseColorFactor: [mat.color.r, mat.color.g, mat.color.b, mat.transparent ? mat.opacity : 1.0],
        metallicFactor: mat.metalness ?? 0.02,
        roughnessFactor: mat.roughness ?? 0.85,
      },
      doubleSided: mat.side === THREE.DoubleSide,
    };
    if (mat.transparent && mat.opacity < 0.99) {
      gltfMat.alphaMode = 'BLEND';
    }
    if (mat.emissive && mat.emissiveIntensity > 0) {
      gltfMat.emissiveFactor = [
        Math.min(1, mat.emissive.r * mat.emissiveIntensity),
        Math.min(1, mat.emissive.g * mat.emissiveIntensity),
        Math.min(1, mat.emissive.b * mat.emissiveIntensity),
      ];
    }
    materials.push(gltfMat);
    materialMap.set(key, idx);
    return idx;
  }

  function visitNode(obj) {
    const node = { name: obj.name || 'Node' };
    const p = obj.position, q = obj.quaternion, s = obj.scale;
    if (p.x !== 0 || p.y !== 0 || p.z !== 0) node.translation = [p.x, p.y, p.z];
    if (q.x !== 0 || q.y !== 0 || q.z !== 0 || q.w !== 1) node.rotation = [q.x, q.y, q.z, q.w];
    if (s.x !== 1 || s.y !== 1 || s.z !== 1) node.scale = [s.x, s.y, s.z];

    if (obj.isMesh) {
      const geo = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry;
      if (!geo.attributes.normal) geo.computeVertexNormals();
      const attrs = {
        POSITION: addVec3Accessor(geo.attributes.position.array, true),
        NORMAL: addVec3Accessor(geo.attributes.normal.array, false),
      };
      if (geo.attributes.color) {
        attrs.COLOR_0 = addVec3Accessor(geo.attributes.color.array, false);
      }
      const meshIdx = meshes.length;
      meshes.push({
        name: obj.name || `Mesh_${meshIdx}`,
        primitives: [{
          attributes: attrs,
          material: getMaterialIndex(obj.material),
          mode: 4, // TRIANGLES
        }],
      });
      node.mesh = meshIdx;
    }

    const nodeIdx = nodes.length;
    nodes.push(node);

    if (obj.children && obj.children.length > 0) {
      node.children = obj.children.map((ch) => visitNode(ch));
    }
    return nodeIdx;
  }

  const rootIdx = visitNode(root);

  // Merge BIN chunks
  const binBuf = Buffer.concat(chunks.map((c) => Buffer.from(c.buffer, c.byteOffset, c.byteLength)));

  const json = {
    asset: {
      version: '2.0',
      generator: 'web_cites arbres_forets.js GLB Exporter',
    },
    scene: 0,
    scenes: [{ name: root.name || 'Scene', nodes: [rootIdx] }],
    nodes,
    meshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: binBuf.byteLength }],
  };

  let jsonBytes = Buffer.from(JSON.stringify(json), 'utf8');
  const jsonPad = (4 - (jsonBytes.byteLength % 4)) % 4;
  if (jsonPad > 0) {
    jsonBytes = Buffer.concat([jsonBytes, Buffer.alloc(jsonPad, 0x20)]);
  }

  const totalLength = 12 + 8 + jsonBytes.byteLength + 8 + binBuf.byteLength;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // 'glTF'
  header.writeUInt32LE(2, 4);          // version 2
  header.writeUInt32LE(totalLength, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonBytes.byteLength, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // 'JSON'

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binBuf.byteLength, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // 'BIN\0'

  return Buffer.concat([header, jsonHeader, jsonBytes, binHeader, binBuf]);
}

const manifest = {
  generatedAt: new Date().toISOString(),
  threeVersion: THREE.REVISION,
  hexRadius: 1.0,
  models: [],
};

for (const item of lib.CATALOG) {
  const obj = lib.createById(item.id, 42);
  const stats = lib.measure(obj);
  const buf = exportObjectToGLB(obj);
  const filename = `${item.id}.glb`;
  const filePath = path.join(OUT_DIR, filename);
  fs.writeFileSync(filePath, buf);

  manifest.models.push({
    ...item,
    file: `glb/${filename}`,
    bytes: buf.byteLength,
    ...stats,
  });

  console.log(
    `✓ ${filename.padEnd(26)} ${(buf.byteLength / 1024).toFixed(1).padStart(6)} Ko  ` +
    `${String(stats.triangles).padStart(6)} tris  ${String(stats.vertices).padStart(6)} verts  ` +
    `(${stats.size.x} × ${stats.size.y} × ${stats.size.z})`
  );
}

// Exporte aussi une variante "sans socle" des forêts pour les poser directement sur un terrain existant
const forestIds = ['palmeraie', 'feuillue', 'coniferes', 'mixte', 'parc_cypres', 'marais', 'ble', 'prairie', 'plage', 'volcan', 'verger', 'pivot', 'vigne'];
for (const fid of forestIds) {
  const obj = lib.createForestHex(fid, 42, { includeBase: false });
  const stats = lib.measure(obj);
  const buf = exportObjectToGLB(obj);
  const filename = `foret_${fid}_sans_socle.glb`;
  fs.writeFileSync(path.join(OUT_DIR, filename), buf);
  console.log(
    `✓ ${filename.padEnd(26)} ${(buf.byteLength / 1024).toFixed(1).padStart(6)} Ko  ` +
    `${String(stats.triangles).padStart(6)} tris  (sans socle)`
  );
  manifest.models.push({
    id: `foret_${fid}_sans_socle`,
    label: `${fid} (sans socle)`,
    category: 'forets-sans-socle',
    desc: `Assemblage de forêt ${fid} prêt à poser sur une tuile ou un terrain existant.`,
    file: `glb/${filename}`,
    bytes: buf.byteLength,
    ...stats,
  });
}

fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`\n${manifest.models.length} fichiers .glb générés dans ${OUT_DIR}`);
