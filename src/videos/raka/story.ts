// RAKA, PETANI TANAH KERING — 3D timeline (Remotion + Three.js "2D-in-3D", gaya YT 6).
// TOTAL 1795f @30fps = 59,83 dtk, 1080x1920. VO final GadisNeural:
//   shot starts /var/tmp/bertani-raka/voice-gadis2/shot_starts.json
//   S1 0,0 (4,248) · S2 4,368 (8,544) · S3 13,032 (4,584) · S4 17,736 (5,856)
//   S5 23,712 (6,96) · S6 30,792 (7,584) · S7 38,496 (5,352) · S8 43,968 (5,976)
//   S9 50,064 (5,832) · S10 56,016 (3,816).
// Batas frame: S1 0-127 · S2 131-387 · S3 391-528 · S4 532-707 · S5 711-920
//   S6 924-1151 · S7 1155-1315 · S8 1319-1498 · S9 1502-1676 · S10 1680-1794.
// Aksi S2+S3+S4+S6+S7+S8 = 37,896 dtk = 63,3% (wajib 60-70%).
// Lighting per BABAK (P8): S1-S5 siang terik, S6-S8 golden sore, S9-S10 pagi cerah (preset day).
// Camera grammar (STUDY-YT6 P1): >=2 framing/shot, glide smootherstep 18-40f,
// hard cut di kata kunci, push-in 0,002-0,003/f, kick 7f di impak, flash putih 4f akhir S1.
// D9: DOF OFF + BLUR OFF TOTAL (dofAt cInf 0 selalu). tilt/headTilt dalam DERAJAT.
// S5/S9 framing IDENTIK (P5) — hanya ekspresi + isi lumbung + tetangga yang berubah.
export const FPS = 30;
export const TOTAL = 1795;
export const D0 = 0; // ground level (m) — bridge story used 6.0 for deck height; build.ts house()/street() default y=D0
export type V3 = [number, number, number];

export const SHOT_STARTS_S = [0, 4.368, 13.032, 17.736, 23.712, 30.792, 38.496, 43.968, 50.064, 56.016, 59.833];
export const SHOT_STARTS_F = SHOT_STARTS_S.map((s) => Math.round(s * FPS)); // [0,131,391,532,711,924,1155,1319,1502,1680,1795]
export const FLASH_AT = 124; // flash putih f124-127 (4 frame), akhir hook S1

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
const lin = (pts: [number, number][], x: number) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return pts[pts.length - 1][1];
};

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light; verb: string };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 127, light: "day", verb: "berdiri + cangkul tertancap (hook)" },
  { id: 2, a: 131, b: 387, light: "day", verb: "MENCANGKUL (hantam tanah retak)" },
  { id: 3, a: 391, b: 528, light: "day", verb: "MENANAM (jari sentuh tanah/bibit)" },
  { id: 4, a: 532, b: 707, light: "day", verb: "MEMIKUL ember + MENYIRAM (air tercurah)" },
  { id: 5, a: 711, b: 920, light: "day", verb: "MENATAP langit cemas (shield)" },
  { id: 6, a: 924, b: 1151, light: "golden", verb: "MEMANEN (potong-cabut-angkat)" },
  { id: 7, a: 1155, b: 1315, light: "golden", verb: "MEMIKUL karung ke lumbung" },
  { id: 8, a: 1319, b: 1498, light: "golden", verb: "MENUMPUK karung (jatuh ke tumpukan)" },
  { id: 9, a: 1502, b: 1676, light: "day", verb: "lega di lumbung penuh (framing = S5)" },
  { id: 10, a: 1680, b: 1794, light: "day", verb: "tersenyum + crane-out (punchline)" },
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f <= s.b) ?? SHOTS[SHOTS.length - 1];
/** hard cuts only (no crossfades): one layer per frame */
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: shotAt(f).id, alpha: 1 }];
export const midOf = (id: number) => { const s = SHOTS[id - 1]; return Math.floor((s.a + s.b) / 2); };
export const STILL_FRAMES = SHOTS.map((s) => Math.floor((s.a + s.b) / 2)); // 63,259,459,619,815,1037,1235,1408,1589,1737

