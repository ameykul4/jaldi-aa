import { describe, expect, it } from "vitest";
import { initialState, t3Allowed, type Decision, type MomentTrigger, type TriggerType } from "../src/index";
import { cfg, ctx, jpnFrame, profile, run } from "./helpers";


const quiet = (id: string) => jpnFrame(id, { imminence: 0.1, leverage: [0.001, 0.001] });
const trigX = (type: TriggerType, w: number, extra: Partial<MomentTrigger> = {}, team: "home" | "away" = "home"): MomentTrigger => ({ type, team, w, ...extra });
const busy = ctx({ kind: "busy" });
const fan = (delay: number) => profile({ streamDelayS: { ott: delay, cable: 7, stadium: 1 } });
const night = (frames: ReturnType<typeof jpnFrame>[], p = fan(20), c = busy, config = cfg) => run(3, 100, frames, [quiet("A")], p, c, initialState(), config);

describe("A3 head-start path: post-event 'now' alerts", () => {
  const goal = jpnFrame("A", { imminence: 0.3, triggers: [trigX("goal_now", 100, { pGoal: 1, lev: 0.05, hs: true })] });
  it("a goal in a followed game gives a spoiler-safe 'now' alert when it can land before the screen", () => {
    const r = night([goal]);
    expect(r.emitted).toHaveLength(1);
    expect(r.emitted[0]!.copyKey.endsWith(".now")).toBe(true);
    expect(r.emitted[0]!.spoilerSafe).toBe(true);
    // the alert must precede the moment on the fan's screen: t + switch <= event + delay
    expect(r.emitted[0]!.t + cfg.switchTimeS).toBeLessThanOrEqual(100 + 20);
  });
  it("is suppressed as 'late' when the fan's delay is too short to land first (stadium)", () => {
    const r = run(3, 100, [goal], [quiet("A")], profile({ streamDelayS: { ott: 20, cable: 7, stadium: 1 } }), ctx({ kind: "busy" }, { source: "stadium" }));
    expect(r.emitted).toHaveLength(0);
    expect(r.log.some((d) => d.suppressedBy === "late")).toBe(true);
  });
  it("a penalty kick gets a 'now' alert on top of the pre-kick 'penalty awarded' alert", () => {
    const awarded = jpnFrame("A", { imminence: 0.3, triggers: [trigX("penalty_awarded", 100, { pGoal: 0.78, lev: 0.05, hs: false })] });
    const kick = jpnFrame("A", { imminence: 0.3, triggers: [trigX("penalty_kick_now", 400, { pGoal: 0.78, lev: 0.05, hs: true })] });
    const a = night([awarded]);
    expect(a.emitted).toHaveLength(1);
    const b = run(3, 400, [kick], [quiet("A")], fan(20), busy, a.state);
    expect(b.emitted).toHaveLength(1);
    expect(b.emitted[0]!.copyKey.endsWith(".now")).toBe(true);
  });
});

describe("A2c set-piece stakes: low-stakes stay quiet, high-stakes alert", () => {
  const low = jpnFrame("A", { imminence: 0.3, leverage: [0.001, 0.001], triggers: [trigX("corner_awarded", 100, { pGoal: 0.029, lev: 0.0004, hs: false })] });
  const high = jpnFrame("A", { imminence: 0.3, leverage: [0.001, 0.001], triggers: [trigX("free_kick_danger", 100, { pGoal: 0.05, lev: 0.03, hs: true })] });
  it("a routine corner stays silent", () => expect(night([low]).emitted).toHaveLength(0));
  it("a high-stakes free kick alerts (and is flagged high-stakes); a same-size non-high-stakes one is capped at T2", () => {
    const r = night([high]);
    expect(r.emitted).toHaveLength(1);
    expect(r.emitted[0]!.highStakes).toBe(true);
    const notHs = jpnFrame("A", { imminence: 0.3, leverage: [0.001, 0.001], triggers: [trigX("free_kick_danger", 100, { pGoal: 0.05, lev: 0.03, hs: false })] });
    const r2 = night([notHs]);
    expect(r2.emitted).toHaveLength(1);
    expect(r2.emitted[0]!.tier).toBeLessThanOrEqual(2);
  });
  it("set-piece leverage comes from the trigger, not the match's 60 s leverage", () => {
    const flat = jpnFrame("A", { imminence: 0.3, leverage: [0, 0], triggers: [trigX("free_kick_danger", 100, { pGoal: 0.05, lev: 0.03, hs: true })] });
    expect(night([flat]).emitted).toHaveLength(1);
  });
});

