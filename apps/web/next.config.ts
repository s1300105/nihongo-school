import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  // Without a connection, a tap on a link (or a lesson's save) waits and goes on once it is back, instead of leaving
  // for the browser's own error page; components/offline-bar.tsx says so meanwhile.
  experimental: { useOffline: true },
  // The admin's check of example sentences reads the drafts from their files, outside this app (lib/server/admin-sentences.ts).
  outputFileTracingIncludes: { "/admin/sentences": ["../../content/drafts/**/*.json"] },
  async headers() {
    return [
      {
        // The journey map's model files carry their content's hash in their name (tools/world/build.sh): a
        // browser may keep them for good, and a changed file comes under a new name.
        source: "/world/:region/:file([a-z0-9-]+\\.[0-9a-f]{8}\\.glb)",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      // Files in public/ that keep their names when they are made again (the kappa's clips, the yokai's
      // kappa.riv, stills, scenes, sounds, word pictures, town movies, the map's kappa): not for good, but for an
      // hour; after that the browser shows what it has and checks for a newer one in the background, so a page
      // does not wait on a round trip per file. Without this, Vercel sends max-age=0 and every load asks again.
      ...["/animations/:file*", "/scenes/:file*", "/sounds/:file*", "/words/:file*", "/movies/:file*", "/world/kappa.glb"].map(
        (source) => ({
          source,
          headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=2592000" }],
        }),
      ),
    ];
  },
};

export default config;
