// Compare decoded data, independent of index order and the mesh partition.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { MeshoptDecoder as decoder } from "meshoptimizer";
await decoder.ready;
const [, , before, after] = process.argv;
const trim = process.argv.includes("--trim");
function open(file) {
  const b = readFileSync(file),
    end = 20 + b.readUInt32LE(12);
  assert.equal(b.length, b.readUInt32LE(8));
  const j = JSON.parse(b.subarray(20, end));
  const buffers = j.bufferViews.map((v) => {
    const e = v.extensions.EXT_meshopt_compression;
    const result = Buffer.alloc(v.byteLength);
    assert.equal(v.byteLength, e.count * e.byteStride);
    decoder.decodeGltfBuffer(
      result,
      e.count,
      e.byteStride,
      b.subarray(end + 8 + e.byteOffset, end + 8 + e.byteOffset + e.byteLength),
      e.mode,
      e.filter,
    );
    return result;
  });
  function get(id) {
    const a = j.accessors[id],
      stride =
        j.bufferViews[a.bufferView].extensions.EXT_meshopt_compression
          .byteStride;
    const start = a.byteOffset ?? 0;
    const data = buffers[a.bufferView].subarray(
      start,
      start + a.count * stride,
    );
    assert.equal(data.length, a.count * stride);
    return { data, stride, count: a.count };
  }
  return { j, get };
}
function triangles({ j, get }) {
  const result = [];
  for (const [id, m] of j.meshes.entries())
    for (const p of m.primitives) {
      const { data, count } = get(p.indices);
      const keys = Object.keys(p.attributes).sort();
      const attrs = keys.map((k) => get(p.attributes[k]));
      const verts = Array.from({ length: attrs[0].count }, (_, i) =>
        attrs
          .map(({ data, stride }) =>
            data.toString("base64", i * stride, (i + 1) * stride),
          )
          .join("."),
      );
      const mat = j.materials[p.material];
      const prefix =
        id +
        ":" +
        JSON.stringify({
          ...mat,
          name: mat.name.replace(/^grass_(lush|dark|gold)$/, "grass"),
        }) +
        ":" +
        keys.join("/") +
        ":";
      const positions = attrs[keys.indexOf("POSITION")];
      const staticMesh =
        trim &&
        /^(wood|paint|kanban|stone|stone_dark|gold|step_stone|torii|straw|timber|bamboo)$/.test(
          mat.name,
        );
      for (let i = 0; i < count; i += 3) {
        if (staticMesh) {
          assert.equal(j.accessors[p.attributes.POSITION].componentType, 5122);
          const coords = [0, 1, 2].map((k) => {
            const offset = positions.stride * data.readUInt16LE(2 * (i + k));
            return positions.data.toString("hex", offset, offset + 6);
          });
          if (new Set(coords).size < 3) continue;
        }
        const points = [0, 1, 2].map(
          (k) => verts[data.readUInt16LE(2 * (i + k))],
        );
        assert(points.every(Boolean));
        // Cyclic rotations are equivalent, reversed winding is not.
        const [a, b, c] = points;
        result.push(prefix + [a + b + c, b + c + a, c + a + b].sort()[0]);
      }
    }
  return result.sort();
}
let total = 0;
for (const town of readdirSync(before).filter(
  (n) => n.startsWith("n5-") || (trim && n.startsWith("n4-")),
)) {
  let removed = 0;
  const roots = [before, after].map((dir) => join(dir, town));
  const regions = roots.map((r) =>
    JSON.parse(readFileSync(join(r, "region.json"))),
  );
  const files = regions.map((r) => [r.kit, ...r.tiles.map((t) => t.file)]);
  for (const r of regions) {
    delete r.kit;
    for (const t of r.tiles) {
      delete t.file;
      delete t.bytes;
    }
  }
  assert.deepEqual(...regions);
  for (let i = 0; i < files[0].length; i++) {
    const models = roots.map((root, k) => open(join(root, files[k][i])));
    assert.deepEqual(...models.map((m) => m.j.nodes));
    if (trim) {
      assert.deepEqual(...models.map((m) => m.j.materials));
      const counts = models.map(({ j }) =>
        j.meshes.flatMap((m) =>
          m.primitives.map((p) => j.accessors[p.indices].count / 3),
        ),
      );
      assert.equal(counts[0].length, counts[1].length);
      for (const [index, n] of counts[0].entries()) {
        assert(n >= counts[1][index]);
        removed += n - counts[1][index];
      }
    }
    const [a, b] = models.map(triangles);
    assert.equal(a.length, b.length);
    for (let f = 0; f < a.length; f++)
      assert.equal(a[f], b[f], town + " " + i + " " + f);
    total += a.length;
  }
  console.log(town, files[0].length, trim ? removed : "");
}
if (trim) process.exit(0);
const [a, b] = [before, after].map((r) => open(join(r, "kappa.glb")));
assert.deepEqual(a.j.nodes, b.j.nodes);
function motion({ j, get }) {
  return [
    j.skins.map((s) => ({
      ...s,
      inverseBindMatrices: get(s.inverseBindMatrices),
    })),
    j.animations.map((a) => ({
      ...a,
      samplers: a.samplers.map((s) => ({
        ...s,
        input: get(s.input),
        output: get(s.output),
      })),
    })),
  ];
}
assert.deepEqual(motion(a), motion(b));
const parts = a.j.meshes[0].primitives,
  [p] = b.j.meshes[0].primitives;
for (const k of Object.keys(parts[0].attributes))
  assert.deepEqual(
    Buffer.concat(parts.map((t) => a.get(t.attributes[k]).data)),
    b.get(p.attributes[k]).data,
  );
const colors = b.get(p.attributes.COLOR_0).data,
  uv = b.get(p.attributes.TEXCOORD_0).data;
let v = 0,
  offset = 0;
const index = b.get(p.indices).data;
for (const part of parts) {
  const mat = a.j.materials[part.material].pbrMetallicRoughness;
  const count = a.get(part.attributes.POSITION).count;
  for (let i = v; i < v + count; i++) {
    for (let k = 0; k < 3; k++)
      assert.equal(
        colors.readFloatLE(12 * i + 4 * k),
        Math.fround(mat.baseColorFactor?.[k] ?? 1),
      );
    assert(
      Math.abs(
        Math.floor(uv.readFloatLE(i * 8) * 16) / 20 - mat.roughnessFactor,
      ) < 1e-6,
    );
  }
  const src = a.get(part.indices).data;
  for (let i = 0; i < src.length; i += 6) {
    const x = [0, 2, 4].map((k) => src.readUInt16LE(i + k) + v);
    const y = [0, 2, 4].map((k) => index.readUInt16LE(offset + i + k));
    assert([0, 1, 2].some((k) => x.every((n, j) => n === y[(j + k) % 3])));
  }
  offset += src.length;
  v += count;
}
assert.equal(offset, index.length);
console.log(total, "map triangles,", offset / 6, "actor triangles");
