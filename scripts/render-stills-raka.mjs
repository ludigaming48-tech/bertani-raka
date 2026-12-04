// Render stills eksplisit RakaShort (1 frame per shot) via renderStill.
// Usage: node scripts/render-stills-raka.mjs <outDir> <f1,f2,...> [scale]
// Output: <outDir>/S{n}-f{f}.jpg  (n dari batas shot story.ts)
// Daftar default = mid tiap shot (3D, 1795f): 63,259,459,619,815,1037,1235,1408,1589,1737
import fs from "node:fs";
import path from "node:path";
import { globSync } from "node:fs";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

const remTmp = process.env.REMOTION_TMP || path.resolve("remotion-tmp");
fs.mkdirSync(remTmp, { recursive: true });
process.env.TEMP = process.env.TMP = process.env.REMOTION_TMP = remTmp;

const outDir = path.resolve(process.argv[2] || "out/raka/stills");
const frames = (process.argv[3] || "63,259,459,619,815,1037,1235,1408,1589,1737").split(",").map(Number);
const scale = process.argv[4] ? Number(process.argv[4]) : 1;
const inputProps = process.argv[5] ? JSON.parse(process.argv[5]) : {};
fs.mkdirSync(outDir, { recursive: true });

// batas shot (story.ts, 3D 1795f): S1 0-127, S2 131-387, S3 391-528, S4 532-707,
// S5 711-920, S6 924-1151, S7 1155-1315, S8 1319-1498, S9 1502-1676, S10 1680-1794
const BOUNDS = [[0,127],[131,387],[391,528],[532,707],[711,920],[924,1151],[1155,1315],[1319,1498],[1502,1676],[1680,1794]];
const shotOf = (f) => BOUNDS.findIndex(([a,b]) => f >= a && f <= b) + 1;

const browserExecutable =
  process.env.CHROME_EXECUTABLE ||
  globSync("node_modules/.remotion/chrome-headless-shell/**/chrome-headless-shell")[0];
if (!browserExecutable) {
  console.error("no chrome-headless-shell found: run `npx remotion browser ensure` or set CHROME_EXECUTABLE");
  process.exit(1);
}
console.log("browser:", browserExecutable);
console.log("inputProps:", JSON.stringify(inputProps), "scale:", scale);

const chromiumOptions = {
  gl: "swangle",
  flags: { "enable-unsafe-swiftshader": true, "disable-dev-shm-usage": true },
};

console.log("Bundling...");
const serveUrl = await bundle({
  entryPoint: path.resolve("src/index.ts"),
  publicDir: path.resolve("public"),
});

console.log("Selecting composition RakaShort...");
const composition = await selectComposition({
  serveUrl,
  id: "RakaShort",
  browserExecutable,
  chromiumOptions,
  inputProps,
});
console.log("composition:", composition.id, composition.width + "x" + composition.height, composition.durationInFrames + "f @" + composition.fps + "fps");

const onBrowserLog = (l) => { if (l.type === "error" || l.type === "warning") console.log(`[${l.type}]`, String(l.text).slice(0, 300)); };
for (const f of frames) {
  const t0 = Date.now();
  const out = path.join(outDir, `S${shotOf(f)}-f${f}.jpg`);
  await renderStill({
    composition, serveUrl, frame: f, output: out,
    imageFormat: "jpeg", jpegQuality: 88, scale,
    browserExecutable, chromiumOptions, timeoutInMilliseconds: 600000, onBrowserLog, inputProps,
  });
  const sz = fs.statSync(out).size;
  console.log("still", `S${shotOf(f)}-f${f}`, ((Date.now() - t0) / 1000).toFixed(1) + "s", (sz / 1024).toFixed(1) + "KB");
}
console.log("Stills done ->", outDir);
