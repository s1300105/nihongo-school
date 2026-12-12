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
  async headers() {
    return [
      {
        // The journey map's model files carry their content's hash in their name (tools/world/build.sh): a
        // browser may keep them for good, and a changed file comes under a new name.
        source: "/world/:region/:file([a-z0-9-]+\\.[0-9a-f]{8}\\.glb)",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default config;