// ---------------- layout dunia (meter, y=0 tanah) — dipakai story/cast/world/probe ----------------
// Bedengan: 6 baris (z -5..5), lumbung (-15,0,-12), gubuk (13,0,-14), sumur (9,0,9).
// Lumbung digeser ke (-7,0,-7): di medium S5/S9 (fov 40, horizontal ~13 derajat
// setengah-sudut) lumbung HARUS dekat sumbu pandang supaya masuk frame di belakang
// Raka — di (-15,-12) sudutnya ~41 derajat = di luar frame. Gubuk di (2,0,-16)
// (sumbu pandang S1a). Pintu lumbung menghadap ladang (+x/+z, bidang +z di z=-4,5),
// tumpukan di (-2,5,0,-7) — di LUAR lumbung, timur pintu (dulu (-6,-5,5) DI DALAM
// footprint lumbung x -10..-4 / z -9,5..-4,5 sehingga karung + Raka S8 tak terlihat).
export const LUMBUNG: V3 = [-7, 0, -7];
export const GUBUK: V3 = [2, 0, -16];
export const PILE: V3 = [-2.5, 0, -7]; // timur lumbung (x>-4), luar bedengan (z<-5,65) — tanah terbuka
export const SUMUR: V3 = [9, 0, 9];
export const WALK_S4_FROM: V3 = [7.5, 0, 10.5]; // FIX5d: DI SAMPING sumur (2,1 m dari pusat; dulu [9,0,9] = pusat sumur = Raka BERDIRI DI DALAM sumur, hanya kepala terlihat f540)
export const WALK_S4_TO: V3 = [1, 0, 3];
export const WALK_S7_FROM: V3 = [-2, 0, 1];
export const WALK_S7_TO: V3 = [-2.0, 0, -5.5]; // FIX4: tiba DI SAMPING tumpukan (dulu [-2.5,0,-6.5] = tepat di titik pile — kaki tenggelam di karung f1240/f1300)

/** posisi kaki Raka (x,y,z) per shot/frame — SATU sumber untuk cast + world + probe NDC */
export const rakaPos = (id: number, f: number): V3 => {
  switch (id) {
    case 1: case 5: case 9: case 10: return [0, 0, 2];
    case 2: return [1, 0, 1];
    case 3: return [0, 0, 2]; // celah z=2 (tanah datar y=0): rumus sentuh D9b bekerja; di bed z=3 tangan 0,30 m tenggelam di balik muka bed 0,335
    case 4: { const u = smooth((f - 532) / 88); return [WALK_S4_FROM[0] + (WALK_S4_TO[0] - WALK_S4_FROM[0]) * u, 0, WALK_S4_FROM[2] + (WALK_S4_TO[2] - WALK_S4_FROM[2]) * u]; }
    case 6: return [-2, 0, 1];
    case 7: { const u = smooth((f - 1155) / 85); return [WALK_S7_FROM[0] + (WALK_S7_TO[0] - WALK_S7_FROM[0]) * u, 0, WALK_S7_FROM[2] + (WALK_S7_TO[2] - WALK_S7_FROM[2]) * u]; }
    case 8: return [-2.0, 0, -6.0]; // di tumpukan, tenggara pile (dulu (-4,5,-4,5) = sudut lumbung)
    default: return [0, 0, 2];
  }
};
// S4: jalan 532-620, lalu diam menyiram 620-707. S7: jalan 1155-1240, lalu tiba di lumbung.
export const walkingAt = (id: number, f: number) => (id === 4 && f < 620) || (id === 7 && f < 1240);

