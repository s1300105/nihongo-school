import type { NextConfig } from "next";

const config: NextConfig = {
  // Prompts live at the repository root (shared with the worker); include them in the server bundle.
  outputFileTracingRoot: new URL("../..", import.meta.url).pathname,
  outputFileTracingIncludes: { "/api/practice/**": ["../../prompts/practice.chat/**"] },
  transpilePackages: ["@nihongo/schemas"],
  poweredByHeader: false,
};

export default config;
