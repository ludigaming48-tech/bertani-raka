// RAKA — karakter bean-head (kepala H/W 0,93, outline tinta), topi caping.
// Pose parametrik per aksi + ekspresi wajah >=6 (tegas, fokus, lelah, cemas,
// puas, lega, tertawa). Koordinat lokal: kaki di (0,0), ke atas = -y,
// tinggi total ~620 px. Gambar deterministik dari frame.
import { smooth, clamp01 } from "./story";

export type Expr = "tegas" | "fokus" | "lelah" | "cemas" | "puas" | "lega" | "tertawa";
const INK = "#2a1f14";
const SKIN = "#e8b98a";
const SKIN_SH = "#d9a06e";
const SHIRT = "#2f6f8f";
const SHIRT_D = "#245a75";
const PANTS = "#4a3a28";
const CAPING = "#d9b45c";
const CAPING_D = "#b8933f";

const limb = (ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number, color: string) => {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
};
const ellipse = (ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) => {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.closePath();
};

// ---------- wajah ----------
const drawFace = (ctx: CanvasRenderingContext2D, expr: Expr, blink: boolean, lookUp: boolean) => {
  // kepala bean-head: H/W 0,93 (rx 78, ry 72)
  ctx.fillStyle = SKIN;
  ellipse(ctx, 0, -520, 78, 72); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
  // telinga
  ctx.fillStyle = SKIN;
  ellipse(ctx, -78, -515, 12, 18); ctx.fill(); ctx.stroke();
  ellipse(ctx, 78, -515, 12, 18); ctx.fill(); ctx.stroke();
  // caping (kerucut jerami + pinggir melengkung)
  ctx.fillStyle = CAPING;
  ctx.beginPath();
  ctx.moveTo(-112, -568); ctx.quadraticCurveTo(0, -668, 112, -568);
  ctx.quadraticCurveTo(0, -540, -112, -568);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
  ctx.strokeStyle = CAPING_D; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-70, -600); ctx.quadraticCurveTo(0, -648, 70, -600); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-95, -580); ctx.quadraticCurveTo(0, -622, 95, -580); ctx.stroke();
  // pipi
  ctx.fillStyle = "rgba(220,110,80,0.35)";
  ellipse(ctx, -48, -492, 14, 9); ctx.fill();
  ellipse(ctx, 48, -492, 14, 9); ctx.fill();

  const ey = lookUp ? -540 : -525; // menatap langit: mata naik
  const eye = (x: number) => {
    if (blink) { ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - 11, ey); ctx.lineTo(x + 11, ey); ctx.stroke(); return; }
    if (expr === "puas" || expr === "lega" || expr === "tertawa") {
      // mata tertutup senyum (busur ^)
      ctx.strokeStyle = INK; ctx.lineWidth = 4.5; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(x, ey + 4, 13, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      return;
    }
    if (expr === "lelah") {
      ctx.strokeStyle = INK; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x - 11, ey + 2); ctx.lineTo(x + 11, ey + 2); ctx.stroke();
      return;
    }
    // mata bulat (cemas = lebih besar)
    const r = expr === "cemas" ? 12 : 9;
    ctx.fillStyle = "#ffffff"; ellipse(ctx, x, ey, r + 2, r + 3); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = INK; ellipse(ctx, x + (lookUp ? 0 : 2), ey + (lookUp ? -3 : 1), 4.5, 5); ctx.fill();
  };
  eye(-30); eye(30);
  // alis
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineCap = "round";
  const brow = (x: number, dir: number) => {
    ctx.beginPath(); ctx.moveTo(x - 14, ey - 26 + dir); ctx.lineTo(x + 14, ey - 26 - dir); ctx.stroke();
  };
  if (expr === "tegas") { brow(-30, 7); brow(30, -7); }
  else if (expr === "cemas") { brow(-30, -7); brow(30, 7); }
  else if (expr === "lelah") { brow(-30, -4); brow(30, 4); }
  else { brow(-30, 0); brow(30, 0); }
  // mulut
  const my = -482;
  ctx.strokeStyle = INK; ctx.lineWidth = 5;
  if (expr === "tegas" || expr === "fokus") {
    ctx.beginPath(); ctx.moveTo(-14, my); ctx.lineTo(14, my); ctx.stroke();
  } else if (expr === "lelah") {
    ctx.fillStyle = "#7a3a28"; ellipse(ctx, 0, my + 4, 9, 12); ctx.fill(); ctx.stroke();
  } else if (expr === "cemas") {
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-14, my); ctx.quadraticCurveTo(-7, my - 7, 0, my); ctx.quadraticCurveTo(7, my + 7, 14, my); ctx.stroke();
  } else if (expr === "tertawa") {
    ctx.fillStyle = "#7a3a28"; ellipse(ctx, 0, my + 6, 22, 18); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffffff"; ctx.fillRect(-14, my - 8, 28, 8);
  } else {
    // puas / lega: senyum lebar
    ctx.beginPath(); ctx.arc(0, my - 6, 20, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  }
  // keringat (lelah / cemas)
  if (expr === "lelah" || expr === "cemas") {
    ctx.fillStyle = "#9fd4ef";
    ctx.beginPath(); ctx.moveTo(62, -560); ctx.quadraticCurveTo(72, -540, 62, -532); ctx.quadraticCurveTo(52, -540, 62, -560); ctx.fill();
  }
};

