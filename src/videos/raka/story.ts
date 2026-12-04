// RAKA, PETANI TANAH KERING — timeline + camera grammar (gaya YT 6, STUDY-YT6.md).
// Shot boundaries from /var/tmp/bertani-raka/voice/shot_starts.json (start*30, ceil):
//   S1 0-132, S2 133-410, S3 411-547, S4 548-723, S5 724-946,
//   S6 947-1193, S7 1194-1358, S8 1359-1541, S9 1542-1723, S10 1724-1838.
// TOTAL 1839f @30fps = 61.272 dtk. Aksi S2+S3+S4+S6+S7+S8 = 38.808 dtk = 63.3%.
// Lighting per BAGIAN (P8): S1-S5 siang terik, S6-S8 golden sore, S9-S10 pagi cerah.
// Camera grammar (P1): >=2 framing/shot, glide smootherstep 18-40f, reframe >1/2
// frame = hard cut, hold push-in 0.15-0.35%/f, kick 7f flip-sign tiap frame,
// roll 4-8 deg di beat penekanan, flash putih 4f akhir S1 (f129-132).
export const FPS = 30;
export const TOTAL = 1839;
export const FLASH_AT = 129; // flash putih f129-132 (4 frame), akhir hook S1

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
/** symmetric smootherstep glide (YT 6 story.ts) */
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
/** deterministic hash -> [0,1) */
export const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export type Light = "siang" | "golden" | "pagi";
export type ShotDef = { id: number; a: number; b: number; light: Light; pose: string; expr: string };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 132, light: "siang", pose: "stand", expr: "tegas" },
  { id: 2, a: 133, b: 410, light: "siang", pose: "hoe", expr: "fokus" },
  { id: 3, a: 411, b: 547, light: "siang", pose: "plant", expr: "fokus" },
  { id: 4, a: 548, b: 723, light: "siang", pose: "carry-water", expr: "lelah" },
  { id: 5, a: 724, b: 946, light: "siang", pose: "look-up", expr: "cemas" },
  { id: 6, a: 947, b: 1193, light: "golden", pose: "harvest", expr: "puas" },
  { id: 7, a: 1194, b: 1358, light: "golden", pose: "carry-sack", expr: "lelah" },
  { id: 8, a: 1359, b: 1541, light: "golden", pose: "stack", expr: "tertawa" },
  { id: 9, a: 1542, b: 1723, light: "pagi", pose: "stand-relief", expr: "lega" },
  { id: 10, a: 1724, b: 1838, light: "pagi", pose: "smile-shoulder", expr: "puas" },
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f <= s.b) ?? SHOTS[SHOTS.length - 1];
export const midOf = (id: number) => { const s = SHOTS[id - 1]; return Math.floor((s.a + s.b) / 2); };
export const STILL_FRAMES = SHOTS.map((s) => Math.floor((s.a + s.b) / 2)); // 66,271,479,635,835,1070,1276,1450,1632,1781

// ---------------- palettes (per BAGIAN, P8) ----------------
export type Palette = {
  skyTop: string; skyMid: string; skyBot: string; sun: string; sunCore: string;
  hillFar: string; hillNear: string; ground: string; groundDark: string; bed: string;
  furrow: string; crop: string; cropDry: string; shadow: string; cloud: string;
};
export const PALETTES: Record<Light, Palette> = {
  siang: {
    skyTop: "#8ec9ee", skyMid: "#bfe3f7", skyBot: "#eaf7ff", sun: "#fff3b0", sunCore: "#ffffff",
    hillFar: "#a8c8a0", hillNear: "#7fae72", ground: "#c9a86a", groundDark: "#a9854e",
    bed: "#b98f4e", furrow: "#8f6b34", crop: "#5da24a", cropDry: "#c2a15c", shadow: "rgba(60,40,10,0.35)", cloud: "#ffffff",
  },
  golden: {
    skyTop: "#ff9e6b", skyMid: "#ffc98f", skyBot: "#ffe6b8", sun: "#ffdf8a", sunCore: "#fff6d8",
    hillFar: "#d89a6a", hillNear: "#a8763e", ground: "#d9a05b", groundDark: "#b57e3e",
    bed: "#c08a45", furrow: "#8a5a28", crop: "#e0a83c", cropDry: "#c98f3a", shadow: "rgba(90,40,90,0.45)", cloud: "#ffe9c9",
  },
  pagi: {
    skyTop: "#6fbdf0", skyMid: "#a8dcf7", skyBot: "#e2f4ff", sun: "#fff0a8", sunCore: "#ffffff",
    hillFar: "#93c48d", hillNear: "#6aa866", ground: "#bfa15e", groundDark: "#9c7f45",
    bed: "#a9854e", furrow: "#7d5f30", crop: "#4e9a44", cropDry: "#b3924e", shadow: "rgba(50,60,20,0.30)", cloud: "#ffffff",
  },
};