// ---------------- fisika aksi (dibagi cast.ts + world.ts) ----------------
// Hantaman cangkul tiap 30f di S2 (sinkron KICKS). k = 0 terangkat .. 1 menghantam;
// hantaman (k=1) di p=0,2 siklus -> frame kick+6 (debu + tanah terangkat di sana).
export const HOE_KICKS = [150, 180, 210, 240, 270, 300, 330, 360];
export const hoeK = (f: number) => {
  if (f < 131 || f > 387) return 0;
  const p = (((f - 150) % 30) + 30) % 30 / 30;
  return p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8;
};
export const hoeImpact = (f: number) => { // 0..1, 1 tepat di hantaman (kick+6), decay 12f
  let best = 0;
  for (const k of HOE_KICKS) { const d = f - (k + 6); if (d >= 0 && d < 12) best = Math.max(best, 1 - d / 12); }
  return best;
};
// Panen S6: siklus 36f potong-cabut-angkat (p 0..1).
export const harvestP = (f: number) => (((f - 924) % 36) + 36) % 36 / 36;
// Karung: S6 terisi 1; S8 menumpuk 1 -> 4 (tiap ~45f satu karung jatuh, sinkron SACK_KICKS).
export const SACK_KICKS = [1340, 1380, 1420, 1460];
export const sackCount = (f: number) => {
  if (f < 924) return 0;
  if (f < 1319) return 1;
  return Math.min(4, 1 + Math.floor(Math.max(0, f - 1319) / 45));
};
export const sackDrop = (f: number) => { // 0..1, 1 tepat saat karung mendarat (kick+2), decay 10f
  let best = 0;
  for (const k of SACK_KICKS) { const d = f - (k + 2); if (d >= 0 && d < 10) best = Math.max(best, 1 - d / 10); }
  return best;
};
// Siram S4b (620-707): aliran air menyala penuh; tanah basah menggelap setelahnya.
export const pourAt = (f: number) => (f >= 620 && f <= 707 ? 1 : 0);
export const wetAt = (f: number) => lin([[0, 0], [620, 0], [707, 1], [1795, 1]], f);
// Bibit S3: kecambah muncul saat ditanam; panen S6: tanaman golden tinggi.
export const sproutAt = (f: number) => lin([[0, 0], [391, 0], [528, 1], [1795, 1]], f);

// ---------------- camera ----------------
// Grammar (STUDY-YT6 §2/T1): glide smootherstep simetris 18-40f; reframe >~1/2 lebar
// frame atau >40% zoom = hard cut di key-nya; hold selalu push-in 0,002-0,003/f;
// kick 7f flip-sign tiap frame di impak; roll 4-8 derajat di beat penekanan.
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
/** push-in factor sejak f0: subjek membesar ~rate per frame */
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
/** dolly push: kamera meluncur ke look point sejauh faktor k */
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
/** zoom push (kamera diam, untuk lensa dekat dinding/obyek): tan(fov/2) menyusut sejauh k */
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });

