// RAKA world: ladang tanah kering 3D (2D-in-3D, pola KrakatauWorld).
// Sky shader + light rig + fog + clouds disalin polanya dari Krakatau;
// isinya ladang: tanah retak (soilHD), 6 bedengan + kecambah/panen,
// lumbung kayu (planksHD) + tumpukan karung (fabricHD), gubuk, sumur bata,
// 14 pohon Kenney + semak + bunga, pikulan+ember (S4), karung pikul (S7),
// aliran air (S4b), gumpal tanah hantaman (S2).
// Color-lock: tanah #b98f4e / kayu lumbung planksHD / karung #c8a05e — SATU warna
// di semua shot (Δhue <=15 derajat day). Sisi teduh hangat F-01 (lights.ts/
// shade.ts sudah hangat: golden shade [0.30,0.21,0.19], uShadeCol (0.62,0.58,0.55)).
// update(id, f, camera) poses everything for shot `id` at frame f (pure function).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { V, lam, phong, Kit, kitClone } from "./build";
import { ctex, rep, grassHD, cloudHD, planksHD, rockHD, sandHD, thatchHD, roofHD, brickHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK, noInkFallback } from "./ink";
import { Pool, Actor, Fx, rakaStage } from "./cast";
import { FPS, SHOTS, camAt, rakaPos, walkingAt, hoeImpact, sackCount, pourAt, wetAt, sproutAt, smooth, LUMBUNG, GUBUK, SUMUR, PILE, WALK_S4_FROM, WALK_S4_TO, V3, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_cone", "tree_detailed", "tree_fat", "plant_bushDetailed", "plant_bush", "flower_redA", "flower_yellowA", "cart", "lantern"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};

// ---- tekstur lokal (baru, pola paint.ts ctex) ----
// soilHD: tanah kering retak — dasar cokelat + retakan gelap + butir (bukan bidang datar).
// FIX5d: soilGrain — butir tanah SAJA, tanpa retakan garis (retakan panjang di peta =
// garis papan di dome 16 m). Dipakai dome bedengan: permukaan granular = tanah, bukan papan cat.
const soilGrain = () => ctex("soilGrain", 1024, 1024, (g, r) => {
  g.fillStyle = "#7d5a33"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 6000; i++) { // butir tanah kecil
    const x = r() * 1024, y = r() * 1024, s = 2 + r() * 8;
    g.fillStyle = `rgba(${110 + r() * 100 | 0},${75 + r() * 65 | 0},${35 + r() * 40 | 0},${0.3 + r() * 0.45})`;
    g.fillRect(x, y, s, s * 0.6);
  }
  for (let i = 0; i < 250; i++) { // kerikil terang
    const x = r() * 1024, y = r() * 1024, s = 3 + r() * 6;
    g.fillStyle = `rgba(${190 + r() * 50 | 0},${165 + r() * 40 | 0},${120 + r() * 30 | 0},0.7)`;
    g.beginPath(); g.arc(x, y, s / 2, 0, 7); g.fill();
  }
});
const soilHD = () => ctex("soilHD", 1024, 1024, (g, r) => {
  g.fillStyle = "#b98f4e"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 5200; i++) { // butir tanah
    const x = r() * 1024, y = r() * 1024, s = 2 + r() * 7;
    g.fillStyle = `rgba(${120 + r() * 90 | 0},${85 + r() * 60 | 0},${40 + r() * 35 | 0},${0.25 + r() * 0.4})`;
    g.fillRect(x, y, s, s * 0.6);
  }
  g.strokeStyle = "rgba(90,58,28,0.85)"; g.lineCap = "round"; // retakan
  for (let i = 0; i < 46; i++) {
    let x = r() * 1024, y = r() * 1024; g.lineWidth = 2 + r() * 4; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 150; y += (r() - 0.5) * 150; g.lineTo(x, y); }
    g.stroke();
  }
  for (let i = 0; i < 300; i++) { // kerikil terang
    g.fillStyle = `rgba(220,200,160,${0.3 + r() * 0.4})`;
    g.beginPath(); g.arc(r() * 1024, r() * 1024, 1.5 + r() * 4, 0, Math.PI * 2); g.fill();
  }
});
// fabricHD: karung goni — anyaman silang + serat (bukan warna datar).
const fabricHD = () => ctex("fabricHD", 512, 512, (g, r) => {
  g.fillStyle = "#c8a05e"; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 8) { g.fillStyle = y % 16 ? "rgba(120,90,40,0.35)" : "rgba(230,205,150,0.3)"; g.fillRect(0, y, 512, 3); }
  for (let x = 0; x < 512; x += 8) { g.fillStyle = x % 16 ? "rgba(120,90,40,0.25)" : "rgba(230,205,150,0.22)"; g.fillRect(x, 0, 3, 512); }
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(90,65,25,${0.2 + r() * 0.3})`; g.fillRect(r() * 512, r() * 512, 2 + r() * 4, 1.5); }
});

const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});

// Pohon (14+, F-10) + semak — posisi dihitung dari sumbu kamera utama (lihat story.ts).
const TREES: [string, number, number, number, number][] = [
  ["tree_oak", -19, -3, 3.0, 0.4], ["tree_default", -12, 8, 3.0, 1.2], ["tree_cone", 16, -10, 3.2, 2.0], // FIX5c: cone (12,6)->(16,-10) — kamera S4a baru dari barat: cone lama 41% FAIL di f540, kini jauh di utara (klaster gubuk)
  ["tree_oak", 14, -6, 3.2, 2.6], ["tree_default", -11, -20, 2.4, 0.9], ["tree_cone", 6, -18, 3.8, 1.7], // FIX5b: default (-8,-16)->(-11,-20) + kecil — 26% FAIL di S8 f1480
  ["tree_fat", -20, -12, 2.6, 0.2], ["tree_oak", 18, 2, 3.4, 2.2], ["tree_default", 0, -22, 3.2, 0.0], // FIX5b: fat (-18,-10)->(-20,-12) — blob tepi kanan S3b f480
  ["tree_cone", -4, 14, 2.6, 1.0], ["tree_fat", 17, 16, 2.8, 2.8], ["tree_oak", -16, 12, 3.0, 1.5], // FIX5: tree_fat (10,12) -> (17,16): tepat di koridor kamera S4a, menutup SELURUH frame f540
  ["tree_default", 20, -12, 3.4, 0.7], ["tree_cone", -20, 4, 3.0, 2.4],
];
const BUSHES: [number, number, number][] = [[-9, 7, 1.1], [7, -4, 0.9], [-2, -9, 0.85], [11, 3, 1.0], [-13, -6, 1.3], [4, 11, 0.9]]; // FIX5b: bush (-2,-9) 1,2->0,85 — 22% di tepi S7/S8
const BED_Z = [-5, -3, -1, 1, 3, 5]; // 6 bedengan
// FIX5c: tinggi permukaan dome bedengan di z (dome scale y 0,42) — semua prop di atas
// bedengan HARUS naik sebesar ini, kalau tidak terkubur dome baru yang lebih tinggi.
const domeHAt = (z: number) => { const nb = BED_Z.reduce((a, b) => Math.abs(b - z) < Math.abs(a - z) ? b : a, BED_Z[0]); const d = Math.abs(z - nb) / 0.72; return d < 1 ? 0.42 * Math.sqrt(1 - d * d) : 0; };

// FIX5: karung goni LATHE — profil lebar-bawah + leher terikat meruncing + simpul,
// BUKAN bola. v1: SphereGeometry = bola/dome raksasa mengambang (f1020/f1240).
const sackProfile: [number, number][] = [[0.001, 0], [0.28, 0], [0.38, 0.08], [0.50, 0.28], [0.54, 0.48], [0.48, 0.68], [0.34, 0.82], [0.18, 0.90], [0.12, 0.96], [0.10, 1.02], [0.15, 1.06], [0.12, 1.12], [0.001, 1.14]]; // FIX5c: perut di TENGAH (r maks y 0,48) + alas menyempit + leher ramping — dulu r maks di y 0,22 = siluet dome/sarang lebah (f1037/f1160)
const makeSack = (mat: THREE.Material, scale: number) => {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.LatheGeometry(sackProfile.map(([x, y]) => new THREE.Vector2(x, y)), 14), mat);
  body.castShadow = true; g.add(body);
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.028, 8, 14), new THREE.MeshLambertMaterial({ color: "#6a4a22" }));
  rope.rotation.x = Math.PI / 2; rope.position.y = 0.98; g.add(rope); // tali ikat di leher (FIX5c: ikut leher baru y 0,96-1,02)
  const knot = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.20, 8), mat);
  knot.position.y = 1.16; knot.rotation.z = 0.25; g.add(knot); // ujung terikat meruncing (FIX5c: simpul lebih tinggi, cone 0,20 di bawah)
  g.scale.setScalar(scale);
  return g;
};

export class RakaWorld {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#c9cec9", 70, 900);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private tmpC1 = new THREE.Color(); private tmpC2 = new THREE.Color();
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();
  private plants: THREE.Mesh[] = [];
  private plantMat: THREE.MeshLambertMaterial;
  private pileSacks: THREE.Group[] = [];
  private carrySack: THREE.Group;
  private harvSack: THREE.Group;
  private poleRig: THREE.Group;
  private stream: THREE.Mesh; private splashDisc: THREE.Mesh; private wetPatch: THREE.Mesh;
  private drops: THREE.Mesh[] = [];
  private clod: THREE.Mesh; private clod2: THREE.Mesh; private clod3: THREE.Mesh;
  private produce: THREE.Group; private birds: THREE.Group[] = [];
  private seedling: THREE.Group; private earlySprouts: THREE.Group;
  private doorSacks: THREE.Group[] = []; // FIX5: Group (makeSack lathe) — dulu Mesh (bola)

  constructor(kit: Kit) {
    const R = this.root;
    // ---- sky + light ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3, 4, 5, 6, 7].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3, 4, 5, 6, 7].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    const cloudFixed: [number, number, number, number][] = [
      [-20, 60, -120, 180], [30, 70, -100, 200], [-60, 80, -60, 160], [60, 90, 40, 180],
      [0, 100, -180, 220], [-40, 55, 120, 150], [80, 60, -80, 170], [-90, 75, 30, 190],
      [20, 85, 140, 160], [-50, 95, -160, 200], [110, 70, 20, 150], [-120, 65, -40, 180],
    ];
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 8], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      if (i < 6) {
        const a = (i / 6) * Math.PI * 2 + 0.3, d = 500 + (i % 3) * 80, w = 140 + (i % 4) * 35;
        m.position.set(Math.cos(a) * d, 95 + (i % 4) * 45, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      } else {
        const [fx, fy, fz, fw] = cloudFixed[i - 6];
        m.position.set(fx, fy, fz); m.scale.set(fw, fw / 2, 1);
      }
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }

    // ---- materials (color-lock: SATU warna per objek hero) ----
    const soilTex = soilHD(); rep(soilTex, 24, 24); // FIX5c: butir lebih halus (dulu 10x10 di 400 m = retakan 12 m = garis papan)
    const soilGrainTex = soilGrain(); rep(soilGrainTex, 4, 4); // FIX5d: butir untuk dome (4 m per tile)
    const M = {
      soil: lam("rakaSoil", () => ({ map: soilTex, color: "#cfa668" })), // FIX5c: tanah lebih gelap/hangat (dulu kuning pucat = papan kuning)
      soilDark: lam("rakaSoilDark", () => ({ map: soilTex, color: "#8a6a3e" })),
      soilFlat: lam("rakaSoilFlat", () => ({ map: soilGrainTex })), // FIX5d: dome berbutir granular (dulu warna datar = permukaan papan cat di f400/f520)
      crack: lam("rakaCrack", () => ({ color: "#2e1c0e" })), // FIX5d: retakan hampir-hitam (dulu #5a3a1c cokelat = bilah papan)
      plank: lam("rakaPlank", () => ({ map: rep(planksHD(), 2, 1) })),
      thatch: lam("rakaThatch", () => ({ map: rep(thatchHD(), 3, 2) })),
      brick: lam("rakaBrick", () => ({ map: rep(brickHD(), 2, 1) })),
      rock: lam("rakaRock", () => ({ map: rep(rockHD(), 3, 2) })),
      sack: lam("rakaSack", () => ({ map: fabricHD() })),
      bamboo: lam("rakaBamboo", () => ({ color: "#c8a05e" })),
      steel: phong("rakaSteel", () => ({ color: "#8d949c", specular: "#c9ccd2", shininess: 45 })), // F-06: bilah cangkul + ember mengkilap
      bucket: phong("rakaBucket", () => ({ color: "#a85a34", specular: "#d8a878", shininess: 40 })), // FIX5: ember TERAKOTA (dulu biru-abu #5a7a9a — S4 butuh aksen terakota)
      terra: lam("rakaTerra", () => ({ color: "#a8502f" })), // FIX5: atap terakota gubuk (bedakan dari atap jerami lumbung)
      pumpkin: lam("rakaPumpkin", () => ({ color: "#d96a1e" })), // FIX5: labu oranye S6
      tomato: lam("rakaTomato", () => ({ color: "#c22e1e" })), // FIX5: tomat merah S6
      corn: lam("rakaCorn", () => ({ color: "#e8c832" })), // FIX5: jagung kuning S6
      basket: lam("rakaBasket", () => ({ color: "#7a5230", side: THREE.DoubleSide })), // FIX5: keranjang anyaman S6
      stone: lam("rakaStone", () => ({ color: "#8a7f70" })), // FIX5: batu kecil
      straw: lam("rakaStraw", () => ({ color: "#c9a85a", side: THREE.DoubleSide, alphaTest: 0.4 })), // FIX5: jerami kering
      bird: new THREE.MeshBasicMaterial({ color: "#2a2a2a" }), // FIX5: burung langit
      water: new THREE.MeshBasicMaterial({ color: "#6ab8f0", transparent: true, opacity: 0.8 }), // FIX5c: biru air lebih terang + transparan (dulu #4a90d9 pekat = batang biru f620/f690)
      wet: new THREE.MeshBasicMaterial({ color: "#5a3d1e", transparent: true, opacity: 0.0 }),
      dark: lam("rakaDark", () => ({ color: "#2a1f14" })),
      leaf: lam("rakaLeaf", () => ({ color: "#4e8a3a" })),
    };
    // ---- tanah + bedengan ----
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), M.soil);
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; R.add(ground);
    const moundGeo = new THREE.SphereGeometry(1, 20, 10);
    for (const z of BED_Z) {
      // FIX5: bedengan = GUNDUKAN TANAH (dome), BUKAN papan — v1: kotak + 3 strip
      // memanjang terbaca papan/rel kayu di semua shot. Dome tanpa tepi lurus + gumpal di puncak.
      const bed = new THREE.Mesh(moundGeo, M.soilFlat);
      bed.scale.set(8, 0.42, 0.72); bed.position.set(0, 0, z); bed.receiveShadow = true; // FIX5c: dome 0,42 (dulu 0,18 = hampir datar) + tanah datar tanpa streak
      R.add(bed); // JANGAN gabung dgn baris komentar — R.add pernah tertelan komentar di 6be8036 (bed + harvSack)
      for (let k = 0; k < 8; k++) { // gumpal tanah di puncak bedengan (memecah garis lurus) — FIX5c: 8x, lebih besar, di atas dome 0,42
        const cl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), M.soilDark);
        cl.scale.set(1.4, 0.5, 1); cl.position.set(-7 + k * 2 + ((z * 7) % 3) * 0.4, 0.40, z + ((k * 31) % 3 - 1) * 0.15); R.add(cl);
      }
    }
    // retakan kering (24 bilah gelap acak di bedengan + tanah)
    const crackGeo = new THREE.BoxGeometry(1.0, 0.015, 0.04); // FIX5d: tipis + pendek (dulu 1,6x0,09 = papan silang X di foreground)
    for (let i = 0; i < 24; i++) {
      const c = new THREE.Mesh(crackGeo, M.crack);
      const bx = (i % 6) * 2.6 - 6.5 + ((i * 13) % 3 - 1) * 0.5, bz = BED_Z[i % 6] + ((i * 37) % 5 - 2) * 0.12; // FIX5c: retakan DI ATAS dome (y 0,43) — dulu di celah = sambungan papan
      c.position.set(bx, 0.425, bz); c.rotation.y = ((i * 53) % 100) / 100 * Math.PI; R.add(c);
    }
    // kecambah / tanaman: 48 rumpun (2 bidang silang) — tumbuh S3, menguning S6+
    const tuftGeo = new THREE.PlaneGeometry(0.5, 0.7);
    this.plantMat = lam("rakaPlant", () => ({ map: grassHD(), color: "#5da24a", side: THREE.DoubleSide, alphaTest: 0.4 }));
    for (let b = 0; b < 6; b++) for (let k = 0; k < 8; k++) {
      const tx = -7 + k * 2 + ((b * 13) % 3) * 0.3, tz = BED_Z[b] + ((k * 29) % 3 - 1) * 0.3;
      if (Math.abs(tx - 1.5) < 1.3 && tz > 4.6 && tz < 5.4) continue; // celah pandang siraman S4: rumpun (1,6,5,3) menutup aliran di f690
      const tuft = new THREE.Mesh(tuftGeo, this.plantMat);
      tuft.position.set(tx, 0.62, tz); // FIX5c: naik mengikuti dome 0,42 (dulu 0,48 = terkubur 0,3)
      tuft.rotation.y = ((b * 8 + k) * 0.7) % Math.PI; tuft.scale.setScalar(0.01); R.add(tuft);
      this.plants.push(tuft);
      const tuft2 = new THREE.Mesh(tuftGeo, this.plantMat); // bidang silang ke-2 (komentar lama klaim 2 bidang, kode hanya 1)
      tuft2.position.copy(tuft.position); tuft2.rotation.y = tuft.rotation.y + Math.PI / 2; tuft2.scale.setScalar(0.01); R.add(tuft2);
      this.plants.push(tuft2);
    }
    // FIX5: bibit di titik tanam S3 (gundukan + kecambah di depan Raka) + kecambah awal S2
    this.seedling = new THREE.Group();
    const smound = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), M.soilDark);
    smound.scale.set(1, 0.45, 1); smound.position.y = 0.18; this.seedling.add(smound); // FIX5c: di atas dome (domeH 0,23 di (0,4,1,6); dulu 0,05 = terkubur)
    for (const ry of [0, Math.PI / 2]) {
      const lf = new THREE.Mesh(tuftGeo, this.plantMat); lf.position.y = 0.42; lf.rotation.y = ry; this.seedling.add(lf); // FIX5c: ikut naik (dulu 0,28)
    }
    this.seedling.position.set(0.4, 0, 1.6); R.add(this.seedling); // titik tanah tangan menanam S3 (di depan Raka, celah z=2)
    this.earlySprouts = new THREE.Group();
    for (const [ex, ez] of [[-0.7, 0.3], [-1.4, 1.9], [2.6, 0.4], [2.4, 2.6]] as const) { // FIX5c: keluar dari garis pandang S4b (dulu (0,6,1,8)/(1,8,1,6) menutupi kaki Raka di f690) + ke sisi
      const sp = new THREE.Mesh(tuftGeo, this.plantMat);
      sp.position.set(ex, domeHAt(ez) + 0.14, ez); sp.rotation.y = ex; sp.scale.setScalar(0.45); this.earlySprouts.add(sp);
    }
    R.add(this.earlySprouts);
    // ---- lumbung kayu (planksHD + atap thatch) ----
    const barn = new THREE.Group(); barn.position.set(LUMBUNG[0], 0, LUMBUNG[2]);
    const walls = new THREE.Mesh(new THREE.BoxGeometry(6, 3.2, 5), M.plank); walls.position.y = 1.6; walls.castShadow = true; walls.receiveShadow = true; barn.add(walls);
    for (const s of [-1, 1]) {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.16, 3.1), M.thatch);
      roof.position.set(0, 3.9, s * 1.25); roof.rotation.x = s * 0.62; roof.castShadow = true; barn.add(roof);
    }
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.3), M.dark);
    door.position.set(0, 1.15, 2.52); barn.add(door);
    for (const s of [-1, 1]) { // tiang pintu
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.4, 0.18), M.bamboo);
      post.position.set(s * 0.95, 1.2, 2.55); barn.add(post);
    }
    R.add(barn);
    // tumpukan karung di pintu lumbung (PILE) — jumlah = sackCount(f); FIX5: lathe (makeSack), dulu bola.
    const pileOff: [number, number, number, number][] = [[0, 0, 0, 0.1], [0.75, 0, 0.2, -0.15], [0.35, 0.58, 0.05, 0.2], [1.05, 0.58, -0.15, -0.3]];
    for (const [ox, oy, oz, ry] of pileOff) {
      const sk = makeSack(M.sack, 0.66); // FIX5c: 0,72->0,66
      sk.position.set(PILE[0] + ox, oy, PILE[2] + oz); sk.rotation.y = ry; sk.rotation.z = Math.sin(ox * 5) * 0.07; R.add(sk); // FIX5c: miring acak (tumpukan hidup, bukan dome kembar)
      this.pileSacks.push(sk);
    }
    for (let i = 0; i < 2; i++) { // karung di dalam pintu (terlihat S8/S9)
      const sk = makeSack(M.sack, 0.66); // FIX5c: 0,72->0,66
      sk.position.set(LUMBUNG[0] - 0.6 + i * 1.2, 0, LUMBUNG[2] + 3.0); R.add(sk); // DEPAN pintu (z=-4,0), dulu z=-5,0 = DI DALAM lumbung, tak terlihat
      this.doorSacks.push(sk);
    }
    // karung pikul (S7) — mengikuti rakaPos, di bahu; FIX5: lathe 0,6x (dulu bola 0,66x menekan pipi f1240)
    this.carrySack = makeSack(M.sack, 0.52); // FIX5e: 0,55->0,52 (dulu menutupi pipi/mulut f1240 ronde 3: permukaan depan karung 3D menonjol 0,3 m ke kamera, menutupi kartu)
    R.add(this.carrySack);
    // karung panen (S6) di samping Raka; FIX5: lathe (dulu bola raksasa f1020)
    this.harvSack = makeSack(M.sack, 0.62); // FIX5c: 0,7->0,62
    this.harvSack.position.set(-1.3, domeHAt(0.9), 0.9); // FIX5c: naik ke permukaan dome (dulu y 0 = terkubur 0,42)
    R.add(this.harvSack); // JANGAN gabung dgn baris komentar — R.add pernah tertelan komentar di 6be8036
    // ---- gubuk ----
    const hut = new THREE.Group(); hut.position.set(GUBUK[0], 0, GUBUK[2]);
    const hwalls = new THREE.Mesh(new THREE.BoxGeometry(3.5, 2.6, 3), M.plank); hwalls.position.y = 1.3; hwalls.castShadow = true; hut.add(hwalls);
    const hroof = new THREE.Mesh(new THREE.ConeGeometry(3.1, 1.8, 4), M.terra); hroof.position.y = 3.5; hroof.rotation.y = Math.PI / 4; hroof.castShadow = true; hut.add(hroof); // FIX5: atap TERAKOTA (lumbung tetap jerami — latar tidak monoton)
    const hdoor = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.7), M.dark); hdoor.position.set(0, 0.85, 1.52); hut.add(hdoor);
    R.add(hut);
    // ---- sumur bata (S4) ----
    const well = new THREE.Group(); well.position.set(SUMUR[0], 0, SUMUR[2]);
    const wwall = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.0, 1.1, 16), M.brick); wwall.position.y = 0.55; wwall.castShadow = true; well.add(wwall);
    const wwater = new THREE.Mesh(new THREE.CircleGeometry(0.85, 16), M.water); wwater.rotation.x = -Math.PI / 2; wwater.position.y = 0.95; well.add(wwater);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.12), M.bamboo);
      post.position.set(s * 0.9, 1.6, 0); well.add(post);
    }
    for (const s of [-1, 1]) { // FIX5: atap sumur = pelana (dulu 1 papan datar raksasa, f540)
      const wr = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.08, 1.5), M.thatch);
      wr.position.set(s * 0.6, 2.5, 0); wr.rotation.z = s * -0.45; well.add(wr);
    }
    R.add(well);
    // ---- pohon + semak + bunga (Kenney) ----
    for (const [name, x, z, h, yaw] of TREES) {
      const o = kitClone(kit, name, h);
      if (o) { o.position.set(x, 0, z); o.rotation.y = yaw; R.add(o); }
    }
    for (const [x, z, s] of BUSHES) {
      const o = kitClone(kit, "plant_bushDetailed", s);
      if (o) { o.position.set(x, 0, z); R.add(o); }
    }
    for (let i = 0; i < 6; i++) {
      const o = kitClone(kit, i % 2 ? "flower_redA" : "flower_yellowA", 0.5);
      if (o) { o.position.set(-8 + i * 3.2, 0, 7.5); R.add(o); }
    }
    // FIX5: bunga warna-warni (merah/kuning/putih/ungu/biru) — aksen warna per shot (A5)
    const flowerCols = ["#d23c2e", "#e8c832", "#f2ede2", "#8a5ac2", "#4a7ac2"];
    const flowerMats = flowerCols.map((c, i) => lam(`rakaFlower${i}`, () => ({ color: c })));
    for (let i = 0; i < 10; i++) {
      const fg = new THREE.Group();
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 6), M.leaf);
      stem.position.y = 0.15; fg.add(stem);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), flowerMats[i % 5]);
      head.position.y = 0.32; fg.add(head);
      fg.position.set(i < 6 ? -7.5 + i * 1.7 : -4 + (i - 6) * 2.2, 0, i < 6 ? 8.2 + (i % 2) * 0.4 : -8.6 - ((i - 6) % 2) * 0.4); R.add(fg); // FIX5c: 4 bunga ke utara (latar S3/S6) — dulu semua di selatan, tak terlihat dari kamera S3
    }
    // FIX5: pot terakota + tanaman hijau (aksen S4 + latar gubuk)
    for (const [px, pz] of [[7.6, 7.6], [11.0, 9.0], [3.6, -14.2], [0.4, -14.6]] as const) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.3, 10), M.bucket);
      pot.position.set(px, 0.15, pz); pot.castShadow = true; R.add(pot);
      const pg = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), M.leaf);
      pg.scale.set(1, 0.7, 1); pg.position.set(px, 0.38, pz); R.add(pg);
    }
    // FIX5: pagar kayu di tepi jauh ladang (z=-18) — detail latar, tidak menghalangi kamera
    const fence = new THREE.Group();
    for (let i = 0; i <= 10; i++) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 0.12), M.bamboo);
      post.position.set(-12 + i * 2.4, 0.55, 0); fence.add(post);
    }
    for (const ry of [0.5, 0.9]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(24, 0.09, 0.06), M.bamboo);
      rail.position.set(0, ry, 0); fence.add(rail);
    }
    fence.position.set(0, 0, -18); R.add(fence);
    // FIX5: jejak kaki di jalur jalan (hanya di celah antar-bedengan, supaya tidak tertutup dome)
    const footMat = new THREE.MeshBasicMaterial({ color: "#6a4a28", transparent: true, opacity: 0.45 });
    const footGeo = new THREE.CircleGeometry(0.14, 10);
    for (const [fx, fz, fr] of [[7.67, 8, 0.6], [5, 6, 0.6], [2.33, 4, 0.6], [1.2, 2.0, 0.6], [-2, 0, 0.1], [-2, -2, 0.1], [-2, -4, 0.1]] as const) {
      const fp = new THREE.Mesh(footGeo, footMat);
      fp.rotation.x = -Math.PI / 2; fp.rotation.z = fr; fp.scale.set(1, 1.8, 1);
      fp.position.set(fx, 0.005, fz); R.add(fp);
    }
    // FIX5: batu kecil + jerami kering tersebar (detail tanah — A5)
    const stoneGeo = new THREE.DodecahedronGeometry(0.09, 0);
    for (let i = 0; i < 30; i++) {
      const sx = -9 + ((i * 37) % 19), sz = -8 + ((i * 53) % 17);
      if (Math.abs(sx) < 1.5 && Math.abs(sz - 2) < 1) continue; // jangan di titik Raka S3
      const st = new THREE.Mesh(stoneGeo, M.stone);
      st.scale.set(0.6 + ((i * 13) % 10) / 12, 0.45, 0.6 + ((i * 7) % 10) / 12);
      st.position.set(sx, Math.max(0.03, domeHAt(sz) - 0.02), sz); st.rotation.y = (i * 0.7) % Math.PI; R.add(st); // FIX5c: naik mengikuti dome (dulu y 0,03 = terkubur)
    }
    const strawGeo = new THREE.PlaneGeometry(0.3, 0.35);
    for (let i = 0; i < 14; i++) {
      const sg = new THREE.Group();
      for (const ry of [0, Math.PI / 2]) {
        const pl = new THREE.Mesh(strawGeo, M.straw); pl.rotation.y = ry; pl.position.y = 0.17; sg.add(pl);
      }
      const sgx = -10 + ((i * 41) % 21), sgz = -9 + ((i * 29) % 19);
      sg.position.set(sgx, domeHAt(sgz), sgz); R.add(sg); // FIX5c: naik mengikuti dome
    }
    // FIX5: burung di langit (gerakan sekunder + detail langit)
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Group();
      for (const s of [-1, 1]) {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.02, 0.12), M.bird);
        w.position.x = s * 0.26; w.rotation.z = s * 0.5; b.add(w);
      }
      b.position.set(-25 + i * 12, 8 + i * 2, -30 - i * 8); R.add(b);
      this.birds.push(b);
    }
    const cart = kitClone(kit, "cart", 1.4);
    if (cart) { cart.position.set(-11, 0, -3); cart.rotation.y = 0.7; R.add(cart); }
    const lantern = kitClone(kit, "lantern", 0.7);
    if (lantern) { lantern.position.set(LUMBUNG[0] + 1.4, 0, LUMBUNG[2] + 2.6); R.add(lantern); }
    // ---- FIX5: hasil panen S6+ (labu oranye + tomat merah + keranjang + jagung kuning) ----
    this.produce = new THREE.Group();
    const pumpkinGeo = new THREE.SphereGeometry(0.28, 12, 10);
    for (const [px, pz, ps] of [[-3.5, 4.2, 1.0], [-4.2, 3.4, 0.8], [2.8, 4.6, 0.9], [3.6, -2.5, 0.85]] as const) {
      const pk = new THREE.Mesh(pumpkinGeo, M.pumpkin); pk.scale.set(ps, ps * 0.65, ps); pk.position.set(px, 0.18 * ps + domeHAt(pz), pz); pk.castShadow = true; this.produce.add(pk); // FIX5c: +domeHAt
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.14, 6), M.leaf); st.position.set(px, 0.36 * ps + domeHAt(pz), pz); this.produce.add(st);
    }
    for (const [tx, tz] of [[-2.8, 1.8], [-1.2, 0.2], [-3.0, -0.6], [-0.6, 2.6], [-3.6, 0.9], [-1.8, -1.2]] as const) {
      const bush = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), M.leaf);
      bush.scale.set(1, 0.6, 1); bush.position.set(tx, 0.12 + domeHAt(tz), tz); this.produce.add(bush); // rumpun tomat (FIX5c: +domeHAt)
      const tm = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), M.tomato);
      tm.position.set(tx + 0.08, 0.26 + domeHAt(tz), tz); this.produce.add(tm); // FIX5c: +domeHAt
    }
    const basket = new THREE.Group(); // keranjang anyaman
    const bb = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.28, 0.3, 12, 1, true), M.basket); bb.position.y = 0.15; basket.add(bb);
    const bbot = new THREE.Mesh(new THREE.CircleGeometry(0.28, 12), M.basket); bbot.rotation.x = -Math.PI / 2; bbot.position.y = 0.01; basket.add(bbot);
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.025, 8, 16), M.bamboo); brim.rotation.x = Math.PI / 2; brim.position.y = 0.3; basket.add(brim);
    basket.position.set(-0.9, 0, 2.2); this.produce.add(basket);
    for (const [cx, cz] of [[4.5, -3], [5.0, -2.2], [-5.5, 6.5]] as const) { // jagung kuning
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.3, 6), M.leaf); stalk.position.set(cx, 0.65 + domeHAt(cz), cz); this.produce.add(stalk); // FIX5c: +domeHAt
      const cob = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 8), M.corn); cob.position.set(cx + 0.08, 0.85 + domeHAt(cz), cz); cob.rotation.z = 0.3; this.produce.add(cob); // FIX5c: +domeHAt
    }
    R.add(this.produce);
    // ---- cangkul tertancap (S1, tepi bedengan) + gumpal tanah (S2) ----
    const hoe = new THREE.Group(); hoe.position.set(0.2, 0, 0.5); hoe.rotation.z = -0.35; // keluar dari sumbu pandang S3b (dulu z=2,1 menutupi torso di f460); cek S2c f366 — fragmen bilah mungkin kembali
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 8), M.bamboo); handle.position.y = 0.75; hoe.add(handle);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.42, 0.03), M.steel); blade.position.y = 0.06; blade.rotation.x = 0.3; hoe.add(blade); // bilah setengah keluar tanah, terbaca
    R.add(hoe);
    this.clod = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), M.soilDark); // gundukan tanah KECIL (dulu r 0,2 = terbaca roti/batu di f366)
    this.clod.position.set(1.6, 0.05, 2.0); R.add(this.clod); // FIX5: di celah z=2 (dulu z=1,0 = di dalam dome bedengan)
    this.clod2 = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), M.soilDark);
    this.clod2.position.set(1.3, 0.05, 2.2); R.add(this.clod2); // FIX5: gumpal ke-2 beterbangan menyusul hantaman
    this.clod3 = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), M.soilDark);
    this.clod3.position.set(1.9, 0.05, 1.8); R.add(this.clod3); // FIX5: gumpal ke-3
    // ---- pikulan + 2 ember (S4 jalan) ----
    this.poleRig = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 8), M.bamboo); // FIX5c: 2,4->1,8 (dulu ujung tiang menembus kepala di f619)
    pole.rotation.z = Math.PI / 2; this.poleRig.add(pole);
    for (const s of [-1, 1]) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.35, 6), M.dark);
      rope.position.set(s * 0.8, -0.2, 0); this.poleRig.add(rope);
      const bk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.32, 12), M.bucket);
      bk.position.set(s * 0.8, -0.55, 0); this.poleRig.add(bk);
      const wtop = new THREE.Mesh(new THREE.CircleGeometry(0.22, 12), M.water);
      wtop.rotation.x = -Math.PI / 2; wtop.position.set(s * 0.8, -0.4, 0); this.poleRig.add(wtop);
    }
    R.add(this.poleRig);
    // ---- aliran air + cipratan + tanah basah (S4b) ----
    // FIX5: aliran SEMPIT (r 0,028-0,036, dulu 0,05-0,07) + HAMPIR VERTIKAL (tilt 0,08,
    // dulu 0,3) + PENDEK (0,9, puncak y 0,97 — di bawah dagu 1,35) + di SAMPING Raka
    // (x 1,62, z 3,28 — sejajar Raka, dulu z 3,75 = 0,75 m ke arah kamera sehingga
    // pita membesar + melintasi wajah/mulut di f630). + 3 tetesan jatuh.
    // FIX5c2: aliran SEMPIT (r 0,014/0,020 — dulu 0,028/0,036 = batang biru f620/f690) dari
    // mulut kendi — tangan kanan Raka (tilt 16) di ~(1,31, 1,13, 3,18): aliran di (1,38, 3,12)
    // TEPAT di bawah kendi (gap <0,1 m). Koreksi FIX5c: aliran di (1,52, 2,15) ternyata
    // 0,6 m di selatan kendi + di luar frame kanan f690 (NDC 1,11 OUT) — kendi di z~3,1,
    // BUKAN di celah z=2,0. Air jatuh ke PUNCAK bedengan (dome 0,40) — menyiram tanaman. 6 tetesan.
    this.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.020, 0.75, 8), M.water);
    this.stream.position.set(1.38, 0.72, 3.12); this.stream.rotation.z = 0.08; this.stream.rotation.x = 0.10; R.add(this.stream);
    for (let i = 0; i < 6; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), M.water);
      d.position.set(1.38, 1.05, 3.12); R.add(d); this.drops.push(d);
    }
    this.splashDisc = new THREE.Mesh(new THREE.CircleGeometry(0.30, 16), M.water);
    this.splashDisc.rotation.x = -Math.PI / 2; this.splashDisc.position.set(1.38, 0.41, 3.12); R.add(this.splashDisc); // di atas dome 0,40
    this.wetPatch = new THREE.Mesh(new THREE.CircleGeometry(0.9, 20), M.wet);
    this.wetPatch.rotation.x = -Math.PI / 2; this.wetPatch.position.set(1.38, 0.415, 3.12); R.add(this.wetPatch); // di atas dome 0,40
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset, f: number) {
    let fx = 0, fz = 0, n = 0;
    const a = Math.max(s.a, f - 30), b = Math.min(s.b - 1, f + 30);
    for (let ff = a; ff <= b; ff += 3) {
      const c = camAt(id, ff), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], m = Math.hypot(x, z) || 1;
      fx += x / m; fz += z / m; n++;
    }
    if (!n) { const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], m = Math.hypot(x, z) || 1; fx = x / m; fz = z / m; n = 1; }
    fx /= n; fz /= n;
    const nn = Math.hypot(fx, fz) || 1; fx /= nn; fz /= nn;
    const az = THREE.MathUtils.degToRad(L.az), el = THREE.MathUtils.degToRad(L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    return new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
  }

  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light];
    // ---- camera ----
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig: camera-relative sun frozen per shot, two-tone uniforms, shadow fit ----
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L, f);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    const Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog, sun disc + halo, clouds ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => { untone(h, su["c" + i].value); });
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color);
    this.fog.near = s.light === "day" ? 70 : 90;
    this.fog.far = 900;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      (this.sunDisc.material as THREE.SpriteMaterial).color.set(6.0, 4.4, 2.4);
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    const cloudT = t * 1.5;
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 8];
      const g = 1.1;
      mat.color.setRGB(g, g * 0.97, g * 0.92);
      if (i < 6) {
        const a = (i / 6) * Math.PI * 2 + 0.3, d = 500 + (i % 3) * 80;
        m.position.set(Math.cos(a) * d + cloudT * 2 - 160, 95 + (i % 4) * 45, Math.sin(a) * d);
      }
    }
    // ---- props aksi per frame ----
    const imp = hoeImpact(f);
    this.clod.visible = this.clod2.visible = this.clod3.visible = id === 2;
    if (id === 2) {
      this.clod.position.y = 0.05 + 0.3 * imp; this.clod.scale.set(0.8 + 0.3 * imp, 0.4 + 0.15 * imp, 0.8 + 0.3 * imp); this.clod.rotation.y = f * 0.05;
      const imp2 = Math.max(0, imp - 0.15); // FIX5: gumpal ke-2/3 beterbangan menyusul hantaman
      this.clod2.position.y = 0.05 + 0.45 * imp2; this.clod2.position.x = 1.3 + 0.25 * imp2;
      this.clod3.position.y = 0.05 + 0.6 * imp2; this.clod3.position.x = 1.9 - 0.2 * imp2;
    }
    const [rx, , rz] = rakaPos(id, f);
    this.poleRig.visible = id === 4 && walkingAt(4, f);
    if (this.poleRig.visible) {
      this.poleRig.position.set(rx, 1.42 + 0.05 * Math.sin(f / 6), rz); // FIX5c: 1,5->1,42 (bahu, bukan kepala)
      this.poleRig.rotation.y = Math.atan2(WALK_S4_TO[0] - WALK_S4_FROM[0], WALK_S4_TO[2] - WALK_S4_FROM[2]) + Math.PI / 2; // FIX5d: arah jalan FROM->TO (dulu sumur->TO; FROM pindah)
      this.poleRig.rotation.x = Math.sin(f / 9) * 0.05;
    }
    this.carrySack.visible = id === 7;
    if (id === 7) {
      // FIX5c: karung BERTUMPU DI BAHU — posisi dari YAW KARTU (arah kanan kanvas),
      // BUKAN sumbu dunia: (rx+0,68, rz-0,10) melayang ~0,5 m dari bahu di f1160/f1240.
      // Alas di 1,12 (bahu ~1,15), tengah ~1,45, offset 0,42 m = overlap tepi kartu.
      const yaw = Math.atan2(cam.position.x - rx, cam.position.z - rz);
      this.carrySack.position.set(rx + Math.cos(yaw) * 0.58, 1.02 + (walkingAt(7, f) ? 0.03 * Math.sin(f / 6) : 0), rz - Math.sin(yaw) * 0.58); // FIX5e: offset 0,45->0,58 (tepi dalam karung 0,58-0,27=0,31 m > tepi kepala 0,15 m — dulu 0,45-0,30=0,15 = tepat di tepi kepala, permukaan depan menutupi wajah)
      this.carrySack.rotation.z = walkingAt(7, f) ? -0.35 + Math.sin(f / 12) * 0.04 : -0.3;
      this.carrySack.rotation.y = Math.sin(f / 12) * 0.06;
    }
    const nSack = sackCount(f);
    this.pileSacks.forEach((sk, i) => { sk.visible = id >= 6 && i < nSack; });
    this.doorSacks.forEach((sk) => { sk.visible = id === 8 || id === 9; });
    this.harvSack.visible = id === 6;
    if (id === 6) this.harvSack.scale.setScalar(0.5 + 0.15 * smooth((f - 924) / 227)); // FIX5c: 0,6-0,85 -> 0,5-0,65 (dulu raksasa di f1037)
    const pour = pourAt(f);
    this.stream.visible = pour > 0; this.splashDisc.visible = pour > 0;
    this.drops.forEach((d, i) => { // FIX5c2: tetesan jatuh dari mulut kendi (1,10) ke puncak bedengan (0,42)
      d.visible = pour > 0;
      if (pour > 0) { const t = (f * 0.35 + i * 0.167) % 1; d.position.y = 1.10 - t * 0.68; d.position.x = 1.38 - (1.10 - d.position.y) * 0.03; d.position.z = 3.12 + (1.10 - d.position.y) * 0.06; }
    });
    if (pour > 0) { (this.stream.material as THREE.MeshBasicMaterial).opacity = 0.8; this.splashDisc.scale.setScalar(1 + 0.15 * Math.sin(f * 0.8)); }
    (this.wetPatch.material as THREE.MeshBasicMaterial).opacity = 0.55 * wetAt(f);
    const sprout = sproutAt(f);
    const golden = id >= 6;
    // FIX5: palet PER BAGIAN — S2-S4 kecambah hijau SEGAR (#58b368), S1/S5 hijau biasa, S6+ golden.
    this.plantMat.color.set(golden ? "#e0a83c" : (id >= 2 && id <= 4) ? "#58b368" : "#5da24a");
    this.produce.visible = id >= 6; // FIX5: labu/tomat/keranjang/jagung = hasil panen S6+
    this.seedling.visible = id === 3; // FIX5: bibit di titik tanam S3
    this.earlySprouts.visible = id >= 2 && id <= 4; // FIX5: kecambah awal S2-S4
    this.birds.forEach((b, i) => { // FIX5: burung melayang di langit
      b.position.x = -25 + i * 12 + ((f * 0.06 + i * 20) % 70);
      b.position.y = 8 + i * 2 + Math.sin(f / 20 + i * 2) * 1.5;
      b.rotation.z = Math.sin(f / 6 + i) * 0.15;
    });
    this.plants.forEach((pl, i) => {
      const g = sprout * (golden ? 1.15 : 1.0) * (0.7 + ((i * 37) % 10) / 25);
      pl.scale.set(g, g * (golden ? 1.1 : 1.0), g); // CAP: golden dulu 2,0x1,6 -> rumpun 2,4 m menutup lensa S6-S10; kini maks ~0,97 m
      pl.visible = sprout > 0.02;
    });
    // ---- cast ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = rakaStage(id, f, { pos: cam.position, right });
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e = this.fx(fi++);
      e.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e.use(!!p.soft);
      e.mesh.visible = true;
      e.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e.mesh.quaternion.copy(cam.quaternion); e.mesh.rotateZ(p.rot ?? 0); }
      e.mesh.scale.set(p.w, p.h, 1);
      fused.push(e);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e of fused) e.bind();
    noInkFallback(this.root);
    return focus;
  }
}
