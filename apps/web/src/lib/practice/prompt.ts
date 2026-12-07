import "server-only";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

export type ChatPrompt = { version: string; system: string; effort: "low" | "medium" | "high"; maxTokens: number };

let cached: ChatPrompt | null = null;

function promptsDir(): string {
  // Repository root /prompts, whether running from apps/web or the repository root.
  const cwd = process.cwd();
  return cwd.endsWith(path.join("apps", "web")) ? path.join(cwd, "..", "..", "prompts") : path.join(cwd, "prompts");
}

export async function loadChatPrompt(): Promise<ChatPrompt> {
  if (cached) return cached;
  const dir = path.join(promptsDir(), "practice.chat");
  const forced = process.env.PROMPT_VERSION_PRACTICE_CHAT;
  const versions = (await readdir(dir))
    .map((f) => /^v(\d+)\.md$/.exec(f)?.[1])
    .filter((v): v is string => !!v)
    .map(Number)
    .sort((a, b) => a - b);
  const v = forced ? Number(forced) : versions[versions.length - 1];
  const text = await readFile(path.join(dir, `v${v}.md`), "utf8");
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  if (!m) throw new Error("practice.chat prompt has no front matter");
  const meta = Object.fromEntries(
    m[1].split("\n").map((l) => l.split(":").map((x) => x.trim()) as [string, string]),
  );
  cached = {
    version: `practice.chat/v${v}`,
    system: m[2].trim(),
    effort: (meta.effort as ChatPrompt["effort"]) ?? "low",
    maxTokens: Number(meta.max_tokens ?? 1024),
  };
  return cached;
}
