// One index per town, including casters just beyond a tile boundary.
import assert from "node:assert/strict";
const trees = new Set([
  "maple",
  "cedar",
  "pine",
  "willow",
  "cherry",
  "persimmon",
]);
const walls = new Set(["plaster", "timber"]);
const roofs = new Set(["tile", "thatch", "thatch_dark"]);
export function contactShadows(compact = false) {
  const levels = compact ? 4 : 32;
  const grid = new Map();
  function add(x, y, z, r, type) {
    for (let i = Math.floor(x - r); i <= x + r; i++)
      for (let j = Math.floor(z - r); j <= z + r; j++) {
        const key = i + "," + j;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push({ x, y, z, r, type });
      }
  }
  return function processTile(doc, raw, collect) {
    const [node] = doc.nodes;
    assert(
      doc.nodes.length === 1 &&
        node.mesh === 0 &&
        !node.rotation &&
        !node.matrix,
    );
    if (collect)
      for (const [name, instances] of Object.entries(
        JSON.parse(node.extras?.kit ?? "{}"),
      )) {
        if (trees.has(name))
          for (const [x, y, z, , s] of instances)
            add(x, y, z, 1.95 * s, "tree");
      }
    const colors = new Map();
    for (const p of doc.meshes[0].primitives) {
      const name = doc.materials[p.material].name;
      const wall = walls.has(name);
      if (!wall && !(collect ? roofs.has(name) : name === "ground")) continue;
      const pos = doc.accessors[p.attributes.POSITION];
      assert(pos.componentType === 5122 && pos.normalized);
      const data = Buffer.from(raw(pos));
      assert.equal(data.length, pos.count * 8);
      const points = Array.from({ length: pos.count }, (_, i) =>
        node.translation.map(
          (v, j) =>
            v + (node.scale[j] * data.readInt16LE(i * 8 + 2 * j)) / 32767,
        ),
      );
      if (collect) {
        // Sample edges, including long spans between corners of the same wall.
        const idx = doc.accessors[p.indices];
        assert.equal(idx.componentType, 5123);
        const ids = Buffer.from(raw(idx));
        const seen = new Set();
        for (let i = 0; i < idx.count; i++) {
          const a = ids.readUInt16LE(2 * i),
            b = ids.readUInt16LE(2 * (i % 3 === 2 ? i - 2 : i + 1));
          const key = Math.min(a, b) * 65536 + Math.max(a, b);
          if (seen.has(key)) continue;
          seen.add(key);
          const [x, y, z] = points[a],
            [u, v, w] = points[b];
          const steps = Math.max(
            1,
            Math.ceil(Math.hypot(x - u, y - v, z - w) / 0.35),
          );
          for (let j = 0; j <= steps; j++) {
            const t = j / steps;
            add(
              x + (u - x) * t,
              y + (v - y) * t,
              z + (w - z) * t,
              wall ? 1.15 : 1.3,
              wall ? "base" : "roof",
            );
          }
        }
        continue;
      }
      const attr = doc.accessors[p.attributes.COLOR_0];
      assert(
        attr.componentType === 5121 &&
          attr.normalized &&
          attr.count === pos.count,
      );
      // Color accessors can be shared by unrelated primitives.
      const rgb = Buffer.from(raw(attr));
      assert.equal(rgb.length, 4 * pos.count);
      colors.set(p, rgb);
      points.forEach(([x, y, z], i) => {
        let amount = 0;
        for (const c of grid.get(Math.floor(x) + "," + Math.floor(z)) ?? []) {
          if (wall !== (c.type === "roof")) continue;
          const h = c.y - y;
          const vertical = wall
            ? Math.max(0, 1 - Math.abs(h - 0.18) / 1.15)
            : Math.max(0, 1 - Math.abs(h) / 0.95);
          const radial = Math.max(
            0,
            1 - ((x - c.x) ** 2 + (z - c.z) ** 2) / c.r ** 2,
          );
          // Max rather than sum keeps dense groves and high quality AO readable.
          amount = Math.max(
            amount,
            vertical * radial ** 2 * (wall ? 0.26 : 0.34),
          );
        }
        const gain = 1 - Math.round(amount * levels) / levels;
        for (let k = i * 4; k < i * 4 + 3; k++)
          rgb[k] = Math.round(rgb[k] * gain);
      });
    }
    return colors;
  };
}
