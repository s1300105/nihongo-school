const { chromium } = require("playwright-core"),
  fs = require("fs"),
  path = require("path");
(async () => {
  const base = path.resolve(
    process.env.WORLD_SRC || path.join(__dirname, "../../apps/web/src"),
  );
  const summerScan = process.argv[2] === "--n4-scan";
  const scan = summerScan || process.argv[2] === "--n5-scan";
  const walk = process.argv.includes("--walk");
  const fine = process.argv.includes("--fine");
  if (fine && !walk) throw Error("--fine requires --walk");
  if (process.argv.includes("--medium") && process.argv.includes("--low"))
    throw new Error("Choose one quality");
  const quality = process.argv.includes("--low")
    ? "low"
    : process.argv.includes("--medium")
      ? "medium"
      : "high";
  const harbor = process.argv.includes("--harbor");
  const summer = [
    "harbor",
    "beach",
    "mansion",
    "cape",
    "island",
    "matsuri",
    "post",
    "dream",
  ];
  const available = summerScan
    ? summer
    : harbor
      ? ["harbor"]
      : [
          "pond",
          "market",
          "shrine",
          "tea",
          "festival",
          "ferry",
          "onsen",
          "pass",
        ];
  const selection = process.argv.find((arg) => arg.startsWith("--towns="));
  const selectedTowns = selection ? selection.slice(8).split(",") : available;
  if (
    selection &&
    (!scan ||
      selectedTowns.some((t) => !available.includes(t)) ||
      new Set(selectedTowns).size !== selectedTowns.length)
  )
    throw Error(
      "Expected distinct towns from this grade: " + available.join(","),
    );
  const resume = process.argv.includes("--resume");
  const first = process.argv.find((arg) => arg.startsWith("--first-load="));
  const stop = process.argv.find((arg) => arg.startsWith("--stop="));
  if (stop && (!first || !/^--stop=[1-9]$/.test(stop)))
    throw Error("--stop requires --first-load and a stop from 1 to 9");
  const radius = first && Number(first.split("=")[1]);
  if (
    first &&
    (!scan ||
      !/^--first-load=[1-9]\d*$/.test(first) ||
      radius >= 50 ||
      walk ||
      process.argv.includes("--markers"))
  )
    throw Error("--first-load requires a plain scan and a radius from 1 to 49");
  if (resume && (!scan || first || walk || process.argv.includes("--markers")))
    throw Error("--resume requires a plain scan");
  const inspect = process.argv.includes("--markers");
  if (walk && (!scan || inspect))
    throw Error("--walk requires a scan without --markers");
  const phone = process.argv.find((a) => a.startsWith("--phone="));
  const layout =
    phone && /^--phone=(portrait|landscape)-(100|130)$/.exec(phone);
  if (phone && (!layout || !inspect || process.argv.includes("--mobile")))
    throw Error("Use --markers --phone=portrait-130 or landscape-100/130");
  const market = process.argv.includes("--market-27");
  if (
    market &&
    (!scan || summerScan || selection !== "--towns=market" || !phone)
  )
    throw Error(
      "--market-27 requires --n5-scan --towns=market --markers --phone=orientation-percent",
    );
  const count = market ? 27 : 9;
  const progress = market
    ? `
    import {placeStops} from "./lib/journey";
    import {squaresOf} from "./lib/lesson/order";
    const parts = squaresOf(7);
    const places = Array.from({length:9}, (_,i) => ({
      id:"p"+i, seq:i, town:2, number:i+1, name:"Place "+(i+1),
      practice:7, hasContent:true, done:parts.slice(0,Math.max(0,+d-i*3)).flat()
    }));
    const stops = placeStops(places,places[Math.floor(+d/3)]);
    if(stops.length!==27 || stops[+d].state!=="current") throw Error("Invalid market progress");
  `
    : "const stops=undefined;";
  const css = layout && (await require("./phone.cjs").styles(base, layout[2]));
  const mobile = process.argv.includes("--mobile");
  const [before, after, out] = scan
    ? [process.argv[3], null, process.argv[4]]
    : process.argv.slice(2);
  if (
    scan &&
    (!before ||
      !out ||
      out.startsWith("--") ||
      process.argv
        .slice(5)
        .some(
          (flag) =>
            flag !== selection &&
            flag !== first &&
            flag !== stop &&
            flag !== phone &&
            ![
              "--market-27",
              "--resume",
              "--low",
              "--medium",
              "--vulkan",
              "--mobile",
              "--markers",
              "--walk",
              "--fine",
            ].includes(flag),
        ))
  )
    throw Error(
      "Expected --n4-scan or --n5-scan world out [--vulkan] [--mobile] [--low | --medium] [--first-load=metres [--stop=1..9] | --resume] [--towns=name,name] [--markers [--phone=orientation-percent]] [--walk [--fine]]",
    );
  if (!out || out.startsWith("--"))
    throw Error(
      "Expected two public/world directories and an output directory",
    );
  const phases = scan && !first ? ["before"] : ["before", "after"];
  for (const name of phases)
    fs.mkdirSync(path.join(out, name), { recursive: true });
  for (const name of phases)
    fs.writeFileSync(path.join(out, name + ".log"), "");
  // Load a fresh page for both runs, even when the asset folders match.
  const reuse = process.argv.includes("--reuse");
  const resumeFile = JSON.stringify(path.resolve(__dirname, "resume-probe.js"));
  const walkFile = JSON.stringify(path.resolve(__dirname, "walk-probe.js"));
  const probe = JSON.stringify(path.resolve(__dirname, "visibility.js"));
  const hook = JSON.stringify(path.resolve(__dirname, "frame-probe.js"));
  let loadedScene = false;
  const code = (
    await require("esbuild").build({
      nodePaths: require.resolve.paths("three"),
      alias: { react: path.dirname(require.resolve("react/package.json")) },
      stdin: {
        contents: `import {createRoot} from 'react-dom/client';import {JourneyMap} from './components/journey/map';let [region,q,d]=location.search.slice(1).split(',');${progress}createRoot(document.body).render(<main className="${phone ? "px-4 sm:px-6" : ""}"><JourneyMap region={region} done={+d} stops={stops} quality={q}/></main>)`,
        loader: "tsx",
        resolveDir: base,
      },
      jsx: "automatic",
      bundle: true,
      write: false,
      define: { "process.env.NODE_ENV": '"production"' },
      plugins: [
        {
          name: "ui",
          setup(b) {
            if (resume)
              b.onLoad({ filter: /journey\/world\.ts$/ }, (a) => {
                let contents = fs.readFileSync(a.path, "utf8");
                for (const [part, hook] of [
                  [
                    "let dirty = false;",
                    "let dirty = false; let keep = (id:string)=>true;",
                  ],
                  [
                    "if (!t.parts) continue;",
                    "if (!t.parts || !keep(t.info.id)) continue;",
                  ],
                  [
                    "return { want, update, stats, dispose, inView };",
                    `return { want, update, stats, dispose, inView,
                  async selectTiles(predicate) {
                    keep = predicate;
                    dirty = true;
                    await rebatch();
                    if (dirty) throw Error("Tile selection did not finish");
                  },
                  ring: p=>Array.from(tiles.values()).filter(t=>t.parts).map(t=>({id:t.info.id, distance:away(t,p.x,p.z)})) };`,
                  ],
                ]) {
                  if (contents.split(part).length !== 2)
                    throw Error("Check world.ts probe: " + part);
                  contents = contents.replace(part, hook);
                }
                return { loader: "ts", contents };
              });
            b.onLoad({ filter: /journey\/scene\.ts$/ }, (a) => {
              loadedScene = true;
              let source = fs.readFileSync(a.path, "utf8");
              if (first || resume) {
                const size = first
                  ? `location.search.endsWith(",trial") ? ${radius} : REACH_MAP`
                  : "REACH_MAP";
                source = require("./reach.cjs")(
                  source,
                  `reach = ${size}; window.initialRadius=reach;`,
                  true,
                );
              }
              const clip = source.includes("openOver(m)") ? "openOver" : "null";
              const contents =
                `import {resumeProbe} from ${resumeFile};import {walkProbe} from ${walkFile};import {visibility} from ${probe};import {measureFrame} from ${hook};\n` +
                source
                  .replace(
                    "const draw = () => {",
                    walk
                      ? "let skipDraw=false;const draw = () => {if(skipDraw)return;"
                      : "const draw = () => {",
                  )
                  // The map normally stays on the ninth stop after completion.
                  // Use the tenth sample to inspect the end of the jetty.
                  .replace(
                    "let target = u;",
                    harbor
                      ? 'if (location.search.endsWith(",9")) u = region.exit.t; let target = u;'
                      : "let target = u;",
                  )
                  .replace(
                    /const scale = MIRROR\[finish\.quality\];\s*(?:const open = opening\.value;[\s\S]*?)?nature\.mirror\([\s\S]*?shadows\.needsUpdate = false;\s*}/,
                    (original) =>
                      reuse
                        ? `measureFrame(renderer,scene,camera,nature,finish,MIRROR[finish.quality],${clip === "null" ? "null" : "opening"});`
                        : original,
                  )
                  .replace(
                    "const dt = Math.min(0.25, (now - last) / 1000)",
                    "const dt = ready3d ? 0.05 : 0",
                  )
                  .replaceAll(
                    "performance.now() / 1000",
                    "(window.tick||0)*0.05",
                  )
                  .replace(
                    "frame(now);",
                    `if(!ready3d||!kappa){raf=requestAnimationFrame(safeFrame);return}
 window.tick=(window.tick||0)+1;
 const gl=renderer.getContext(), ext=${scan ? "null" : 'gl.getExtension("EXT_disjoint_timer_query_webgl2")'}
 window.samples??=[];window.pending??=[]
 if(ext) {
 while(window.pending.length&&gl.getQueryParameter(window.pending[0],gl.QUERY_RESULT_AVAILABLE)){
 const q=window.pending.shift();if(!gl.getParameter(ext.GPU_DISJOINT_EXT))window.samples.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q)}
 if(window.tick>50){const q=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,q);window.pending.push(q)}
 }
 frame(window.tick*50);
 if(ext&&window.tick>50)gl.endQuery(ext.TIME_ELAPSED_EXT)
 ${first ? "if(open&&!window.reveal)window.reveal={frame:window.tick, image:gl.canvas.toDataURL()};" : ""}
 if(${resume ? "open" : "window.tick===46"}){const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
 const pixels=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
 const image=document.createElement("canvas");image.width=w;image.height=h;
 const ctx=image.getContext("2d"),data=ctx.createImageData(w,h);
 for(let y=0;y<h;y++)data.data.set(pixels.subarray(y*w*4,(y+1)*w*4),(h-1-y)*w*4);
 ctx.putImageData(data,0,0);window.shot=image.toDataURL();
 window.cost={quality:finish.quality,calls:renderer.info.render.calls, triangles:renderer.info.render.triangles};
 ${resume ? "cancelAnimationFrame(raf);box.dataset.tiles=String(world.stats().tiles);resumeProbe({world,focus,draw,gl}).then(result=>{window.resume=result;window.finished=true},err=>{window.probeError=String(err)});return;" : ""}
 if(${inspect})window.mask=visibility(renderer,scene,camera,kappa,${clip},true);}
 if(${walk}&&window.tick===46)window.walk=walkProbe({
 region,road,length,speed:ARRIVE_SPEED,ticks:${fine ? 1 : 5},
 start(from,to){u=from;target=to;speed=ARRIVE_SPEED;focus.copy(road.getPointAt(u));camera.position.copy(focus).add(new THREE.Vector3(0,19*distance,24*distance))},
 step(){skipDraw=true;frame(++window.tick*50);cancelAnimationFrame(raf)},
 load:()=>world.want([focus],REACH_MAP),position:()=>u,
 async capture(){
 const timer=gl.getExtension("EXT_disjoint_timer_query_webgl2"),query=timer&&gl.createQuery();
 skipDraw=false;
 if(query)gl.beginQuery(timer.TIME_ELAPSED_EXT,query);
 draw();
 if(query)gl.endQuery(timer.TIME_ELAPSED_EXT);
 const image=gl.canvas.toDataURL("image/jpeg",0.91);
 const {calls,triangles}=renderer.info.render;
 const mask=visibility(renderer,scene,camera,kappa,${clip});
 let gpuMs=null;
 if(query){
 for(let i=0;i<20&&!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE);i++)await new Promise(resolve=>setTimeout(resolve,0));
 if(gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)&&!gl.getParameter(timer.GPU_DISJOINT_EXT))gpuMs=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6;
 gl.deleteQuery(query);
 }
 return {image,calls,triangles,gpuMs,...mask}
 }});
 if(!ext&&window.tick>=46||window.tick>=102){cancelAnimationFrame(raf);
 ${
   first
     ? `if(!open) throw Error("Map still covered");
 window.initial = window.files.slice();
 world.want([focus], REACH_MAP).then(()=>{window.finished=true},err=>{window.probeError=String(err)});`
     : "window.finished=true;"
 }}`,
                  );
              const required = [
                "window.finished=true",
                "const dt = ready3d",
                "(window.tick||0)*0.05",
              ];
              if (walk) required.push("if(skipDraw)return;");
              if (harbor) required.push("u = region.exit.t;");
              if (reuse) required.push("measureFrame(renderer,scene,camera,");
              for (const part of required)
                if (!contents.includes(part))
                  throw Error("journey/scene.ts: missing probe " + part);
              return { loader: "ts", contents };
            });

            if (inspect)
              b.onResolve({ filter: /^lucide-react$/ }, () => ({
                path: require.resolve("lucide-react", {
                  paths: [base, ...require.resolve.paths("lucide-react")],
                }),
              }));
            b.onResolve(
              {
                filter:
                  /^(next\/navigation|next\/link|lucide-react|@\/components\/.*|\.\/(overview|arrival|town-movie))$/,
              },
              (a) => ({ path: a.path, namespace: "ui" }),
            );
            b.onLoad({ filter: /.*/, namespace: "ui" }, () => ({
              contents:
                "const f=()=>null;export default f;export const useRouter=()=>({prefetch:()=>{}});export {f as LessonCode,f as KappaShow,f as prefetchShow,f as prepareSpeech,f as Furigana,f as Users,f as Volume2,f as speak,f as stopSpeaking,f as ArrowLeft,f as ArrowRight,f as beginTrip,f as endTrip,f as tripInto,f as tripOver,f as ArrivalGreeting,f as Check,f as Lock,f as LogOut,f as Map,f as MoreHorizontal,f as Play,f as Star,f as btn,f as Mascot,f as prefetchMascot,f as RoadTalk,f as RegionOverview,f as TownMovie}",
            }));
            b.onResolve({ filter: /^@\/lib/ }, (a) => ({
              path: base + a.path.slice(1) + ".ts",
            }));
          },
        },
      ],
    })
  ).outputFiles[0].text;
  if (!loadedScene)
    throw Error(
      "Missing journey/scene.ts. Check the compare.cjs onLoad filter.",
    );
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: [
      "--enable-gpu",
      ...(process.argv.includes("--vulkan")
        ? ["--use-angle=vulkan", "--enable-features=Vulkan"]
        : ["--use-angle=gl"]),
      "--ozone-platform=x11",
      "--disable-background-timer-throttling",
    ],
  });
  try {
    const page = await browser.newPage({
      viewport: layout
        ? layout[1] === "portrait"
          ? { width: 375, height: 667 }
          : { width: 667, height: 375 }
        : mobile
          ? { width: 375, height: 667 }
          : { width: 1000, height: 750 },
    });
    await page.addInitScript(() => {
      let seed = 128;
      Math.random = () =>
        (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    });
    if (first)
      await page.addInitScript(() => {
        const request = window.fetch;
        window.files = [];
        window.fetch = (input, ...args) => {
          const file = new URL(
            input instanceof Request ? input.url : input,
            location.href,
          ).pathname;
          if (file.startsWith("/world/")) window.files.push(file.slice(7));
          return request(input, ...args);
        };
      });
    page.on("pageerror", (e) => console.log("error", e.message));
    page.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 250));
    });
    let folder;
    await page.route("**/*", (r) => {
      const u = new URL(r.request().url()),
        p = u.pathname;
      if (u.origin !== "http://localhost") return r.abort();
      if (p === "/")
        return r.fulfill({
          contentType: "text/html",
          body: phone
            ? `<!doctype html><style>${css}</style><body><script src="/app.js"></script>`
            : `<style>body{margin:0}.touch-none{width:${mobile ? 375 : 960}px;height:${mobile ? 667 : 560}px;position:relative;overflow:hidden}canvas{width:100%;height:100%}
          button[aria-pressed]{box-sizing:border-box;position:absolute;top:0;left:0;width:36px;height:36px;display:flex;align-items:center;justify-content:center;background:#d6d3d1;color:white;border:3px solid white;border-radius:100%;box-shadow:0 4px 6px #0002}
          button[aria-pressed].bg-kappa{background:#22a565}
          button[aria-pressed=true]{width:44px;height:44px;background:#f5b301;color:#451a03;box-shadow:0 0 0 4px #f5b30166}
          button[aria-pressed] svg{width:16px;height:16px}</style><body><script src="/app.js"></script>`,
        });
      if (p === "/app.js")
        return r.fulfill({ contentType: "text/javascript", body: code });
      if (!p.startsWith("/world/")) return r.fulfill({ status: 204 });
      return r.fulfill({ path: path.join(folder, p.slice(7)) });
    });
    let index = process.argv.includes("--reverse") ? 1 : 0;

    for (const d of scan
      ? Array.from({ length: walk || first ? 1 : count }, (_, i) =>
          stop ? Number(stop.slice(7)) - 1 : i,
        )
      : harbor
        ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
        : [0, 4])
      for (const t of selectedTowns) {
        const order = [...phases];
        if (index++ % 2) order.reverse();
        if (
          process.argv.includes("--focus") &&
          !(
            t === "onsen" ||
            (d === 4 && ["pass", "tea", "festival"].includes(t))
          )
        )
          continue;
        for (const phase of order) {
          folder = phase === "before" || first ? before : after;
          const q = quality + "," + d;
          await page.goto(
            "http://localhost/?" +
              (harbor || summerScan ? "n4-" : "n5-") +
              t +
              "," +
              q +
              (first && phase === "after"
                ? ",trial"
                : reuse && phase === "after"
                  ? ",reuse"
                  : ""),
          );
          await page.waitForFunction(
            () => window.finished || window.probeError,
            null,
            {
              timeout: 30000,
            },
          );
          if (first || resume) {
            const { error, radius: actual } = await page.evaluate(() => ({
              error: window.probeError,
              radius: window.initialRadius,
            }));
            if (error || actual !== (first && phase === "after" ? radius : 50))
              throw Error(error || "Unexpected initial reach: " + actual);
          }
          if (walk) {
            while (true) {
              const sample = await page.evaluate(() => window.walk());
              if (!sample) break;
              const { image, ...row } = sample;
              if (
                !image.startsWith("data:image/jpeg;base64,") ||
                image.length < 4096
              )
                throw Error("Empty walk frame " + t);
              const file = t + "-" + row.leg + "-" + row.index + ".jpg";
              fs.writeFileSync(
                path.join(out, phase, file),
                Buffer.from(image.split(",")[1], "base64"),
              );
              fs.appendFileSync(
                path.join(out, phase + ".log"),
                JSON.stringify({ town: t, file, ...row }) + "\n",
              );
            }
            console.log(t, "complete");
            continue;
          }
          const shot = Buffer.from(
            (await page.evaluate(() => window.shot)).split(",")[1],
            "base64",
          );
          if (shot.length < 50000) throw Error("Empty frame " + t);
          fs.writeFileSync(path.join(out, phase, t + q + ".png"), shot);
          if (inspect) {
            const mask = await page.evaluate(() => window.edgeMask);
            fs.writeFileSync(
              path.join(out, phase, t + q + "-mask.png"),
              Buffer.from(mask.split(",")[1], "base64"),
            );
            await page.evaluate(
              async ({ phone, count, d }) => {
                const el = document.querySelector("[data-tiles]");
                const image = new Image();
                image.src = window.shot;
                await image.decode();
                el.style.backgroundImage = "url(" + window.shot + ")";
                el.style.backgroundSize = "100% 100%";
                if (phone) {
                  const box = el.getBoundingClientRect();
                  const buttons = Array.from(
                    el.querySelectorAll("button[aria-pressed]"),
                  );
                  const selected = buttons.findIndex(
                    (b) => b.getAttribute("aria-pressed") === "true",
                  );
                  if (selected !== d || buttons.length !== count)
                    throw Error("Check place count");
                  const marks = buttons.map((b) => {
                    const r = b.getBoundingClientRect();
                    return {
                      x: r.left - box.left - el.clientLeft,
                      y: r.top - box.top - el.clientTop,
                      w: r.width,
                      h: r.height,
                      visible:
                        getComputedStyle(b).visibility === "visible" &&
                        Number(getComputedStyle(b).opacity) > 0,
                    };
                  });
                  window.marker = {
                    selected,
                    marks,
                    w: el.clientWidth,
                    h: el.clientHeight,
                  };
                  el.append(...buttons);
                  for (const child of el.children)
                    if (!buttons.includes(child)) child.style.display = "none";
                  return;
                }
                el.append(...el.querySelectorAll("button[aria-pressed]"));
                for (const child of el.children)
                  if (!child.matches("button[aria-pressed]"))
                    child.style.display = "none";
                const btn = el.querySelector('button[aria-pressed="true"]');
                if (!btn) throw Error("No selected place");
                const { x, y, width, height } = btn.getBoundingClientRect();
                if (!width || !height) throw Error("Empty marker");
                window.marker = {
                  x,
                  y,
                  width,
                  height,
                  shown: getComputedStyle(btn).visibility === "visible",
                  label: btn.getAttribute("aria-label"),
                };
              },
              { phone: !!phone, count, d },
            );
            await page.locator("[data-tiles]").screenshot({
              path: path.join(out, phase, t + q + "-marks.png"),
            });
          }
          if (phone && d === 0)
            await require("./phone.cjs").preview(
              page,
              path.join(out, phase, t + q + "-preview.png"),
            );
          const stats = await page.evaluate(() => {
            const el = document.querySelector("[data-tiles]"),
              gl = el.querySelector("canvas").getContext("webgl2");
            return {
              ...el.dataset,
              ...window.cost,
              radius: window.initialRadius,
              resume: window.resume,
              mask: window.mask,
              marker: window.marker,
              mirrorSkipped: window.mirrorSkipped,
              samples: window.samples,
              gpu: gl.getExtension("WEBGL_debug_renderer_info")
                ? gl.getParameter(37446)
                : null,
            };
          });
          if (first) {
            const { initial, files, reveal } = await page.evaluate(() => ({
              reveal: window.reveal,
              initial: window.initial,
              files: window.files,
            }));
            if (
              !initial.includes("kappa.glb") ||
              !initial.some((f) => f.endsWith("region.json")) ||
              !initial.some((f) => f.includes("/kit.")) ||
              !initial.some((f) => f.includes("/tile-"))
            )
              throw Error("Missing map requests: " + initial);
            const sizes = (list) =>
              list.map((file) => [
                file,
                fs.statSync(path.join(folder, file)).size,
              ]);
            const visible = Buffer.from(reveal.image.split(",")[1], "base64");
            if (visible.length < 50000) throw Error("No first frame");
            fs.writeFileSync(
              path.join(out, phase, t + q + "-open.png"),
              visible,
            );
            stats.uncovered = reveal.frame;
            stats.initial = sizes(initial);
            stats.later = sizes(files.slice(initial.length));
          }
          if (stats.quality !== quality)
            throw Error("Unexpected quality: " + stats.quality);
          if (reuse && typeof stats.mirrorSkipped !== "boolean")
            throw Error("The map render hook was not reached");
          console.log(phase, t, q, JSON.stringify(stats));
          fs.appendFileSync(
            path.join(out, phase + ".log"),
            [phase, t, q, JSON.stringify(stats)].join(" ") + "\n",
          );
        }
      }
  } finally {
    await browser.close();
  }
})();
