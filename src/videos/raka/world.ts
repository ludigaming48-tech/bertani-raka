// Dunia prosedural flat-2D (Canvas): langit + matahari + awan + bukit + ladang
// bedengan + gubuk + lumbung + pohon. Semua deterministik dari frame (tanpa random).
// 0 teks di layar (P3). Dead-space diisi awan/burung/bedengan/tanaman/alat (P2).
import { FPS, PALETTES, hash, shotAt, type Palette } from "./story";

const W = 1080, H = 1920, HORIZON = 1180;

const rr = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};
const ellipse = (ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) => {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.closePath();
};

export const drawSky = (ctx: CanvasRenderingContext2D, f: number, p: Palette) => {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON);
  g.addColorStop(0, p.skyTop); g.addColorStop(0.55, p.skyMid); g.addColorStop(1, p.skyBot);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, HORIZON + 2);
  // matahari (posisi per bagian: siang tinggi, golden rendah, pagi menanjak)
  const s = shotAt(f);
  const sunX = s.light === "golden" ? 820 : s.light === "pagi" ? 300 : 780;
  const sunY = s.light === "golden" ? 980 : s.light === "pagi" ? 320 : 240;
  const sunR = s.light === "golden" ? 110 : 85;
  const sg = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, sunR * 2.4);
  sg.addColorStop(0, p.sunCore); sg.addColorStop(0.25, p.sun); sg.addColorStop(1, "rgba(255,240,170,0)");
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sunX, sunY, sunR * 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = p.sunCore; ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2); ctx.fill();
  // awan bergerak lambat (3 awan, drift deterministik)
  ctx.fillStyle = p.cloud;
  for (let i = 0; i < 5; i++) {
    const baseX = hash(i * 7 + 1) * 1100;
    const speed = 6 + hash(i * 3) * 10; // px/dtk
    const cx = ((baseX + (f / FPS) * speed) % 1400) - 160;
    const cy = 140 + hash(i * 13) * 560;
    const sc = 0.7 + hash(i * 5) * 0.9;
    ctx.globalAlpha = 0.9;
    ellipse(ctx, cx, cy, 90 * sc, 30 * sc); ctx.fill();
    ellipse(ctx, cx + 55 * sc, cy + 8 * sc, 65 * sc, 24 * sc); ctx.fill();
    ellipse(ctx, cx - 60 * sc, cy + 10 * sc, 55 * sc, 20 * sc); ctx.fill();
    ctx.globalAlpha = 1;
  }
  // burung (V kecil, melayang)
  ctx.strokeStyle = "rgba(40,50,60,0.75)"; ctx.lineWidth = 4; ctx.lineCap = "round";
  for (let i = 0; i < 4; i++) {
    const bx = ((hash(i * 29) * 900 + (f / FPS) * (14 + i * 4)) % 1300) - 110;
    const by = 220 + hash(i * 17) * 420 + Math.sin(f / 14 + i * 2) * 12;
    const w = 26 + hash(i * 11) * 14;
    ctx.beginPath();
    ctx.moveTo(bx - w, by); ctx.quadraticCurveTo(bx - w / 2, by - 10, bx, by);
    ctx.quadraticCurveTo(bx + w / 2, by - 10, bx + w, by);
    ctx.stroke();
  }
};

export const drawHills = (ctx: CanvasRenderingContext2D, p: Palette, blur: boolean) => {
  if (blur) ctx.filter = "blur(6px)";
  ctx.fillStyle = p.hillFar;
  ctx.beginPath(); ctx.moveTo(0, HORIZON);
  ctx.quadraticCurveTo(220, 1000, 480, HORIZON - 40);
  ctx.quadraticCurveTo(760, 940, 1080, HORIZON - 10);
  ctx.lineTo(1080, HORIZON); ctx.closePath(); ctx.fill();
  ctx.fillStyle = p.hillNear;
  ctx.beginPath(); ctx.moveTo(0, HORIZON);
  ctx.quadraticCurveTo(300, 1080, 620, HORIZON - 10);
  ctx.quadraticCurveTo(900, 1060, 1080, HORIZON);
  ctx.lineTo(1080, HORIZON); ctx.closePath(); ctx.fill();
  if (blur) ctx.filter = "none";
};

