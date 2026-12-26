// Measure a cold map mount. Only the map's requests run under the bandwidth cap.
const fs = require("node:fs"),
  path = require("node:path"),
  http = require("node:http");
const { chromium } = require("playwright-core");
const base = path.resolve("apps/web/src"),
  pub = path.resolve("apps/web/public");
const out = process.argv[2],
  runs = Number(process.argv[3] || 1);
const grades = {
  n5: "pond market shrine tea festival ferry onsen pass",
  n4: "harbor beach mansion cape island matsuri post dream",
};
function patch(s, a, b) {
  if (s.split(a).length !== 2) throw Error("Check hook: " + a);
  return s.replace(a, b);
}
function scene(s) {
  s = patch(
    s,
    "drew = true;",
    "drew = true; window.m.drawStart ??= performance.now();",
  );
  s = patch(
    s,
    "frame(now);",
    "frame(now); if(drew && !window.m.first)window.m.first=performance.now();",
  );
  return patch(
    s,
    "open = true;",
    `open = true; Object.assign(window.m,{open:performance.now(),quality:finish.quality,tiles:world.stats().tiles});`,
  );
}
function world(s) {
  s = patch(
    s,
    "const left = plan()",
    "const t0=performance.now();const left = plan()",
  );
  return patch(
    s,
    "while (!left.next().done);",
    "while (!left.next().done);window.m.batch+=performance.now()-t0;",
  );
}
const jsx = `import {createRoot} from "react-dom/client";
import {JourneyMap} from "./components/journey/map";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
const parse=GLTFLoader.prototype.parse;
GLTFLoader.prototype.parse=function(data,path,done,fail){
 const t=performance.now();
 return parse.call(this,data,path,g=>{window.m.spans.push([t,performance.now()]);done(g)},fail);
};
window.begin=(region,q)=>{
 performance.clearResourceTimings();
 window.m={start:performance.now(),spans:[],batch:0};
 createRoot(document.body).render(<JourneyMap region={region} done={0} quality={q}/>);
};`;
async function main() {
  if (!out || !Number.isInteger(runs) || runs < 1)
    throw Error("Specify output directory and positive count");
  fs.mkdirSync(out, { recursive: true });
  const code = await require("./entry-build.cjs")(base, scene, world, jsx);
  const css = await require("./phone.cjs").styles(base, 100);
  const server = http.createServer((req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const p = new URL(req.url, "http://localhost").pathname;
    if (p === "/")
      return res.end(
        "<!doctype html><style>" +
          css +
          '.touch-none{height:844px!important;border:0}</style><body><script src="/app.js"></script>',
      );
    if (p === "/app.js") {
      res.setHeader("Content-Type", "text/javascript");
      return res.end(code);
    }
    if (
      /^\/world\/[a-zA-Z0-9._/-]+$/.test(p) &&
      fs.existsSync(pub + p) &&
      fs.statSync(pub + p).isFile()
    ) {
      res.setHeader(
        "Content-Type",
        p.endsWith(".json") ? "application/json" : "application/octet-stream",
      );
      return fs.createReadStream(pub + p).pipe(res);
    }
    res.writeHead(204).end();
  });
  const browser = await chromium.launch({
    channel: "chrome",
    args: [
      "--enable-gpu",
      "--use-angle=vulkan",
      "--enable-features=Vulkan",
      "--ozone-platform=x11",
    ],
  });
  try {
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    const url = "http://127.0.0.1:" + server.address().port;
    const rows = [];
    for (let i = 0; i < runs; i++)
      for (const [grade, names] of Object.entries(grades))
        for (const [j, town] of names.split(" ").entries())
          for (const q of (i + j) % 2 ? ["low", "medium"] : ["medium", "low"]) {
            const id = grade + "-" + (j + 1),
              page = await browser.newPage({
                viewport: { width: 390, height: 844 },
                deviceScaleFactor: 1,
              });
            const errors = [];
            page.on("pageerror", (e) => errors.push(e.message));
            page.on("console", (m) => {
              if (m.type() === "error") errors.push(m.text());
            });
            await page.goto(url);
            const cdp = await page.context().newCDPSession(page);
            await cdp.send("Network.enable");
            await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
            await cdp.send("Network.emulateNetworkConditions", {
              offline: false,
              latency: 0,
              downloadThroughput: 1250000,
              uploadThroughput: 1250000,
            });
            await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
            await page.evaluate(
              ([region, q]) => window.begin(region, q),
              [grade + "-" + town, q],
            );
            await page
              .waitForFunction(() => window.m.open && window.m.first, null, {
                timeout: 45000,
              })
              .catch((e) => {
                throw Error(errors.join("\n") || e.message);
              });
            const row = await page.evaluate(() => {
              const gl = document
                .querySelector("[data-tiles] canvas")
                .getContext("webgl2");
              const files = performance
                .getEntriesByType("resource")
                .filter(
                  (r) => r.name.includes("/world/") && r.startTime < m.open,
                )
                .map((r) => [
                  new URL(r.name).pathname,
                  r.startTime,
                  r.responseEnd,
                  r.encodedBodySize,
                ]);
              return {
                ...window.m,
                files,
                gpu: gl.getParameter(
                  gl.getExtension("WEBGL_debug_renderer_info")
                    .UNMASKED_RENDERER_WEBGL,
                ),
              };
            });
            if (
              errors.length ||
              !row.gpu.includes("3090") ||
              row.quality !== q ||
              !row.batch ||
              !row.files.length ||
              !row.spans.length ||
              row.files.some(
                (f) => !f[3] || f[3] !== fs.statSync(pub + f[0]).size,
              )
            )
              throw Error(JSON.stringify({ errors, row }));
            rows.push({ id, q, i, ...row });
            fs.writeFileSync(path.join(out, "rows.json"), JSON.stringify(rows));
            console.log(
              id,
              q,
              i,
              Math.round(row.open - row.start),
              row.files.length,
            );
            if (!i)
              await page.screenshot({
                path: path.join(out, id + "-" + q + ".png"),
              });
            await page.close();
          }
  } finally {
    server.close();
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
