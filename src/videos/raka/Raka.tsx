// "RAKA, PETANI TANAH KERING" — 3D short (Remotion + Three.js "2D-in-3D", gaya YT 6).
// Satu dunia three.js (world.ts) dipose per frame dari timeline (story.ts).
// Post chain (pola KrakatauShort): InkPass -> [bloom (emissive only) + NEUTRAL
// tone mapping + colour grade] (one merged EffectPass), MSAA 4.
// D9: DOF OFF + BLUR OFF TOTAL (cInf 0 — perintah L 3 Des): LensBlur TIDAK dipakai
// sama sekali di komponen ini (tanpa pass lens/pre). Grain ON (F-14).
// NO fx.ink.dispose() cleanup (commit 8140757): primitives use dispose={null}
// and no useEffect disposes them.
import React, { useEffect, useMemo, useState, type ReactElement } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, getInputProps, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { RakaWorld, loadKit } from "./world";
import { InkPass, noInkFallback } from "./ink";
import { GrainEffect } from "./lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "./grade";
import { Kit } from "./build";
import { TOTAL, FLASH_AT, SHOTS, layersAt } from "./story";

export const RAKA_FRAMES = TOTAL;

/** A/B switches for test stills only (Remotion inputProps `{ post: { ink: false, ... } }`); everything is on by default. */
type PostToggles = { ink: boolean; bloom: boolean; grade: boolean; grain: boolean };
const toggles = (): PostToggles => ({ ink: true, bloom: true, grade: true, grain: true, ...((getInputProps() as { post?: Partial<PostToggles> }).post ?? {}) });

/** Bloom for emissive sources only. MIP chain always starts at 540x960 (half of 1080x1920),
 *  whatever the output size, so the glow keeps the same size relative to the frame. */
const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.4, luminanceThreshold: 0.9, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};

const useKit = () => {
  const [kit, setKit] = useState<Kit | null>(null);
  const [handle] = useState(() => delayRender("raka kit"));
  useEffect(() => { loadKit().then((k) => { setKit(k); continueRender(handle); }); }, [handle]);
  return kit;
};

const Inner: React.FC<{ id: number; kit: Kit }> = ({ id, kit }) => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const world = useMemo(() => new RakaWorld(kit), [kit]);
  const target = useMemo(() => new THREE.Vector3(), []);
  const on = useMemo(toggles, []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day),
    grain: new GrainEffect({ amount: 0.025, cellPx: 1.5 }),
  }), [camera, scene]);
  const post = useMemo(() => {
    const effects: ReactElement[] = [];
    if (on.ink) effects.push(<primitive key="ink" object={fx.ink} dispose={null} />);
    if (on.bloom) effects.push(<primitive key="bloom" object={fx.bloom} dispose={null} />);
    effects.push(<primitive key="tone" object={fx.tone} dispose={null} />);
    if (on.grade) effects.push(<primitive key="grade" object={fx.grade} dispose={null} />);
    if (on.grain) effects.push(<primitive key="grain" object={fx.grain} dispose={null} />);
    return <EffectComposer multisampling={4}>{effects}</EffectComposer>;
  }, [fx, on]);
  const cam = camera as THREE.PerspectiveCamera;
  target.copy(world.update(id, f, cam, scene));
  noInkFallback(world.root);
  gradeFor(fx.grade, SHOTS[id - 1].light);
  fx.grain.seed = f; // deterministic per frame
  return (
    <>
      <primitive object={world.root} dispose={null} />
      {post}
    </>
  );
};

/** test stills only: inputProps `{ post: { dpr: 0.5 } }` forces the WebGL buffer size (R3F clamps dpr to >= 1 by default) */
const dprOverride = () => (getInputProps() as { post?: { dpr?: number } }).post?.dpr;
const ShotView: React.FC<{ id: number; kit: Kit; alpha: number }> = ({ id, kit, alpha }) => (
  <AbsoluteFill style={{ opacity: alpha }}>
    <ThreeCanvas width={1080} height={1920} {...(dprOverride() ? { dpr: dprOverride() } : {})} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 40, near: 0.2, far: 1500 }}>
      <Inner id={id} kit={kit} />
    </ThreeCanvas>
  </AbsoluteFill>
);

export const RakaShort: React.FC = () => {
  const f = useCurrentFrame();
  const kit = useKit();
  if (!kit) return null;
  const flash = f >= FLASH_AT && f < FLASH_AT + 4 ? [1, 0.75, 0.45, 0.2][f - FLASH_AT] : 0;
  return (
    <AbsoluteFill style={{ background: "#cfe3f2" }}>
      {layersAt(f).map((l, i) => <ShotView key={i ? "over" : "base"} id={l.id} kit={kit} alpha={l.alpha} />)}
      {flash > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flash }} />}
      {/* watermark: small, white semi-transparent, every frame, top-right */}
      <div style={{
        position: "absolute", top: 44, right: 44, zIndex: 10, pointerEvents: "none",
        color: "rgba(255,255,255,0.55)", fontFamily: "Arial, Helvetica, sans-serif",
        fontSize: 26, fontWeight: 700, letterSpacing: 4,
      }}>INK THE ARCHIVE</div>
    </AbsoluteFill>
  );
};
