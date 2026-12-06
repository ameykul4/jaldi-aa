/// <reference lib="webworker" />
import { DEFAULT_CONFIG, initialState, tick, type Context, type Decision, type EngineState, type FanProfile } from "@jaldi/engine";
import { frameAt } from "../lib/frames";
import type { FanMode, WatchEntry } from "../lib/store";
import type { GroupTable, Timeline } from "../lib/schemas";

export type ToWorker =
  | { type: "init"; ch1: Timeline; ch2: Timeline; table: GroupTable; profile: FanProfile; context: Context }
  | { type: "config"; profile?: FanProfile; context?: Context; mode?: FanMode; watchLog?: WatchEntry[] }
  | { type: "seek"; w: number; reqId: number };
export type FromWorker = { type: "ready" } | { type: "decisions"; w: number; emitted: Decision[]; log: Decision[]; reqId: number; replayed: boolean }
  | { type: "plan"; byMatch: Record<string, number>; total: number };

let ch1: Timeline, ch2: Timeline, table: GroupTable, profile: FanProfile, context: Context;
let mode: FanMode = "busy";
let watchLog: WatchEntry[] = [{ w: 0, ch: "ch1" }];
let state: EngineState = initialState();
let last = -1; // last wall second ticked
const emittedAll: Decision[] = [];
const logAll: Decision[] = [];

function reset() { state = initialState(); last = -1; emittedAll.length = 0; logAll.length = 0; }

const ctxAt = (t: number): Context => {
  const watched = [...watchLog].reverse().find((e) => e.w <= t)?.ch ?? "ch1";
  return mode === "watching" ? { ...context, mode: { kind: "watching", matchId: String((watched === "ch1" ? ch1 : ch2).match_id) } } : { ...context, mode: { kind: mode } as Context["mode"] };
};

/** CR-3: the whole night's plan for the current profile and mode (the channel stays as it is now), counted per match. */
function plan(): FromWorker {
  let st = initialState(); const byMatch: Record<string, number> = { [String(ch1.match_id)]: 0, [String(ch2.match_id)]: 0 };
  const end = Math.floor(Math.max(ch1.end_wall_s, ch2.end_wall_s));
  for (let t = 0; t <= end; t++) {
    const out = tick({ t, frames: [frameAt(ch1, table, t), frameAt(ch2, table, t)], profile, context: ctxAt(t) }, st, DEFAULT_CONFIG);
    st = out.state; for (const d of out.emitted) if (d.tier > 0) byMatch[d.matchId] = (byMatch[d.matchId] ?? 0) + 1;
  }
  return { type: "plan", byMatch, total: Object.values(byMatch).reduce((a, b) => a + b, 0) };
}

function advance(to: number): Decision[] {
  const fresh: Decision[] = [];
  for (let t = last + 1; t <= to; t++) {
    const out = tick({ t, frames: [frameAt(ch1, table, t), frameAt(ch2, table, t)], profile, context: ctxAt(t) }, state, DEFAULT_CONFIG);
    state = out.state;
    emittedAll.push(...out.emitted); logAll.push(...out.log); fresh.push(...out.emitted);
  }
  last = Math.max(last, to);
  return fresh;
}

self.onmessage = (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  if (m.type === "init") { ({ ch1, ch2, table, profile, context } = m); reset(); (self as unknown as Worker).postMessage({ type: "ready" } satisfies FromWorker); return; }
  if (m.type === "config") {
    profile = m.profile ?? profile; context = m.context ?? context; mode = m.mode ?? mode; watchLog = m.watchLog ?? watchLog; reset();
    (self as unknown as Worker).postMessage(plan()); // config messages only come on a change of who you are / what you watch
    return;
  }
  // seek: forward continues; backward replays from 0 deterministically
  const w = Math.floor(m.w);
  const replayed = w < last;
  if (replayed) reset();
  advance(w);
  (self as unknown as Worker).postMessage({ type: "decisions", w, emitted: emittedAll.filter((d) => d.t <= w), log: logAll.filter((d) => d.t <= w).slice(-400), reqId: m.reqId, replayed } satisfies FromWorker);
};