// ---------------- camera ----------------
// World = 1080x1920 px. Camera {x, y (pusat), z (zoom), roll (rad), dof (blur latar?)}.
// Cam values may be numbers or (f)=>number (untuk follow shot S4/S7).
export type CamVal = number | ((f: number) => number);
export type Cam = { x: CamVal; y: CamVal; z: CamVal; roll: CamVal; dof: boolean };
type Key = { at: number; dur?: number; cut?: boolean; cam: Cam; push?: number };
const C = (x: CamVal, y: CamVal, z: CamVal, roll: CamVal = 0, dof = false): Cam => ({ x, y, z, roll, dof });
const rv = (v: CamVal, f: number) => (typeof v === "function" ? v(f) : v);
const mixCam = (a: Cam, b: Cam, k: number, f: number): Cam => ({
  x: rv(a.x, f) + (rv(b.x, f) - rv(a.x, f)) * k,
  y: rv(a.y, f) + (rv(b.y, f) - rv(a.y, f)) * k,
  z: rv(a.z, f) + (rv(b.z, f) - rv(a.z, f)) * k,
  roll: rv(a.roll, f) + (rv(b.roll, f) - rv(a.roll, f)) * k,
  dof: k > 0.5 ? b.dof : a.dof,
});
const resolveCam = (c: Cam, f: number) => ({ x: rv(c.x, f), y: rv(c.y, f), z: rv(c.z, f), roll: rv(c.roll, f), dof: c.dof });

// Raka jalan S4 (548-723): x 300 -> 700; S7 (1194-1358): x 350 -> 720. Langkah 0.8 m ~ 12f/langkah.
export const rakaX = (f: number) => {
  if (f >= 548 && f <= 723) return 300 + ((f - 548) / 175) * 400;
  if (f >= 1194 && f <= 1358) return 350 + ((f - 1194) / 164) * 370;
  return 540;
};
// Posisi kaki Raka (world) per shot; S5/S9 SAMA (pasangan P5: medium + lumbung + langit).
export const rakaPos = (f: number): { x: number; y: number } => {
  const s = shotAt(f).id;
  if (s === 2) return { x: 480, y: 1580 };
  if (s === 3) return { x: 540, y: 1600 };
  if (s === 4 || s === 7) return { x: rakaX(f), y: 1560 };
  if (s === 5 || s === 9) return { x: 620, y: 1500 };
  if (s === 6) return { x: 500, y: 1580 };
  if (s === 8) return { x: 700, y: 1500 };
  return { x: 540, y: 1560 };
};

