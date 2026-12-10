import { describe, expect, it } from "vitest";
import { seatOf } from "./dev-switch";

describe("seatOf", () => {
  it("maps pages to the seat that uses them", () => {
    expect(seatOf("/home")).toBe("student");
    expect(seatOf("/lessons/S001")).toBe("student");
    expect(seatOf("/studio/curriculum")).toBe("admin");
    expect(seatOf("/admin")).toBe("admin");
    expect(seatOf("/studios")).toBe("student");
  });
});
