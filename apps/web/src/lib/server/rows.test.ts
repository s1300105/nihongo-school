import { describe, expect, it, vi } from "vitest";
import { allRows, MAX_ROWS, must } from "./rows";

vi.mock("server-only", () => ({}));

describe("what a page cannot do without", () => {
  it("is an error when it cannot be read, not an empty answer", async () => {
    await expect(must(Promise.resolve({ data: null, error: { code: "57014", message: "canceling statement" } }))).rejects.toThrow("canceling statement");
    await expect(allRows(async (from) => (from ? { data: null, error: { message: "down" } } : { data: Array(MAX_ROWS).fill(1) }))).rejects.toThrow("down");
  });

  it("may be missing", async () => {
    expect((await must(Promise.resolve({ data: null, error: { code: "PGRST116" } }))).data).toBeNull();
  });

  it("is read to its last row", async () => {
    const { data } = await allRows(async (from, to) => ({ data: Array.from({ length: 1200 }, (_, i) => i).slice(from, to + 1), error: null }));
    expect(data).toHaveLength(1200);
  });
});
