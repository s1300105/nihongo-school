// Run after gltf-transform meshopt, before the content hash is computed.
// Keep the original quantized samples, including the encoded octahedral normals.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { MeshoptDecoder as decoder, MeshoptEncoder as encoder, MeshoptSimplifier as simplifier } from "meshoptimizer";

await Promise.all([decoder.ready, encoder.ready, simplifier.ready]);
const [, , manifest, ...files] = process.argv;
const { road } = JSON.parse(readFileSync(manifest));
const ext = (view) => view.extensions.EXT_meshopt_compression;
const pad = (size) => (4 - (size % 4)) % 4;

// Test the original half-metre samples under each replacement triangle.
// A small simplifier error alone does not rule out folds on steep banks.
function simplify(indices, positions, attrs, lock) {
  const grid = new Map();
  const coord = (i, axis) => Math.round(positions[3 * i + axis] * 2);
  const key = (x, z) => x * 65536 + z;
  for (let i = 0; i < lock.length; i++) grid.set(key(coord(i, 0), coord(i, 2)), i);
  assert.equal(grid.size, lock.length);
  const delta = (a, b, k) => positions[3 * a + k] - positions[3 * b + k];
  const area = (a, b, c) => delta(b, a, 0) * delta(c, a, 2) - delta(c, a, 0) * delta(b, a, 2);
  const sign = Math.sign(area(indices[0], indices[1], indices[2]));

  for (let attempt = 0; attempt < 8; attempt++) {
    const [out] = simplifier.simplifyWithAttributes(
      indices,
      positions,
      3,
      attrs,
      6,
      [0.15, 0.15, 0.15, 0.35, 0.35, 0.35],
      lock,
      Math.floor((indices.length * 0.35) / 3) * 3,
      0.006,
      ["LockBorder", "ErrorAbsolute"],
    );
    let ok = true;
    for (let t = 0; t < out.length; t += 3) {
      const a = out[t],
        b = out[t + 1],
        c = out[t + 2],
        det = area(a, b, c);
      const x0 = Math.min(coord(a, 0), coord(b, 0), coord(c, 0));
      const x1 = Math.max(coord(a, 0), coord(b, 0), coord(c, 0));
      const z0 = Math.min(coord(a, 2), coord(b, 2), coord(c, 2));
      const z1 = Math.max(coord(a, 2), coord(b, 2), coord(c, 2));
      let bad = sign * det < 0.12;
      for (let x = x0; x <= x1 && !bad; x++)
        for (let z = z0; z <= z1; z++) {
          const i = grid.get(key(x, z));
          if (i === undefined || i === a || i === b || i === c) continue;
          const u = area(a, i, c) / det,
            v = area(a, b, i) / det;
          if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue;
          if (Math.abs(delta(i, a, 1) - u * delta(b, a, 1) - v * delta(c, a, 1)) > 0.005) bad = true;
        }
      if (!bad) continue;
      ok = false;
      for (let x = x0 - 1; x <= x1 + 1; x++)
        for (let z = z0 - 1; z <= z1 + 1; z++) {
          const i = grid.get(key(x, z));
          if (i !== undefined) lock[i] = 1;
        }
    }
    if (ok) return out;
  }
  return indices;
}

// Directed boundary edges must survive exactly, including every tile seam.
function boundary(indices) {
  const edges = new Set();
  for (let i = 0; i < indices.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = indices[i + j],
        b = indices[i + ((j + 1) % 3)];
      if (!edges.delete(b * 65536 + a)) edges.add(a * 65536 + b);
    }
  }
  return edges;
}

