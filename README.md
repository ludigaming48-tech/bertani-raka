# RAKA, PETANI TANAH KERING

Short vertikal 1080×1920 @30fps, 61,272 dtk (1839 frame), gaya YT 6
(Ink The Archive) — Canvas 2D prosedural (Remotion 4.0.540 + React),
tanpa Three.js. 0 teks/caption bakar di layar; suara tidak dirender di
Remotion (frame JPEG bisu, audio/mix dikerjakan koordinator).

- Naskah + VO: ArdiNeural, 126 kata — lihat `../voice/` (bukan di repo).
- Shot: S1 0–132, S2 133–410, S3 411–547, S4 548–723, S5 724–946,
  S6 947–1193, S7 1194–1358, S8 1359–1541, S9 1542–1723, S10 1724–1838.
  Aksi (S2+S3+S4+S6+S7+S8) = 38,8 dtk = 63,3% (rentang wajib 60–70%).
- Lighting per bagian: S1–S5 siang terik, S6–S8 golden sore,
  S9–S10 pagi cerah. S5/S9 framing sama, ekspresi + isi lumbung beda.
- Kamera (P1): ≥2 framing/shot, glide smootherstep 18–40f, hard cut di
  kata kunci, push-in 0,2–0,3%/f, kick 7f tiap hantaman cangkul (S2) dan
  tiap karung jatuh (S8), flash putih 4f akhir S1 (f129–132).

## Render (GitHub Actions, repo public — gratis)

1. Actions → "Render RakaShort" → Run workflow → mode `stills`
   (10 frame, 1 per shot) → artifact `raka-stills`.
2. Setelah stills lolos QA visual → mode `full` (12 job paralel,
   artifact `raka-c01`..`raka-c12`, total 1839 frame) → download,
   gabung, mux dengan mix audio.

## Lokal

Tidak ada `npm ci` lokal (kuota disk): install hanya terjadi di runner
Actions. Struktur: `src/videos/raka/` (`story.ts` timeline+kamera,
`world.ts` lingkungan, `cast.ts` karakter Raka, `Raka.tsx` komposisi),
`scripts/render-stills-raka.mjs`, `scripts/render-frames-raka.mjs`.
