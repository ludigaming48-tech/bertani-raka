// RAKA cast: flat 2D characters on the farm, reusing the bridge drawing kit
// (toon.ts) and sprite pool (castpool.ts Pool/Actor/Fx). Raka is the face of
// the short: close-ups S1/S5/S9 use scale 1.2-1.5 (wajah 20-45% tinggi frame).
// D9 (d9-diagnosis.md §2-§3): tiap kata kerja HARUS terbaca di satu frame diam —
// tangan gestur >=60u di luar siluet + digambar SETELAH kepala bila dekat kepala
// (sudah di toon.ts: reach/cup/point/shield) + KONTAK fisik eksplisit.
// tilt/headTilt dalam DERAJAT (0,55 ~ bug — pakai derajat, mis. tilt 15).
// Sentuh tanah: hy = sole - 0,22*HH (fix D9b di toon.ts, touch:true + mode "sit").
// 1 kata kerja baru + 1 setup baru per shot (R8); 8 ekspresi berbeda di video (T5).
// S5/S9 staging SAMA (posisi + framing), hanya ekspresi + tetangga + isi lumbung beda (P5).
import * as THREE from "three";
import { Pen, bodyFront, bodySide, townsfolk, fxPuff, fxSplash, fxContact, Outfit, Expr, FrontOpts, SideOpts } from "./toon";
import { Pool, Actor, Fx, type Place, type FxPlace, type Stage, type CamInfo } from "./castpool";
import { FPS, SHOTS, rakaPos, walkingAt, hoeK, hoeImpact, harvestP, sackDrop, pourAt, PILE, smooth } from "./story";

export { Pool, Actor, Fx };
export type { Place, FxPlace, Stage, CamInfo };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const CONTACT: [number, number, number] = [0.2, 0.21, 0.33];

/** RAKA, petani tanah kering — kemeja biru petani + celana cokelat + topi caping
 *  (topi "cap" jerami #d9b45c; toon.ts tidak punya topi kerucut — cap jerami +
 *  detail:true memberi anyaman kain di torso, fabricHD ala F-13). */
const RAKA: Outfit = {
  jacket: "#2f6f8f", pants: "#4a3a28", boots: "#3a2a12",
  hat: "cap", cap: "#d9b45c", moustache: "#3a2a1a", skin: "#f5c9a0",
  buttons: "#e8c45a", detail: true,
};
const FOLK = [0, 1, 2, 3, 4, 5].map((v) => townsfolk(v));

const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

type Who = { i: number; o: Outfit; okey: string };
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, fo: FrontOpts, scale = 1): Place => {
  const tmp = new THREE.Vector3();
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const f2: FrontOpts = { ...fo, seed: seedOf(who.i) };
  return {
    key: `F|${who.okey}|${fkey(f2)}`, x, y, z, scale,
    yaw: Math.atan2(cam.pos.x - x, cam.pos.z - z),
    draw: (p: Pen) => bodyFront(p, who.o, f2),
    size: [w, h, k],
  };
};
/** side-view person (bodySide profile card). mirror=true = menghadap kiri layar.
 *  Jalan S4/S7: Raka bergerak (-x,-z) sementara kamera di (+x,+z)-nya -> mirror=true. */
const sidePerson = (cam: CamInfo, who: Who, x: number, y: number, z: number, so: SideOpts, scale = 1, mirror = false): Place => {
  const tmp = new THREE.Vector3();
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const s2: SideOpts = { ...so, seed: seedOf(who.i) };
  return {
    key: `S|${who.okey}|${fkey(s2)}`, x, y, z, scale,
    yaw: Math.atan2(cam.pos.x - x, cam.pos.z - z),
    mirror,
    draw: (p: Pen) => bodySide(p, who.o, s2),
    size: [w, h, k],
  };
};
const blob = (out: Stage, x: number, y: number, z: number, sc = 1) => {
  const cc = hexOf(CONTACT, 1);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p: Pen) => fxContact(p, cc), x, y: y + 0.022, z, w: 0.52 * sc, h: 0.4 * sc, flat: true, rot: 0 });
};

/** everyone with a face in shot `id` at frame f. Cabang per f = sub-framing kamera,
 *  supaya tiap setup kamera mendapat pose/posisi/skala sendiri (cast per-frame). */
