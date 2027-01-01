// One four-second loop per town. Use only existing objects and materials.
const { Euler, Quaternion } = require("three");
const append = require("./add-moves.cjs");
const path = require("node:path");
const guests = "ittan karakasa zashiki amabie ningyo oni nekomata baku".split(
  " ",
);
function work(id, t, g) {
  const out = {},
    tau = 2 * Math.PI,
    s = Math.sin(t * tau),
    w = Math.sin(Math.PI * t) ** 2;
  const bump = (a, b) =>
    Math.sin(Math.PI * Math.min(1, Math.max(0, (t - a) / (b - a)))) ** 2;
  const node = (name) => g.nodes.find((n) => n.name === name);
  const turn = (name, x, y, z) => {
    const q = new Quaternion().fromArray(node(name).rotation || [0, 0, 0, 1]);
    out[name + ".rotation"] = new Quaternion()
      .setFromEuler(new Euler(x, y, z))
      .multiply(q)
      .toArray();
  };
  const move = (name, x, y, z) => {
    const v = node(name).translation || [0, 0, 0];
    out[name + ".translation"] = [v[0] + x, v[1] + y, v[2] + z];
  };
  const side = bump(0.01, 0.54) - bump(0.45, 0.98),
    a = bump(0.04, 0.47),
    b = bump(0.5, 0.93);
  const blink =
    id === "baku"
      ? 0.99 * bump(0.06, 0.73)
      : 0.92 * bump(0.32, 0.39) + 0.85 * bump(0.83, 0.9);
  const eye = ["amabie", "karakasa"].includes(id) ? "Eye" : "Blink";
  for (const suffix of ["", ".001"])
    out[eye + suffix + ".scale"] = [1, 1 - blink, 1];
  switch (id) {
    case "ittan":
      // Look down at the parcel, point, then check the route.
      move(
        "Courier",
        0.055 * side,
        0.052 * s * s + 0.044 * Math.sin(Math.PI * t),
        0,
      );
      turn("Courier", 0.14 * a - 0.18 * b, 0.29 * side, 0.09 * side);
      turn("Flutter", 0.08 * s, 0.22 * s, 0.15 * Math.sin(tau * 2 * t) * w);
      move("Mitten", 0.108 * a, -0.07 * a, 0.074 * a);
      move("Mitten.001", 0.095 * b, 0.21 * b, 0.042 * b);
      break;
    case "karakasa":
      turn("Parasol", 0, 0.55 * side + 0.12 * Math.sin(3 * tau * t) * w, 0);
      move(
        "Mitten.001",
        0.05 * w,
        0.21 * w + 0.052 * Math.sin(tau * 5 * t) * w,
        0,
      );
      turn("Mitten.001", 0, 0, 0.81 * w + 0.41 * Math.sin(5 * tau * t) * w);
      move("Mitten", 0, 0.046 * s * s, 0);
      break;
    case "zashiki":
      // A bouncing sleeve game, left then right.
      turn("Child", 0, 0.17 * side, 0);
      turn("Bob", -0.12 * w + 0.09 * s * s, -0.1 * side, 0.2 * side);
      for (const [i, suffix] of ["", ".001"].entries()) {
        const up = (i ? b : a) * (0.79 + 0.21 * Math.cos(tau * 6 * t));
        turn("Sleeve" + suffix, -0.75 * up, 0, (i ? 1 : -1) * 0.94 * up);
        move("Sleeve" + suffix, 0, 0.061 * up, 0);
      }
      break;
    case "amabie":
      turn("Keeper", 0, 0.16 * side, 0);
      turn("Crown", -0.15 * w, 0.35 * side, 0.085 * s);
      turn("Breeze", 0.04 * s, 0.15 * s, 0.146 * Math.sin(2 * tau * t));
      turn(
        "Flipper.001",
        -1.13 * w,
        0,
        1.08 * w + 0.22 * w * Math.sin(3 * tau * t),
      );
      move("Flipper.001", 0, 0.134 * w, 0.084 * w);
      break;
    case "ningyo":
      turn("Head", -0.094 * w, 0.29 * side, -0.13 * s);
      turn("Swim", 0, 0.16 * s, 0);
      turn("Fluke", 0, 0.64 * s, 0.22 * s * s);
      turn("Sleeve", -0.33 * b, 0, -0.57 * b);
      turn("Sleeve.001", -0.32 * a, 0, 0.48 * a);
      break;
    case "oni":
      turn("Head", -0.1 * w + 0.19 * Math.sin(4 * tau * t) * w, 0.18 * side, 0);
      for (const [i, suffix] of ["", ".001"].entries()) {
        const beat = Math.max(0, (i ? 1 : -1) * Math.sin(tau * 4 * t)) ** 2;
        turn("Sleeve" + suffix, -1.14 * beat, 0, (i ? 1 : -1) * 0.12 * beat);
        move("Sleeve" + suffix, 0, 0.05 * beat, 0);
      }
      break;
    case "nekomata": {
      const bow = bump(0.05, 0.59);
      turn("Head", 0.38 * bow - 0.11 * b, -0.26 * b, 0.085 * b);
      turn("Guide", 0, 0.24 * b, 0);
      turn("Tail", 0, 0.26 * s, 0.29 * s);
      turn("Tail.001", 0, -0.17 * s, 0.21 * Math.sin(tau * 2 * t));
      turn(
        "Sleeve.001",
        -0.95 * b,
        0,
        1.23 * b + 0.23 * b * Math.sin(5 * tau * t),
      );
      break;
    }
    case "baku": {
      const doze = bump(0.01, 0.77),
        wake = bump(0.64, 0.87);
      turn("Head", 0.27 * doze - 0.34 * wake, 0.23 * b, 0.16 * doze);
      turn("Snout", 0.21 * doze, -0.48 * wake + 0.18 * s, 0.15 * s);
      turn("Arm", -0.7 * wake, 0, -1.06 * wake);
      turn("Arm.001", -0.7 * wake, 0, 1.06 * wake);
      break;
    }
  }
  return out;
}
async function run() {
  const [src, dest] = process.argv.slice(2);
  for (const id of guests) {
    const file = id + ".glb";
    await append(
      path.join(src, file),
      path.join(dest, file),
      ["idle", "appear", "talk"],
      [["work", 4]],
      (_, t, g) => work(id, t, g),
      110000,
    );
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
