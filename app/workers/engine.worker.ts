/// <reference lib="webworker" />
import { DEFAULT_CONFIG, initialState, tick, type Context, type Decision, type EngineState, type FanProfile } from "@jaldi/engine";
import { frameAt } from "../lib/frames";
import type { GroupTable, Timeline } from "../lib/schemas";

export type ToWorker =
  | { type: "init"; ch1: Timeline; ch2: Timeline; table: GroupTable; profile: FanProfile; context: Context }
  | { type: "config"; profile?: FanProfile; context?: Context }
  | { type: "seek"; w: number; reqId: number };
export type FromWorker = { type: "ready" } | { type: "decisions"; w: number; emitted: Decision[]; log: Decision[]; reqId: number; replayed: boolean };

let ch1: Timeline, ch2: Timeline, table: GroupTable, profile: FanProfile, context: Context;
let state: EngineState = initialState();
let last = -1; // last wall second ticked
const emittedAll: Decision[] = [];
const logAll: Decision[] = [];

function reset() { state = initialState(); last = -1; emittedAll.length = 0; logAll.length = 0; }

function advance(to: number): Decision[] {
  const fresh: Decision[] = [];
  for (let t = last + 1; t <= to; t++) {
    const out = tick({ t, frames: [frameAt(ch1, table, t), frameAt(ch2, table, t)], profile, context }, state, DEFAULT_CONFIG);
    state = out.state;
    emittedAll.push(...out.emitted); logAll.push(...out.log); fresh.push(...out.emitted);
  }
  last = Math.max(last, to);
  return fresh;
}

self.onmessage = (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  if (m.type === "init") { ({ ch1, ch2, table, profile, context } = m); reset(); (self as unknown as Worker).postMessage({ type: "ready" } satisfies FromWorker); return; }
  if (m.type === "config") { profile = m.profile ?? profile; context = m.context ?? context; reset(); return; }
  // seek: forward continues; backward replays from 0 deterministically
  const w = Math.floor(m.w);
  const replayed = w < last;
  if (replayed) reset();
  advance(w);
  (self as unknown as Worker).postMessage({ type: "decisions", w, emitted: emittedAll.filter((d) => d.t <= w), log: logAll.filter((d) => d.t <= w).slice(-50), reqId: m.reqId, replayed } satisfies FromWorker);
};
