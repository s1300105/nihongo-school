/**
 * The options of scripts/speech.ts. A run with no option makes recordings and puts them in the live bucket, so anything
 * unclear must stop before that: an unknown option (--help), a value left out (--out with no folder) or a stray word (dry).
 */
const SWITCHES = ["--dry", "--list", "--missing", "--lessons-only", "--letters", "--accents", "--kappa"] as const;
const VALUES = ["--rank", "--out", "--from", "--remake", "--at-once"] as const;
type Switch = (typeof SWITCHES)[number];
type Value = (typeof VALUES)[number];

export function speechArgs(argv: readonly string[]): { has: (name: Switch) => boolean; value: (name: Value) => string | undefined } {
  const on = new Set<string>();
  const values = new Map<string, string>();
  const stop = (why: string): never => {
    throw new Error(`${why} (the options are at the top of scripts/speech.ts)`);
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (on.has(a) || values.has(a)) stop(`${a} is given twice`);
    if ((SWITCHES as readonly string[]).includes(a)) on.add(a);
    else if ((VALUES as readonly string[]).includes(a)) {
      const v = argv[++i];
      if (!v?.trim() || v.startsWith("-")) stop(`${a} needs a value`);
      values.set(a, v);
    } else stop(`no such option: ${JSON.stringify(a)}`);
  }
  const rank = values.get("--rank");
  if (rank !== undefined && !["n5", "n4"].includes(rank)) stop(`--rank n5 or n4, not ${rank}`);
  const atOnce = values.get("--at-once");
  if (atOnce !== undefined && !/^[1-9]\d*$/.test(atOnce)) stop(`--at-once is a number, not ${atOnce}`);
  if (values.has("--remake") && !values.get("--remake")!.split(",").some((t) => t.trim())) stop("--remake needs a text");
  return { has: (name) => on.has(name), value: (name) => values.get(name) };
}
