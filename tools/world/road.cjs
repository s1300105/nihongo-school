// Use the actual journey camera and renderer, advancing the clock in fixed steps.
const path = require("node:path"),
  fs = require("node:fs");
const { chromium } = require("playwright-core");
const out = process.argv[2],
  base = path.resolve("apps/web/src");
const towns = {
  n5: "pond market shrine tea festival ferry onsen pass",
  n4: "harbor beach mansion cape island matsuri post dream",
};
function scene(src) {
  const key = "frame(now);";
  if (src.split(key).length !== 2) throw Error("Check frame hook");
  return src.replace(
    key,
    `
frame(now);
if(!open||!kappa)return;
cancelAnimationFrame(raf);
window.tripStep=async(i)=>{
 const from=region.places[i].t,to=region.places[i+1].t;
 trip={from,to,place:i+1,end:to};
 still=false;
 u=target=from;
 enterJourney();
 const count=Math.ceil(phase.dur*5),dt=phase.dur/count,rows=[];
 for(let j=0;j<=count;j++){
 const k=j/count;
 const pt=road.getPointAt(from+(to-from)*k*k*(3-2*k));
 await world.want([pt],REACH_JOURNEY);
 phase.t=j*dt-dt;
 rest=0;
 frame(last+dt*1000);
 cancelAnimationFrame(raf);
 if(!drew||finish.quality!=='high'||!onJourney)throw Error('Missing first-person frame');
 const {calls,triangles}=renderer.info.render;
 const el=renderer.domElement;
 const canvas=document.createElement('canvas');
 canvas.width=144;canvas.height=256;
 canvas.getContext('2d').drawImage(el,0,0,144,256);
 rows.push({j,calls,triangles,position:camera.position.toArray(),...world.stats(),image:canvas.toDataURL('image/jpeg',.86)});
 }
 return rows;
};`,
  );
}
function resident(src) {
  const key = "bytes, batches: drawn().length";
  if (src.split(key).length !== 2) throw Error("Check tile stats hook");
  return src.replace(
    key,
    "bytes, resident:[...tiles.values()].reduce((n,t)=>n+(t.parts?t.info.bytes:0),0), batches: drawn().length",
  );
}
async function main() {
  const script = await require("./entry-build.cjs")(base, scene, resident);
  const css = await require("./phone.cjs").styles(base, 100);
  fs.mkdirSync(out, { recursive: true });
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
    for (const [grade, names] of Object.entries(towns))
      for (const [index, name] of names.split(" ").entries()) {
        const town = grade + "-" + (index + 1),
          region = grade + "-" + name;
        if (process.argv[3] && !process.argv.slice(3).includes(town)) continue;
        const page = await browser.newPage({
          viewport: { width: 375, height: 667 },
        });
        const errors = [];
        page.on("pageerror", (e) => {
          console.error(e.message);
          errors.push(e.message);
        });
        page.on("console", (m) => {
          if (m.type() === "error") {
            console.error(m.text());
            errors.push(m.text());
          }
        });
        await page.addInitScript(() => {
          let n = 128;
          Math.random = () =>
            (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
        });
        const files = new Set();
        await page.route("**/*", (r) => {
          const u = new URL(r.request().url());
          if (u.origin !== "http://localhost") return r.abort();
          if (u.pathname === "/")
            return r.fulfill({
              contentType: "text/html",
              body:
                "<!doctype html><style>" +
                css +
                '.touch-none{height:667px!important;border:0}</style><body><script src="/app.js"></script>',
            });
          if (u.pathname === "/app.js")
            return r.fulfill({ contentType: "text/javascript", body: script });
          if (u.pathname.startsWith("/world/")) {
            const file = path.join("apps/web/public", u.pathname);
            files.add(file);
            return r.fulfill({ path: file });
          }
          return r.fulfill({ status: 204 });
        });
        await page.goto("http://localhost/?" + region);
        await page.waitForFunction(() => window.tripStep !== undefined, null, {
          timeout: 25000,
        });
        const gpu = await page.evaluate(() => {
          const gl = document.querySelector("canvas").getContext("webgl2");
          return gl.getParameter(
            gl.getExtension("WEBGL_debug_renderer_info")
              .UNMASKED_RENDERER_WEBGL,
          );
        });
        if (!gpu.includes("3090")) throw Error(gpu);
        for (let i = 0; i < 8; i++) {
          const rows = await page.evaluate((i) => window.tripStep(i), i);
          if (errors.length || rows.some((r) => !r.calls || !r.triangles))
            throw Error("Failed " + town + " " + errors.join());
          const key = town + "-" + (i + 1);
          for (const r of rows) {
            fs.writeFileSync(
              path.join(out, key + "-" + r.j + ".jpg"),
              Buffer.from(r.image.split(",")[1], "base64"),
            );
            delete r.image;
          }
          const bytes = [...files].reduce((a, f) => a + fs.statSync(f).size, 0);
          fs.writeFileSync(
            path.join(out, key + ".json"),
            JSON.stringify({ rows, bytes, region }),
          );
          console.log(
            key,
            rows.length,
            ...["calls", "triangles", "bytes"].map((k) =>
              Math.max(...rows.map((r) => r[k])),
            ),
          );
        }
        await page.close();
      }
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
