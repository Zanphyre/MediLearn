// Fabrique assets/3d/<scene>.m3d à partir du paquet npm @authorod/svitylo-3d-anatomy-data 1.2.0
// (Z-Anatomy, CC BY-SA 4.0). À lancer seulement pour régénérer les modèles :
//   npm pack @authorod/svitylo-3d-anatomy-data@1.2.0 && tar xzf *.tgz && npm i meshoptimizer
//   node tools/build-3d.mjs package/releases/1.2.0 assets/3d
// Format .m3d : uint32 longueur de l'en-tête, en-tête JSON, puis pour chaque structure un bloc de
// sommets (int16 x4, compressé meshopt) et un bloc d'indices (triangles, compressés meshopt).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { SCENES } from './scenes3d.mjs';

// MESHOPT_DIR : dossier de la bibliothèque meshoptimizer (par défaut node_modules local)
const { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } = await import(pathToFileURL(path.resolve(process.env.MESHOPT_DIR || 'node_modules/meshoptimizer', 'index.js')));
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
MeshoptSimplifier.useExperimentalFeatures = true;

const [, , SRC, OUT, only] = process.argv;
const man = JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.json')));
const structs = man.structures.filter((s) => s.meshes?.length);
const byId = new Map(structs.map((s) => [s.id, s]));
const parent = new Map(man.structures.map((s) => [s.id, s.parent]));
const under = (id, g) => { for (let x = parent.get(id); x; x = parent.get(x)) if (x === g) return true; return false; };

function resolve(src) {
  const [sys, rest] = [src.split('.')[0], src.slice(src.indexOf('.') + 1)];
  const inSys = structs.filter((s) => s.id.startsWith(`${sys}.`));
  if (rest === '*') return inSys.filter((s) => sys !== 'regions' || !/hair|eyelash/.test(s.id));
  if (rest === '@hand') return inSys.filter((s) => /of_hand|metacarpal|capitate|hamate|lunate|pisiform|scaphoid|trapezium|trapezoid|triquetrum/.test(s.id));
  if (rest === '@foot') return inSys.filter((s) => /of_foot|metatarsal|calcaneus|cuboid|cuneiform|navicular|talus/.test(s.id));
  if (rest === '@bronchus') return inSys.filter((s) => /bronchus/.test(s.id));
  if (rest[0] === '^') return inSys.filter((s) => under(s.id, `${sys}.${rest.slice(1)}`));
  if (rest[0] === '=') { const n = rest.slice(1); return inSys.filter((s) => [n, `${n}_l`, `${n}_r`].includes(s.id.slice(sys.length + 1))); }
  return ['', '_l', '_r'].map((x) => byId.get(src + x)).filter(Boolean);
}

/* Lecture des GLB (positions quantifiées, EXT_meshopt_compression) */
const chunks = new Map();
function loadChunk(c) {
  if (chunks.has(c.id)) return chunks.get(c.id);
  const b = fs.readFileSync(path.join(SRC, c.files[process.env.QUALITY || 'standard'].path));
  const jl = b.readUInt32LE(12); const g = JSON.parse(b.subarray(20, 20 + jl)); const bin = b.subarray(20 + jl + 8);
  const view = (i) => {
    const v = g.bufferViews[i]; const e = v.extensions?.EXT_meshopt_compression;
    if (!e) return { data: bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), stride: v.byteStride };
    const out = new Uint8Array(e.count * e.byteStride);
    MeshoptDecoder.decodeGltfBuffer(out, e.count, e.byteStride, bin.subarray(e.byteOffset || 0, (e.byteOffset || 0) + e.byteLength), e.mode, e.filter);
    return { data: out, stride: e.byteStride };
  };
  const T = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 1], 5126: [Float32Array, 1] };
  const N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const acc = (i) => {
    const a = g.accessors[i]; const { data, stride } = view(a.bufferView); const [A, div] = T[a.componentType]; const n = N[a.type]; const sz = A.BYTES_PER_ELEMENT; const st = stride || n * sz;
    const out = new Float64Array(a.count * n); const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const rd = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
    for (let k = 0; k < a.count; k++) for (let j = 0; j < n; j++) { const v = dv[rd]((a.byteOffset || 0) + k * st + j * sz, true); out[k * n + j] = a.normalized ? Math.max(v / div, -1) : v; }
    return out;
  };
  const meshes = new Map();
  for (const nd of g.nodes) {
    if (nd.mesh == null) continue;
    const s = nd.scale || [1, 1, 1]; const t = nd.translation || [0, 0, 0];
    if (nd.rotation || nd.matrix) throw new Error('transformation non gérée');
    for (const pr of g.meshes[nd.mesh].primitives) {
      // _ID = (indice global de maillage, indice de matériau)
      const pos = acc(pr.attributes.POSITION); const id = acc(pr.attributes._ID); const idx = acc(pr.indices);
      for (let k = 0; k < idx.length; k += 3) {
        const m = id[idx[k] * 2]; let e = meshes.get(m); if (!e) meshes.set(m, e = []);
        for (let j = 0; j < 3; j++) { const v = idx[k + j]; for (let q = 0; q < 3; q++) e.push(pos[v * 3 + q] * s[q] + t[q]); }
      }
    }
  }
  chunks.set(c.id, meshes); return meshes;
}
function triangles(meshIndex) {
  const c = man.chunks.find((x) => meshIndex >= x.meshStart && meshIndex < x.meshStart + x.meshCount);
  return loadChunk(c).get(meshIndex) || [];
}
function weld(soup) {
  const map = new Map(); const pos = []; const idx = new Uint32Array(soup.length / 3);
  for (let i = 0; i < idx.length; i++) {
    const [x, y, z] = [soup[i * 3], soup[i * 3 + 1], soup[i * 3 + 2]];
    const k = `${Math.round(x * 2e4)},${Math.round(y * 2e4)},${Math.round(z * 2e4)}`;
    let v = map.get(k); if (v == null) { v = pos.length / 3; map.set(k, v); pos.push(x, y, z); } idx[i] = v;
  }
  const tri = []; for (let i = 0; i < idx.length; i += 3) if (idx[i] !== idx[i + 1] && idx[i + 1] !== idx[i + 2] && idx[i] !== idx[i + 2]) tri.push(idx[i], idx[i + 1], idx[i + 2]);
  return { pos: new Float32Array(pos), idx: new Uint32Array(tri) };
}