function reduce(file) {
  const glb = readFileSync(file);
  const end = 20 + glb.readUInt32LE(12);
  const doc = JSON.parse(glb.subarray(20, end));
  const bin = glb.subarray(end + 8);
  const { accessors, bufferViews: views, meshes } = doc;
  const parts = meshes.flatMap((m) => m.primitives);
  const ground = parts.filter((p) => doc.materials[p.material]?.name === "ground");
  if (!ground.length) return;
  assert.equal(ground.length, 1);
  const [p] = ground;
  const node = doc.nodes.find((n) => meshes[n.mesh]?.primitives.includes(p));
  assert(!node.rotation && !node.matrix && doc.buffers.length === 2);
  const blocks = views.map((v) => {
    const { byteOffset = 0, byteLength, buffer } = ext(v);
    assert(buffer === 0 && v.buffer === 1);
    return bin.subarray(byteOffset, byteOffset + byteLength);
  });
  function decode(id, filter = false) {
    const view = views[id],
      e = ext(view);
    const data = new Uint8Array(view.byteLength);
    decoder.decodeGltfBuffer(data, e.count, e.byteStride, blocks[id], e.mode, filter ? e.filter : undefined);
    return data;
  }
  function replace(id, data) {
    const view = views[id],
      e = ext(view);
    view.byteLength = data.length;
    e.count = data.length / e.byteStride;
    blocks[id] = encoder.encodeGltfBuffer(data, e.count, e.byteStride, e.mode);
    e.byteLength = blocks[id].length;
  }

  const { POSITION, NORMAL, COLOR_0 } = p.attributes;
  const pos = accessors[POSITION],
    count = pos.count;
  const xyz = new Int16Array(decode(pos.bufferView).buffer);
  const normals = new Int8Array(decode(accessors[NORMAL].bufferView, true).buffer);
  const colors = decode(accessors[COLOR_0].bufferView, true);
  assert(pos.componentType === 5122 && pos.normalized && xyz.length === count * 4);
  assert(accessors[NORMAL].componentType === 5120 && normals.length === count * 4);
  assert(accessors[COLOR_0].componentType === 5121 && colors.length === count * 4);
  const positions = new Float32Array(count * 3),
    attrs = new Float32Array(count * 6);
  const lock = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) {
      positions[3 * i + k] = (xyz[4 * i + k] / 32767) * node.scale[k] + node.translation[k];
      attrs[6 * i + k] = normals[4 * i + k] / 127;
      attrs[6 * i + k + 3] = colors[4 * i + k] / 255;
    }
    const x = positions[3 * i],
      y = positions[3 * i + 1],
      z = positions[3 * i + 2];
    if (Math.abs(y + 0.3) < 0.12 || road.some(([a, , b]) => (x - a) ** 2 + (z - b) ** 2 < 2 ** 2)) lock[i] = 1;
  }

  // Indices for several materials can share a view. Splice only the ground range.
  const idx = accessors[p.indices],
    id = idx.bufferView;
  assert([5123, 5125].includes(idx.componentType) && ext(views[id]).mode === "TRIANGLES");
  const Type = idx.componentType === 5123 ? Uint16Array : Uint32Array;
  const raw = decode(id),
    start = idx.byteOffset ?? 0;
  const indices = Uint32Array.from(new Type(raw.buffer, start, idx.count));
  const out = simplify(indices, positions, attrs, lock);
  if (out.length === idx.count) {
    console.log(file, idx.count / 3, idx.count / 3);
    return;
  }
  assert(count < 65536);
  assert.deepEqual(boundary(out), boundary(indices));
  const [map, size] = encoder.reorderMesh(out, true, false);
  for (let i = 0; i < count; i++) if (lock[i]) assert(map[i] < size);
  const changed = new Uint8Array(new Type(out).buffer);
  const stop = start + idx.count * Type.BYTES_PER_ELEMENT;
  replace(id, Buffer.concat([raw.subarray(0, start), changed, raw.subarray(stop)]));
  for (const a of accessors) {
    if (a.bufferView === id && a !== idx && a.byteOffset >= stop) a.byteOffset -= stop - start - changed.length;
  }
  console.log(file, idx.count / 3, out.length / 3);
  idx.count = out.length;
  if (idx.max) idx.max = [size - 1];
  for (const attr of Object.values(p.attributes)) {
    const a = accessors[attr],
      v = a.bufferView,
      stride = ext(views[v]).byteStride;
    assert(a.count === count && !a.byteOffset && views[v].byteLength === count * stride);
    assert(accessors.filter((x) => x.bufferView === v).length === 1);
    assert(parts.filter((x) => Object.values(x.attributes).includes(attr)).length === 1);
    const src = decode(v),
      dst = new Uint8Array(size * stride);
    for (let i = 0; i < count; i++) {
      if (map[i] < size) dst.set(src.subarray(i * stride, (i + 1) * stride), map[i] * stride);
    }
    replace(v, dst);
    a.count = size;
    if (attr === POSITION) {
      const data = new Int16Array(dst.buffer);
      for (let k = 0; k < 3; k++) {
        const values = data.filter((_, i) => i % 4 === k);
        a.min[k] = Math.min(...values);
        a.max[k] = Math.max(...values);
      }
    }
  }

  const chunks = [];
  let compressed = 0,
    fallback = 0;
  views.forEach((v, i) => {
    v.byteOffset = fallback;
    fallback += v.byteLength + pad(v.byteLength);
    ext(v).byteOffset = compressed;
    const block = blocks[i];
    chunks.push(block, Buffer.alloc(pad(block.length)));
    compressed += block.length + pad(block.length);
  });
  doc.buffers[0].byteLength = compressed;
  doc.buffers[1].byteLength = fallback;
  const json = Buffer.from(JSON.stringify(doc));
  const header = Buffer.from(glb.subarray(0, 20)),
    binary = Buffer.from(glb.subarray(end, end + 8));
  const length = json.length + pad(json.length);
  header.writeUInt32LE(28 + length + compressed, 8);
  header.writeUInt32LE(length, 12);
  binary.writeUInt32LE(compressed, 0);
  writeFileSync(file, Buffer.concat([header, json, Buffer.alloc(pad(json.length), 32), binary, ...chunks]));
}

for (const file of files) reduce(file);
