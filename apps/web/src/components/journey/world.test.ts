import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { layOut } from "./world";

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
