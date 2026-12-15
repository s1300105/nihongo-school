import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        // The journey map's model files carry their content's hash in their name (tools/world/build.sh): a
        // browser may keep them for good, and a changed file comes under a new name.
        source: "/world/:region/:file([a-z0-9-]+\\.[0-9a-f]{8}\\.glb)",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        // The kappa's clips keep their names when they are made again, so not for good: an hour, then the browser
        // shows what it has and checks for a newer one in the background (no round trip before the kappa moves).
        source: "/animations/mascot/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=2592000" }],
      },
    ];
  },
};

export default config;
