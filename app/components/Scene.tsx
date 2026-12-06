"use client";
import { useEffect, useRef, useState } from "react";
import type { Decision } from "@jaldi/engine";
import { CONTEXT } from "../lib/profile";
import { loadDemo, type DemoData } from "../lib/loader";
import { useScene } from "../lib/store";
import type { FromWorker, ToWorker } from "../workers/engine.worker";
import { ErrorBoundary } from "./ErrorBoundary";
import { Phone, RoomDim } from "./phone/Phone";
import { Story } from "./story/Story";
import { Tv } from "./tv/Tv";
import { Xray } from "./Xray";
import { ProfilePanel } from "./ProfilePanel";
import { Controls, TableView, Ticker, Timeline } from "./panels";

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
    wk.postMessage({ type: "init", ch1: data.ch1, ch2: data.ch2, table: data.table, profile: useScene.getState().profile, context: CONTEXT } satisfies ToWorker);
    return () => { wk.terminate(); worker.current = null; ready.current = false; };
  }, [data, setDecisions]);
  const mode = useScene((s) => s.mode);
  const watchLog = useScene((s) => s.watchLog);
  const profile = useScene((s) => s.profile);
  const sec = Math.floor(w);
  // a new mode or watch history re-runs the night from 0 so the replay stays deterministic
  useEffect(() => {
    if (worker.current) worker.current.postMessage({ type: "config", mode, watchLog, profile } satisfies ToWorker);
  }, [mode, watchLog, profile, data]);
  useEffect(() => {
    if (worker.current) worker.current.postMessage({ type: "seek", w: sec, reqId: ++req.current } satisfies ToWorker);
  }, [sec, data, mode, watchLog, profile]);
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
  const { withJaldi, alerts, setEnd } = useScene();
  useEffect(() => {
    loadDemo().then((d) => { setData(d); setEnd(Math.floor(Math.max(d.ch1.end_wall_s, d.ch2.end_wall_s))); }).catch((e: Error) => setError(e.message));
  }, [setEnd]);
  useEngine(data);
  useClock();

  if (error) return <div role="alert" className="p-6 text-t3">Could not load the match night: {error}</div>;
  if (!data) return <div role="status" className="p-6 text-dim">Loading match night…</div>;
  const shown: Decision[] = withJaldi ? alerts.filter((d) => d.tier > 0) : [];
  return (
    <>
    <RoomDim />
    <div className="mx-auto grid w-full max-w-6xl gap-5 p-4 lg:grid-cols-[1fr_320px]">
      <ErrorBoundary label="TV">
        <section aria-label="TV" className="order-2 lg:order-1 space-y-3">
          <Story data={data} />
          <Tv data={data} />
          <Ticker data={data} />
          <Timeline data={data} alerts={shown} />
          <Controls />
          <Xray />
        </section>
      </ErrorBoundary>
      <ErrorBoundary label="Phone">
        <aside aria-label="Phone and table" className="order-1 lg:order-2 space-y-4">
          <Phone data={data} />
          <div className="rounded-[var(--r-card)] bg-surface p-3"><TableView data={data} /></div>
          <ProfilePanel />
        </aside>
      </ErrorBoundary>
    </div>
    </>
  );
}
