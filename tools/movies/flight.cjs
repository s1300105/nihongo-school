const { chromium } = require("playwright-core"),
  fs = require("node:fs"),
  path = require("node:path");
const [folder, mode, ...towns] = process.argv.slice(2);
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
    headless: false,
    args: [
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
            if (p === "/app.js")
              return r.fulfill({ contentType: "text/javascript", body: code });
            if (!/^\/world\/n5-[a-z]+\/[a-z0-9.-]+\.(json|glb)$/.test(p))
              return r.abort();
            return r.fulfill({ path: pub + p });
          });
          await page.goto("http://localhost/");
          const info = await page.evaluate((n) => window.setup(n), +t);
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
            ? [0, 42, 83, 84, 112, 167]
            : Array.from({ length: 168 }, (_, i) => i)) {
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
