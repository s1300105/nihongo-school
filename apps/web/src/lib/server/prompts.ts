import "server-only";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

export type Prompt = {
  version: string;
  system: string;
  effort: "low" | "medium" | "high";
  maxTokens: number;
  schema: string | null;
};

const cache = new Map<string, Prompt>();

/** Repository root (prompts/ and schemas/ live there), whether running from apps/web or the root. */
export function repoRoot(): string {
  const cwd = process.cwd();
  return cwd.endsWith(path.join("apps", "web")) ? path.join(cwd, "..", "..") : cwd;
}

/** Latest prompts/{job}/v{N}.md (or the version forced by PROMPT_VERSION_<JOB>). */
export async function loadPrompt(job: string): Promise<Prompt> {
  const hit = cache.get(job);
  if (hit) return hit;
  const dir = path.join(repoRoot(), "prompts", job);
  const forced = process.env[`PROMPT_VERSION_${job.replace(/\./g, "_").toUpperCase()}`];
  const versions = (await readdir(dir))
    .map((f) => /^v(\d+)\.md$/.exec(f)?.[1])
    .filter((v): v is string => !!v)
    .map(Number)
    .sort((a, b) => a - b);
  const v = forced ? Number(forced) : versions[versions.length - 1];
  const text = await readFile(path.join(dir, `v${v}.md`), "utf8");
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  if (!m) throw new Error(`${job} prompt has no front matter`);
  const meta = Object.fromEntries(m[1].split("\n").map((l) => l.split(":").map((x) => x.trim()) as [string, string]));
  const prompt: Prompt = {
    version: `${job}/v${v}`,
    system: m[2].trim(),
    effort: (meta.effort as Prompt["effort"]) ?? "low",
    maxTokens: Number(meta.max_tokens ?? 1024),
    schema: meta.schema ?? null,
  };
  cache.set(job, prompt);
  return prompt;
}

/** schemas/{name}.schema.json as sent to the API (without $schema and title). */
export async function loadSchema(name: string): Promise<Record<string, unknown>> {
  const raw = JSON.parse(await readFile(path.join(repoRoot(), "schemas", `${name}.schema.json`), "utf8"));
  delete raw.$schema;
  delete raw.title;
  return raw;
}
