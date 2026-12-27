// Append animation-only accessors. The original compressed geometry and tracks stay byte-identical.
const fs = require("node:fs"),
  assert = require("node:assert/strict");
const { MeshoptEncoder: encoder } = require("meshoptimizer");
module.exports = async function append(
  src,
  dest,
  expected,
  clips,
  pose,
  limit,
) {
  await encoder.ready;
  const data = fs.readFileSync(src),
    len = data.readUInt32LE(12),
    g = JSON.parse(data.subarray(20, 20 + len));
  assert.deepEqual(
    g.animations.map((x) => x.name),
    expected,
  );
  const chunks = [data.subarray(28 + len)];
  const groups = new Map();
  function add(values, width) {
    if (!groups.has(width))
      groups.set(width, {
        view: g.bufferViews.length + groups.size,
        values: [],
      });
    const group = groups.get(width),
      a = {
        bufferView: group.view,
        byteOffset: 4 * group.values.length,
        componentType: 5126,
        count: values.length / width,
        type: { 1: "SCALAR", 3: "VEC3", 4: "VEC4" }[width],
      };
    if (width === 1) {
      a.min = [0];
      a.max = [values.at(-1)];
    }
    group.values.push(...values);
    return g.accessors.push(a) - 1;
  }
  for (const [name, seconds] of clips) {
    const count = Math.round(seconds * 15),
      times = Array.from({ length: count + 1 }, (_, i) => i / 15);
    const input = add(times, 1),
      channels = [],
      samplers = [];
    const poses = times.map((_, i) => pose(name, i / count, g));
    for (const key of Object.keys(poses[0])) {
      const split = key.lastIndexOf("."),
        path = key.slice(split + 1),
        node = g.nodes.findIndex((n) => n.name === key.slice(0, split));
      assert(node >= 0);
      const rest =
        g.nodes[node][path] ??
        (path === "rotation"
          ? [0, 0, 0, 1]
          : path === "translation"
            ? [0, 0, 0]
            : [1, 1, 1]);
      const track = poses.map((p, i) =>
        i === 0 || i === count ? rest : p[key],
      );
      if (track.every((v) => v.every((x, i) => Math.abs(x - rest[i]) < 1e-7)))
        continue;
      const output = add(track.flat(), rest.length);
      channels.push({ sampler: samplers.length, target: { node, path } });
      samplers.push({ input, output });
    }
    g.animations.push({ name, channels, samplers });
  }
  for (const [width, { values, view }] of groups) {
    const raw = new Uint8Array(Float32Array.from(values).buffer),
      count = values.length / width,
      byteStride = width * 4;
    const packed = encoder.encodeGltfBuffer(
      raw,
      count,
      byteStride,
      "ATTRIBUTES",
    );
    const ext = {
      buffer: 0,
      byteOffset: g.buffers[0].byteLength,
      byteLength: packed.length,
      byteStride,
      count,
      mode: "ATTRIBUTES",
    };
    assert.equal(view, g.bufferViews.length);
    g.bufferViews.push({
      buffer: 1,
      byteOffset: g.buffers[1].byteLength,
      byteLength: raw.length,
      extensions: { EXT_meshopt_compression: ext },
    });
    const pad = Buffer.alloc((4 - (packed.length % 4)) % 4);
    chunks.push(packed, pad);
    g.buffers[0].byteLength += packed.length + pad.length;
    g.buffers[1].byteLength += raw.length;
  }
  const json = Buffer.from(JSON.stringify(g)),
    padding = Buffer.alloc((4 - (json.length % 4)) % 4, 32);
  const bin = Buffer.concat(chunks),
    size = json.length + padding.length;
  assert.equal(bin.length, g.buffers[0].byteLength);
  const header = Buffer.from(data.subarray(0, 20)),
    bh = Buffer.from(data.subarray(20 + len, 28 + len));
  header.writeUInt32LE(28 + size + bin.length, 8);
  header.writeUInt32LE(size, 12);
  bh.writeUInt32LE(bin.length, 0);
  const out = Buffer.concat([header, json, padding, bh, bin]);
  console.log(data.length, out.length);
  assert(out.length <= limit);
  fs.writeFileSync(dest, out);
};
