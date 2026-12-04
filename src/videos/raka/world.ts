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
import { FPS, SHOTS, camAt, rakaPos, walkingAt, hoeImpact, sackCount, pourAt, wetAt, sproutAt, smooth, LUMBUNG, GUBUK, SUMUR, PILE, WALK_S4_TO, V3, ShotDef } from "./story";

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
  ["tree_oak", -14, -2, 3.4, 0.4], ["tree_default", -12, 8, 3.0, 1.2], ["tree_cone", 12, 6, 3.6, 2.0],
  ["tree_oak", 14, -6, 3.2, 2.6], ["tree_default", -8, -16, 2.8, 0.9], ["tree_cone", 6, -18, 3.8, 1.7],
  ["tree_fat", -18, -10, 3.0, 0.2], ["tree_oak", 18, 2, 3.4, 2.2], ["tree_default", 0, -22, 3.2, 0.0],
  ["tree_cone", -4, 14, 2.6, 1.0], ["tree_fat", 10, 12, 2.8, 2.8], ["tree_oak", -16, 12, 3.0, 1.5],
  ["tree_default", 20, -12, 3.4, 0.7], ["tree_cone", -20, 4, 3.0, 2.4],
];
const BUSHES: [number, number, number][] = [[-9, 7, 1.1], [7, -4, 0.9], [-2, -9, 1.2], [11, 3, 1.0], [-13, -6, 1.3], [4, 11, 0.9]];
const BED_Z = [-5, -3, -1, 1, 3, 5]; // 6 bedengan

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
  private pileSacks: THREE.Mesh[] = [];
  private carrySack: THREE.Group;
  private harvSack: THREE.Mesh;
  private poleRig: THREE.Group;
  private stream: THREE.Mesh; private splashDisc: THREE.Mesh; private wetPatch: THREE.Mesh;
  private clod: THREE.Mesh;
  private doorSacks: THREE.Mesh[] = [];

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
    const soilTex = soilHD(); rep(soilTex, 10, 10);
    const M = {
      soil: lam("rakaSoil", () => ({ map: soilTex })),
      soilDark: lam("rakaSoilDark", () => ({ map: soilTex, color: "#8a6a3e" })),
      crack: lam("rakaCrack", () => ({ color: "#5a3a1c" })),
      plank: lam("rakaPlank", () => ({ map: rep(planksHD(), 2, 1) })),
      thatch: lam("rakaThatch", () => ({ map: rep(thatchHD(), 3, 2) })),
      brick: lam("rakaBrick", () => ({ map: rep(brickHD(), 2, 1) })),
      rock: lam("rakaRock", () => ({ map: rep(rockHD(), 3, 2) })),
      sack: lam("rakaSack", () => ({ map: fabricHD() })),
      bamboo: lam("rakaBamboo", () => ({ color: "#c8a05e" })),
      steel: phong("rakaSteel", () => ({ color: "#8d949c", specular: "#c9ccd2", shininess: 45 })), // F-06: bilah cangkul + ember mengkilap
      bucket: phong("rakaBucket", () => ({ color: "#5a7a9a", specular: "#a8c4d8", shininess: 60 })),
      water: new THREE.MeshBasicMaterial({ color: "#4a90d9", transparent: true, opacity: 0.9 }), // lebih pekat: air S4 tak terbaca
      wet: new THREE.MeshBasicMaterial({ color: "#5a3d1e", transparent: true, opacity: 0.0 }),
      dark: lam("rakaDark", () => ({ color: "#2a1f14" })),
      leaf: lam("rakaLeaf", () => ({ color: "#4e8a3a" })),
    };
    // ---- tanah + bedengan ----
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), M.soil);
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; R.add(ground);
    for (const z of BED_Z) {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(16, 0.14, 1.3), M.soilDark);
      bed.position.set(0, 0.06, z); bed.receiveShadow = true; // DANGKAL 0,14 (dulu 0,35): kaki Raka tenggelam 0,335 di balik muka bed -> 'melayang'
      R.add(bed); // JANGAN gabung dgn baris komentar — R.add pernah tertelan komentar di 6be8036 (bed + harvSack)
      for (let k = -1; k <= 1; k++) { // alur bedengan (3 strip per bed = tepi)
        const ridge = new THREE.Mesh(new THREE.BoxGeometry(16, 0.1, 0.14), M.soil);
        ridge.position.set(0, 0.16, z + k * 0.45); R.add(ridge);
      }
    }
    // retakan kering (24 bilah gelap acak di bedengan + tanah)
    const crackGeo = new THREE.BoxGeometry(1.6, 0.02, 0.09);
    for (let i = 0; i < 24; i++) {
      const c = new THREE.Mesh(crackGeo, M.crack);
      const bx = (i % 6) * 2.6 - 6.5, bz = BED_Z[i % 6] + ((i * 37) % 5 - 2) * 0.18;
      c.position.set(bx, 0.14, bz); c.rotation.y = ((i * 53) % 100) / 100 * Math.PI; R.add(c);
    }
    // kecambah / tanaman: 48 rumpun (2 bidang silang) — tumbuh S3, menguning S6+
    const tuftGeo = new THREE.PlaneGeometry(0.5, 0.7);
    this.plantMat = lam("rakaPlant", () => ({ map: grassHD(), color: "#5da24a", side: THREE.DoubleSide, alphaTest: 0.4 }));
    for (let b = 0; b < 6; b++) for (let k = 0; k < 8; k++) {
      const tx = -7 + k * 2 + ((b * 13) % 3) * 0.3, tz = BED_Z[b] + ((k * 29) % 3 - 1) * 0.3;
      if (Math.abs(tx - 1.5) < 1.3 && tz > 4.6 && tz < 5.4) continue; // celah pandang siraman S4: rumpun (1,6,5,3) menutup aliran di f690
      const tuft = new THREE.Mesh(tuftGeo, this.plantMat);
      tuft.position.set(tx, 0.48, tz);
      tuft.rotation.y = ((b * 8 + k) * 0.7) % Math.PI; tuft.scale.setScalar(0.01); R.add(tuft);
      this.plants.push(tuft);
      const tuft2 = new THREE.Mesh(tuftGeo, this.plantMat); // bidang silang ke-2 (komentar lama klaim 2 bidang, kode hanya 1)
      tuft2.position.copy(tuft.position); tuft2.rotation.y = tuft.rotation.y + Math.PI / 2; tuft2.scale.setScalar(0.01); R.add(tuft2);
      this.plants.push(tuft2);
    }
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
    // tumpukan karung di pintu lumbung (PILE) — jumlah = sackCount(f)
    const sackGeo = new THREE.SphereGeometry(0.55, 12, 10);
    const pileOff: [number, number, number][] = [[0, 0.32, 0], [0.75, 0.32, 0.2], [0.35, 0.85, 0.05], [1.05, 0.85, -0.15]];
    for (const [ox, oy, oz] of pileOff) {
      const sk = new THREE.Mesh(sackGeo, M.sack);
      sk.scale.set(1, 0.72, 0.8); sk.position.set(PILE[0] + ox, oy, PILE[2] + oz); sk.castShadow = true; R.add(sk);
      this.pileSacks.push(sk);
    }
    for (let i = 0; i < 2; i++) { // karung di dalam pintu (terlihat S8/S9)
      const sk = new THREE.Mesh(sackGeo, M.sack);
      sk.scale.set(1, 0.72, 0.8); sk.position.set(LUMBUNG[0] - 0.6 + i * 1.2, 0.4, LUMBUNG[2] + 3.0); R.add(sk); // DEPAN pintu (z=-4,0), dulu z=-5,0 = DI DALAM lumbung, tak terlihat
      this.doorSacks.push(sk);
    }
    // karung pikul (S7) — mengikuti rakaPos, di bahu
    this.carrySack = new THREE.Group(); this.carrySack.scale.setScalar(0.66); // FIX4: karung pikul 0,66x (dulu 0,72 masih menyentuh tepi wajah di f1240/f1300)
    const cs = new THREE.Mesh(sackGeo, M.sack); cs.scale.set(1, 0.72, 0.8); this.carrySack.add(cs);
    const tie = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 8), M.sack); tie.position.y = 0.45; this.carrySack.add(tie);
    R.add(this.carrySack);
    // karung panen (S6) di samping Raka
    this.harvSack = new THREE.Mesh(sackGeo, M.sack); this.harvSack.scale.set(1, 0.72, 0.8);
    this.harvSack.position.set(-1.3, 0.5, 0.9); // timur Raka (dulu (-1,2,1,8) menutup kaki; (-0,9,0,6) OUT di S6c f1140 x=1,09)
    R.add(this.harvSack); // JANGAN gabung dgn baris komentar — R.add pernah tertelan komentar di 6be8036
    // ---- gubuk ----
    const hut = new THREE.Group(); hut.position.set(GUBUK[0], 0, GUBUK[2]);
    const hwalls = new THREE.Mesh(new THREE.BoxGeometry(3.5, 2.6, 3), M.plank); hwalls.position.y = 1.3; hwalls.castShadow = true; hut.add(hwalls);
    const hroof = new THREE.Mesh(new THREE.ConeGeometry(3.1, 1.8, 4), M.thatch); hroof.position.y = 3.5; hroof.rotation.y = Math.PI / 4; hroof.castShadow = true; hut.add(hroof);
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
    const wroof = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 1.4), M.thatch); wroof.position.y = 2.45; wroof.rotation.z = 0.12; well.add(wroof);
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
    const cart = kitClone(kit, "cart", 1.4);
    if (cart) { cart.position.set(-11, 0, -3); cart.rotation.y = 0.7; R.add(cart); }
    const lantern = kitClone(kit, "lantern", 0.7);
    if (lantern) { lantern.position.set(LUMBUNG[0] + 1.4, 0, LUMBUNG[2] + 2.6); R.add(lantern); }
    // ---- cangkul tertancap (S1, tepi bedengan) + gumpal tanah (S2) ----
    const hoe = new THREE.Group(); hoe.position.set(0.2, 0, 0.5); hoe.rotation.z = -0.35; // keluar dari sumbu pandang S3b (dulu z=2,1 menutupi torso di f460); cek S2c f366 — fragmen bilah mungkin kembali
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 8), M.bamboo); handle.position.y = 0.75; hoe.add(handle);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.42, 0.03), M.steel); blade.position.y = 0.06; blade.rotation.x = 0.3; hoe.add(blade); // bilah setengah keluar tanah, terbaca
    R.add(hoe);
    this.clod = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), M.soilDark); // gundukan tanah KECIL (dulu r 0,2 = terbaca roti/batu di f366)
    this.clod.position.set(1.6, 0.1, 1.0); R.add(this.clod);
    // ---- pikulan + 2 ember (S4 jalan) ----
    this.poleRig = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 8), M.bamboo);
    pole.rotation.z = Math.PI / 2; this.poleRig.add(pole);
    for (const s of [-1, 1]) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.35, 6), M.dark);
      rope.position.set(s * 1.05, -0.2, 0); this.poleRig.add(rope);
      const bk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.32, 12), M.bucket);
      bk.position.set(s * 1.05, -0.55, 0); this.poleRig.add(bk);
      const wtop = new THREE.Mesh(new THREE.CircleGeometry(0.22, 12), M.water);
      wtop.rotation.x = -Math.PI / 2; wtop.position.set(s * 1.05, -0.4, 0); this.poleRig.add(wtop);
    }
    R.add(this.poleRig);
    // ---- aliran air + cipratan + tanah basah (S4b) ----
    this.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.4, 8), M.water); // TIPIS + miring menjauhi wajah (dulu r 0,09-0,11 menutup SELURUH wajah di f690)
    this.stream.position.set(1.7, 0.7, 3.75); this.stream.rotation.z = 0.3; R.add(this.stream);
    this.splashDisc = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), M.water);
    this.splashDisc.rotation.x = -Math.PI / 2; this.splashDisc.position.set(1.55, 0.03, 3.8); R.add(this.splashDisc);
    this.wetPatch = new THREE.Mesh(new THREE.CircleGeometry(1.2, 20), M.wet);
    this.wetPatch.rotation.x = -Math.PI / 2; this.wetPatch.position.set(1.5, 0.035, 3.8); R.add(this.wetPatch);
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
    this.clod.visible = id === 2;
    if (id === 2) { this.clod.position.y = 0.05 + 0.3 * imp; this.clod.scale.set(0.8 + 0.3 * imp, 0.4 + 0.15 * imp, 0.8 + 0.3 * imp); this.clod.rotation.y = f * 0.05; }
    const [rx, , rz] = rakaPos(id, f);
    this.poleRig.visible = id === 4 && walkingAt(4, f);
    if (this.poleRig.visible) {
      this.poleRig.position.set(rx, 1.5, rz);
      this.poleRig.rotation.y = Math.atan2(WALK_S4_TO[0] - 9, WALK_S4_TO[2] - 9) + Math.PI / 2;
      this.poleRig.rotation.x = Math.sin(f / 9) * 0.05;
    }
    this.carrySack.visible = id === 7;
    if (id === 7) {
      this.carrySack.position.set(rx + 0.62, 1.45, rz - 0.15); // ke sisi + rendah: puncak ~1,75 < puncak kepala 2,05 (dulu +0,55 menyentuh wajah)
      this.carrySack.rotation.z = walkingAt(7, f) ? -0.28 : -0.2;
      this.carrySack.rotation.y = Math.sin(f / 12) * 0.06;
    }
    const nSack = sackCount(f);
    this.pileSacks.forEach((sk, i) => { sk.visible = id >= 6 && i < nSack; });
    this.doorSacks.forEach((sk) => { sk.visible = id === 8 || id === 9; });
    this.harvSack.visible = id === 6;
    if (id === 6) this.harvSack.scale.setScalar(0.6 + 0.25 * smooth((f - 924) / 227));
    const pour = pourAt(f);
    this.stream.visible = pour > 0; this.splashDisc.visible = pour > 0;
    if (pour > 0) { (this.stream.material as THREE.MeshBasicMaterial).opacity = 0.85; this.splashDisc.scale.setScalar(1 + 0.15 * Math.sin(f * 0.8)); }
    (this.wetPatch.material as THREE.MeshBasicMaterial).opacity = 0.55 * wetAt(f);
    const sprout = sproutAt(f);
    const golden = id >= 6;
    this.plantMat.color.set(golden ? "#e0a83c" : "#5da24a");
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