describe("A4 T3 rarity and non-alerting fast_transition", () => {
  it("leverage alone (a 'peak' with no trigger) never reaches T3, however large the bid", () => {
    const peak = jpnFrame("A", { imminence: 0.99, leverage: [0.2, 0.2] });
    const r = night([peak]);
    expect(r.emitted.every((d) => d.tier < 3)).toBe(true);
    expect(t3Allowed({ type: "peak" }, 9, initialState(), cfg)).toBe(false);
  });
  it("an eligible trigger (penalty awarded) can be T3, but only once per night", () => {
    const pen = (w: number) => jpnFrame("A", { imminence: 0.95, leverage: [0.2, 0.2], triggers: [trigX("penalty_awarded", w, { pGoal: 0.78, lev: 0.2, hs: true })] });
    const first = run(3, 100, [pen(100)], [quiet("A")], fan(60), busy);
    expect(first.emitted[0]!.tier).toBe(3);
    const second = run(3, 1000, [pen(1000)], [quiet("A")], fan(60), busy, first.state);
    expect(second.emitted.length === 0 || second.emitted[0]!.tier < 3).toBe(true);
    expect(t3Allowed({ type: "penalty_awarded" }, 0, first.state, cfg)).toBe(false);
  });
  it("a sustained-pressure trigger is never T3 on its own", () => {
    expect(t3Allowed({ type: "sustained_pressure", trig: trigX("sustained_pressure", 1) }, 0, initialState(), cfg)).toBe(false);
  });
  it("a table swing makes a non-listed trigger T3-eligible", () => {
    expect(t3Allowed({ type: "sustained_pressure" }, cfg.t3.tableStake, initialState(), cfg)).toBe(true);
  });
  it("fast_transition never alerts, and is not even logged as a candidate", () => {
    const f = jpnFrame("A", { imminence: 0.99, leverage: [0.2, 0.2], triggers: [trigX("fast_transition", 100)] });
    const r = night([f]);
    expect(r.emitted.filter((d: Decision) => d.triggerType === "fast_transition")).toHaveLength(0);
    expect(r.log.filter((d: Decision) => d.triggerType === "fast_transition")).toHaveLength(0);
  });
});

describe("table-swing alerts (post-event goal elsewhere)", () => {
  const other = (swing: number) => jpnFrame("B", { imminence: 0.2, leverage: [0.001, 0.001], triggers: [trigX("goal_now", 100, { pGoal: 1, lev: 0.05, hs: true, tableSwing: { JPN: swing } })] });
  const fanLinked = () => profile({ entities: [{ type: "team", id: "JPN", weight: 1, polarity: 1 }], linkedStakes: [{ teamId: "JPN", weight: 1 }], streamDelayS: { ott: 20, cable: 7, stadium: 1 } });
  // a match the fan's team is NOT in
  const frameB = (swing: number) => ({ ...other(swing), home: { id: "X", name: "X" }, away: { id: "Y", name: "Y" } });
  it("a goal in another match that moves the fan's qualification by >= 0.1 alerts, spoiler-safe", () => {
    const r = run(3, 100, [frameB(0.3)], [], fanLinked(), busy);
    expect(r.emitted).toHaveLength(1);
    expect(r.emitted[0]!.copyKey.endsWith(".now")).toBe(true);
  });
  it("a goal elsewhere that does not move the table stays silent", () => {
    expect(run(3, 100, [frameB(0.0)], [], fanLinked(), busy).emitted).toHaveLength(0);
  });
});