// ---- framings (f -> kamera); tiap shot >=2 framing, push-in terus ----
// S1 hook: wide ladang (<=2 dtk) -> medium Raka + cangkul tertancap -> CU wajah tegas
const S1a = (f: number) => dolly([7, 3.6, 15], [0, 1.6, -3], pushK(f, 0, 0.002), { fov: 46 });
const S1b = (f: number) => dolly([2.6, 1.7, 7.6], [0, 1.3, 2], pushK(f, 60, 0.0025), { fov: 40 });
const S1c = (f: number) => dolly([1.3, 1.75, 5.4], [0, 1.55, 2], pushK(f, 96, 0.003), { fov: 36, roll: 0.03 });
// S2 cangkul: medium 3/4 -> cut low dekat hantaman ("Sekali") -> glide CU tangan+cangkul
const S2a = (f: number) => dolly([5.5, 1.9, 6.6], [1, 1.0, 1], pushK(f, 131, 0.002), { fov: 40 });
const S2b = (f: number) => dolly([3.4, 0.9, 4.8], [1, 0.7, 1], pushK(f, 240, 0.0025), { fov: 38, roll: -0.03 });
const S2c = (f: number) => dolly([3.0, 1.3, 4.7], [1, 1.0, 1], pushK(f, 320, 0.003), { fov: 34 }); // FIX5b: CUT CU hantaman — look naik ke 1,0 (dulu [2.7,1.15,4.3]/look 0,85: puncak kartu OUT di f360/366, NDC 1,32)
// S3 tanam: medium membungkuk -> cut CU tangan di tanah
const S3a = (f: number) => dolly([3.4, 1.7, 6.1], [0, 0.55, 2], pushK(f, 391, 0.0025), { fov: 40 }); // FIX5d: NAIK 1,0->1,7 (dulu garis pandang ke lutut 0,06 m menembus dome 0,42 di z=3 — lutut tak terlihat f400/f520)
const S3aCU = (f: number) => dolly([2.05, 1.4, 4.9], [0, 0.5, 2], pushK(f, 425, 0.0025), { fov: 35 }); // FIX5d: NAIK 0,78->1,4 (dulu lutut tertutup dome + frame terpotong di pinggang f459)
const S3b = (f: number) => dolly([5.0, 1.4, 4.4], [0, 0.45, 2], pushK(f, 460, 0.0025), { fov: 38 }); // FIX5d: NAIK 0,85->1,4 (dulu lutut tertutup dome f520)
// S4 siram: tracking samping mengikuti jalan sumur->bedengan -> cut depan menyiram
const S4a = (f: number) => { const [wx, , wz] = rakaPos(4, f); return dolly([wx - 5.5, 1.9, wz - 4.5], [wx, 1.1, wz], pushK(f, 532, 0.002), { fov: 40 }); }; // FIX5d: kamera ke BARAT-LAUT (tegak lurus arah jalan; dulu barat-daya = kamera+Raka+sumur segaris, sumur 35% frame di belakang Raka. Pikulan kini tampak samping = palang bahu + 2 ember, bukan melintasi kepala)
const S4b = (f: number) => dolly([2.9, 1.5, 6.9], [0.95, 0.95, 3], pushK(f, 620, 0.0018), { fov: 36, roll: -0.02 }); // FIX5b: look naik 0,85->0,95 (dulu puncak OUT 1,00 di f690); aliran tetap di kanan Raka
// S5 menatap langit (PASANGAN S9 — kunci IDENTIK dengan S9a/S9b)
const S5a = (f: number) => dolly([3.6, 1.75, 7.2], [0, 1.4, 2], pushK(f, 711, 0.002), { fov: 40 });
const S5b = (f: number) => dolly([1.7, 1.85, 5.2], [0, 1.6, 2], pushK(f, 820, 0.0025), { fov: 34, roll: -0.03 });
// S6 panen golden: wide-medium ladang emas -> cut medium memanen -> glide CU berkas
const S6a = (f: number) => dolly([3.4, 1.85, 6.2], [-2, 1.0, 1], pushK(f, 924, 0.002), { fov: 40 }); // FIX5b: A4 25,9%->~30% (dulu [4.5,2.0,7.5] terlalu wide untuk shot aksi)
const S6b = (f: number) => dolly([2.4, 1.7, 6.6], [-2, 0.9, 1], pushK(f, 1020, 0.0025), { fov: 38, roll: 0.04 }); // menjauh dari rumpun z=5
const S6c = (f: number) => dolly([2.2, 1.7, 6.4], [-2, 0.9, 1], pushK(f, 1090, 0.002), { fov: 34 }); // mundur+naik: rumpun f1140 menutup 1/2 frame (Raka 74,6% -> ~49%)
// S7 pikul: tracking samping ke lumbung -> cut depan karung di bahu
const S7a = (f: number) => { const [wx, , wz] = rakaPos(7, f); return dolly([wx + 4.5, 1.9, wz + 5.5], [wx, 1.2, wz], pushK(f, 1155, 0.002), { fov: 40 }); };
const S7b = (f: number) => dolly([0.2, 1.65, -0.6], [-2.0, 1.25, -5.5], pushK(f, 1240, 0.0025), { fov: 36, roll: 0.03 }); // FIX5: lebih frontal (dulu [0.5,1.7,-1.0] — karung menekan pipi di f1240)
// S8 tumpuk: medium pintu lumbung + tumpukan -> cut CU karung mendarat
const S8a = (f: number) => dolly([2.0, 2.0, -0.5], [-2.5, 1.1, -7], pushK(f, 1319, 0.002), { fov: 42 }); // pintu lumbung + tumpukan dari tenggara
const S8b = (f: number) => dolly([1.5, 1.6, -1.5], [-2.2, 1.0, -6.5], pushK(f, 1410, 0.002), { fov: 34, roll: -0.04 }); // CU karung mendarat, mundur: Raka 80,7% di f1480 dgn kamera lama
// S9 lumbung penuh — FRAMING SAMA PERSIS DENGAN S5 (P5): geometri + fov + roll + laju
// push-in IDENTIK, hanya f0 digeser ke awal S9 (bila memakai S5a apa adanya,
// pushK(f,711) di f1502+ akan menabrak Raka — kamera 6x lebih dekat).
// Hanya ekspresi + isi lumbung + tetangga yang berubah.
const S9a = (f: number) => dolly([3.6, 1.75, 7.2], [0, 1.4, 2], pushK(f, 1502, 0.002), { fov: 40 });
const S9b = (f: number) => dolly([1.7, 1.85, 5.2], [0, 1.6, 2], pushK(f, 1610, 0.0025), { fov: 34, roll: -0.03 });
// S10 punchline: medium senyum + cangkul di bahu -> crane-out lengkung ke wide ladang
const S10a = (f: number) => dolly([2.9, 1.75, 7.0], [0, 1.4, 2], pushK(f, 1680, 0.0025), { fov: 38, roll: -0.04 });
const CRANE: V3[] = [[1, 16, 24], [12, 12, -8], [0, 1, -2]]; // look akhir ke Raka+ladang (lumbung IN di f1737, OUT di f1790 — diterima: crane-out soal Raka)
const S10b = (f: number): Shot => {
  const a = S10a(1730), s = glide((f - 1730) / 64), r = 1 - s, [C, B, L] = CRANE;
  return { pos: [0, 1, 2].map((i) => r * r * a.pos[i] + 2 * s * r * C[i] + s * s * B[i]) as V3,
    look: [0, 1, 2].map((i) => a.look[i] + (L[i] - a.look[i]) * s) as V3, fov: (a.fov ?? 38) + (44 - (a.fov ?? 38)) * s, roll: 0 };
};

