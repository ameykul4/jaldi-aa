"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import type { DemoData } from "../../lib/loader";
import { use360 } from "../../lib/use360";
import { heatAt, minuteAt, scoreAt } from "../../lib/frames";
import { useScene, type ChannelId } from "../../lib/store";
import { kit, sample } from "../../lib/tvstate";
import { Pitch2D } from "../tv/Pitch2D";

const Pitch3D = dynamic(() => import("../tv/Pitch3D"), { ssr: false, loading: () => <div className="grid h-full place-items-center text-scr-dim">Loading 3D…</div> });

const times: number[] = [];
function onFrame() {
  const n = performance.now(); times.push(n); if (times.length > 61) times.shift();
  if (times.length > 5) (window as unknown as { __fps?: number }).__fps = Math.round((1000 * (times.length - 1)) / (n - times[0]!));
}
function webglOk(): boolean { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") ?? c.getContext("webgl")); } catch { return false; } }
const weak = () => {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return (n.hardwareConcurrency ?? 4) < 4 || (n.deviceMemory ?? 8) < 3 || n.connection?.saveData === true || window.innerWidth < 900;
};
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const chNo = (c: ChannelId) => (c === "ch1" ? 1 : 2);

export function TvSet({ data }: { data: DemoData }) {
  const w = useScene((s) => s.w), channel = useScene((s) => s.channel);
  const { data: d360, error } = use360();
  const [caps] = useState(() => ({ gl: webglOk(), still: reduced() }));
  const [mode, setMode] = useState<"2d" | "3d">(() => (webglOk() && !weak() ? "3d" : "2d"));
  const tl = channel === "ch1" ? data.ch1 : data.ch2;
  const other: ChannelId = channel === "ch1" ? "ch2" : "ch1";
  const otherTl = other === "ch1" ? data.ch1 : data.ch2;
  const [h, a] = scoreAt(tl, w);
  const lastGoal = tl.moments.filter((m) => m.type === "goal" || m.type === "own_goal").filter((m) => w >= m.w && w - m.w < 8).at(-1);
  const hc = kit(tl.home.name), ac = kit(tl.away.name);
  const showPip = !!d360 && heatAt(otherTl, w) >= 2;
  // tracking snapshots are sparse: say so instead of showing an empty pitch that looks broken
  const gap = !!d360 && sample(d360[channel], w).players.length === 0;

  return (
    <figure id="tour-tv" className="m-0">
      <div className="relative rounded-[18px] bg-[#15171b] p-[10px] shadow-[var(--e-object)] ring-1 ring-black/5">
        <div className="screen relative aspect-video overflow-hidden rounded-[8px] bg-scr text-scr-ink" aria-label={`TV, channel ${chNo(channel)}: ${tl.home.name} ${h}–${a} ${tl.away.name}`}>
          {error ? <div role="alert" className="grid h-full place-items-center">{error}</div> : !d360 ? <div role="status" className="grid h-full place-items-center text-scr-dim">Tuning in…</div> : (
            <div className="absolute inset-0" key={`${channel}-${mode}`}>
              {mode === "3d" && caps.gl ? <Pitch3D data={d360[channel]} home={hc} away={ac} staticCam={caps.still} onFrame={onFrame} /> : <Pitch2D data={d360[channel]} home={hc} away={ac} onFrame={onFrame} />}
            </div>
          )}
          {/* scorebug (ours, not a broadcaster's) */}
          <div className="pointer-events-none absolute left-[2.5%] top-[4%] flex items-stretch text-[clamp(11px,1.6vw,20px)]">
            <span className="display grid place-items-center bg-white px-2 text-[#111]">CH {chNo(channel)}</span>
            <span className="flex items-center gap-2 bg-black/80 px-3 py-1">
              <i className="h-[1em] w-1" style={{ background: hc }} /><span className="display">{tl.home.name}</span>
              <span className="display text-[1.25em]">{h}–{a}</span>
              <span className="display">{tl.away.name}</span><i className="h-[1em] w-1" style={{ background: ac }} />
            </span>
            <span className="display grid place-items-center bg-black/60 px-2 text-white/85">{minuteAt(tl, w).label}</span>
          </div>
          <span className="pointer-events-none absolute right-[2.5%] top-[4%] flex items-center gap-1.5 rounded-sm bg-live px-2 py-0.5 text-[clamp(9px,1.1vw,12px)] font-bold tracking-wide text-white">
            <i className="h-1.5 w-1.5 rounded-full bg-white" style={{ animation: "blink 1.6s infinite" }} />LIVE REPLAY</span>
          {lastGoal && <div className="pointer-events-none absolute inset-x-0 top-[38%] grid place-items-center" role="status">
            <p className="display bg-t2 px-6 py-2 text-[clamp(28px,5vw,64px)] text-ink">Goal · {lastGoal.type === "own_goal" ? `${lastGoal.team === "home" ? tl.home.name : tl.away.name} (own goal)` : lastGoal.team === "home" ? tl.home.name : tl.away.name} {lastGoal.minute}&prime;</p></div>}
          {showPip && d360 && (
            <button onClick={() => useScene.getState().setChannel(other)} className="absolute bottom-[12%] right-[2.5%] w-[24%] min-w-[120px] overflow-hidden rounded-md border-2 border-t2 bg-scr text-left"
              aria-label={`Picture in picture: channel ${chNo(other)} is heating up. Switch to it.`}>
              <div className="aspect-[3/2]"><Pitch2D data={d360[other]} home={kit(otherTl.home.name)} away={kit(otherTl.away.name)} small /></div>
              <span className="display block bg-t2 px-1.5 text-[12px] text-ink">CH {chNo(other)} heating up · {scoreAt(otherTl, w).join("–")}</span>
            </button>)}
          {!caps.still && <>
            <div key={`s-${channel}`} className="pointer-events-none absolute inset-0 opacity-0" style={{ background: "repeating-linear-gradient(0deg,#fff3 0 2px,#0008 2px 4px)", animation: "tune-static 0.45s steps(8) 1 forwards" }} aria-hidden />
            <div key={`o-${channel}`} className="display pointer-events-none absolute right-[4%] top-[16%] text-[clamp(22px,4vw,48px)] text-[#7CFC9A] opacity-0" style={{ textShadow: "0 0 10px #0f0", animation: "osd 1.6s 1 forwards" }} aria-hidden>CH {chNo(channel)}</div>
          </>}
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,.09),transparent_34%)]" aria-hidden />
          {gap && <span className="pointer-events-none absolute bottom-[3%] left-[2.5%] rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] text-white/80">Between tracking snapshots</span>}
          <div className="absolute bottom-[3%] right-[2.5%] flex gap-1 text-[11px]">
            {(["2d", "3d"] as const).map((m) => (
              <button key={m} disabled={m === "3d" && !caps.gl} aria-pressed={mode === m} onClick={() => setMode(m)}
                className="rounded-full bg-black/55 px-2 py-0.5 text-white/80 aria-pressed:bg-white aria-pressed:text-[#111] disabled:opacity-40">{m.toUpperCase()} view</button>))}
          </div>
        </div>
        <span aria-hidden className="absolute bottom-[3px] left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-[#ff5a3c] shadow-[0_0_6px_#ff5a3c]" />
      </div>
      <div aria-hidden className="mx-auto h-4 w-[18%] rounded-b-lg bg-gradient-to-b from-[#cfcac0] to-[#e5e1d8]" />
      <div aria-hidden className="mx-auto h-1.5 w-[34%] rounded-full bg-[#d9d4ca]" />
      <figcaption className="sr-only">Reconstructed from real tracking snapshots, not live footage.</figcaption>
    </figure>
  );
}
