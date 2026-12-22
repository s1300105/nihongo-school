// Render the game's scenery without the traveller in the foreground.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright-core");

const shots = [
  // Aim and camera, in metres, for the conversation and the view out of town.
  [[-37.7,0.64,-11],[-39.5,2.3,-5],[-36,1,-6],[-55,15,15]],
  [[-30,0.46,2],[-33,2.5,8],[-32,2,-2],[-48,13,19]],
  [[-4,0.5,0.4],[-7,2.45,6],[-3,1,-3],[-17,15,17]],
  [[-35,0.42,1],[-38,2,6.5],[-33,2,-3],[-17,15,16]],
  [[-34,0.5,-2],[-37,2.8,4],[-10,4,-3],[-27,17,17]],
  [[-33,0.5,1],[-37,2.8,7],[-2,1,-2],[-17,15,17]],
  [[-33.5,0.5,1],[-36.3,2.25,6.6],[-31,1,-4],[-45,15,16]],
  [[-43,0.5,0],[-46,2.45,6],[-42,2,-4],[-58,16,16]],
];
const root = path.resolve(__dirname, "../..");
const pub = path.join(root, "apps/web/public");
const dir = path.join(root, "tools/movies");
const out = path.resolve(process.argv[2] || ".");
if (out === root || out.startsWith(root + path.sep)) throw Error("Use an external output folder");
const flight = fs.readFileSync(path.join(dir, "flight.js"), "utf8");
// Bypass the N5 pass at the start of the harbour film. Keep the shared lighting and scenery.
const entry = flight.indexOf("window.setup =");
const required = ["async function locationShot(", "const [name, aim, peak, gesture, farewell]", "  const actor = await", "  const focus ="];
if (entry < 0 || !required.every(token => flight.slice(0, entry).includes(token))) throw Error("Check flight.js");
const source = (flight.slice(0, entry) + "window.locationShot = locationShot;")
  .replace("const [name, aim, peak, gesture, farewell]", "const [aim, peak] = window.view; const [name]")
  .replace(/  const actor = await[\s\S]*?(?=  const focus =)/, `
  const pose = () => {
    camera.position.set(...peak);
    camera.lookAt(...aim);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return 0;
  };
`);
const code = require("esbuild").buildSync({
  stdin: { contents: source, resolveDir: dir },
  bundle: true, write: false, nodePaths: require.resolve.paths("three"),
}).outputFiles[0].text;

async function run() {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ["--enable-unsafe-swiftshader"] });
  try {
    const towns = process.argv.length > 3 ? process.argv.slice(3).map(Number) : shots.map((_, i) => i + 1);
    for (const town of towns) {
      for (const i of (process.env.CLOSE_ONLY ? [0] : [0, 1])) {
        const page = await b.newPage();
        await page.route("**/*", r => {
          const u = new URL(r.request().url());
          if (u.origin !== "http://localhost") return r.abort();
          if (u.pathname === "/") return r.fulfill({ contentType: "text/html", body: "<html></html>" });
          if (!/^\/world\/n4-[a-z]+\/[a-z0-9.-]+\.(json|glb)$/.test(u.pathname)) return r.abort();
          return r.fulfill({ path: pub + u.pathname });
        });
        await page.goto("http://localhost/");
        await page.addScriptTag({ content: code });
        const img = await page.evaluate(async ([town, view, w]) => {
          window.view = view;
          const scene = await window.locationShot(town, true);
          scene.resize(w, w * 16 / 9);
          return scene.render(48);
        }, [town, shots[town - 1].slice(i * 2, i * 2 + 2), process.env.PROOF ? 360 : 1296]);
        fs.writeFileSync(path.join(out, `scene-${town}-${i}.jpg`), Buffer.from(img, "base64"));
        console.log("Rendered", town, i);
        await page.close();
      }
    }
  } finally {
    await b.close();
  }
}
run().catch(e => { console.error(e); process.exitCode = 1; });
