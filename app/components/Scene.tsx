"use client";
import { useEffect, useRef, useState } from "react";
import type { Context, Decision, FanProfile } from "@jaldi/engine";
import { loadDemo, type DemoData } from "../lib/loader";
import { minuteAt, scoreAt } from "../lib/frames";
import { useScene } from "../lib/store";
import type { FromWorker, ToWorker } from "../workers/engine.worker";
import { ErrorBoundary } from "./ErrorBoundary";
import { Controls, TableView, Ticker, Timeline } from "./panels";

const PROFILE: FanProfile = {
  entities: [{ type: "team", id: "Japan", weight: 1, polarity: 1 }],
  linkedStakes: [{ teamId: "Japan", weight: 1 }],
  prefs: { tiersEnabled: { t1: true, t2: true, t3: true }, voice: true, wakeList: [] },
  streamDelayS: { ott: 20, cable: 7, stadium: 1 },
  budget: { perMatch: 3, perHour: 6 },
  priceMultiplier: 1,
};
const CONTEXT: Context = { mode: { kind: "busy" }, dnd: false, source: "ott" };

function useEngine(data: DemoData | null) {
  const setDecisions = useScene((s) => s.setDecisions);
  const w = useScene((s) => s.w);
  const worker = useRef<Worker | null>(null);
  const ready = useRef(false);
  const req = useRef(0);
  useEffect(() => {
    if (!data) return;
    const wk = new Worker(new URL("../workers/engine.worker.ts", import.meta.url));
    worker.current = wk;
    wk.onmessage = (e: MessageEvent<FromWorker>) => {
      if (e.data.type === "ready") { ready.current = true; return; }
      if (e.data.reqId === req.current) setDecisions(e.data.emitted, e.data.log);
    };
    wk.postMessage({ type: "init", ch1: data.ch1, ch2: data.ch2, table: data.table, profile: PROFILE, context: CONTEXT } satisfies ToWorker);
    return () => { wk.terminate(); worker.current = null; ready.current = false; };
  }, [data, setDecisions]);
  const sec = Math.floor(w);
  useEffect(() => {
    if (worker.current) worker.current.postMessage({ type: "seek", w: sec, reqId: ++req.current } satisfies ToWorker);
  }, [sec, data]);
}

function useClock() {
  const playing = useScene((s) => s.playing);
  useEffect(() => {
    if (!playing) return;
    let last = performance.now(); let raf = 0;
    const loop = (now: number) => { useScene.getState().advance((now - last) / 1000); last = now; raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing]);
}

export function Scene() {
  const [data, setData] = useState<DemoData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { w, channel, withJaldi, alerts, setEnd } = useScene();
  useEffect(() => {
    loadDemo().then((d) => { setData(d); setEnd(Math.floor(Math.max(d.ch1.end_wall_s, d.ch2.end_wall_s))); }).catch((e: Error) => setError(e.message));
  }, [setEnd]);
  useEngine(data);
  useClock();

  if (error) return <div role="alert" className="p-6 text-t3">Could not load the match night: {error}</div>;
  if (!data) return <div role="status" className="p-6 text-dim">Loading match night…</div>;
  const tl = channel === "ch1" ? data.ch1 : data.ch2;
  const [h, a] = scoreAt(tl, w);
  const shown: Decision[] = withJaldi ? alerts : [];
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-5 p-4 lg:grid-cols-[1fr_320px]">
      <ErrorBoundary label="TV">
        <section aria-label="TV" className="order-2 lg:order-1 space-y-3">
          <div className="grid aspect-video place-items-center rounded-[var(--r-card)] border border-line bg-surface">
            <div className="text-center">
              <p className="text-dim">{minuteAt(tl, w).label} · CH{channel === "ch1" ? 1 : 2}</p>
              <p className="display text-6xl">{tl.home.name} {h}–{a} {tl.away.name}</p>
              <p className="mt-2 text-xs text-dim">Broadcast renderer arrives in Slice 10</p>
            </div>
          </div>
          <Ticker data={data} />
          <Timeline data={data} alerts={shown} />
          <Controls />
        </section>
      </ErrorBoundary>
      <ErrorBoundary label="Phone">
        <aside aria-label="Phone and table" className="order-1 lg:order-2 space-y-4">
          <div className="rounded-[var(--r-phone)] border border-line bg-surface p-4" style={{ transform: "perspective(900px) rotateY(-6deg)" }}>
            <p className="display text-2xl">Phone</p>
            {shown.length === 0 ? <p className="mt-2 text-sm text-dim">{withJaldi ? "Quiet. Nothing worth your attention yet." : "Jaldi Aa is off."}</p> : (
              <ul className="mt-2 space-y-2 text-sm" aria-live="polite">
                {shown.slice(-3).reverse().map((d) => (
                  <li key={d.momentId} className="tier tier-edge p-2" data-tier={d.tier}>T{d.tier} · {d.copyKey.replace(/_/g, " ")} · {Math.floor(d.t / 60)}:{String(d.t % 60).padStart(2, "0")}</li>
                ))}
              </ul>
            )}
          </div>
          <div className="rounded-[var(--r-card)] bg-surface p-3"><TableView data={data} /></div>
        </aside>
      </ErrorBoundary>
    </div>
  );
}
