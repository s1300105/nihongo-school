/**
 * Makes the pictures of the splash screen, the still that iOS shows from the tap on the icon until the app draws:
 *   (cd apps/web && pnpm exec tsx scripts/splash.ts)
 * From the two originals of nihongo-assets (public/animations/mascot/kappa-splash-washi.webp and kappa-splash-face.svg:
 * the washi over the whole screen, the kappa's face in the middle, SPLASH_FACE of the short side wide) it makes
 * - public/splash/<w>x<h>.jpg, one per screen in lib/splash.ts, for the web app on the home screen;
 * - the two pictures that LaunchScreen.storyboard of apps/ios lays out by itself.
 * Run it again when an original is delivered anew, or a new iPhone's screen is added to lib/splash.ts.
 */
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { SPLASH_FACE, SPLASH_SCREENS, splashFile } from "../src/lib/splash";

// (sharp comes with Next.js, which alone can see it)
const sharp = createRequire(createRequire(import.meta.url).resolve("next/package.json"))("sharp");

const web = path.resolve(import.meta.dirname, "..");
const art = path.join(web, "public/animations/mascot");
const washi = path.join(art, "kappa-splash-washi.webp");
const face = readFileSync(path.join(art, "kappa-splash-face.svg"));
const FACE_BOX = 280; // the width of the drawing's own box

/** The face, drawn from its lines at this width (px). */
const faceAt = (width: number): Promise<Buffer> =>
  sharp(face, { density: (72 * width) / FACE_BOX }).resize({ width }).png({ compressionLevel: 9 }).toBuffer();

async function main() {
  const out = path.join(web, "public/splash");
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  let total = 0;
  for (const screen of SPLASH_SCREENS) {
    const [w, h] = [screen.width * screen.ratio, screen.height * screen.ratio];
    const file = path.join(web, "public", splashFile(screen));
    await sharp(washi)
      .resize(w, h, { fit: "cover" })
      .composite([{ input: await faceAt(Math.round(Math.min(w, h) * SPLASH_FACE)), gravity: "centre" }])
      .jpeg({ quality: 78, mozjpeg: true, chromaSubsampling: "4:4:4" })
      .toFile(file);
    total += statSync(file).size;
    console.log(`${path.basename(file)}: ${statSync(file).size} bytes`);
  }
  console.log(`${SPLASH_SCREENS.length} screens, ${total} bytes`);

  const assets = path.resolve(web, "../ios/ios/App/App/Assets.xcassets");
  // (sharp enough for the 13-inch iPad: 72% of 1032 pt at 2x)
  const pictures: Record<string, [string, Buffer]> = {
    SplashFace: ["face.png", await faceAt(1486)],
    SplashWashi: ["washi.jpg", await sharp(washi).jpeg({ quality: 90, mozjpeg: true }).toBuffer()],
  };
  for (const [name, [file, data]] of Object.entries(pictures)) {
    const dir = path.join(assets, `${name}.imageset`);
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, file), data);
    const contents = { images: [{ filename: file, idiom: "universal" }], info: { author: "xcode", version: 1 } };
    writeFileSync(path.join(dir, "Contents.json"), JSON.stringify(contents, null, 2) + "\n");
    console.log(`${name}: ${data.length} bytes`);
  }
}

void main();
