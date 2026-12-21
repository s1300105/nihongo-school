const { chromium } = require("playwright-core"),
  fs = require("node:fs"),
  path = require("node:path");
const [folder, mode, ...towns] = process.argv.slice(2);
const summer = towns[0] === "--n4";
if (summer) towns.shift();
if (
  !["proof", "full"].includes(mode) ||
  !towns.length ||
  towns.some((t) => !(summer ? /^[2-8]$/ : /^[3-8]$/).test(t))
)
  throw Error("Usage: flight.cjs folder proof|full [--n4] town...");
const actor = process.env.KAPPA_GLB;
if (!actor || !fs.existsSync(actor))
  throw Error("Set KAPPA_GLB to the video rig");
const root = path.resolve(__dirname, "../.."),
  pub = path.join(root, "apps/web/public");
(async () => {
  const code = (
    await require("esbuild").build({
      entryPoints: [path.join(__dirname, "flight.js")],
      bundle: true,
      write: false,
      nodePaths: require.resolve.paths("three"),
    })
  ).outputFiles[0].text;
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: [
      "--enable-gpu",
      ...(process.env.MOVIE_VULKAN === "1"
        ? ["--use-angle=vulkan", "--enable-features=Vulkan"]
        : ["--use-angle=gl"]),
      "--ozone-platform=x11",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
    ],
  });
  try {
    for (const t of towns)
      for (const tall of [false, true]) {
        const page = await browser.newPage();
        try {
          page.on("pageerror", (e) => console.error(e.message));
          page.on("console", (m) => {
            if (m.type() === "info" && m.text().includes("head turn"))
              console.log(m.text());
            if (m.type() === "error") console.error(m.text().slice(0, 220));
          });
          await page.route("**/*", (r) => {
            const { origin, pathname: p } = new URL(r.request().url());
            if (origin !== "http://localhost") return r.abort();
            if (p === "/")
              return r.fulfill({
                contentType: "text/html",
                body: '<script src="/app.js"></script>',
              });
            if (p === "/actor.glb") return r.fulfill({ path: actor });
            if (p === "/app.js")
              return r.fulfill({ contentType: "text/javascript", body: code });
            if (!/^\/world\/n[45]-[a-z]+\/[a-z0-9.-]+\.(json|glb)$/.test(p))
              return r.abort();
            return r.fulfill({ path: pub + p });
          });
          await page.goto("http://localhost/");
          const info = await page.evaluate(
            ([n, summer]) => window.setup(n, summer),
            [+t, summer],
          );
          const dir = path.join(
            folder,
            "town-" + t + (tall ? "-portrait" : ""),
          );
          fs.mkdirSync(dir, { recursive: true });
          console.log(dir, info, new Date().toISOString());
          const proof = mode === "proof",
            size = proof ? [640, 360] : [1920, 1080];
          await page.evaluate(
            (s) => window.resizeMovie(...s),
            tall ? size.reverse() : size,
          );
          for (const f of proof
            ? [
                24, 45, 74, 90, 112, 134, 160, 165, 179, 201, 211, 225, 245,
                262, 281,
              ]
            : Array.from({ length: 301 }, (_, i) => i)) {
            const data = await page.evaluate((f) => window.frame(f), f);
            fs.writeFileSync(
              path.join(dir, String(f).padStart(3, "0") + ".jpg"),
              Buffer.from(data, "base64"),
            );
          }
        } finally {
          await page.close();
        }
      }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
