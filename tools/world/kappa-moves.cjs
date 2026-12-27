// Append animation-only accessors. The original compressed geometry and tracks stay byte-identical.
const fs = require("node:fs"),
  assert = require("node:assert/strict");
const { MeshoptEncoder: encoder } = require("meshoptimizer");
const { Euler, Quaternion } = require("three");
const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const bump = (x, a, b) => Math.sin(Math.PI * clamp((x - a) / (b - a))) ** 2;
const rot = (x, y, z) =>
  new Quaternion().setFromEuler(new Euler(x, y, z)).toArray();

function pose(name, t) {
  const p = (a, b) => bump(t, a, b),
    hold = (a, b, c, d) =>
      smooth((t - a) / (b - a)) * smooth((d - t) / (d - c));
  let jump = 0,
    lean = 0,
    turn = 0,
    tip = 0,
    left = 0,
    right = 0,
    blink = 0,
    squash = 0,
    reach = 0;
  if (name === "joy") {
    jump = 0.31 * p(0.11, 0.51) + 0.17 * p(0.54, 0.88);
    squash = 0.12 * p(0, 0.21) + 0.095 * p(0.43, 0.62) + 0.06 * p(0.81, 1);
    left = right = 1.94 * hold(0.07, 0.21, 0.72, 0.95) + 0.26 * p(0.54, 0.85);
    blink = 0.9 * hold(0.17, 0.24, 0.43, 0.47) + 0.8 * p(0.56, 0.81);
    tip = -0.33 * p(0.13, 0.45) + 0.16 * p(0.42, 0.62) - 0.24 * p(0.55, 0.9);
    lean = 0.12 * p(0.15, 0.48) - 0.12 * p(0.55, 0.9);
  } else if (name === "wave") {
    const up = hold(0.02, 0.2, 0.79, 0.99);
    left = up * (2.24 + 0.56 * Math.sin(8 * Math.PI * (t - 0.12)));
    right = 0.36 * up;
    lean = 0.15 * up;
    turn = -0.16 * up;
    tip = -0.23 * up + 0.09 * p(0.07, 0.36) + 0.08 * p(0.58, 0.84);
    blink = 0.95 * p(0.36, 0.45);
    reach = up * (0.135 + 0.043 * Math.sin(8 * Math.PI * t));
  } else {
    const side = hold(0.01, 0.21, 0.31, 0.54) - hold(0.36, 0.6, 0.74, 0.96);
    turn = 1.02 * side;
    lean = 0.138 * side;
    tip = -0.21 * p(0.12, 0.39) + 0.14 * p(0.46, 0.82);
    blink = 0.95 * p(0.35, 0.43) + 0.92 * p(0.81, 0.89);
    left = 0.58 * p(0.05, 0.43);
    right = 0.57 * p(0.44, 0.9);
  }
  const arm = (s, a) => [
    s * (0.34 + (name === "joy" ? 0.047 : 0.087) * Math.sin(a)),
    0.32 + 0.156 * (1 - Math.cos(a)) + (s === 1 ? reach : 0),
    0.04 + (0.095 * a) / 2,
  ];
  return {
    "root.translation": [0, jump, -0.07],
    "body.scale": [1 + squash * 0.42, 1 - squash, 1 + squash * 0.42],
    "body.rotation": rot(0, turn * 0.32, lean * 0.35),
    "head.rotation": rot(tip, turn * 0.68, lean * 0.65),
    "arm.L.translation": arm(1, left),
    "arm.R.translation": arm(-1, right),
    "arm.L.rotation": rot(0, 0, left * 0.6),
    "arm.R.rotation": rot(0, 0, -right * 0.6),
    "eye.L.scale": [1, 1 - blink, 1],
    "eye.R.scale": [1, 1 - blink, 1],
  };
}

async function main() {
  await encoder.ready;
  const [src, dest] = process.argv.slice(2);
  const data = fs.readFileSync(src),
    len = data.readUInt32LE(12),
    g = JSON.parse(data.subarray(20, 20 + len));
  assert.deepEqual(
    g.animations.map((x) => x.name),
    ["idle", "walk"],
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
  for (const [name, seconds] of [
    ["joy", 1.8],
    ["wave", 2],
    ["look", 2.6],
  ]) {
    const count = Math.round(seconds * 15),
      times = Array.from({ length: count + 1 }, (_, i) => i / 15);
    const input = add(times, 1),
      channels = [],
      samplers = [];
    const poses = times.map((_, i) => pose(name, i / count));
    for (const key of Object.keys(poses[0])) {
      const split = key.lastIndexOf("."),
        path = key.slice(split + 1),
        node = g.nodes.findIndex((n) => n.name === key.slice(0, split));
      assert(node >= 0);
      const rest =
        g.nodes[node][path] ?? (path === "rotation" ? [0, 0, 0, 1] : [1, 1, 1]);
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
  assert(out.length <= 85000);
  fs.writeFileSync(dest, out);
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
