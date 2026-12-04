// Tree/occlusion audit RakaShort FIX5 (pure TS, jalan dengan
// `node --experimental-strip-types scripts/tree-audit-raka.ts`).
// Proyeksi tiap pohon/semak (bola pembatas: pusat y=h/2, r~0,45*h) ke NDC di
// frame kunci; laporkan yang menutupi >25% tinggi frame (GAGAL) atau 15-25% (WARN).
// Data TREES/BUSHES disalin dari world.ts — bila world.ts berubah, samakan di sini.
import { camAt, SHOTS } from "../src/videos/raka/story.ts";

type V3 = [number, number, number];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

const project = (p: V3, eye: V3, look: V3, roll: number, fovDeg: number) => {
  const fwd = norm(sub(look, eye));
  let right = norm(cross(fwd, [0, 1, 0]));
  let up = cross(right, fwd);
  const c = Math.cos(roll), s = Math.sin(roll);
  const r2: V3 = [right[0] * c + up[0] * s, right[1] * c + up[1] * s, right[2] * c + up[2] * s];
  const u2: V3 = [up[0] * c - right[0] * s, up[1] * c - right[1] * s, up[2] * c - right[2] * s];
  right = r2; up = u2;
  const d = sub(p, eye);
  const x = dot(d, right), y = dot(d, up), depth = dot(d, fwd);
  if (depth <= 0.01) return { x: NaN, y: NaN, behind: true, depth: 0 };
  const tanH = Math.tan((fovDeg * Math.PI) / 360), aspect = 1080 / 1920;
  return { x: x / (depth * tanH * aspect), y: y / (depth * tanH), behind: false, depth };
};

const TREES: [string, number, number, number][] = [
  ["tree_oak", -19, -3, 3.0], ["tree_default", -12, 8, 3.0], ["tree_cone", 16, -10, 3.2], // FIX5c: sinkron world.ts
  ["tree_oak", 14, -6, 3.2], ["tree_default", -11, -20, 2.4], ["tree_cone", 6, -18, 3.8],
  ["tree_fat", -20, -12, 2.6], ["tree_oak", 18, 2, 3.4], ["tree_default", 0, -22, 3.2],
  ["tree_cone", -4, 14, 2.6], ["tree_fat", 17, 16, 2.8], ["tree_oak", -16, 12, 3.0],
  ["tree_default", 20, -12, 3.4], ["tree_cone", -20, 4, 3.0],
];
const BUSHES: [number, number, number][] = [[-9, 7, 1.1], [7, -4, 0.9], [-2, -9, 0.85], [11, 3, 1.0], [-13, -6, 1.3], [4, 11, 0.9]];

const shotOf = (f: number) => SHOTS.find((s) => f >= s.a && f <= s.b) ?? SHOTS[SHOTS.length - 1];
const FRAMES = [63, 150, 156, 240, 360, 400, 460, 520, 540, 620, 690, 815, 950, 1037, 1140, 1160, 1240, 1300, 1330, 1410, 1480, 1589, 1737];
let fails = 0, warns = 0;
for (const f of FRAMES) {
  const id = shotOf(f).id;
  const cam = camAt(id, f);
  const hits: string[] = [];
  const checkOne = (name: string, x: number, z: number, h: number) => {
    const r = h * 0.45, cy = h / 2;
    const n = project([x, cy, z], cam.pos, cam.look, cam.roll, cam.fov);
    if (n.behind) return;
    if (Math.abs(n.x) > 1.3 || Math.abs(n.y) > 1.3) return;
    const cover = (2 * Math.atan(r / n.depth) / ((cam.fov * Math.PI) / 180)) * 100; // % tinggi frame
    if (cover > 25) { fails++; hits.push(`${name}@(${x},${z}) COVER ${cover.toFixed(0)}% ndc(${n.x.toFixed(2)},${n.y.toFixed(2)}) FAIL>25%`); }
    else if (cover > 15) { warns++; hits.push(`${name}@(${x},${z}) cover ${cover.toFixed(0)}% ndc(${n.x.toFixed(2)},${n.y.toFixed(2)}) WARN`); }
  };
  for (const [nm, x, z, h] of TREES) checkOne(nm, x, z, h);
  for (const [x, z, sc] of BUSHES) checkOne("bush", x, z, 1.0 * sc);
  console.log(`S${id} f${f}: ${hits.length ? hits.join(" | ") : "bersih (tidak ada pohon/semak >15% frame)"}`);
}
console.log(fails === 0 ? `TREE AUDIT: PASS (${warns} warn)` : `TREE AUDIT: ${fails} FAIL, ${warns} warn`);
process.exit(fails === 0 ? 0 : 1);
