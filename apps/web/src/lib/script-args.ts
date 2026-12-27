/**
 * The options of the scripts that write to production (recordings, places). Anything unclear must stop them before they
 * start: an unknown option (--help), a value left out (--out with no folder), a word that is not asked for (dry). Left
 * alone, scripts/speech.ts would make recordings and put them in the live bucket.
 */
export type ScriptArgs<S extends string, V extends string> = { has: (name: S) => boolean; value: (name: V) => string | undefined; words: string[] };

/** `word`: whether a word that belongs to no option (a file, a place) is wanted; none is without it. */
export function scriptArgs<S extends string, V extends string>(argv: readonly string[], o: { switches: readonly S[]; values: readonly V[]; word?: (w: string) => boolean }): ScriptArgs<S, V> {
  const on = new Set<string>();
  const values = new Map<string, string>();
  const words: string[] = [];
  const stop = (why: string): never => {
    throw new Error(`${why} (the options are at the top of the script)`);
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (on.has(a) || values.has(a)) stop(`${a} is given twice`);
    if ((o.switches as readonly string[]).includes(a)) on.add(a);
    else if ((o.values as readonly string[]).includes(a)) {
      const v = argv[++i];
      if (!v?.trim() || v.startsWith("-")) stop(`${a} needs a value`);
      values.set(a, v);
    } else if (a.trim() && !a.startsWith("-") && o.word?.(a)) words.push(a);
    else stop(`no such option: ${JSON.stringify(a)}`);
  }
  return { has: (name) => on.has(name), value: (name) => values.get(name), words };
}

const RANKS = ["n5", "n4"];
export function speechArgs(argv: readonly string[]) {
  const args = scriptArgs(argv, {
    switches: ["--dry", "--list", "--missing", "--lessons-only", "--letters", "--accents", "--kappa", "--mark"],
    values: ["--rank", "--out", "--from", "--remake", "--at-once"],
  });
  const rank = args.value("--rank");
  if (rank !== undefined && !RANKS.includes(rank)) throw new Error(`--rank n5 or n4, not ${rank}`);
  const atOnce = args.value("--at-once");
  if (atOnce !== undefined && !/^[1-9]\d*$/.test(atOnce)) throw new Error(`--at-once is a number, not ${atOnce}`);
  if (args.value("--remake")?.split(",").every((t) => !t.trim())) throw new Error("--remake needs a text");
  return args;
}
