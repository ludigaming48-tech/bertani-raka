# RAKA, PETANI TANAH KERING

Short vertikal 1080×1920 @30fps, 59,83 dtk (1795 frame), gaya YT 6
(Ink The Archive) — Remotion 4.0.540 + Three.js "2D-in-3D" (framework
bridge: `toon.ts`/`build.ts`/`paint.ts`/`lights.ts`/`grade.ts`/`shade.ts`/
`ink.ts` + `RakaWorld`). 0 teks/caption bakar di layar; suara tidak
dirender di Remotion (frame JPEG bisu, audio/mix dikerjakan koordinator).

- Naskah + VO: GadisNeural, 126 kata, 10 shot — lihat
  `~/workspace/yt6-action-video/work/bertani/naskah.txt` dan
  `/var/tmp/bertani-raka/voice-gadis2/shot_starts.json` (bukan di repo).
- Shot: S1 0–127, S2 131–387, S3 391–528, S4 532–707, S5 711–920,
  S6 924–1151, S7 1155–1315, S8 1319–1498, S9 1502–1676, S10 1680–1794.
  Aksi (S2+S3+S4+S6+S7+S8) = 37,896 dtk = 63,3% (rentang wajib 60–70%).
- Standar aksi D9: tangan ≥60u di luar siluet torso + kontak fisik
  eksplisit di tiap kata kerja (cangkul menancap + tanah terangkat S2,
  jari menyentuh bibit S3, air tercurah S4, karung menekan bahu S7,
  karung mendarat S8). tilt/headTilt dalam DERAJAT. DOF OFF + BLUR OFF
  TOTAL (cInf 0, tanpa LensBlur).
- Lighting per bagian: S1–S5 siang terik, S6–S8 golden sore,
  S9–S10 pagi cerah. S5/S9 framing IDENTIK (P5), hanya ekspresi
  (cemas → lega + senyum) + isi lumbung yang berubah.
- Kamera (P1): ≥2 framing/shot, glide smootherstep 18–40f, hard cut di
  kata kunci, push-in 0,002–0,003/f, kick 7f tiap hantaman cangkul (S2)
  dan tiap karung jatuh (S8), flash putih 4f akhir S1 (f124–127).
- NDC probe: ALL PASS (30 frame: 12 mid + 18 gestur) — Raka ≥20%
  tinggi frame di semua titik aksi; lihat `scripts/ndc-probe-raka.ts`.
- Validasi: `npx tsc --noEmit` HARUS 0 (langkah workflow + cek lokal
  dengan typescript 5.9.3 di /var/tmp terhadap dep repo yang sama).

## Render (GitHub Actions, repo public — gratis)

1. Actions → "Render RakaShort" → Run workflow → mode `stills`
   (default 10 frame mid-shot: 63,259,459,619,815,1037,1235,1408,
   1589,1737) → artifact `raka-stills`. Gestur baru via input `frames`:
   S2 "150,240,360", S3 "400,460,520", S4 "540,620,690",
   S6 "950,1037,1140", S7 "1160,1240,1300", S8 "1330,1410,1480"
   (atau sekaligus 18 frame).
2. Setelah stills lolos QA visual → mode `full` (12 job paralel,
   artifact `raka-c01`..`raka-c12`, total 1795 frame) → download,
   gabung, mux dengan mix audio (koordinator).

## Lokal

Tidak ada `npm ci` lokal (kuota disk): install hanya terjadi di runner
Actions. Struktur: `src/videos/raka/` (`story.ts` timeline+kamera,
`world.ts` lingkungan ladang/lumbung, `cast.ts` karakter Raka,
`Raka.tsx` komposisi, `castpool.ts` + framework bridge),
`scripts/render-stills-raka.mjs`, `scripts/render-frames-raka.mjs`,
`scripts/ndc-probe-raka.ts` (probe NDC, `node --experimental-strip-types`).
