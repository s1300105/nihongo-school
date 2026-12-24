// Use the app's rem sizes and responsive layout for the isolated JourneyMap.
const fs = require("fs");
const path = require("path");
const { createRequire } = require("module");

exports.styles = async (base, scale) => {
  const plugin = require("@tailwindcss/postcss");
  const postcss = createRequire(require.resolve("@tailwindcss/postcss"))(
    "postcss",
  );
  const from = path.join(base, "app/globals.css");
  const tailwind = path.dirname(require.resolve("tailwindcss/package.json"));
  const src = fs
    .readFileSync(from, "utf8")
    .replace(
      '@import "tailwindcss";',
      `@import "${tailwind}/index.css" source(none);\n@source "../components/journey";\n@source inline("px-4 sm:px-6");`,
    )
    .replace(/^@import "@fontsource.*$/gm, "");
  const { css } = await postcss([plugin({ base })]).process(src, { from });
  return (
    css +
    `\nhtml{font-size:${scale}%}*{transition:none!important;animation:none!important}`
  );
};

// Illustrate the clearance on the first stop. This is an offline mask, not a runtime algorithm.
exports.preview = async (page, output) => {
  await page.evaluate(async () => {
    const el = document.querySelector("[data-tiles]");
    const btn = el.querySelector('button[aria-pressed="true"]');
    const img = new Image();
    img.src = window.edgeMask;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const px = ctx.getImageData(0, 0, img.width, img.height).data;
    const first = px.findIndex((n, i) => i % 4 === 0 && n > 127);
    if (first < 0) throw Error("No kappa");
    const top =
      (Math.floor(first / 4 / img.width) * el.clientHeight) / img.height;
    const r = window.marker.marks[window.marker.selected];
    const lift = Math.max(0, Math.ceil(r.y + r.h - top + 6));
    if (lift > r.y) throw Error("Insufficient space for marker");
    btn.style.translate = "0 -" + lift + "px";
    window.marker.previewLift = lift;
  });
  await page.locator("[data-tiles]").screenshot({ path: output });
};
