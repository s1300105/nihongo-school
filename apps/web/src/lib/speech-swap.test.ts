import { describe, expect, it } from "vitest";

import { speechSwap, type SwapLine } from "./speech-swap";

/** A stand-in for the storage: the same answers, kept in memory. `refuse` may answer a request instead. */
function bucket(files: Record<string, string>) {
  const stored = new Map(Object.entries(files));
  const b = {
    stored,
    writes: [] as string[],
    refuse: (_method: string, _path: string): Response | undefined => undefined,
    fetch: (async (url: string, init: RequestInit = {}) => {
      const method = init.method ?? "GET";
      const path = url.replace(/^.*?\/object\/(authenticated\/speech\/|speech\/|list\/speech)/, "");
      const no = b.refuse(url.includes("/list/") ? "LIST" : method, path);
      if (no) return no;
      const gone = () => Response.json({ statusCode: "404", error: "not_found", message: "Object not found" }, { status: 400 });
      if (url.includes("/list/")) {
        const { prefix, search } = JSON.parse(init.body as string);
        return Response.json([...stored.keys()].filter((k) => k.startsWith(`${prefix}/${search}`)).map((k) => ({ name: k.slice(prefix.length + 1) })));
      }
      if (method === "GET") return stored.has(path) ? new Response(stored.get(path)) : gone();
      if (method === "DELETE") return stored.delete(path) ? new Response("{}") : gone();
      if (stored.has(path) && !(init.headers as Record<string, string>)["x-upsert"]) return Response.json({ statusCode: "409", error: "Duplicate" }, { status: 400 });
      b.writes.push(path);
      stored.set(path, Buffer.from(init.body as Uint8Array).toString());
      return new Response("{}");
    }) as unknown as typeof fetch,
  };
  return b;
}

const line = (path: string, text: string, ssml = "new"): SwapLine => ({ path, voice: "nanami", text, ssml });
const A = line("nanami/a.mp3", "町です。");
const N = line("nanami/n.mp3", "新しい。");
const swapOf = (b: ReturnType<typeof bucket>, backup = "backup/d") => speechSwap({ storage: "http://storage", auth: {}, backup, fetch: b.fetch, wait: 0 });
const say = (s: string) => () => Buffer.from(s);

