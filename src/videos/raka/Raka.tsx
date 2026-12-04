// RakaShort — "RAKA, PETANI TANAH KERING" (61,272 dtk, 1839f @30fps, 1080x1920).
// SATU komponen Canvas 2D: dunia digambar prosedural tiap frame dari fungsi
// deterministik frame -> gambar. 0 teks/caption bakar di layar (P3).
// Suara TIDAK dirender di Remotion (frame JPEG bisu, pola Pisa).
// Gambar digambar SINKRON saat render (ref + draw di badan render) supaya
// renderStill/renderFrames selalu menangkap frame yang sudah jadi.
import React, { useCallback, useRef } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { TOTAL, FPS, FLASH_AT, PALETTES, camAt, kickAt, dustAt, shotAt, rakaPos, hash } from "./story";
import { drawSky, drawHills, drawField, drawGubuk, drawLumbung, drawTree, drawForeground } from "./world";
import { drawRaka, type Expr } from "./cast";

export const RAKA_FRAMES = TOTAL;

const drawScene = (ctx: CanvasRenderingContext2D, f: number) => {
  const W = 1080, H = 1920;
  const shot = shotAt(f);
  const p = PALETTES[shot.light];
  const cam = camAt(f);
  const kick = kickAt(f);

  // dasar layar (menutup tepi saat crane-out zoom < 1)
  ctx.save();
  ctx.fillStyle = p.skyBot;
  ctx.fillRect(0, 0, W, H);
  // transform kamera: push-in di z, roll, kick 7f (screen-space)
  ctx.translate(W / 2, H / 2);
  ctx.rotate(cam.roll + kick.roll);
  ctx.translate(kick.dx, kick.dy);
  ctx.scale(cam.z, cam.z);
  ctx.translate(-cam.x, -cam.y);

  // latar (blur bila DOF close-up, P6; wide semua tajam)
  drawSky(ctx, f, p);
  drawHills(ctx, p, cam.dof);
  drawField(ctx, f, p, cam.dof);
  drawGubuk(ctx, p);
  drawLumbung(ctx, f, p);
  drawTree(ctx, p);

  // tetangga menumpang berteduh di lumbung (S9)
  if (shot.id === 9) {
    for (let i = 0; i < 2; i++) {
      const nx = 760 + i * 70, ny = 1330;
      ctx.save(); ctx.translate(nx, ny); ctx.scale(0.42, 0.42);
      ctx.fillStyle = i === 0 ? "#7a4a6a" : "#4a6a7a";
      ctx.beginPath(); ctx.moveTo(-26, -170); ctx.lineTo(26, -170); ctx.lineTo(20, -60); ctx.lineTo(-20, -60); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#2a1f14"; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = "#e8b98a"; ctx.beginPath(); ctx.ellipse(0, -200, 34, 32, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#d9b45c"; ctx.beginPath(); ctx.moveTo(-48, -222); ctx.quadraticCurveTo(0, -272, 48, -222); ctx.quadraticCurveTo(0, -208, -48, -222); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  // Raka (subjek tajam + outline tinta, TIDAK ikut blur DOF)
  const pos = rakaPos(f);
  const sackCount = shot.id === 8 ? Math.min(4, 1 + Math.floor(Math.max(0, f - 1400) / 40)) : 0;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  drawRaka(ctx, f, shot.pose, shot.expr as Expr, p.shadow, sackCount);
  ctx.restore();

  // debu hantaman cangkul (S2)
  for (const d of dustAt(f)) {
    ctx.fillStyle = `rgba(190,160,110,${d.a.toFixed(2)})`;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
  }

  // foreground blur di tepi (P7) — setelah subjek, sebelum flash
  drawForeground(ctx, f, p);
  ctx.restore();

  // flash putih 4 frame akhir S1 (f129-132)
  if (f >= FLASH_AT && f < FLASH_AT + 4) {
    ctx.fillStyle = `rgba(255,255,255,${(1 - (f - FLASH_AT) / 4).toFixed(2)})`;
    ctx.fillRect(0, 0, W, H);
  }
  void FPS; void hash;
};

export const RakaShort: React.FC = () => {
  const frame = useCurrentFrame();
  const frameRef = useRef(frame);
  frameRef.current = frame;
  const nodeRef = useRef<HTMLCanvasElement | null>(null);
  const drawInto = useCallback((canvas: HTMLCanvasElement | null) => {
    nodeRef.current = canvas;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (ctx) drawScene(ctx, frameRef.current);
  }, []);
  // gambar sinkron saat render juga (canvas sudah ada dari render sebelumnya)
  if (nodeRef.current) {
    const ctx = nodeRef.current.getContext("2d");
    if (ctx) drawScene(ctx, frame);
  }
  return (
    <AbsoluteFill style={{ backgroundColor: "#bfe3f7" }}>
      <canvas ref={drawInto} width={1080} height={1920} style={{ width: "100%", height: "100%", display: "block" }} />
    </AbsoluteFill>
  );
};