fs.mkdirSync(OUT, { recursive: true });
let grand = 0;
for (const [name, sc] of Object.entries(SCENES)) {
  if (only && only !== name) continue;
  const parts = [];
  for (const [k, list] of Object.entries(sc.parts)) {
    const minus = new Set(list.filter((x) => x[0] === '-').flatMap((x) => resolve(x.slice(1))).map((s) => s.id));
    const found = [];
    for (const x of list) { if (x[0] === '-') continue; const r = resolve(x); if (!r.length) console.warn(`  ${name}/${k} : introuvable ${x}`); found.push(...r.filter((s) => !minus.has(s.id))); }
    const soup = []; for (const s of found) for (const mi of s.meshes) for (const v of triangles(mi)) soup.push(v);
    if (!soup.length) { console.warn(`  ${name}/${k} : vide`); continue; }
    parts.push({ k, ...weld(soup) });
  }
  // Budget réparti selon la racine carrée du nombre de triangles d'origine (les petites pièces gardent du détail)
  const main = parts.filter((x) => x.k !== 'silhouette'); const w = (x) => Math.pow(x.idx.length / 3, 0.75); const sum = main.reduce((a, x) => a + w(x), 0);
  const head = { v: 1, parts: [] }; const blobs = []; let off = 0; let tris = 0;
  for (const x of parts) {
    const want = x.k === 'silhouette' ? sc.ghost : Math.max(600, sc.t * w(x) / sum);
    let idx = x.idx;
    if (idx.length / 3 > want) [idx] = MeshoptSimplifier.simplify(idx, x.pos, 3, Math.floor(want) * 3, 0.02, ['Prune']);
    const min = [Infinity, Infinity, Infinity]; const max = [-Infinity, -Infinity, -Infinity];
    for (const v of idx) for (let q = 0; q < 3; q++) { min[q] = Math.min(min[q], x.pos[v * 3 + q]); max[q] = Math.max(max[q], x.pos[v * 3 + q]); }
    const size = Math.max(...max.map((m, q) => m - min[q]), 1e-6); const S = size / 8191;
    let ind = new Uint32Array(idx); const [remap, count] = MeshoptEncoder.reorderMesh(ind, true, true);
    const verts = new Int16Array(count * 4);
    for (let v = 0; v < remap.length; v++) { const r = remap[v]; if (r === 0xffffffff) continue; for (let q = 0; q < 3; q++) verts[r * 4 + q] = Math.round((x.pos[v * 3 + q] - min[q]) / S); }
    const vb = MeshoptEncoder.encodeVertexBuffer(new Uint8Array(verts.buffer), count, 8);
    const ib = MeshoptEncoder.encodeIndexBuffer(new Uint8Array(ind.buffer), ind.length, 4);
    head.parts.push({ k: x.k, o: min.map((m) => +m.toFixed(6)), s: +S.toPrecision(7), vc: count, ic: ind.length, v: [off, vb.length], i: [off + vb.length, ib.length] });
    blobs.push(vb, ib); off += vb.length + ib.length; tris += ind.length / 3;
  }
  const hj = Buffer.from(JSON.stringify(head)); const len = Buffer.alloc(4); len.writeUInt32LE(hj.length);
  const file = Buffer.concat([len, hj, ...blobs]); fs.writeFileSync(path.join(OUT, `${name}.m3d`), file); grand += file.length;
  console.log(`${name} : ${head.parts.length} structures, ${tris} triangles, ${(file.length / 1024).toFixed(0)} Ko`);
}
console.log(`total ${(grand / 1024).toFixed(0)} Ko`);
