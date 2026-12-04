// NDC probe RakaShort (pure TS, no three/remotion imports — jalan dengan
// `node --experimental-strip-types scripts/ndc-probe-raka.ts`).
// Proyeksi perspektif manual (lookAt + roll + fov vertikal, aspek 1080/1920).
// Gate: semua titik kunci |ndc|<=1; Raka >=20% tinggi frame di titik aksi;
// close-up wajah >=20% (kepala ~0,33m dari 2,16m kartu).
// Skala kartu Raka per shot (cast.ts): S1 f<60:1,0 else 1,2; S5 f<820:1,2 else 1,5;
// S9 f<1610:1,2 else 1,5; lainnya 1,0.
import { camAt, rakaPos, SHOTS, STILL_FRAMES, LUMBUNG, PILE, SUMUR, GUBUK } from "../src/videos/raka/story.ts";

type V3 = [number, number, number];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

const project = (p: V3, eye: V3, look: V3, roll: number, fovDeg: number) => {
  const fwd = norm(sub(look, eye));
  let right = norm(cross(fwd, [0, 1, 0]));
  let up = cross(right, fwd);
  // rotateZ(roll): putar right/up mengelilingi forward
  const c = Math.cos(roll), s = Math.sin(roll);
  const r2: V3 = [right[0] * c + up[0] * s, right[1] * c + up[1] * s, right[2] * c + up[2] * s];
  const u2: V3 = [up[0] * c - right[0] * s, up[1] * c - right[1] * s, up[2] * c - right[2] * s];
  right = r2; up = u2;
  const d = sub(p, eye);
  const x = dot(d, right), y = dot(d, up), depth = dot(d, fwd); // depth > 0 = di depan kamera
  if (depth <= 0.01) return { x: NaN, y: NaN, behind: true };
  const tanH = Math.tan((fovDeg * Math.PI) / 360), aspect = 1080 / 1920;
  return { x: x / (depth * tanH * aspect), y: y / (depth * tanH), behind: false };
};

const rakaScale = (id: number, f: number) => {
  if (id === 1) return f < 60 ? 1.0 : 1.2;
  if (id === 5) return f < 820 ? 1.2 : 1.5;
  if (id === 9) return f < 1610 ? 1.2 : 1.5;
  return 1.0;
};

const shotOf = (f: number) => SHOTS.find((s) => f >= s.a && f <= s.b) ?? SHOTS[SHOTS.length - 1];

// titik kunci per shot: [nama, posisi dunia, perlu-IN?]
const keyPoints = (id: number, f: number): [string, V3, boolean][] => {
  const [rx, , rz] = rakaPos(id, f);
  const sc = rakaScale(id, f);
  // S3 = kneel (mode "sit"): kepala ~1,25 m, puncak kartu ~1,35 m (bukan 1,72/2,05 berdiri).
  const headY = id === 3 ? 1.25 : 1.72 * sc;
  const topY = id === 3 ? 1.35 : 2.05 * sc;
  const pts: [string, V3, boolean][] = [
    ["raka-kaki", [rx, 0.05 * sc, rz], true],
    ["raka-kepala", [rx, headY, rz], true],
    ["raka-puncak", [rx, topY, rz], true],
  ];
  if (id === 1) pts.push(["lumbung", [LUMBUNG[0], 2, LUMBUNG[2]], false], ["gubuk", [GUBUK[0], 1.5, GUBUK[2]], false]);
  if (id === 4) pts.push(["sumur", [SUMUR[0], 1, SUMUR[2]], false]);
  if (id === 8 || id === 9) pts.push(["tumpukan", [PILE[0] + 0.5, 0.8, PILE[2]], true], ["lumbung", [LUMBUNG[0], 2, LUMBUNG[2]], false]);
  if (id === 10 && f >= 1730) pts.push(["lumbung", [LUMBUNG[0], 2, LUMBUNG[2]], false]);
  return pts;
};

const check = (frames: number[], label: string) => {
  let fails = 0;
  for (const f of frames) {
    const id = shotOf(f).id;
    const cam = camAt(id, f);
    const rows: string[] = [];
    let headFrac = 0;
    let feet: { x: number; y: number } | null = null, head: { x: number; y: number } | null = null;
    for (const [name, p, must] of keyPoints(id, f)) {
      const n = project(p, cam.pos, cam.look, cam.roll, cam.fov);
      const inF = !n.behind && Math.abs(n.x) <= 1 && Math.abs(n.y) <= 1;
      if (name === "raka-kaki") feet = n;
      if (name === "raka-kepala") head = n;
      rows.push(`${name}(${n.behind ? "BEHIND" : n.x.toFixed(2) + "," + n.y.toFixed(2)})${inF ? "" : must ? " OUT!" : " out"}`);
      if (must && !inF) fails++;
    }
    if (feet && head && !feet.behind && !head.behind) headFrac = (head.y - feet.y) / 2;
    const action = [2, 3, 4, 6, 7, 8].includes(id);
    const fracOk = !action || headFrac >= 0.20;
    if (!fracOk) fails++;
    console.log(`${label} S${id} f${f}: Raka ${(headFrac * 100).toFixed(1)}% tinggi frame ${fracOk ? "OK" : "FAIL<20%"} | ${rows.join(" ")}`);
  }
  return fails;
};

let fails = 0;
console.log("== NDC probe RakaShort (gate: titik kunci IN, Raka aksi >=20%) ==");
fails += check([30, ...STILL_FRAMES, 1790], "MID "); // + S1a wide f30 + S10b crane f1790
// gestur baru: awal/tengah/akhir tiap gestur (D9 gate 3 still)
fails += check([150, 240, 360, // S2 cangkul: hantaman awal/tengah/akhir
  400, 460, 520, // S3 tanam
  540, 620, 690, // S4 siram (jalan / awal siram / akhir siram)
  950, 1037, 1140, // S6 panen
  1160, 1240, 1300, // S7 pikul
  1330, 1410, 1480, // S8 tumpuk
], "GEST");
console.log(fails === 0 ? "NDC PROBE: ALL PASS" : `NDC PROBE: ${fails} FAIL`);
process.exit(fails === 0 ? 0 : 1);