describe("speechSwap", () => {
  it("goes back to the first recording and accent after two runs", async () => {
    const b = bucket({ [A.path]: "original" });
    const first = { "nanami|町です。": "old", "keita|町です。": "his" };
    const one = await swapOf(b).replace([A], first, say("take 1"));
    const two = await swapOf(b).replace([{ ...A, ssml: "newer" }], one, say("take 2"));
    expect(b.stored.get(A.path)).toBe("take 2");
    expect(two).toEqual({ "nanami|町です。": "newer", "keita|町です。": "his" });
    expect(await swapOf(b).undo([A], two)).toEqual(first);
    expect(b.stored.get(A.path)).toBe("original");
  });

  it("takes a line that had no recording and no accent away again, also after two runs", async () => {
    const b = bucket({ [A.path]: "original" });
    const one = await swapOf(b).replace([A, N], {}, say("take 1"));
    const two = await swapOf(b).replace([A, N], one, say("take 2"));
    expect(await swapOf(b).undo([A, N], two)).toEqual({});
    expect(b.stored.get(A.path)).toBe("original");
    expect(b.stored.has(N.path)).toBe(false);
    expect(await swapOf(b).undo([A, N], {})).toEqual({}); // (and once more)
  });

  it.each([
    ["a bare 400", () => new Response(null, { status: 400 })],
    ["a refusal", () => Response.json({ error: "Unauthorized" }, { status: 403 })],
    ["a busy service", () => new Response("busy", { status: 503 })],
  ])("replaces nothing when the original answers with %s", async (_, answer) => {
    const b = bucket({ [A.path]: "original", "nanami/b.mp3": "other" });
    b.refuse = (m, p) => (m === "GET" && p === A.path ? answer() : undefined);
    await expect(swapOf(b).replace([line("nanami/b.mp3", "ほか。"), A], {}, say("take"))).rejects.toThrow("cannot tell");
    expect(b.stored.get(A.path)).toBe("original");
    expect(b.stored.get("nanami/b.mp3")).toBe("other");
  });

  it("does not believe a not-found that the list disagrees with", async () => {
    const b = bucket({ [A.path]: "original" });
    b.refuse = (m, p) => (m === "GET" && p === A.path ? Response.json({ error: "not_found" }, { status: 400 }) : undefined);
    await expect(swapOf(b).replace([A], {}, say("take"))).rejects.toThrow("cannot tell");
    expect(b.stored.get(A.path)).toBe("original");
  });

  it.each([".mp3", ".json"])("replaces nothing when the backup's %s is refused", async (end) => {
    const b = bucket({ [A.path]: "original" });
    b.refuse = (m, p) => (m === "POST" && p.startsWith("backup/") && p.endsWith(end) ? new Response("no", { status: 403 }) : undefined);
    await expect(swapOf(b).replace([A], {}, say("take"))).rejects.toThrow("403");
    expect(b.stored.get(A.path)).toBe("original");
  });

  it("goes on after a run that stopped between the copy and its note, but not over another's copy", async () => {
    const b = bucket({ [A.path]: "original", "backup/d/nanami/a.mp3": "original", "backup/e/nanami/a.mp3": "older", "backup/e/nanami/n.mp3": "older" });
    await expect(swapOf(b, "backup/e").replace([A], {}, say("take"))).rejects.toThrow("another backup folder");
    await expect(swapOf(b, "backup/e").replace([N], {}, say("take"))).rejects.toThrow("another backup folder");
    expect(b.writes).toEqual([]);
    await swapOf(b).replace([A], {}, say("take"));
    await swapOf(b).undo([A], {});
    expect(b.stored.get(A.path)).toBe("original");
  });

  it("changes nothing when an undo lacks a note or a copy", async () => {
    const b = bucket({ [A.path]: "original", [N.path]: "n" });
    await swapOf(b).replace([A], {}, say("take"));
    await expect(swapOf(b).undo([A, N], {})).rejects.toThrow("no note");
    b.stored.delete("backup/d/nanami/a.mp3");
    await expect(swapOf(b).undo([A], {})).rejects.toThrow("copy is gone");
    expect(b.stored.get(A.path)).toBe("take");
  });

  it.each([
    ["is empty", "{}"],
    ["is not JSON", "{"],
    ["is null", "null"],
    ["leaves the accent out", '{"had":true}'],
    ["leaves the recording out", '{"accent":null}'],
    ["says neither yes nor no", '{"had":"true","accent":null}'],
  ])("changes nothing, either way, when a line's note %s", async (_, note) => {
    const b = bucket({ [A.path]: "original", [N.path]: "n" });
    await swapOf(b).replace([A, N], { "nanami|町です。": "old" }, say("take"));
    b.stored.set("backup/d/nanami/a.mp3.json", note);
    b.writes.length = 0;
    await expect(swapOf(b).replace([N, A], {}, say("take 2"))).rejects.toThrow("does not say");
    await expect(swapOf(b).undo([N, A], {})).rejects.toThrow("does not say");
    expect(b.writes).toEqual([]);
    expect([b.stored.get(A.path), b.stored.get(N.path)]).toEqual(["take", "take"]);
  });

  it("replaces nothing in a second run when the copy is gone", async () => {
    const b = bucket({ [A.path]: "original", [N.path]: "n" });
    await swapOf(b).replace([A, N], {}, say("take"));
    b.stored.delete("backup/d/nanami/a.mp3");
    await expect(swapOf(b).replace([N, A], {}, say("take 2"))).rejects.toThrow("copy is gone");
    expect([b.stored.get(A.path), b.stored.get(N.path)]).toEqual(["take", "take"]);
  });

  it.each([403, 503])("does not believe a not-found that comes as a %i", async (status) => {
    const b = bucket({ [A.path]: "original" });
    b.refuse = (m, p) => (m === "GET" && p === N.path ? Response.json({ error: "not_found" }, { status }) : undefined);
    await expect(swapOf(b).replace([A, N], {}, say("take"))).rejects.toThrow("cannot tell");
    expect(b.stored.get(A.path)).toBe("original");
  });

  it("keeps a letter only as a file", async () => {
    const b = bucket({ "nanami/l.mp3": "original" });
    expect(await swapOf(b).replace([line("nanami/l.mp3", "あ")], {}, say("take"))).toEqual({});
  });
});