// Ladang bedengan beralur (parallax 3 lapis: jauh/tengah/dekat). crops: 0 kering,
// 1 bibit kecil, 2 hijau muda, 3 tinggi (panen), 4 tunggul pasca-panen.
export const drawField = (ctx: CanvasRenderingContext2D, f: number, p: Palette, blur: boolean) => {
  const s = shotAt(f).id;
  const cropStage = s <= 2 ? 0 : s === 3 ? 1 : s === 4 ? 2 : s === 5 ? 2 : s === 6 ? 3 : 4;
  if (blur) ctx.filter = "blur(5px)";
  const g = ctx.createLinearGradient(0, HORIZON, 0, H);
  g.addColorStop(0, p.groundDark); g.addColorStop(0.35, p.ground); g.addColorStop(1, p.bed);
  ctx.fillStyle = g; ctx.fillRect(0, HORIZON, W, H - HORIZON);
  // bedengan: 5 alur horizontal melebar ke bawah (perspektif kasar)
  for (let r = 0; r < 5; r++) {
    const y0 = HORIZON + 30 + r * 135;
    const y1 = y0 + 95;
    ctx.fillStyle = r % 2 === 0 ? p.bed : p.ground;
    ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(W, y0); ctx.lineTo(W, y1); ctx.lineTo(0, y1); ctx.closePath(); ctx.fill();
    // garis alur (furrow) melengkung
    ctx.strokeStyle = p.furrow; ctx.lineWidth = 5 + r * 2;
    ctx.beginPath(); ctx.moveTo(0, y1 - 8); ctx.quadraticCurveTo(W / 2, y1 + 14, W, y1 - 8); ctx.stroke();
    // retakan tanah kering (S1-S2, S5)
    if (cropStage === 0 || s === 5) {
      ctx.strokeStyle = "rgba(90,60,20,0.55)"; ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const cx = hash(r * 31 + i * 7) * W;
        ctx.beginPath(); ctx.moveTo(cx, y0 + 12);
        ctx.lineTo(cx + 26, y0 + 46); ctx.lineTo(cx + 8, y0 + 78); ctx.stroke();
      }
    }
    // tanaman per baris
    const n = 9 + r * 2;
    for (let i = 0; i < n; i++) {
      const px = ((i + 0.5) / n) * W + (hash(r * 17 + i) - 0.5) * 30;
      const py = y0 + 55 + hash(r * 23 + i * 3) * 30;
      drawPlant(ctx, px, py, cropStage, f, r, i, p, s);
    }
  }
  // genangan basah S4 (tanah disiram)
  if (s === 4) {
    ctx.fillStyle = "rgba(60,45,20,0.35)";
    ellipse(ctx, 540, 1560, 320, 70); ctx.fill();
    ellipse(ctx, 300, 1420, 180, 44); ctx.fill();
  }
  if (blur) ctx.filter = "none";
};

const drawPlant = (ctx: CanvasRenderingContext2D, x: number, y: number, stage: number, f: number, r: number, i: number, p: Palette, shot: number) => {
  const sway = Math.sin(f / 22 + x / 90) * 3;
  ctx.strokeStyle = stage === 3 ? p.crop : stage === 4 ? "#a8873c" : p.crop;
  ctx.fillStyle = stage === 3 ? p.crop : stage === 4 ? "#a8873c" : p.crop;
  ctx.lineWidth = 4; ctx.lineCap = "round";
  if (stage === 0) return; // tanah kering, tanpa tanaman
  if (stage === 1) {
    // bibit kecil muncul progresif sepanjang S3 (411-547)
    const prog = shot === 3 ? Math.max(0, Math.min(1, (f - 411) / 137)) : 1;
    if (hash(r * 41 + i) > prog) return;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sway, y - 22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.lineTo(x - 9 + sway, y - 24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.lineTo(x + 9 + sway, y - 24); ctx.stroke();
    return;
  }
  if (stage === 2) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sway, y - 34); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - 18); ctx.lineTo(x - 13 + sway, y - 38); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - 18); ctx.lineTo(x + 13 + sway, y - 38); ctx.stroke();
    return;
  }
  if (stage === 3) {
    // tanaman tinggi siap panen (S6): batang + malai kuning
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + sway, y - 50, x + sway * 1.6, y - 92); ctx.stroke();
    ctx.fillStyle = "#e8c33c";
    ellipse(ctx, x + sway * 1.6, y - 100, 10, 20); ctx.fill();
    return;
  }
  // stage 4: tunggul pasca-panen
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sway * 0.5, y - 16); ctx.stroke();
};

export const drawGubuk = (ctx: CanvasRenderingContext2D, p: Palette) => {
  // gubuk kecil kiri, dekat horizon
  ctx.fillStyle = "#8a6a42";
  ctx.fillRect(80, 1060, 150, 120);
  ctx.fillStyle = "#6e4f2a";
  ctx.beginPath(); ctx.moveTo(60, 1065); ctx.lineTo(155, 990); ctx.lineTo(250, 1065); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#3a2a12"; ctx.lineWidth = 4;
  ctx.strokeRect(80, 1060, 150, 120);
  ctx.fillStyle = "#3a2a12"; ctx.fillRect(135, 1110, 40, 70);
};