export const rakaStage = (id: number, f: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const blink = (f % 53) < 3;
  const put = (who: Who, x: number, y: number, z: number, fo: FrontOpts, scale = 1) => {
    out.places.push(person(cam, who, x, y, z, fo, scale));
    blob(out, x, y, z, scale);
  };
  const sput = (who: Who, x: number, y: number, z: number, so: SideOpts, scale = 1, mirror = false) => {
    out.places.push(sidePerson(cam, who, x, y, z, so, scale, mirror));
    blob(out, x, y, z, scale);
  };
  const [rx, , rz] = rakaPos(id, f);
  const R = { i: 11, o: RAKA, okey: "raka" };
  switch (id) {
    case 1: { // HOOK: wide ladang -> medium cangkul tertancap -> CU wajah tegas
      const sc = f < 60 ? 1.0 : 1.2;
      put(R, rx, 0, rz, { mode: "stand", expr: "stern", blink, prop: ["pick", 1] }, sc);
      break;
    }
    case 2: { // MENCANGKUL (FIX5, A1/A3): tilt + crouch MENGIKUTI ayunan — dalam (tilt 26,
      // crouch 1) di hantaman, tegak (tilt 10, crouch 0,45) di puncak ayunan. Tiap frame
      // beda pose (v1: tilt 15 tetap = frame "istirahat" statis t=6,0/8,64).
      const expr: Expr = f >= 300 ? "pained" : "stern"; // "Seratus kali" -> lelah
      const hk = hoeK(f);
      put(R, rx, 0, rz, { mode: "stand", expr, blink, tilt: 14 + 20 * hk, crouch: 0.45 + 0.55 * hk, prop: ["pick", hk] }); // FIX5d: tilt 10+16->14+20 (badan membungkuk dalam = usaha terbaca di CU f240/f360)
      const imp = hoeImpact(f);
      if (imp > 0) {
        const u = q(1 - imp, 20);
        out.fx.push({ key: `hoedust${u}`, cw: 300, ch: 300, draw: (p: Pen) => fxPuff(p, u, "190,150,95"), x: 1.6, y: 0.25, z: 1.0, w: 1.2 + 0.8 * imp, h: 1.2 + 0.8 * imp, soft: true }); // debu TANAH (dulu putih 238,225,205 = kertas putih di f366)
        // FIX5: keringat beterbangan di hantaman (gerakan sekunder — tiap hantaman ada cipratan)
        out.fx.push({ key: `sweat${u}`, cw: 300, ch: 300, draw: (p: Pen) => fxSplash(p, u), x: rx + 0.5, y: 1.9, z: rz, w: 0.55, h: 0.55, soft: true });
      }
      break;
    }
    case 3: { // MENANAM (FIX5): KNEEL + MEMBUNGKUK DALAM (tilt 24, headTilt -6 menunduk ke
      // bibit) + reach + touch + bibit di tangan (toon.ts plantHand) + lutut menjulur
      // (toon.ts sitLegs). v1 tilt 8 = torso tegak = terbaca "berdiri" di f480/f510;
      // hy kini dikompensasi tilt di toon.ts (tangan tetap di garis tanah).
      // FIX5 (A1/A2): bibit TURUN dari dada (f391) ke tanah (f431, plantP 0->1) + senyum puas f>=460.
      put(R, rx, 0, rz, { mode: "sit", expr: f >= 460 ? "grin" : "neutral", blink, tilt: 24, headTilt: -6, reach: true, touch: true, plantP: smooth((f - 391) / 40) });
      break;
    }
    case 4: { // MEMIKUL ember + MENYIRAM
      if (walkingAt(4, f)) {
        // tracking samping (FIX5): langkah LEBAR (stride 1,15) + badan MIRING JELAS
        // (leanAdd 6) — memikul harus terbaca beratnya; pikulan + 2 ember = prop dunia.
        const phase = ((f / 12) % 1 + 1) % 1;
        sput(R, rx, 0, rz, { mode: "march", expr: "nervous", blink, phase, stride: 1.15, leanAdd: 6 }, 1, true);
      } else {
        // depan: menyiram — kendi/ember disodorkan (prop "jug" di depan dada, 1,6*T.a)
        // + air tercurah (world.ts: aliran sempit vertikal di samping Raka) + tangan gemetar.
        put(R, rx, 0, rz, { mode: "stand", expr: "pained", blink, tilt: 16, crouch: 0.3, prop: "jug" });
        if (pourAt(f)) {
          const u = q(((f / 30) % 1 + 1) % 1, 20);
          out.fx.push({ key: `pour${u}`, cw: 300, ch: 300, draw: (p: Pen) => fxSplash(p, u), x: 1.62, y: 0.15, z: 3.28, w: 1.0, h: 1.0, soft: true }); // FIX5: ikut aliran baru (x 1,62, z 3,28) di samping Raka
        }
      }
      break;
    }
    case 5: { // MENATAP langit cemas: shield (tangan di dahi, 1,7*H.a, digambar SETELAH kepala)
      // + headTilt -12 (dongak, derajat). Framing = S9 (P5).
      const sc = f < 820 ? 1.2 : 1.5;
      put(R, rx, 0, rz, { mode: "stand", expr: "nervous", blink, headTilt: -12, shield: true }, sc);
      break;
    }
    case 6: { // MEMANEN (FIX5, A1): tilt + crouch mengikuti siklus potong-cabut-angkat —
      // dalam (tilt 24, crouch 0,7) saat memotong (p=0), tegak + berkas terangkat (p=1).
      if (f < 1020) {
        const p = harvestP(f);
        put(R, rx, 0, rz, { mode: "stand", expr: "grin", blink, tilt: 14 + 10 * (1 - p), crouch: 0.3 + 0.4 * (1 - p), reach: true, phase: p });
      } else {
        // berkas panen di tangan (prop "loaf" = BERKAS tangkai emas, FIX5 — dulu roti bulat) + senyum.
        const expr: Expr = f >= 1090 ? "laugh" : "grin";
        put(R, rx, 0, rz, { mode: "stand", expr, blink, tilt: 8, prop: "loaf" });
      }
      break;
    }
    case 7: { // MEMIKUL karung ke lumbung (FIX5): karung BERTUMPU di bahu (prop dunia, lathe).
      if (walkingAt(7, f)) {
        // langkah LEBAR (stride 1,1) + badan MIRING JELAS (leanAdd 7) + karung menekan bahu.
        const phase = ((f / 12) % 1 + 1) % 1;
        sput(R, rx, 0, rz, { mode: "march", expr: "nervous", blink, phase, stride: 1.1, leanAdd: 7 }, 1, true);
      } else {
        // tiba di lumbung: badan miring menahan beban (tilt 16) + lutut menekuk + wajah menahan.
        put(R, rx, 0, rz, { mode: "stand", expr: "pained", blink, tilt: 16, crouch: 0.5 });
      }
      break;
    }
    case 8: { // MENUMPUK karung (FIX5): membungkuk DALAM (tilt 20, crouch 0,5) + reach
      // meletakkan karung DI tumpukan (kontak: tangan di atas pile) + tertawa; debu saat mendarat.
      put(R, rx, 0, rz, { mode: "stand", expr: f < 1410 ? "grin" : "laugh", blink, tilt: 20, crouch: 0.5, reach: true }); // FIX5 (A2): grin -> laugh di cut S8b
      const dr = sackDrop(f);
      if (dr > 0) {
        const u = q(1 - dr, 20);
        out.fx.push({ key: `sackdust${u}`, cw: 300, ch: 300, draw: (p: Pen) => fxPuff(p, u), x: PILE[0], y: 0.4, z: PILE[2], w: 1.8 + dr, h: 1.8 + dr, soft: true });
      }
      break;
    }
    case 9: { // LUMBUNG PENUH — framing SAMA dengan S5 (P5): posisi + kamera identik.
      // Yang berubah: ekspresi lega + senyum, tetangga berteduh, lumbung penuh (world.ts).
      const sc = f < 1610 ? 1.2 : 1.5;
      const expr: Expr = f >= 1610 ? "relief_open" : "relief";
      put(R, rx, 0, rz, { mode: "stand", expr, blink }, sc);
      put({ i: 21, o: FOLK[1], okey: "folk1" }, -5.0, 0, -4.0, { mode: "stand", expr: "smile", blink }, 1.0); // dulu (-5,8,-5,2) DI DALAM lumbung, tak terlihat
      put({ i: 22, o: FOLK[3], okey: "folk3" }, -3.2, 0, -6.0, { mode: "stand", expr: "relief", blink }, 1.0);
      break;
    }
    case 10: { // PUNCHLINE + crane-out: cangkul di bahu (pick terangkat) + senyum puas.
      const expr: Expr = f >= 1730 ? "laugh" : "grin";
      put(R, rx, 0, rz, { mode: "stand", expr, blink, prop: ["pick", 0] });
      break;
    }
    default: break;
  }
  return out;
};
export { FPS, SHOTS };
export { smooth };
