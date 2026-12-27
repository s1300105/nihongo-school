import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { layOut, widened } from "./world";

describe("layOut", () => {
  it("takes woven attributes apart without changing a number, once", () => {
    // (as the compressed files come: a position of three shorts and one of padding, then a texture coordinate)
    const woven = new THREE.InterleavedBuffer(new Int16Array([1, 2, 3, 0, 32767, -5, 4, 5, 6, 0, 7, 8, -7, 8, 9, 0, 1, 2]), 6);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.InterleavedBufferAttribute(woven, 3, 0, true));
    g.setAttribute("uv", new THREE.InterleavedBufferAttribute(woven, 2, 4, true));
    const was = { position: g.getAttribute("position"), uv: g.getAttribute("uv") };
    layOut(g);
    for (const n of ["position", "uv"] as const) {
      const a = g.getAttribute(n);
      expect(a).toBeInstanceOf(THREE.BufferAttribute);
      expect([a.count, a.itemSize, a.normalized, a.array.constructor]).toEqual([3, was[n].itemSize, true, Int16Array]);
      for (let i = 0; i < 3; i++) for (let c = 0; c < a.itemSize; c++) expect(a.getComponent(i, c)).toBe(was[n].getComponent(i, c));
    }
    const plain = g.getAttribute("position");
    expect(layOut(g).getAttribute("position")).toBe(plain);
  });
});

describe("the ground between two tiles", () => {
  it("overlaps by a few centimetres, and keeps its height", () => {
    const left = new THREE.Vector3(16, 3, -20).applyMatrix4(widened([-32, -62, 16, -14]));
    const right = new THREE.Vector3(16, 3, -20).applyMatrix4(widened([16, -62, 80, -14]));
    expect(left.x - right.x).toBeCloseTo(0.04, 5);
    expect([left.y, right.y]).toEqual([3, 3]);
    // the middle of a tile stays where it is
    expect(new THREE.Vector3(-8, 0, -38).applyMatrix4(widened([-32, -62, 16, -14])).distanceTo(new THREE.Vector3(-8, 0, -38))).toBeCloseTo(0, 9);
  });
});
