// Render stills eksplisit RakaShort (1 frame per shot) via renderStill.
// Usage: node scripts/render-stills-raka.mjs <outDir> <f1,f2,...> [scale]
// Output: <outDir>/S{n}-f{f}.jpg  (n dari batas shot story.ts)
// Daftar default = mid tiap shot: 66,271,479,635,835,1070,1276,1450,1632,1781
import fs from "node:fs";
import path from "node:path";
import { globSync } from "node:fs";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

const remTmp = process.env.REMOTION_TMP || path.resolve("remotion-tmp");
fs.mkdirSync(remTmp, { recursive: true });
process.env.TEMP = process.env.TMP = process.env.REMOTION_TMP = remTmp;

const outDir = path.resolve(process.argv[2] || "out/raka/stills");
const frames = (process.argv[3] || "66,271,479,635,835,1070,1276,1450,1632,1781").split(",").map(Number);
const scale = process.argv[4] ? Number(process.argv[4]) : 1;
const inputProps = process.argv[5] ? JSON.parse(process.argv[5]) : {};
fs.mkdirSync(outDir, { recursive: true });

// batas shot (story.ts): S1 0-132, S2 133-410, S3 411-547, S4 548-723, S5 724-946,
// S6 947-1193, S7 1194-1358, S8 1359-1541, S9 1542-1723, S10 1724-1838
const BOUNDS = [[0,132],[133,410],[411,547],[548,723],[724,946],[947,1193],[1194,1358],[1359,1541],[1542,1723],[1724,1838]];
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
