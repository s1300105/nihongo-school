import "server-only";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import kuromoji, { type IpadicFeatures, type Tokenizer } from "kuromoji";
import type { Token } from "@/lib/levels/analyze";

let building: Promise<Tokenizer<IpadicFeatures>> | null = null;

function dictPath(): string {
  const candidates = [
    path.join(process.cwd(), "node_modules", "kuromoji", "dict"),
    path.join(process.cwd(), "apps", "web", "node_modules", "kuromoji", "dict"),
  ];
  try {
    candidates.unshift(path.join(path.dirname(createRequire(import.meta.url).resolve("kuromoji/package.json")), "dict"));
  } catch {
    // fall back to the paths above
  }
  const found = candidates.find((p) => existsSync(path.join(p, "base.dat.gz")));
  if (!found) throw new Error("kuromoji dictionary not found");
  return found;
}

function tokenizer(): Promise<Tokenizer<IpadicFeatures>> {
  building ??= new Promise((resolve, reject) => {
    kuromoji.builder({ dicPath: dictPath() }).build((err, t) => (err ? reject(err) : resolve(t)));
  });
  building.catch(() => {
    building = null;
  });
  return building;
}

/** Splits Japanese text into words (IPADIC). */
export async function tokenize(text: string): Promise<Token[]> {
  const t = await tokenizer();
  return t.tokenize(text).map((x) => ({
    surface: x.surface_form,
    base: x.basic_form,
    reading: x.reading ?? "",
    pos: x.pos,
    pos1: x.pos_detail_1,
    cform: x.conjugated_form,
  }));
}
