import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scriptArgs, speechArgs } from "./script-args";

describe("the options of the other scripts that write to production", () => {
  const read = (...argv: string[]) => scriptArgs(argv, { switches: ["--apply"], values: ["--rank"], word: (w) => /^n5-\d$/.test(w) });

  it("takes the words it asks for", () => {
    expect(read("n5-1", "--apply", "n5-2", "--rank", "n5").words).toEqual(["n5-1", "n5-2"]);
    expect(read().words).toEqual([]);
  });

  it("stops at a mistyped place, which would otherwise mean all of them", () => {
    for (const argv of [["n5-1x", "--apply"], ["n5_1"], ["--aply"], [""], ["--rank"], ["--rank", "--apply"]]) expect(() => read(...argv), argv.join(" ")).toThrow();
  });

  it("stops each script itself", () => {
    // (no address that answers: were one to go on, it would fail in another way)
    const env = { ...process.env, SUPABASE_URL: "http://127.0.0.1:9", SPEECH_REGION: "none" };
    for (const [script, ...argv] of [
      ["syllabus-content.ts", "--diff", "n5-2-1x"],
      ["audio-checks.ts", "--rank", "n5", "--town", "1", "items.json", "--wirte"],
      ["speech-put.ts", "chosen.jsonl", "--undo", "backup/x", "--dry"],
      ["speech-levels.ts", "lines.tsv", "--cache", "/tmp/none", "--uplaod"],
    ]) {
      const run = spawnSync("pnpm", ["exec", "tsx", `scripts/${script}`, ...argv], { cwd: join(__dirname, "../.."), encoding: "utf8", env });
      expect(run.status, script).not.toBe(0);
      expect(run.stderr, script).toContain("no such option");
    }
    for (const [why, script, ...argv] of [
      ["1 or more", "speech-levels.ts", "lines.tsv", "--cache", "/tmp/none", "--sample", "0"],
      ["no such place: n5-2-99", "syllabus-content.ts", "--json", "n5-2-1", "n5-2-99"],
      ["no such place: n5-2-99", "syllabus-content.ts", "--apply", "2-99"],
    ]) {
      const run = spawnSync("pnpm", ["exec", "tsx", `scripts/${script}`, ...argv], { cwd: join(__dirname, "../.."), encoding: "utf8", env });
      expect(run.status, script).not.toBe(0);
      expect(run.stderr, script).toContain(why);
    }
  }, 60_000);
});

describe("the options of scripts/speech.ts", () => {
  it("reads switches and values", () => {
    const args = speechArgs(["--rank", "n4", "--missing", "--out", "/tmp/speech", "--at-once", "12", "--remake", "入口,出口"]);
    expect(args.has("--missing")).toBe(true);
    expect(args.has("--dry")).toBe(false);
    expect([args.value("--rank"), args.value("--out"), args.value("--at-once"), args.value("--remake"), args.value("--from")]).toEqual(["n4", "/tmp/speech", "12", "入口,出口", undefined]);
    expect(speechArgs([]).value("--out")).toBeUndefined();
  });

  it("stops at anything unclear, as a plain run writes to the live bucket", () => {
    for (const argv of [
      ["--out"], ["--out", ""], ["--out", " "], ["--out", "--dry"], ["--out", "--rank", "n4"], ["--rank"], ["--rank", "n3"], ["--remake"], ["--remake", ","], ["--from"],
      ["--at-once", "many"], ["--at-once", "0"], ["--help"], ["-h"], ["--Dry"], ["dry"], ["--dry", "n4"], ["--out=/tmp/speech"], [""], ["--out", "/a", "--out", "/b"],
    ]) expect(() => speechArgs(argv), argv.join(" ")).toThrow();
  });

  it("marks only what is in the bucket", () => {
    expect(speechArgs(["--mark", "--rank", "n4"]).has("--mark")).toBe(true);
    for (const argv of [["--mark", "--out", "/tmp/speech"], ["--rank", "n4", "--mark", "--from", "/a"], ["--mark", "--remake", "入口"], ["--letters", "--mark"], ["--mark", "--dry"]]) expect(() => speechArgs(argv), argv.join(" ")).toThrow();
  });

  it("stops the script itself before it reads the content or the bucket", () => {
    // (no key and no address that answers: were it to go on, it would fail in another way)
    const run = spawnSync("pnpm", ["exec", "tsx", "scripts/speech.ts", "--out"], { cwd: join(__dirname, "../.."), encoding: "utf8", env: { ...process.env, SUPABASE_URL: "http://127.0.0.1:9", SPEECH_REGION: "none" } });
    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain("--out needs a value");
  }, 60_000);
});
