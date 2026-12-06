import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, initialState, tick, type Appetite, type Decision, type EngineConfig, type FanProfile, type SignalFrame } from "../src/index";
import { ctx, jpnFrame, profile } from "./helpers";

// CR-3 alert appetite, on the shipped DEFAULT_CONFIG (the presets are calibrated values, so the fixture config is not used here).
const D = DEFAULT_CONFIG;
const fan = (a?: Appetite, over: Partial<FanProfile> = {}): FanProfile => {
  const p = profile(over); // follows "JPN", the home side of jpnFrame
  return a ? { ...p, prefs: { ...p.prefs, appetite: a }, budget: { ...D.appetite[a].budget } } : p;
};
const quiet = (id: string) => jpnFrame(id, { imminence: 0.2 });
const corner = (id: string, w: number, lev: number, imminence = 0.3): SignalFrame => jpnFrame(id, { imminence, triggers: [{ type: "corner_awarded", team: "home", w, pGoal: 0.03, lev }] });

/** Plays seconds t0..t1; `at` gives the frames for a second that carries triggers, else every match is quiet. */
function play(t0: number, t1: number, at: Record<number, SignalFrame[]>, p: FanProfile, config: EngineConfig = D, ids = ["B"]): { emitted: Decision[]; log: Decision[] } {
  let st = initialState(); const emitted: Decision[] = [], log: Decision[] = [];
  for (let t = t0; t <= t1; t++) {
    const out = tick({ t, frames: at[t] ?? ids.map(quiet), profile: p, context: ctx({ kind: "busy" }) }, st, config);
    st = out.state; emitted.push(...out.emitted); log.push(...out.log);
  }
  return { emitted, log };
}

describe("CR-3 alert appetite", () => {
  it("'big' is exactly the CR-1 behaviour (no appetite set = big)", () => {
    const at = { 100: [corner("B", 100, 0.03, 0.95)], 400: [corner("B", 400, 0.01)] };
    const a = play(90, 600, at, fan()), b = play(90, 600, at, fan("big"));
    expect(b.emitted.map((d) => [d.t, d.tier])).toEqual(a.emitted.map((d) => [d.t, d.tier]));
  });

  it("a modest set piece is silent on 'big' and a call on 'balanced' and 'hooked'", () => {
    const at = { 100: [corner("B", 100, 0.02)] }; // bid ~0.28: under big's bar (~0.6), over balanced's (~0.15) and hooked's (~0.04)
    expect(play(90, 110, at, fan("big")).emitted).toHaveLength(0);
    expect(play(90, 110, at, fan("balanced")).emitted).toHaveLength(1);
    expect(play(90, 110, at, fan("hooked")).emitted).toHaveLength(1);
  });

  it("the T3 bar never moves: a call far below the T3 margin is at most T2 on 'hooked'", () => {
    const pen: SignalFrame = jpnFrame("B", { imminence: 0.95, triggers: [{ type: "penalty_awarded", team: "home", w: 100, lev: 0.004 }] });
    const r = play(90, 110, { 100: [pen] }, fan("hooked"));
    expect(r.emitted).toHaveLength(1);
    expect(r.emitted[0]!.bid - r.emitted[0]!.price).toBeLessThan(D.tierMargins.t3);
    expect(r.emitted[0]!.tier).toBeLessThanOrEqual(2);
  });

  it("trigger-less 'peak' keeps the default bar whatever the appetite", () => {
    const peak = jpnFrame("B", { imminence: 0.95, leverage: [0.004, 0.004] }); // a peak candidate, small stake
    expect(play(90, 110, { 100: [peak] }, fan("hooked")).emitted).toHaveLength(0);
  });

  it("escalation: on 'hooked' a spoiler-free 'now' moment is not blocked by a weaker call seconds earlier", () => {
    const at = { 100: [corner("B", 100, 0.01)], 130: [jpnFrame("B", { imminence: 0.95, triggers: [{ type: "goal_now", team: "home", w: 130, lev: 0.05 }] })] };
    const on = play(90, 150, at, fan("hooked"));
    expect(on.emitted.map((d) => d.triggerType)).toEqual(["corner_awarded", "goal_now"]);
    const off: EngineConfig = { ...D, appetite: { ...D.appetite, hooked: { ...D.appetite.hooked, escalation: false } } };
    const blocked = play(90, 150, at, fan("hooked"), off);
    expect(blocked.emitted.map((d) => d.triggerType)).toEqual(["corner_awarded"]);
    expect(blocked.log.some((d) => d.triggerType === "goal_now" && d.suppressedBy === "repeat")).toBe(true);
  });

  it("escalation treats a stored alert without a tier (older state) as quiet, so any real call escalates past it", () => {
    const st = { alerts: [{ t: 100, matchId: "B", momentId: "B:legacy", bid: 0.1 }], pending: null, pendingSince: 0 };
    let state: ReturnType<typeof initialState> = st; const out: Decision[] = [];
    for (let t = 130; t <= 135; t++) { const r = tick({ t, frames: t === 130 ? [corner("B", 130, 0.02)] : [quiet("B")], profile: fan("hooked"), context: ctx({ kind: "busy" }) }, state, D); state = r.state; out.push(...r.emitted); }
    expect(out).toHaveLength(1);
  });

  it("reserve: weak (T1) calls cannot spend the last budget slots kept for strong ones", () => {
    const p = fan("hooked", { prefs: { tiersEnabled: { t1: true, t2: false, t3: false }, voice: true, wakeList: [] } });
    const weakOnly = { ...p, prefs: { ...p.prefs, appetite: "hooked" as const }, budget: { perMatch: 3, perHour: 10 } };
    const at = { 100: [corner("B", 100, 0.01)], 400: [corner("B", 400, 0.01)], 700: [corner("B", 700, 0.01)] };
    const r = play(90, 720, at, weakOnly);
    expect(r.emitted).toHaveLength(1); // 3 - reserve 2
    expect(r.log.some((d) => d.suppressedBy === "budget")).toBe(true);
  });

  it("an opted-in set piece keeps its declared value on any appetite (not shrunk under the stay rule)", () => {
    const sp = corner("B", 100, D.optInS);
    for (const a of ["big", "balanced", "hooked"] as const) {
      const p = fan(a); const on = { ...p, prefs: { ...p.prefs, callFor: { setPieces: true } } };
      const r = play(90, 110, { 100: [sp] }, on);
      expect(r.emitted).toHaveLength(1);
      expect(r.emitted[0]!.declared).toBe(true);
      expect(r.emitted[0]!.tier).toBe(2);
      // declared bid = unscaled price + T2 margin: the same "worth a switch at the default bar" for every appetite
      expect(r.emitted[0]!.bid).toBeGreaterThanOrEqual(D.basePrice.busy + D.tierMargins.t2 - 1e-6);
    }
  });
});