// Lumbung: rumah panggung kayu + atap jerami. sacks = jumlah karung terlihat
// (S8 bertambah tiap jatuh, S9 penuh). S5 lumbung hampir kosong (pasangan P5 vs S9).
export const drawLumbung = (ctx: CanvasRenderingContext2D, f: number, p: Palette) => {
  const s = shotAt(f).id;
  const sacks = s < 8 ? (s === 5 ? 1 : 2) : s === 8 ? 2 + Math.floor(Math.max(0, f - 1400) / 40) : 9;
  const x = 800, y = 1000, w = 250, h = 190;
  // tiang panggung
  ctx.fillStyle = "#6e4f2a";
  ctx.fillRect(x + 12, y + h, 16, 60); ctx.fillRect(x + w - 28, y + h, 16, 60);
  // badan kayu
  ctx.fillStyle = "#a9804e";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#5e4020"; ctx.lineWidth = 4;
  for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(x, y + (h / 5) * i); ctx.lineTo(x + w, y + (h / 5) * i); ctx.stroke(); }
  ctx.strokeRect(x, y, w, h);
  // atap jerami
  ctx.fillStyle = "#d9b45c";
  ctx.beginPath(); ctx.moveTo(x - 22, y + 8); ctx.lineTo(x + w / 2, y - 95); ctx.lineTo(x + w + 22, y + 8); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#8a6a25"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x - 22, y + 8); ctx.lineTo(x + w / 2, y - 95); ctx.lineTo(x + w + 22, y + 8); ctx.stroke();
  for (let i = 0; i < 5; i++) {
    ctx.beginPath(); ctx.moveTo(x + 20 + i * 45, y - 55 + i * 10); ctx.lineTo(x + 30 + i * 45, y - 20); ctx.stroke();
  }
  // pintu gelap + karung di dalam/teras
  ctx.fillStyle = "#3a2a12";
  rr(ctx, x + w / 2 - 32, y + h - 95, 64, 95, 8); ctx.fill();
  for (let i = 0; i < Math.min(sacks, 9); i++) {
    const sx = x + 16 + (i % 3) * 74;
    const sy = y + h + 58 - Math.floor(i / 3) * 52;
    drawSack(ctx, sx, sy, 62, 46, "#c8a05e");
  }
  void p;
};

export const drawSack = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.quadraticCurveTo(x - 8, y + h * 0.4, x + w * 0.2, y + h * 0.15);
  ctx.quadraticCurveTo(x + w * 0.5, y - 8, x + w * 0.8, y + h * 0.15);
  ctx.quadraticCurveTo(x + w + 8, y + h * 0.4, x + w, y + h);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#6e4f2a"; ctx.lineWidth = 3; ctx.stroke();
  // ikatan atas + garis karung
  ctx.beginPath(); ctx.moveTo(x + w * 0.35, y + h * 0.2); ctx.lineTo(x + w * 0.65, y + h * 0.2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + w * 0.2, y + h * 0.6); ctx.lineTo(x + w * 0.8, y + h * 0.6); ctx.stroke();
};

export const drawTree = (ctx: CanvasRenderingContext2D, p: Palette) => {
  ctx.fillStyle = "#6e4f2a";
  ctx.fillRect(968, 1010, 26, 170);
  ctx.fillStyle = p.crop;
  ellipse(ctx, 981, 980, 110, 90); ctx.fill();
  ellipse(ctx, 910, 1020, 70, 55); ctx.fill();
  ellipse(ctx, 1052, 1020, 70, 55); ctx.fill();
  ctx.strokeStyle = "rgba(30,60,20,0.5)"; ctx.lineWidth = 3;
  ellipse(ctx, 981, 980, 110, 90); ctx.stroke();
};

// Foreground (P7): semak/daun blur di tepi 10-25% frame, TIDAK PERNAH menutupi wajah.
export const drawForeground = (ctx: CanvasRenderingContext2D, f: number, p: Palette) => {
  const s = shotAt(f).id;
  ctx.save();
  ctx.filter = "blur(7px)";
  if (s === 2) {
    // semak kanan-bawah
    ctx.fillStyle = "#3f7a34";
    ellipse(ctx, 1020, 1900, 260, 190); ctx.fill();
    ellipse(ctx, 900, 1920, 200, 150); ctx.fill();
    ctx.fillStyle = "#2c5a24";
    ellipse(ctx, 1060, 1830, 150, 110); ctx.fill();
  } else if (s === 3) {
    // ujung bedengan bawah (tanah + daun blur)
    ctx.fillStyle = p.bed;
    ctx.beginPath(); ctx.moveTo(0, 1920); ctx.lineTo(0, 1820); ctx.quadraticCurveTo(540, 1760, 1080, 1830); ctx.lineTo(1080, 1920); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#4e8a3a";
    ellipse(ctx, 140, 1890, 180, 90); ctx.fill();
    ellipse(ctx, 950, 1900, 200, 100); ctx.fill();
  } else if (s === 6) {
    // jerami foreground bawah
    ctx.strokeStyle = "#d9b45c"; ctx.lineWidth = 10; ctx.lineCap = "round";
    for (let i = 0; i < 14; i++) {
      const x = 40 + i * 78 + hash(i * 7) * 30;
      ctx.beginPath(); ctx.moveTo(x, 1920); ctx.quadraticCurveTo(x + 20, 1840, x - 10 + hash(i) * 40, 1800); ctx.stroke();
    }
  } else if (s === 9) {
    // tiang lumbung kiri
    ctx.fillStyle = "#6e4f2a";
    ctx.fillRect(-10, 700, 90, 1220);
    ctx.fillStyle = "#8a6a42";
    ctx.fillRect(60, 700, 26, 1220);
    ctx.fillStyle = "#3f7a34";
    ellipse(ctx, 30, 720, 130, 70); ctx.fill();
  }
  ctx.restore();
};
