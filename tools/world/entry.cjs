// Measure actual RAF intervals separately from image capture. Run from the repo root.
const fs = require("node:fs"),
  path = require("node:path");
const { chromium } = require("playwright-core");
const base = path.resolve("apps/web/src"),
  pub = path.resolve("apps/web/public");
const out = process.argv[2],
  repeats = Number(process.argv[3] || 3);
const previous = process.argv[4] && path.resolve(process.argv[4]);
const drag = process.argv[5] === "--drag";
const towns = [
  "n5-market",
  "n5-ferry",
  "n4-cape",
  "n4-island",
  "n5-festival",
  "n5-onsen",
];
function patch(source, from, to) {
  if (source.split(from).length !== 2) throw Error("Check scene.ts: " + from);
  return source.replace(from, to);
}
function hook(source) {
  let s = require("./reach.cjs")(
    source,
    `
 const check=window.check;
 if(check.full) reach=REACH_MAP;
 check.radius=reach;`,
  );
  s = patch(
    s,
    "reach = REACH_MAP;",
    "check.start=performance.now();reach = REACH_MAP;",
  );
  s = patch(
    s,
    "const go = () => (around = true);",
    "const go = () => {around=true; check.end=performance.now()};",
  );
  s = patch(
    s,
    "open = true;",
    "check.open=performance.now();check.initial=world.stats().tiles; open=true;",
  );
  s = patch(
    s,
    "const dt = Math.min(0.25, (now - last) / 1000);",
    "const dt = check.fixed ? 0.05 : Math.min(0.25, (now - last) / 1000);",
  );
  s = s.replaceAll(
    "performance.now() / 1000",
    "(check.fixed ? check.tick*.05 : performance.now()/1000)",
  );
  return patch(
    s,
    "frame(now);",
    `
 if(check.fixed && (!ready3d||!kappa)){raf=requestAnimationFrame(safeFrame);return}
 const t=performance.now();
 if(check.open && check.last && t-check.open<=600) check.post.push(t-check.last);
 if(check.start && check.last && check.frames<3) check.gaps.push(t-check.last);
 check.last=t;
 if(check.end)check.frames++;
 check.tick++;
 if(check.drag && open && !check.input && t-check.open>=50){
  check.input=performance.now();
  check.x=screen(road.getPointAt(u)).x;
  for(const [type,x] of [['pointerdown',200],['pointermove',136],['pointerup',136]])
   box.dispatchEvent(new PointerEvent(type,{bubbles:true,clientX:x,clientY:350,pointerType:'touch'}));
  if(!pan.x)throw Error("Drag was not received");
 }
 frame(now);
 if(check.input && !check.response && drew && Math.abs(screen(road.getPointAt(u)).x-check.x)>=1){
  check.response=performance.now()-check.input;
 }
 if(check.fixed && check.tick===46 && !around) throw Error("Map incomplete at frame 46");
 if(check.fixed ? check.tick===46 : open && t-check.open>600 && (check.full || check.frames>=3)){
  cancelAnimationFrame(raf);
  const gl=renderer.getContext();
  check.gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
  check.tiles=world.stats().tiles;
  check.quality=finish.quality;
  if(check.fixed)window.shot=gl.canvas.toDataURL();
  window.done=true;
 }`,
  );
}
async function main() {
  if (!out || !Number.isInteger(repeats) || repeats < 1)
    throw Error("Expected output folder and number of pairs");
  fs.mkdirSync(out, { recursive: true });
  const build = async (base) =>
    (
      await require("esbuild").build({
        nodePaths: require.resolve.paths("three"),
        alias: { react: path.dirname(require.resolve("react/package.json")) },
        stdin: {
          loader: "tsx",
          resolveDir: base,
          contents: `import {createRoot} from 'react-dom/client';import {JourneyMap} from './components/journey/map';createRoot(document.body).render(<JourneyMap region={location.search.slice(1).split(",")[0]} done={0} quality="high"/>)`,
        },
        jsx: "automatic",
        bundle: true,
        write: false,
        define: { "process.env.NODE_ENV": '"production"' },
        plugins: [
          {
            name: "entry",
            setup(b) {
              b.onLoad({ filter: /journey\/scene\.ts$/ }, (a) => ({
                loader: "ts",
                contents: hook(fs.readFileSync(a.path, "utf8")),
              }));
              b.onResolve(
                { filter: /^@\/(lib\/|components\/kappa-show)/ },
                (a) => ({
                  path:
                    base +
                    a.path.slice(1) +
                    (a.path.endsWith("kappa-show") ? ".tsx" : ".ts"),
                }),
              );
              b.onResolve(
                {
                  filter:
                    /^(next\/navigation|next\/link|@\/components\/.*|\.\/(overview|arrival|town-movie))$/,
                },
                (a) => ({ path: a.path, namespace: "ui" }),
              );
              b.onLoad({ filter: /.*/, namespace: "ui" }, () => ({
                contents:
                  "const f=()=>null;export default f;export const useRouter=()=>({prefetch:()=>{}});export {f as prepareSpeech,f as Furigana,f as speak,f as stopSpeaking,f as beginTrip,f as endTrip,f as tripInto,f as tripOver,f as ArrivalGreeting,f as btn,f as Mascot,f as prefetchMascot,f as RoadTalk,f as RegionOverview,f as TownMovie}",
              }));
            },
          },
        ],
      })
    ).outputFiles[0].text;
  const code = await build(base);
  const baseline = previous ? await build(previous) : code;
  const browser = await chromium.launch({
    channel: "chrome",
    args: [
      "--enable-gpu",
      "--use-angle=vulkan",
      "--enable-features=Vulkan",
      "--ozone-platform=x11",
    ],
  });
  const css = await require("./phone.cjs").styles(base, 100);
  try {
    const page = await browser.newPage({
      viewport: { width: 375, height: 667 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    let bundle;
    await page.route("**/*", (r) => {
      const u = new URL(r.request().url());
      if (u.origin !== "http://localhost") return r.abort();
      if (u.pathname === "/")
        return r.fulfill({
          contentType: "text/html",
          body: `<!doctype html><style>${css}.touch-none{height:667px!important;border:0}</style><body><script src="/app.js"></script>`,
        });
      if (u.pathname === "/app.js")
        return r.fulfill({ contentType: "text/javascript", body: bundle });
      if (/^\/(world|animations)\//.test(u.pathname))
        return r.fulfill({ path: path.join(pub, u.pathname) });
      return r.fulfill({ status: 204 });
    });
    await page.addInitScript(
      ({ compareVersions, drag }) => {
        let seed = 128;
        Math.random = () =>
          (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
        const [, before, fixed] = location.search.slice(1).split(",");
        window.check = {
          drag: drag && fixed !== "fixed",
          full: !compareVersions && before === "before",
          before: before === "before",
          fixed: fixed === "fixed",
          frames: 0,
          gaps: [],
          post: [],
          tick: 0,
        };
      },
      { compareVersions: Boolean(previous), drag },
    );
    const file = path.join(out, "results.jsonl");
    fs.writeFileSync(file, "");
    for (let i = -1; i <= repeats; i++) {
      for (const [idx, town] of towns.entries()) {
        if (i === -1 && idx > 0) break;
        const pair = [];
        for (const phase of (i + idx) % 2
          ? ["before", "after"]
          : ["after", "before"]) {
          const fixed = i === repeats;
          bundle = phase === "before" ? baseline : code;
          await page.goto(
            "http://localhost/?" +
              town +
              "," +
              phase +
              "," +
              (fixed ? "fixed" : "live"),
          );
          await page
            .waitForFunction(() => window.done, null, { timeout: 15000 })
            .catch((e) => {
              throw Error(errors.join("\n") || e.message);
            });
          const row = await page.evaluate(() => window.check);
          if (
            row.before !== (phase === "before") ||
            row.fixed !== fixed ||
            (row.drag &&
              (!row.response || !row.input || row.start < row.input)) ||
            errors.length ||
            !row.gpu.includes("3090") ||
            !row.open ||
            row.quality !== "high" ||
            (row.full
              ? row.radius !== 50 || row.initial !== row.tiles
              : row.radius >= 50 || row.initial >= row.tiles) ||
            (!row.full && (!row.end || row.frames < 3))
          )
            throw Error(JSON.stringify({ row, errors }));
          if (fixed)
            fs.writeFileSync(
              path.join(out, town + "-" + phase + ".png"),
              Buffer.from(
                (await page.evaluate(() => window.shot)).split(",")[1],
                "base64",
              ),
            );
          const sample = { town, phase, i, ...row };
          pair.push(sample);
          console.log(
            town,
            phase,
            i,
            row.open,
            row.tiles,
            Math.max(0, ...row.gaps),
          );
        }
        if (
          pair[0].tiles !== pair[1].tiles ||
          (previous &&
            (pair[0].initial !== pair[1].initial ||
              pair[0].radius !== pair[1].radius))
        )
          throw Error("Incomplete " + town);
        if (i >= 0)
          fs.appendFileSync(file, pair.map(JSON.stringify).join("\n") + "\n");
      }
    }
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
