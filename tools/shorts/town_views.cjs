// Reuse the game's town renderer without the travel film's foreground actor.
const fs = require("node:fs"), path = require("node:path");
const {chromium} = require("playwright-core");
const dir = path.resolve(__dirname, "../movies");
const pub = path.resolve(__dirname, "../../apps/web/public");
const out = process.argv[2];
const flight = fs.readFileSync(path.join(dir, "flight.js"), "utf8");
if (!flight.includes("  const actor = await") || !flight.includes("  const focus =")) throw Error("Check flight.js");
const source = flight.replace("const shots = {", `const shots = {
  1: ["pond", [-9,1,-2],[-25,14,24]],
  2: ["market", [-12,2,1],[-27,11,17]],`)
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
  stdin: { contents: source, resolveDir: dir }, bundle:true,write:false,
  nodePaths:require.resolve.paths("three")
}).outputFiles[0].text;
(async()=>{
  const b = await chromium.launch({args:["--enable-unsafe-swiftshader"]});
  try {
    for (const town of (process.argv.length>3?process.argv.slice(3).map(Number):[1,2,3,4,5,6,7,8])) {
      const page = await b.newPage();
      await page.route("**/*",r=>{
        const u=new URL(r.request().url());
        if(u.origin!=="http://localhost")return r.abort();
        if(u.pathname==="/")return r.fulfill({contentType:"text/html",body:"<html></html>"});
        if(!/^\/world\/n5-[a-z]+\/[a-z0-9.-]+\.(json|glb)$/.test(u.pathname))return r.abort();
        return r.fulfill({path:pub+u.pathname});
      });
      await page.goto("http://localhost/");
      await page.addScriptTag({content:code});
      const img=await page.evaluate(async t=>{
        await window.setup(t);
        window.resizeMovie(1260,2240);
        return window.frame(48);
      },town);
      fs.writeFileSync(path.join(out,town+".jpg"),Buffer.from(img,"base64"));
      console.log("Rendered",town);
      await page.close();
    }
  }finally{await b.close()}
})();
