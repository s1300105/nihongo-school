import { describe, expect, it } from "vitest";
import { seatOf } from "./dev-switch";

describe("seatOf", () => {
  it("maps pages to the seat that uses them", () => {
    expect(seatOf("/home")).toBe("student");
    expect(seatOf("/live/123")).toBe("student");
    expect(seatOf("/teach/lessons/1")).toBe("teacher");
    expect(seatOf("/studio/curriculum")).toBe("admin");
    expect(seatOf("/admin")).toBe("admin");
    expect(seatOf("/teacher-notes")).toBe("student");
  });
});
