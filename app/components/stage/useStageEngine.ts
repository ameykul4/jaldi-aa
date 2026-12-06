"use client";
import { useEffect, useRef } from "react";
import { CONTEXT } from "../../lib/profile";
import type { DemoData } from "../../lib/loader";
import { useScene } from "../../lib/store";
import type { FromWorker, ToWorker } from "../../workers/engine.worker";

/** Runs the real engine in a Web Worker over the real night; any change of who you are replays it from 0. */
export function useStageEngine(data: DemoData | null) {
  const setDecisions = useScene((s) => s.setDecisions);
  const w = useScene((s) => s.w);
  const worker = useRef<Worker | null>(null);
  const req = useRef(0);
  useEffect(() => {
    if (!data) return;
    const wk = new Worker(new URL("../../workers/engine.worker.ts", import.meta.url));
    worker.current = wk;
    wk.onmessage = (e: MessageEvent<FromWorker>) => {
      if (e.data.type === "decisions" && e.data.reqId === req.current) setDecisions(e.data.emitted, e.data.log);
      if (e.data.type === "plan") useScene.getState().setPlan({ byMatch: e.data.byMatch, total: e.data.total });
    };
    const s = useScene.getState();
    wk.postMessage({ type: "init", ch1: data.ch1, ch2: data.ch2, table: data.table, profile: s.profile, context: CONTEXT } satisfies ToWorker);
    wk.postMessage({ type: "config", mode: s.mode, watchLog: s.watchLog, profile: s.profile } satisfies ToWorker);
    return () => { wk.terminate(); worker.current = null; };
  }, [data, setDecisions]);
  const mode = useScene((s) => s.mode);
  const watchLog = useScene((s) => s.watchLog);
  const profile = useScene((s) => s.profile);
  const sec = Math.floor(w);
  useEffect(() => { worker.current?.postMessage({ type: "config", mode, watchLog, profile } satisfies ToWorker); }, [mode, watchLog, profile, data]);
  useEffect(() => { worker.current?.postMessage({ type: "seek", w: sec, reqId: ++req.current } satisfies ToWorker); }, [sec, data, mode, watchLog, profile]);
}

export function useClock() {
  const playing = useScene((s) => s.playing);
  useEffect(() => {
    if (!playing) return;
    let last = performance.now(); let raf = 0;
    const loop = (now: number) => { useScene.getState().advance(Math.min(0.25, (now - last) / 1000)); last = now; raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing]);
}