const CAMS: Record<number, Key[]> = {
  1: [
    { f: 0, s: S1a },
    { f: 60, cut: true, s: S1b }, // cut ke medium Raka ("Tapi Raka justru...")
    { f: 96, dur: 31, s: S1c }, // glide ke CU wajah tegas
  ],
  2: [
    { f: 131, s: S2a },
    { f: 240, cut: true, s: S2b }, // cut low di "Sekali"
    { f: 320, cut: true, s: S2c }, // FIX5: CUT CU hantaman (A3) — framing baru di tiap ~2 dtk
  ],
  3: [
    { f: 391, s: S3a },
    { f: 425, cut: true, s: S3aCU }, // FIX4: cut CU tangan di tanah (f425-459)
    { f: 460, cut: true, s: S3b }, // cut profil menyusuri celah
  ],
  4: [
    { f: 532, s: S4a }, // tracking jalan dari sumur
    { f: 620, cut: true, s: S4b }, // cut ke depan: menyiram
  ],
  5: [
    { f: 711, s: S5a },
    { f: 820, cut: true, s: S5b }, // cut CU wajah cemas menatap langit
  ],
  6: [
    { f: 924, s: S6a },
    { f: 1020, cut: true, s: S6b }, // cut medium memanen
    { f: 1090, dur: 36, s: S6c }, // glide CU berkas panen
  ],
  7: [
    { f: 1155, s: S7a }, // tracking pikul ke lumbung
    { f: 1240, cut: true, s: S7b }, // cut depan: karung menekan bahu
  ],
  8: [
    { f: 1319, s: S8a },
    { f: 1410, cut: true, s: S8b }, // cut CU karung mendarat
  ],
  9: [
    { f: 1502, s: S9a }, // framing = S5a
    { f: 1610, cut: true, s: S9b }, // framing = S5b
  ],
  10: [
    { f: 1680, s: S10a },
    { f: 1730, cut: true, s: S10b }, // crane-out penutup
  ],
};

// impact kicks: hantaman cangkul S2 (tiap 30f) + karung mendarat S8.
// 7 frame, flip sign tiap frame, decay — pola Bridge (3 px di 720p per unit).
const KICKS: [number, number][] = [
  ...HOE_KICKS.map((fr) => [fr / FPS, 1.5] as [number, number]), // FIX5: gain 1->1,5 — kick kamera di hantaman lebih terasa (A3)
  ...SACK_KICKS.map((fr) => [fr / FPS, 1.4] as [number, number]),
];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(T(f));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
/** frame saat key kamera yang sedang berjalan selesai (untuk probe NDC: pakai keyEnd, bukan frame mentah) */
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};

// ---------------- lens: DOF OFF TOTAL (standar D9) ----------------
// cInf = blur-disc radius px di 1080x1920 untuk benda di tak-hingga; 0 = semua tajam.
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [{ f: 0, cInf: 0 }];
export const dofAt = (_f: number) => ({ cInf: 0, focus: undefined as ((f: number) => V3) | undefined });
export const focusAt = (id: number, f: number): V3 => camAt(id, f).look;
