"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { fetchValidated, type DemoData } from "../../lib/loader";
import { heatAt, minuteAt, scoreAt } from "../../lib/frames";
import { threeSixtySchema, type ThreeSixty } from "../../lib/schemas";
import { useScene, type ChannelId } from "../../lib/store";
import { kit } from "../../lib/tvstate";
import { Pitch2D } from "./Pitch2D";

const Pitch3D = dynamic(() => import("./Pitch3D"), { ssr: false, loading: () => <div className="grid h-full place-items-center text-dim">Loading 3D…</div> });

// frame-rate monitor: rolling average over 60 frames, exposed for tests and the X-ray overlay
const times: number[] = [];
function onFrame() {
  const n = performance.now(); times.push(n); if (times.length > 61) times.shift();
  if (times.length > 5) (window as unknown as { __fps?: number }).__fps = Math.round((1000 * (times.length - 1)) / (n - times[0]!));
}

function webglOk(): boolean {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") ?? c.getContext("webgl")); } catch { return false; }
}
const weak = () => { const n = navigator as Navigator & { deviceMemory?: number }; return (n.hardwareConcurrency ?? 4) < 4 || (n.deviceMemory ?? 8) < 3; };
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Tv({ data }: { data: DemoData }) {
  const { w, channel } = useScene();
  const [d360, setD360] = useState<Record<ChannelId, ThreeSixty> | null>(null);
  // Tv only mounts client-side (Scene renders it after data loads), so browser APIs are safe in initialisers.
  const [caps] = useState(() => ({ gl: webglOk(), still: reduced() }));
  const [mode, setMode] = useState<"2d" | "3d">(() => (webglOk() && !weak() ? "3d" : "2d"));
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetchValidated("demo/ch1_360.json", threeSixtySchema), fetchValidated("demo/ch2_360.json", threeSixtySchema)])
      .then(([ch1, ch2]) => setD360({ ch1, ch2 })).catch((e: Error) => setErr(e.message));
  }, []);

  const tl = channel === "ch1" ? data.ch1 : data.ch2;
  const other: ChannelId = channel === "ch1" ? "ch2" : "ch1";
  const otherTl = other === "ch1" ? data.ch1 : data.ch2;
  const [h, a] = scoreAt(tl, w);
  const mnt = minuteAt(tl, w);
  const lastGoal = tl.moments.filter((m) => m.type === "goal" || m.type === "own_goal").filter((m) => w >= m.w && w - m.w < 8).at(-1);
  const hc = kit(tl.home.name), ac = kit(tl.away.name);
  const showPip = d360 && heatAt(otherTl, w) >= 2;

  return (
    <div className="relative aspect-video overflow-hidden rounded-[var(--r-card)] border border-line bg-night" aria-label={`TV, channel ${channel === "ch1" ? 1 : 2}`}>
      {err ? <div role="alert" className="grid h-full place-items-center text-t3">{err}</div> : !d360 ? <div role="status" className="grid h-full place-items-center text-dim">Tuning in…</div> : (
        <div className="absolute inset-0" key={`${channel}-${mode}`}>
          {mode === "3d" && caps.gl
            ? <Pitch3D data={d360[channel]} home={hc} away={ac} staticCam={caps.still} onFrame={onFrame} />
            : <Pitch2D data={d360[channel]} home={hc} away={ac} onFrame={onFrame} />}
        </div>
      )}
      {/* scorebug: ours, not a broadcaster's */}
      <div className="pointer-events-none absolute left-3 top-3 flex items-stretch text-chalk">
        <span className="display grid place-items-center bg-chalk px-2 text-xl text-night">CH{channel === "ch1" ? 1 : 2}</span>
        <span className="flex items-center gap-2 bg-night/85 px-3 py-1">
          <i className="h-4 w-1" style={{ background: hc }} /><span className="display text-2xl">{tl.home.name}</span>
          <span className="display text-3xl">{h}–{a}</span>
          <span className="display text-2xl">{tl.away.name}</span><i className="h-4 w-1" style={{ background: ac }} />
        </span>
        <span className="display grid place-items-center bg-night/85 px-3 text-xl text-dim">{mnt.label}</span>
      </div>
      <span className="pointer-events-none absolute right-3 top-3 rounded-[var(--r-chip)] bg-t3 px-2 py-0.5 text-xs font-bold text-night">REPLAY · MATCH NIGHT</span>
      {lastGoal && <div className="pointer-events-none absolute inset-x-0 top-1/3 grid place-items-center" role="status">
        <p className="display bg-t2 px-6 py-2 text-6xl text-night">Goal · {lastGoal.player?.split(" ").at(-1) ?? ""} {lastGoal.minute}&prime;</p></div>}
      {showPip && d360 && (
        <button onClick={() => useScene.getState().setChannel(other)} className="absolute bottom-10 right-3 w-44 overflow-hidden rounded-[var(--r-chip)] border-2 border-t2 bg-night" aria-label={`Preview of channel ${other === "ch1" ? 1 : 2}, heating up. Switch.`}>
          <div className="aspect-[3/2]"><Pitch2D data={d360[other]} home={kit(otherTl.home.name)} away={kit(otherTl.away.name)} small /></div>
          <span className="display block bg-t2 px-1 text-sm text-night">CH{other === "ch1" ? 1 : 2} heating up · {scoreAt(otherTl, w).join("–")}</span>
        </button>)}
      {!caps.still && <div key={channel} className="pointer-events-none absolute inset-0" style={{ background: "repeating-linear-gradient(0deg,#fff2 0 2px,#0006 2px 4px)", animation: "tune-static 0.4s steps(8) 1 forwards", opacity: 0 }} aria-hidden />}
      <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-[11px] text-dim">
        <span>Reconstructed from real tracking snapshots, not live footage</span>
        <span className="flex gap-1">
          {(["2d", "3d"] as const).map((m) => (
            <button key={m} disabled={m === "3d" && !caps.gl} aria-pressed={mode === m} onClick={() => setMode(m)}
              className="pointer-events-auto rounded-[var(--r-chip)] border border-line px-2 py-0.5 aria-pressed:bg-chalk aria-pressed:text-night disabled:opacity-40">{m.toUpperCase()}</button>))}
        </span>
      </div>
    </div>
  );
}
