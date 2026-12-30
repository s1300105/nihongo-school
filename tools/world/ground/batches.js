import { contactShadows } from "./shade.js";
// Split static meshes for BatchedMesh frustum culling. Never resample vertices.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";
import { MeshoptDecoder as dec, MeshoptEncoder as enc } from "meshoptimizer";
await Promise.all([dec.ready, enc.ready]);
const pad = (n) => (4 - (n % 4)) % 4;
const ext = (v) => v.extensions.EXT_meshopt_compression;
// A quantized edge can collapse. Never drop a thin edge or a moving surface.
function trimStatic(points, ids, name) {
  if (
    !/^(wood|paint|kanban|stone|stone_dark|gold|step_stone|torii|straw|timber|bamboo)$/.test(
      name,
    )
  )
    return ids;
  function same(a, b) {
    return (
      points[a * 4] === points[b * 4] &&
      points[a * 4 + 1] === points[b * 4 + 1] &&
      points[a * 4 + 2] === points[b * 4 + 2]
    );
  }
  const kept = [];
  for (let i = 0; i < ids.length; i += 3) {
    const a = ids[i],
      b = ids[i + 1],
      c = ids[i + 2];
    if (!same(a, b) && !same(b, c) && !same(c, a)) kept.push(a, b, c);
  }
  // Keep primitive boundaries and material slots stable.
  return kept.length && kept.length < ids.length ? kept : ids;
}
function edit(file, trim, shade, collect) {
  const glb = readFileSync(file),
    end = 20 + glb.readUInt32LE(12);
  const doc = JSON.parse(glb.subarray(20, end)),
    bin = glb.subarray(end + 8);
  const { accessors, bufferViews, meshes } = doc;
  assert(meshes.length > 0);
  const cache = new Map();
  function raw(a) {
    const v = bufferViews[a.bufferView],
      e = ext(v);
    if (!cache.has(v)) {
      const buffer = new Uint8Array(v.byteLength);
      // Reorder the encoded normals, without applying the octahedral filter.
      dec.decodeGltfBuffer(
        buffer,
        e.count,
        e.byteStride,
        bin.subarray(e.byteOffset, e.byteOffset + e.byteLength),
        e.mode,
      );
      cache.set(v, buffer);
    }
    const start = a.byteOffset || 0;
    return cache.get(v).subarray(start, start + a.count * e.byteStride);
  }
  const groups = new Map(),
    out = [],
    unique = new Map();
  function add(a, data, filter) {
    const index = a.type === "SCALAR",
      stride = data.byteLength / a.count;
    const key = [
      index,
      stride,
      filter,
      a.componentType,
      a.type,
      Boolean(a.normalized),
    ].join("/");
    if (!groups.has(key))
      groups.set(key, {
        parts: [],
        index,
        stride,
        filter,
        length: 0,
        id: groups.size,
      });
    const id = key + "/" + data.length + "/" + crc32(data);
    const match = unique.get(id);
    if (match && Buffer.compare(match.data, data) === 0) return match.index;
    unique.set(id, { data, index: out.length });
    const g = groups.get(key);
    assert(Number.isInteger(stride));
    const result = { ...a, bufferView: g.id, byteOffset: g.length };
    if (!result.normalized) delete result.normalized;
    if (index) {
      delete result.min;
      delete result.max;
    }
    g.parts.push(data);
    g.length += data.byteLength;
    return out.push(result) - 1;
  }
  if (trim) assert(!doc.skins && meshes.length === 1);
  let removed = 0;
  const mesh = meshes[0];
  if (doc.skins) mergeActor(doc, mesh, raw, add);
  else if (shade) {
    const colors = shade(doc, raw, collect);
    if (collect) return;
    for (const p of mesh.primitives) {
      for (const [key, id] of Object.entries({
        ...p.attributes,
        indices: p.indices,
      })) {
        const a = accessors[id];
        const data =
          key === "COLOR_0" && colors.has(p) ? colors.get(p) : raw(a);
        const next = add(a, data, ext(bufferViews[a.bufferView]).filter);
        if (key === "indices") p.indices = next;
        else p.attributes[key] = next;
      }
    }
  } else if (meshes.length > 1) {
    // The kit already culls individual trees. Only pool its storage and identical grass shaders.
    const ids = new Map();
    function copy(i) {
      if (!ids.has(i)) {
        const a = accessors[i];
        ids.set(i, add(a, raw(a), ext(bufferViews[a.bufferView]).filter));
      }
      return ids.get(i);
    }
    for (const m of meshes)
      for (const p of m.primitives) {
        p.indices = copy(p.indices);
        for (const k of Object.keys(p.attributes))
          p.attributes[k] = copy(p.attributes[k]);
      }
    palette(doc);
  } else {
    assert.equal(doc.nodes.length, 1);
    const node = doc.nodes[0];
    assert(!node.rotation && !node.matrix);
    mesh.primitives = mesh.primitives.flatMap((p) => {
      const pos = accessors[p.attributes.POSITION],
        idx = accessors[p.indices];
      assert(
        pos.componentType === 5122 &&
          pos.normalized &&
          idx.componentType === 5123,
      );
      const xyz = raw(pos),
        points = new Int16Array(xyz.buffer, xyz.byteOffset, pos.count * 4);
      const data = raw(idx),
        indices = new Uint16Array(data.buffer, data.byteOffset, idx.count);
      const kept = trim
        ? trimStatic(points, indices, doc.materials[p.material].name)
        : indices;
      removed += (indices.length - kept.length) / 3;
      const blocks = trim
        ? [kept]
        : partition(
            points,
            indices,
            node.scale,
            process.env.WORLD_REGION === "n5-festival" &&
              file.endsWith("/tile-1-0.glb"),
            doc.materials[p.material].name,
            mesh.primitives.some(
              (x) =>
                doc.materials[x.material].name === "leaf" &&
                accessors[x.indices].count > 12000,
            ),
          );
      return blocks.map((ids) => {
        const verts = [],
          map = new Map(),
          local = new Uint16Array(ids.length);
        for (let i = 0; i < ids.length; i++) {
          const v = ids[i];
          if (!map.has(v)) map.set(v, verts.push(v) - 1);
          local[i] = map.get(v);
        }
        const attributes = {};
        for (const [key, id] of Object.entries(p.attributes)) {
          const a = accessors[id],
            e = ext(bufferViews[a.bufferView]),
            src = raw(a),
            stride = e.byteStride;
          const dst = new Uint8Array(stride * verts.length);
          for (let i = 0; i < verts.length; i++) {
            const j = verts[i] * stride;
            for (let k = 0; k < stride; k++) dst[i * stride + k] = src[j + k];
          }
          const attr = { ...a, count: verts.length };
          if (key === "POSITION") {
            attr.min = [32767, 32767, 32767];
            attr.max = [-32768, -32768, -32768];
            for (const v of verts)
              for (let k = 0; k < 3; k++) {
                attr.min[k] = Math.min(attr.min[k], points[v * 4 + k]);
                attr.max[k] = Math.max(attr.max[k], points[v * 4 + k]);
              }
          } else {
            delete attr.min;
            delete attr.max;
          }
          attributes[key] = add(attr, dst, e.filter);
        }
        return {
          material: p.material,
          attributes,
          indices: add(
            { ...idx, count: ids.length },
            new Uint8Array(local.buffer),
          ),
        };
      });
    });
  }

  if (trim && !removed) return;
  const views = [],
    chunks = [];
  let size = 0,
    fallback = 0;
  function append(v, block) {
    const e = ext(v);
    v.byteOffset = fallback;
    fallback += v.byteLength + pad(v.byteLength);
    e.byteOffset = size;
    e.byteLength = block.length;
    chunks.push(block, Buffer.alloc(pad(block.length)));
    size += block.length + pad(block.length);
    views.push(v);
  }
  for (const g of groups.values()) {
    const { index, stride, filter, length, parts } = g;
    const mode = index ? "TRIANGLES" : "ATTRIBUTES",
      count = length / stride;
    const e = { buffer: 0, mode, count, byteStride: stride, filter };
    const block = index
      ? enc.encodeGltfBuffer(Buffer.concat(parts), count, stride, mode)
      : enc.encodeVertexBufferLevel(Buffer.concat(parts), count, stride, 3, 0);
    append(
      {
        buffer: 1,
        byteLength: length,
        target: index ? 34963 : 34962,
        byteStride: index ? undefined : stride,
        extensions: { EXT_meshopt_compression: e },
      },
      block,
    );
  }
  if (doc.skins) {
    // Copy the original bind matrices and all animation streams byte for byte.
    const mapped = new Map(),
      streams = new Map();
    function copy(id) {
      if (mapped.has(id)) return mapped.get(id);
      const a = accessors[id],
        v = bufferViews[a.bufferView],
        e = ext(v);
      if (!streams.has(v)) {
        streams.set(v, views.length);
        append(v, bin.subarray(e.byteOffset, e.byteOffset + e.byteLength));
      }
      mapped.set(id, out.push({ ...a, bufferView: streams.get(v) }) - 1);
      return mapped.get(id);
    }
    for (const s of doc.skins)
      s.inverseBindMatrices = copy(s.inverseBindMatrices);
    for (const a of doc.animations)
      for (const s of a.samplers) {
        s.input = copy(s.input);
        s.output = copy(s.output);
      }
  }
  doc.accessors = out;
  doc.bufferViews = views;
  doc.buffers[0].byteLength = size;
  doc.buffers[1].byteLength = fallback;
  const json = Buffer.from(JSON.stringify(doc)),
    length = json.length + pad(json.length);
  if (trim && 28 + length + size >= glb.length) return;
  const header = glb.subarray(0, 20),
    binary = glb.subarray(end, end + 8);
  header.writeUInt32LE(28 + length + size, 8);
  header.writeUInt32LE(length, 12);
  binary.writeUInt32LE(size, 0);
  writeFileSync(
    file,
    Buffer.concat([
      header,
      json,
      Buffer.alloc(pad(json.length), 32),
      binary,
      ...chunks,
    ]),
  );
}
function partition(points, indices, scale, festivalNorth, name, hedges) {
  // Keep the smaller batches on the northern tile for the fifth walk.
  const threshold = hedges ? 1250 : festivalNorth ? 350 : 850;
  const result = [];
  function split(ids) {
    if (
      ids.length < 3 * threshold ||
      ["water", "shore_foam", "cascade", "falls"].includes(name)
    ) {
      result.push(ids);
      return;
    }
    let best = 0,
      axis = 0,
      mid = 0;
    for (const k of [0, 2]) {
      let lo = Infinity,
        hi = -Infinity;
      for (const v of ids) {
        const x = points[v * 4 + k];
        lo = Math.min(lo, x);
        hi = Math.max(hi, x);
      }
      const span = ((hi - lo) * scale[k]) / 32767;
      if (span > best) {
        best = span;
        axis = k;
        mid = (lo + hi) * 1.5;
      }
    }
    if (best <= (hedges && name === "ground" ? 27 : 14)) {
      result.push(ids);
      return;
    }
    const left = [],
      right = [];
    for (let i = 0; i < ids.length; i += 3) {
      const a = ids[i],
        b = ids[i + 1],
        c = ids[i + 2];
      const center =
        points[a * 4 + axis] + points[b * 4 + axis] + points[c * 4 + axis];
      (center < mid ? left : right).push(a, b, c);
    }
    if (Math.min(left.length, right.length) < 3 * 110) result.push(ids);
    else {
      split(left);
      split(right);
    }
  }
  split(indices);
  return result;
}
// Encode a 16-step linear roughness palette. n*15/255 * .85 = n/20.
function ramp() {
  function chunk(type, data) {
    const b = Buffer.alloc(data.length + 12);
    b.writeUInt32BE(data.length);
    b.write(type, 4);
    data.copy(b, 8);
    b.writeUInt32BE(crc32(b.subarray(4, -4)), b.length - 4);
    return b;
  }
  const png = Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", Buffer.from([0, 0, 0, 16, 0, 0, 0, 1, 8, 0, 0, 0, 0])),
    chunk(
      "IDAT",
      deflateSync(
        Buffer.from([0, ...Array.from({ length: 16 }, (_, i) => 15 * i)]),
      ),
    ),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return "data:image/png;base64," + png.toString("base64");
}
function mergeActor(doc, mesh, raw, add) {
  const parts = mesh.primitives;
  assert(!doc.images && parts.length > 1 && parts.every((p) => !p.targets));
  const colors = [],
    uv = [],
    indices = [],
    attrs = {};
  let count = 0;
  for (const p of parts) {
    const mat = doc.materials[p.material],
      m = mat.pbrMetallicRoughness;
    m.baseColorFactor ??= [1, 1, 1, 1];
    assert(
      mat.doubleSided &&
        m.metallicFactor === 0 &&
        !mat.extensions &&
        m.baseColorFactor[3] === 1,
    );
    const n = Math.round(m.roughnessFactor * 20);
    assert(n >= 0 && n < 16 && Math.abs(m.roughnessFactor - n / 20) < 1e-6);
    const a = doc.accessors[p.attributes.POSITION],
      idx = doc.accessors[p.indices];
    assert(idx.componentType === 5123);
    const data = raw(idx);
    for (const i of new Uint16Array(data.buffer, data.byteOffset, idx.count))
      indices.push(count + i);
    for (let i = 0; i < a.count; i++) {
      colors.push(...m.baseColorFactor.slice(0, 3));
      uv.push((n + 0.5) / 16, 0.5);
    }
    count += a.count;
  }
  assert(count < 65536);
  for (const key of Object.keys(parts[0].attributes)) {
    const all = parts.map((p) => doc.accessors[p.attributes[key]]);
    const a = { ...all[0], count };
    if (a.min)
      for (const k of ["min", "max"])
        a[k] = a[k].map((_, i) => Math[k](...all.map((x) => x[k][i])));
    attrs[key] = add(
      a,
      Buffer.concat(all.map(raw)),
      ext(doc.bufferViews[a.bufferView]).filter,
    );
  }
  attrs.COLOR_0 = add(
    { type: "VEC3", componentType: 5126, count },
    new Uint8Array(new Float32Array(colors).buffer),
  );
  attrs.TEXCOORD_0 = add(
    { type: "VEC2", componentType: 5126, count },
    new Uint8Array(new Float32Array(uv).buffer),
  );
  mesh.primitives = [
    {
      material: 0,
      attributes: attrs,
      indices: add(
        { type: "SCALAR", componentType: 5123, count: indices.length },
        new Uint8Array(new Uint16Array(indices).buffer),
      ),
    },
  ];
  doc.images = [{ uri: ramp() }];
  doc.textures = [{ source: 0, sampler: 0 }];
  doc.samplers = [{ magFilter: 9728, minFilter: 9728 }];
  doc.materials = [
    {
      name: "Kappa",
      doubleSided: true,
      pbrMetallicRoughness: {
        metallicFactor: 0,
        roughnessFactor: 0.85,
        metallicRoughnessTexture: { index: 0 },
      },
    },
  ];
}
// The app applies the same tint, wind and shadow rules to all grass variants.
function palette(doc) {
  const mats = [],
    byName = new Map();
  const ids = doc.materials.map((m) => {
    if (/^grass_(lush|dark|gold)$/.test(m.name)) m.name = "grass";
    if (!byName.has(m.name)) byName.set(m.name, mats.push(m) - 1);
    const id = byName.get(m.name);
    assert.deepEqual(mats[id], m);
    return id;
  });
  doc.materials = mats;
  for (const m of doc.meshes)
    for (const p of m.primitives) p.material = ids[p.material];
}
const trim = process.argv[2] === "--trim";
const compact = process.argv[2] === "--shade-compact";
const shade =
  compact || process.argv[2] === "--shade" ? contactShadows(compact) : null;
const files = process.argv.slice(trim || shade ? 3 : 2);
if (shade) for (const file of files) edit(file, false, shade, true);
for (const file of files) edit(file, trim, shade, false);
