import type { NextConfig } from "next";

const config: NextConfig = {
  // Prompts live at the repository root (shared with the worker); include them in the server bundle.
  outputFileTracingRoot: new URL("../..", import.meta.url).pathname,
  outputFileTracingIncludes: {
    "/api/practice/**": ["../../prompts/practice.chat/**"],
    // The level research tool: kuromoji's dictionary, and the grammar prompt and schema.
    "/api/levels/**": [
      "./node_modules/kuromoji/dict/**",
      "../../prompts/set.grammar_tags/**",
      "../../schemas/grammar_tags.schema.json",
    ],
    // Lessons split sentences into word tiles, and the studio analyses texts, with kuromoji's dictionary.
    "/lesson/**": ["./node_modules/kuromoji/dict/**"],
    "/studio/**": ["./node_modules/kuromoji/dict/**"],
    // The admin page's "import level data" action reads the bundled CSVs.
    "/admin": ["../../data/levels/*.csv"],
  },
  serverExternalPackages: ["kuromoji"],
  transpilePackages: ["@nihongo/schemas"],
  poweredByHeader: false,
};

export default config;