// ---------- Raka ----------
// pose: stand | hoe | plant | carry-water | look-up | harvest | carry-sack | stack | stand-relief | smile-shoulder
export const drawRaka = (ctx: CanvasRenderingContext2D, f: number, pose: string, expr: Expr, shadowColor: string, sackCount = 0) => {
  const blink = (f % 53) < 3;
  const walkPhase = (f % 24) / 24; // langkah 12f/kaki
  const walking = pose === "carry-water" || pose === "carry-sack";
  const bob = walking ? Math.abs(Math.sin(walkPhase * Math.PI * 2)) * -14 : 0; // bob 5% (~14px dari 280)
  const lean = pose === "carry-sack" ? 0.14 : pose === "plant" ? 0.55 : pose === "hoe" ? 0.12 : 0;
  const legSwing = walking ? Math.sin(walkPhase * Math.PI * 2) * 34 : 0;

  ctx.save();
  ctx.translate(0, bob);
  // bayangan kaki
  ctx.fillStyle = shadowColor;
  ellipse(ctx, 0, 8, 95, 16); ctx.fill();

  // kaki (stride saat jalan)
  limb(ctx, -16, -180, -16 - legSwing * 0.6, -2, 26, PANTS);
  limb(ctx, 16, -180, 16 + legSwing * 0.6, -2, 26, PANTS);
  // sepatu
  ctx.fillStyle = "#3a2a12";
  ellipse(ctx, -16 - legSwing * 0.6, -4, 22, 10); ctx.fill();
  ellipse(ctx, 16 + legSwing * 0.6, -4, 22, 10); ctx.fill();

  // badan (lean = condong ke depan)
  ctx.save();
  ctx.translate(0, -180);
  ctx.rotate(lean * 0.55);
  ctx.translate(0, 180);
  // torso: kemeja
  ctx.fillStyle = SHIRT;
  ctx.beginPath();
  ctx.moveTo(-62, -400); ctx.lineTo(62, -400); ctx.lineTo(52, -180); ctx.lineTo(-52, -180); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
  ctx.fillStyle = SHIRT_D;
  ctx.beginPath(); ctx.moveTo(-62, -400); ctx.lineTo(-20, -400); ctx.lineTo(-14, -330); ctx.lineTo(-52, -330); ctx.closePath(); ctx.fill();
  // kerah + kancing
  ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-18, -400); ctx.lineTo(0, -378); ctx.lineTo(18, -400); ctx.stroke();
  ctx.fillStyle = INK;
  ellipse(ctx, 0, -340, 4, 4); ctx.fill();
  ellipse(ctx, 0, -300, 4, 4); ctx.fill();
  ellipse(ctx, 0, -260, 4, 4); ctx.fill();
  // sabuk
  ctx.fillStyle = "#6e4f2a"; ctx.fillRect(-54, -196, 108, 18);
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(-54, -196, 108, 18);

  // ---- lengan + alat per pose ----
  const arm = (sx: number, sy: number, ex: number, ey: number) => limb(ctx, sx, sy, ex, ey, 22, SHIRT);
  const hand = (x: number, y: number) => { ctx.fillStyle = SKIN; ellipse(ctx, x, y, 13, 13); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); };

  if (pose === "hoe") {
    // ayunan cangkul siklus ~1 dtk: angkat-hantam; hantaman di p=0/1 (sinkron KICKS tiap 30f)
    const p = (((f - 150) % 30) + 30) % 30 / 30;
    const s = p < 0.7 ? smooth(p / 0.7) : 1 - smooth((p - 0.7) / 0.3);
    const ang = -1.9 * (1 - s); // -1.9 = hantam (bawah), 0 = angkat (atas)
    const hx = 70 + Math.sin(ang) * 150, hy = -330 + -Math.cos(ang) * 150;
    // gagang cangkul
    limb(ctx, 40, -330, hx, hy, 10, "#8a6a42");
    // mata cangkul
    ctx.fillStyle = "#5a5a5a";
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 34, hy + 10); ctx.lineTo(hx + 26, hy + 34); ctx.lineTo(hx - 8, hy + 22); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    arm(-40, -370, 10, -300); hand(10, -300);
    arm(40, -370, 44, -330); hand(44, -330);
  } else if (pose === "plant") {
    // membungkuk: tangan kanan ke tanah, tangan kiri pegang keranjang bibit
    arm(40, -370, 95, -250); hand(95, -250);
    // bibit di tangan
    ctx.strokeStyle = "#4e8a3a"; ctx.lineWidth = 4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(95, -250); ctx.lineTo(88, -272); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(95, -250); ctx.lineTo(104, -270); ctx.stroke();
    arm(-40, -370, -70, -280); hand(-70, -280);
    // keranjang bibit di pinggang kiri
    ctx.fillStyle = "#b8933f"; ctx.fillRect(-128, -300, 66, 44);
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(-128, -300, 66, 44);
    ctx.strokeStyle = "#4e8a3a"; ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-116 + i * 20, -300); ctx.lineTo(-112 + i * 20, -322); ctx.stroke(); }
  } else if (pose === "carry-water") {
    // pikul 2 ember di pikulan bambu; ember berayun + tetes air
    const sw = Math.sin(f / 9) * 0.18;
    ctx.save(); ctx.rotate(sw * 0.4);
    limb(ctx, -150, -392, 150, -392, 12, "#c8a05e"); // pikulan
    ctx.restore();
    for (const side of [-1, 1]) {
      const bx = side * 168, by = -300 + Math.sin(f / 9 + (side > 0 ? 1.5 : 0)) * 10;
      ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(side * 150, -392); ctx.lineTo(bx, by - 26); ctx.stroke();
      ctx.fillStyle = "#5a7a9a";
      ctx.beginPath(); ctx.moveTo(bx - 26, by - 26); ctx.lineTo(bx + 26, by - 26); ctx.lineTo(bx + 20, by + 22); ctx.lineTo(bx - 20, by + 22); ctx.closePath(); ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#7fb2d9";
      ctx.beginPath(); ctx.ellipse(bx, by - 26, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
      // tetes air
      const drop = (f * 2 + (side > 0 ? 40 : 0)) % 30;
      ctx.fillStyle = "rgba(140,190,230,0.9)";
      ellipse(ctx, bx + 8, by + 30 + drop * 3, 4, 7); ctx.fill();
    }
    arm(-40, -370, -30, -420); hand(-30, -420);
    arm(40, -370, 30, -420); hand(30, -420);
  } else if (pose === "harvest") {
    // panen siklus 36f: potong-cabut-angkat
    const p = (((f - 947) % 36) + 36) % 36 / 36;
    const reach = p < 0.4 ? smooth(p / 0.4) : p < 0.7 ? 1 : 1 - smooth((p - 0.7) / 0.3);
    const hx = 60 + reach * 55, hy = -300 - reach * 60;
    // sabit kecil di tangan kanan
    ctx.strokeStyle = "#c8c8c8"; ctx.lineWidth = 7; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(hx + 14, hy - 6, 22, Math.PI * 0.9, Math.PI * 1.9); ctx.stroke();
    arm(40, -370, hx, hy); hand(hx, hy);
    // berkas panen di tangan kiri (bertambah)
    arm(-40, -370, -78, -300); hand(-78, -300);
    ctx.strokeStyle = "#e0a83c"; ctx.lineWidth = 6;
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-78, -300); ctx.lineTo(-92 + i * 8, -352); ctx.stroke(); }
    ctx.fillStyle = "#d9b45c"; ellipse(ctx, -78, -352, 16, 10); ctx.fill();
  } else if (pose === "carry-sack") {
    // karung di bahu kanan
    ctx.fillStyle = "#c8a05e";
    ctx.beginPath();
    ctx.moveTo(30, -400);
    ctx.quadraticCurveTo(110, -430, 130, -360);
    ctx.quadraticCurveTo(140, -300, 80, -300);
    ctx.quadraticCurveTo(30, -310, 30, -400);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(52, -360); ctx.lineTo(118, -360); ctx.stroke();
    arm(40, -370, 78, -330); hand(78, -330);
    arm(-40, -370, -62, -300); hand(-62, -300);
  } else if (pose === "stack") {
    // angkat karung ke atas lalu jatuh (drop di p~1, sinkron KICKS 1400/1440/1480/1520)
    const p = (((f - 1359) % 40) + 40) % 40 / 40;
    const lift = p < 0.7 ? smooth(p / 0.7) : 1 - smooth((p - 0.7) / 0.3);
    const sy = -330 - lift * 150;
    if (p < 0.88) {
      ctx.fillStyle = "#c8a05e";
      ellipse(ctx, 0, sy, 52, 44); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-30, sy); ctx.lineTo(30, sy); ctx.stroke();
    }
    arm(40, -370, 44, sy + 30); hand(44, sy + 30);
    arm(-40, -370, -44, sy + 30); hand(-44, sy + 30);
    // tumpukan karung di samping kaki (bertambah)
    for (let i = 0; i < Math.min(sackCount, 4); i++) {
      ctx.fillStyle = "#c8a05e";
      ellipse(ctx, 150 + (i % 2) * 70, -30 - Math.floor(i / 2) * 52, 52, 40); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    }
  } else if (pose === "smile-shoulder") {
    // cangkul di bahu, senyum puas
    limb(ctx, -90, -470, 150, -300, 10, "#8a6a42");
    ctx.fillStyle = "#5a5a5a";
    ctx.beginPath(); ctx.moveTo(150, -300); ctx.lineTo(184, -290); ctx.lineTo(176, -266); ctx.lineTo(142, -278); ctx.closePath(); ctx.fill();
    arm(40, -370, 60, -420); hand(60, -420);
    arm(-40, -370, -58, -300); hand(-58, -300);
  } else {
    // stand / stand-relief / look-up: tangan santai (S1: kanan pegang cangkul tertancap)
    if (pose === "stand") {
      limb(ctx, 60, -392, 96, -180, 10, "#8a6a42");
      ctx.fillStyle = "#5a5a5a";
      ctx.beginPath(); ctx.moveTo(96, -180); ctx.lineTo(130, -170); ctx.lineTo(122, -146); ctx.lineTo(88, -158); ctx.closePath(); ctx.fill();
      arm(40, -370, 66, -300); hand(66, -300);
      arm(-40, -370, -56, -290); hand(-56, -290);
    } else {
      arm(40, -370, 58, -290); hand(58, -290);
      arm(-40, -370, -58, -290); hand(-58, -290);
    }
  }
  ctx.restore(); // tutup lean

  // ---- kepala (di atas torso; look-up = dongak) ----
  ctx.save();
  ctx.translate(0, -400 + bob * 0.4);
  if (pose === "look-up") ctx.rotate(-0.28);
  if (pose === "plant") ctx.rotate(0.25);
  ctx.translate(0, 400);
  // leher
  ctx.fillStyle = SKIN_SH; ctx.fillRect(-20, -440, 40, 50);
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeRect(-20, -440, 40, 50);
  drawFace(ctx, expr, blink, pose === "look-up");
  ctx.restore();

  // tetes keringat jatuh saat memikul air (S4)
  if (pose === "carry-water") {
    ctx.fillStyle = "rgba(140,190,230,0.85)";
    const d = (f * 3) % 40;
    ellipse(ctx, -58, -480 + d * 2, 4, 7); ctx.fill();
  }
  ctx.restore(); // tutup bob
  void clamp01;
};
