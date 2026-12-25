/**
 * Replacing recordings in the "speech" bucket so that it can always be undone (scripts/speech-put.ts). Before anything
 * is replaced, every line gets, under <backup>/ in the bucket:
 *
 *   <path>       a copy of the recording there was, if there was one
 *   <path>.json  { had, accent }: whether there was a recording, and what scripts/speech-accents.json said for the line
 *
 * Both are written once and never over: run again with the same <backup>, the first ones stay, so an undo always goes
 * back to how it was before the first run. Whatever cannot be made sure of stops the run before anything is replaced.
 */
export type SwapLine = { path: string; voice: string; text: string; ssml: string };
export type Accents = Record<string, string>;
type Before = { had: boolean; accent: string | null };

const key = (l: SwapLine) => `${l.voice}|${l.text}`;
/** A kana letter on its own: only kept as a file, as its voice never says it twice the same way. */
const LETTER = /^[ぁ-ゖァ-ヺ]$/;

export function speechSwap(o: { storage: string; auth: Record<string, string>; backup: string; fetch?: typeof fetch; wait?: number; onStep?: (what: string, done: number, all: number) => void }) {
  const get = o.fetch ?? fetch;
  const keptAt = (l: SwapLine) => `${o.backup}/${l.path}`;
  const noteAt = (l: SwapLine) => `${o.backup}/${l.path}.json`;

  /** The answer, asked again while the service is busy or cannot be reached. */
  async function call(url: string, init: RequestInit): Promise<Response> {
    for (let n = 1; ; n++) {
      const r = await get(url, init).catch((e: Error) => new Response(e.message, { status: 599 }));
      if (n === 5 || (r.status < 500 && r.status !== 429)) return r;
      await new Promise((done) => setTimeout(done, (o.wait ?? 2000) * n));
    }
  }

  /** What is stored there, or null if there is surely nothing: the storage says so by name (a bare 400 or 404 may be
   * anything), and its list agrees. Anything else throws. */
  async function read(path: string): Promise<Buffer | null> {
    const r = await call(`${o.storage}/object/authenticated/speech/${path}`, { headers: o.auth, cache: "no-store" });
    if (r.ok) return Buffer.from(await r.arrayBuffer());
    const said = await r.text();
    let error: unknown;
    try {
      error = JSON.parse(said).error;
    } catch {}
    if ((r.status !== 400 && r.status !== 404) || error !== "not_found") throw new Error(`${path}: cannot tell whether it is there: ${r.status} ${said}`);
    const cut = path.lastIndexOf("/");
    const name = path.slice(cut + 1);
    const list = await call(`${o.storage}/object/list/speech`, {
      method: "POST",
      headers: { ...o.auth, "Content-Type": "application/json" },
      body: JSON.stringify({ prefix: path.slice(0, cut), search: name, limit: 100 }),
    });
    const names: unknown = list.ok ? await list.json() : null;
    if (!Array.isArray(names) || names.some((f: { name: string }) => f.name === name)) throw new Error(`${path}: cannot tell whether it is there: not found, but the list says ${list.status}`);
    return null;
  }

  const send = (path: string, body: Buffer, type: string, over: boolean) =>
    call(`${o.storage}/object/speech/${path}`, {
      method: "POST",
      headers: { ...o.auth, "Content-Type": type, ...(over ? { "Cache-Control": "max-age=86400", "x-upsert": "true" } : {}) },
      body: new Uint8Array(body),
    });

  async function put(path: string, mp3: Buffer) {
    const r = await send(path, mp3, "audio/mpeg", true);
    if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`);
  }

  /** Stores it where there is nothing yet. The same thing being there already is fine; another is not. */
  async function putOnce(path: string, body: Buffer, type: string) {
    const r = await send(path, body, type, false);
    if (r.ok) return;
    const said = `${path}: ${r.status} ${await r.text()}`;
    const there = await read(path);
    if (!there) throw new Error(said);
    if (!there.equals(body)) throw new Error(`${path}: something else is kept there already, use another backup folder`);
  }

  async function each<T>(what: string, lines: SwapLine[], one: (l: SwapLine, i: number) => Promise<T>): Promise<T[]> {
    const out: T[] = new Array(lines.length);
    let next = 0;
    let done = 0;
    let failed = false;
    const worker = async () => {
      while (next < lines.length && !failed) {
        const i = next++;
        try {
          out[i] = await one(lines[i]!, i);
        } catch (e) {
          failed = true;
          throw e;
        }
        o.onStep?.(what, ++done, lines.length);
      }
    };
    // (all of them settle first, so nothing is still being written when this throws)
    const ends = await Promise.allSettled(Array.from({ length: 8 }, worker));
    const bad = ends.find((e) => e.status === "rejected");
    if (bad) throw bad.reason;
    return out;
  }

  /** How the line was, as an earlier run kept it, with its recording if it had one; null if none did. A note that does
   * not say it in full, or whose recording is gone, throws. */
  async function kept(l: SwapLine): Promise<{ mp3: Buffer | null; accent: string | null } | null> {
    const note = await read(noteAt(l));
    if (!note) return null;
    let before: Partial<Before> | null = null;
    try {
      before = JSON.parse(note.toString("utf8"));
    } catch {}
    const had = before?.had;
    const accent = before?.accent;
    if (typeof had !== "boolean" || (accent !== null && typeof accent !== "string")) throw new Error(`${noteAt(l)}: the note does not say how it was`);
    const mp3 = had ? await read(keptAt(l)) : null;
    if (had && !mp3?.length) throw new Error(`${keptAt(l)}: the copy is gone`);
    return { mp3, accent };
  }

  async function keep(l: SwapLine, accents: Accents) {
    if (await kept(l)) return; // (by an earlier run: that is the original)
    const now = await read(l.path);
    if (now) await putOnce(keptAt(l), now, "audio/mpeg");
    else if (await read(keptAt(l))) throw new Error(`${keptAt(l)}: a copy without its note, use another backup folder`);
    const before: Before = { had: now !== null, accent: accents[key(l)] ?? null };
    await putOnce(noteAt(l), Buffer.from(JSON.stringify(before)), "application/json");
  }

  return {
    /** Keeps how every line is now, then replaces them. Returns the new accents. */
    async replace(lines: SwapLine[], accents: Accents, take: (i: number) => Buffer): Promise<Accents> {
      await each("kept", lines, (l) => keep(l, accents));
      await each("replaced", lines, async (l, i) => put(l.path, take(i)));
      const all = { ...accents };
      for (const l of lines) if (!LETTER.test(l.text)) all[key(l)] = l.ssml;
      return all;
    },

    /** Puts every line back to how it was before the first run. Returns the accents there were. */
    async undo(lines: SwapLine[], accents: Accents): Promise<Accents> {
      // (everything is read before anything is changed)
      const before = await each("read", lines, async (l) => {
        const was = await kept(l);
        if (!was) throw new Error(`${noteAt(l)}: no note of how it was`);
        return was;
      });
      await each("put back", lines, async (l, i) => {
        const { mp3 } = before[i]!;
        if (mp3) return put(l.path, mp3);
        const r = await call(`${o.storage}/object/speech/${l.path}`, { method: "DELETE", headers: o.auth });
        if (!r.ok && (await read(l.path))) throw new Error(`${l.path}: cannot be taken away: ${r.status}`);
      });
      const all = { ...accents };
      lines.forEach((l, i) => {
        const { accent } = before[i]!;
        if (accent === null) delete all[key(l)];
        else all[key(l)] = accent;
      });
      return all;
    },
  };
}
