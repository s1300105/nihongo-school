import { describe, expect, it } from "vitest";
import { buildPath, type PathSet } from "./path";
import { currentTown, N5_TOWNS, townStops } from "./journey";

const unit = (n: number) => ({ id: `U${n}`, position: n, title: `Unit ${n}`, goal: "", focus: [], lessons: 2 });
const set = (u: number, l: number): PathSet => ({ id: `S${u}${l}`, code: `s${u}${l}`, title: `Set ${u}.${l}`, material_type: "dialogue", unit_id: `U${u}`, unit_lesson: l });

describe("townStops", () => {
  const units = Array.from({ length: 9 }, (_, i) => unit(i + 1));
  const sets = [1, 2, 3, 8].flatMap((u) => [set(u, 1), set(u, 2)]);
  const done = { parts: new Map([["S11", new Set([1, 2, 3])], ["S12", new Set([1, 2, 3])]]), talks: new Set<string>() };

  it("puts the rank's units in the towns' places in order", () => {
    const path = buildPath({ units, sets, progress: done });
    const first = townStops(path, N5_TOWNS[0]);
    expect(first.map((x) => x.state)).toEqual(["done", "current", "locked", "soon", "soon", "soon", "soon"]);
    expect(first[1].unit?.lessons[0].href).toBe("/lesson/s21?part=1");
    const second = townStops(path, N5_TOWNS[1]);
    expect(second.map((x) => x.unit?.id ?? "-")).toEqual(["U8", "U9", "-", "-", "-", "-", "-"]);
    expect(currentTown(path).number).toBe(1);
  });

  it("with everything open (the trial), places whose lessons are made can be played", () => {
    const path = buildPath({ units, sets, progress: done, openAll: true });
    expect(townStops(path, N5_TOWNS[0]).map((x) => x.state)).toEqual(["done", "current", "open", "soon", "soon", "soon", "soon"]);
    expect(townStops(path, N5_TOWNS[1])[0].state).toBe("open");
  });
});
