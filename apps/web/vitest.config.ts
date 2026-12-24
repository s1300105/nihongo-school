import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
  test: { include: ["src/**/*.test.{ts,tsx}"], environment: "node", testTimeout: 20_000 }, // (tests that build many lessons take 2–3 s alone, and over 5 s on a busy machine)
});
