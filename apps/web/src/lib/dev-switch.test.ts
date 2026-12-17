import { describe, expect, it } from "vitest";
import { seatOf } from "./dev-switch";

describe("seatOf", () => {
  it("maps pages to the seat that uses them", () => {
    expect(seatOf("/home")).toBe("student");
    expect(seatOf("/place/p1?lesson=2")).toBe("student");
    expect(seatOf("/admin")).toBe("admin");
    expect(seatOf("/admin/content/issues")).toBe("admin");
    expect(seatOf("/administrator")).toBe("student");
  });
});