// Kunci kamera per shot (local frame). push = laju push-in zoom/frame selama segmen.
const KEYS: Record<number, Key[]> = {
  1: [
    { at: 0, cam: C(540, 1010, 0.92, 0), push: 0.002 },
    { at: 66, dur: 36, cam: C(540, 1280, 1.45, 0.02), push: 0.0025 },
  ],
  2: [
    { at: 0, cam: C(480, 1320, 1.2, 0), push: 0.002 },
    { at: 105, dur: 30, cam: C(480, 1420, 1.7, -0.03), push: 0.0025 },
    { at: 138, cut: true, cam: C(470, 1400, 2.0, 0.05, true), push: 0.003 }, // cut di "Sekali" (~f271)
  ],
  3: [
    { at: 0, cam: C(540, 1350, 1.4, 0), push: 0.002 },
    { at: 60, dur: 30, cam: C(560, 1560, 2.1, 0.03, true), push: 0.0025 },
  ],
  4: [
    { at: 0, cam: C(500, 1300, 1.1, 0), push: 0.002 },
    { at: 80, dur: 36, cam: C((f) => rakaX(f) - 20, 1420, 1.6, 0.02), push: 0.0025 },
  ],
  5: [
    { at: 0, cam: C(620, 1250, 1.35, 0), push: 0.002 },
    { at: 111, cut: true, cam: C(620, 1150, 2.2, -0.05, true), push: 0.003 }, // cut ke close-up wajah cemas (~f835)
  ],
  6: [
    { at: 0, cam: C(540, 1250, 1.05, 0), push: 0.002 },
    { at: 60, dur: 36, cam: C(500, 1400, 1.6, 0.04), push: 0.0025 },
  ],
  7: [
    { at: 0, cam: C(500, 1300, 1.15, 0), push: 0.002 },
    { at: 70, dur: 30, cam: C((f) => rakaX(f), 1420, 1.65, -0.02), push: 0.0025 },
  ],
  8: [
    { at: 0, cam: C(720, 1300, 1.3, 0), push: 0.002 },
    { at: 91, cut: true, cam: C(760, 1450, 1.9, 0.06, true), push: 0.003 }, // cut ke close-up karung jatuh (~f1450)
  ],
  9: [
    // framing SAMA dengan S5 (P5): medium Raka + lumbung + langit, lalu close-up lega.
    { at: 0, cam: C(620, 1250, 1.35, 0), push: 0.002 },
    { at: 90, dur: 30, cam: C(620, 1150, 2.2, 0.03, true), push: 0.0025 },
  ],
  10: [
    { at: 0, cam: C(540, 1180, 2.1, -0.04, true), push: 0.0025 },
    { at: 56, dur: 40, cam: C(540, 1000, 0.95, 0), push: 0.002 }, // crane-out penutup
  ],
};

export type CamState = { x: number; y: number; z: number; roll: number; dof: boolean };
export const camAt = (f: number): CamState => {
  const s = shotAt(f);
  const local = f - s.a;
  const keys = KEYS[s.id];
  let cur: Cam = keys[0].cam;
  let segStart = 0;
  let push = keys[0].push ?? 0.002;
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (local < k.at) break;
    if (k.cut || local >= k.at + (k.dur ?? 0)) {
      cur = k.cam; segStart = k.at; push = k.push ?? 0.002;
    } else {
      const g = glide((local - k.at) / (k.dur ?? 24));
      cur = mixCam(cur, k.cam, g, f); segStart = k.at; push = k.push ?? 0.002;
    }
  }
  const c = resolveCam(cur, f);
  // push-in merayap sejak awal segmen berjalan (hold >=12f tanpa push-in DILARANG, P1)
  const z = c.z * Math.pow(1 + push, Math.max(0, local - segStart));
  return { x: c.x, y: c.y, z, roll: c.roll, dof: c.dof };
};

// ---------------- kick 7 frame (flip sign tiap frame, decay) ----------------
// S2: hantaman cangkul tiap 30f (150,180,...,390). S8: karung jatuh (1400,1440,1480,1520).
export const KICKS: number[] = [150, 180, 210, 240, 270, 300, 330, 360, 390, 1400, 1440, 1480, 1520];
export const kickAt = (f: number): { dx: number; dy: number; roll: number } => {
  for (const k of KICKS) {
    const d = f - k;
    if (d >= 0 && d < 7) {
      const sign = d % 2 === 0 ? 1 : -1;
      const amp = 12 * (1 - d / 7);
      return { dx: amp * sign, dy: amp * 0.4 * sign, roll: 0.012 * sign * (1 - d / 7) };
    }
  }
  return { dx: 0, dy: 0, roll: 0 };
};

// Debu hantaman S2 + tetes air S4 + butir panen S6: partikel deterministik.
export const dustAt = (f: number): { x: number; y: number; r: number; a: number }[] => {
  const out: { x: number; y: number; r: number; a: number }[] = [];
  if (shotAt(f).id !== 2) return out;
  for (const k of KICKS.filter((x) => x < 410)) {
    const d = f - k;
    if (d >= 0 && d < 18) {
      for (let i = 0; i < 7; i++) {
        const h = hash(k * 10 + i);
        out.push({ x: 480 + (h - 0.5) * 220 * (d / 18 + 0.3), y: 1560 - h * 90 * (d / 18 + 0.2), r: 6 + h * 14 * (1 - d / 18), a: 0.55 * (1 - d / 18) });
      }
    }
  }
  return out;
};
