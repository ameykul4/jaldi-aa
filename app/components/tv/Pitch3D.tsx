/* eslint-disable react-hooks/immutability -- three.js objects are mutated imperatively inside useFrame by design */
"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useScene } from "../../lib/store";
import { PITCH, sample } from "../../lib/tvstate";
import type { ThreeSixty } from "../../lib/schemas";
import { drawPitch } from "./draw";

const MAXP = 30;
// pitch metres (x 0..120 along, y 0..80 across) -> world, centred, y up
const wx = (x: number) => x - 60, wz = (y: number) => y - 40;

function Scene({ data, home, away, staticCam }: { data: ThreeSixty; home: string; away: string; staticCam: boolean }) {
  const hm = useRef<THREE.InstancedMesh>(null), am = useRef<THREE.InstancedMesh>(null), ball = useRef<THREE.Mesh>(null), trail = useRef<THREE.Line>(null), shot = useRef<THREE.Line>(null);
  const tex = useMemo(() => {
    const c = document.createElement("canvas"); c.width = 1920; c.height = 1280; drawPitch(c.getContext("2d")!, 1920, 1280);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }, []);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const cam = useRef({ x: 0 });
  const trailGeo = useMemo(() => new THREE.BufferGeometry().setFromPoints(Array.from({ length: 9 }, () => new THREE.Vector3())), []);
  const shotGeo = useMemo(() => new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), []);
  useEffect(() => () => { tex.dispose(); trailGeo.dispose(); shotGeo.dispose(); }, [tex, trailGeo, shotGeo]);

  useFrame(({ camera }) => {
    const s = sample(data, useScene.getState().w);
    let hi = 0, ai = 0;
    for (const p of s.players) {
      const m = p.home ? hm.current : am.current; const k = p.home ? hi++ : ai++;
      if (!m || k >= MAXP) continue;
      const sc = Math.max(0.001, p.a); tmp.position.set(wx(p.x), 1.1 * sc, wz(p.y)); tmp.scale.set(sc, sc, sc); tmp.updateMatrix(); m.setMatrixAt(k, tmp.matrix);
    }
    for (const [m, n] of [[hm.current, hi], [am.current, ai]] as const) {
      if (!m) continue;
      tmp.scale.set(0.0001, 0.0001, 0.0001); tmp.position.set(0, -50, 0); tmp.updateMatrix();
      for (let k = n; k < MAXP; k++) m.setMatrixAt(k, tmp.matrix);
      m.instanceMatrix.needsUpdate = true;
    }
    ball.current?.position.set(wx(s.ball.x), 0.6 + s.ball.z, wz(s.ball.y));
    const tp = trailGeo.attributes.position as THREE.BufferAttribute;
    tp.setXYZ(0, wx(s.ball.x), 0.3 + s.ball.z, wz(s.ball.y)); s.trail.forEach((t, k) => tp.setXYZ(k + 1, wx(t.x), 0.3 + t.z, wz(t.y))); tp.needsUpdate = true;
    if (shot.current) {
      shot.current.visible = !!s.shot;
      if (s.shot) { const sp = shotGeo.attributes.position as THREE.BufferAttribute; sp.setXYZ(0, wx(s.shot.x0), 0.4, wz(s.shot.y0)); sp.setXYZ(1, wx(s.shot.x1), 1.2, wz(s.shot.y1)); sp.needsUpdate = true; (shot.current.material as THREE.LineBasicMaterial).color.set(s.shot.goal ? "#ffb224" : "#ffffff"); }
    }
    // broadcast camera: elevated side view, gentle follow of the ball along the pitch
    const target = staticCam ? 0 : THREE.MathUtils.clamp(wx(s.ball.x) * 0.4, -20, 20);
    cam.current.x += (target - cam.current.x) * 0.04;
    camera.position.set(cam.current.x, 46, 80); camera.lookAt(cam.current.x * 0.9, 0, 4);
  });

  return (
    <>
      <ambientLight intensity={1.2} /><directionalLight position={[20, 40, 20]} intensity={1.4} />
      <mesh rotation-x={-Math.PI / 2}><planeGeometry args={[PITCH.w, PITCH.h]} /><meshBasicMaterial map={tex} /></mesh>
      <instancedMesh ref={hm} args={[undefined, undefined, MAXP]} frustumCulled={false}><capsuleGeometry args={[0.7, 1.2, 4, 8]} /><meshStandardMaterial color={home} /></instancedMesh>
      <instancedMesh ref={am} args={[undefined, undefined, MAXP]} frustumCulled={false}><capsuleGeometry args={[0.7, 1.2, 4, 8]} /><meshStandardMaterial color={away} /></instancedMesh>
      <mesh ref={ball}><sphereGeometry args={[0.6, 16, 12]} /><meshStandardMaterial color="#fff" emissive="#fff" emissiveIntensity={0.6} /></mesh>
      <primitive object={new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.5 }))} ref={trail} />
      <primitive object={new THREE.Line(shotGeo, new THREE.LineBasicMaterial({ color: "#ffffff" }))} ref={shot} />
    </>
  );
}

export default function Pitch3D(props: { data: ThreeSixty; home: string; away: string; staticCam: boolean; onFrame?: () => void }) {
  return (
    <Canvas camera={{ fov: 38, position: [0, 46, 80] }} dpr={[1, 1.5]} gl={{ antialias: true, powerPreference: "high-performance" }} onCreated={({ gl }) => gl.setClearColor("#06080c")}>
      <Scene data={props.data} home={props.home} away={props.away} staticCam={props.staticCam} />
      <Tick onFrame={props.onFrame} />
    </Canvas>
  );
}
function Tick({ onFrame }: { onFrame?: () => void }) { useFrame(() => onFrame?.()); return null; }
