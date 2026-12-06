import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, initialState, updateMultiplier } from "../src/index";
import { cfg, ctx, frame, jpnFrame, profile, run, trig } from "./helpers";

const hot = (id: string, over = {}) => jpnFrame(id, { imminence: 0.95, triggers: [trig("penalty_awarded", 100)], ...over });
const quiet = (id: string) => jpnFrame(id, { imminence: 0.2 });

describe("golden scenarios S1-S11", () => {
  it("S1 watching + texting (CR-2): a pre-moment in the watched game is a T1 look-up nudge, never a switch", () => {
    const r = run(3, 100, [hot("A")], [quiet("A")], profile(), ctx({ kind: "watching", matchId: "A" }));
    expect(r.emitted).toHaveLength(1);
    expect(r.emitted[0]!.tier).toBe(1);
    expect(r.emitted[0]!.action).toBe("nudge");
    expect(r.emitted[0]!.lookUp).toBe(true);
    expect(r.emitted[0]!.copyKey).toBe("t1.nudge.penalty_awarded.watching");
  });

  it("S1b a post-event moment in the watched game is still never an alert (stay): the fan sees it on screen", () => {
    const goal = jpnFrame("A", { imminence: 0.95, triggers: [trig("goal_now", 100)] });
    const r = run(3, 100, [goal], [quiet("A")], profile(), ctx({ kind: "watching", matchId: "A" }));
    expect(r.emitted).toHaveLength(0);
    expect(r.log.some((d) => d.suppressedBy === "stay")).toBe(true);
  });

  it("S1c no look-up nudge about a watched game the fan has no stake in", () => {
    const other = frame("A", { imminence: 0.95, triggers: [trig("penalty_awarded", 100)] });
    const r = run(3, 100, [other], [frame("A")], profile(), ctx({ kind: "watching", matchId: "A" }));
    expect(r.emitted).toHaveLength(0);
  });

  it("S1d look-up nudges respect a disabled T1", () => {
    const p = profile({ prefs: { tiersEnabled: { t1: false, t2: true, t3: true }, voice: true, wakeList: [] } });
    const r = run(3, 100, [hot("A")], [quiet("A")], p, ctx({ kind: "watching", matchId: "A" }));
    expect(r.emitted).toHaveLength(0);
  });

  it("S2 busy: a followed team's penalty reaches the fan as the top tier", () => {
    const r = run(3, 100, [hot("A")], [quiet("A")], profile(), ctx({ kind: "busy" }));
    expect(r.emitted).toHaveLength(1);
    expect(r.emitted[0]!.tier).toBe(3);
    expect(r.emitted[0]!.action).toBe("switch");
    expect(r.emitted[0]!.parts.catchability).toBeGreaterThan(0.99);
  });

  it("S3 watching one game, a bigger moment elsewhere: switch alert while a smaller one stays quiet", () => {
    const watching = ctx({ kind: "watching", matchId: "W" });
    const p = profile({ entities: [{ type: "team", id: "JPN", weight: 1, polarity: 1 }] });
    const r = run(3, 100, [frame("W", { imminence: 0.3 }), hot("B")], [frame("W"), quiet("B")], p, watching);
    expect(r.emitted).toHaveLength(1);
    expect(r.emitted[0]!.matchId).toBe("B");
    expect(r.emitted[0]!.tier).toBeGreaterThanOrEqual(2);
  });

  it("S3b watching: a weak moment elsewhere is held back by the stay rule", () => {
    const weak = jpnFrame("B", { imminence: 0.5, leverage: [0.001, 0.001], triggers: [trig("fast_transition", 100)] });
    const watchedHot = jpnFrame("W", { imminence: 0.95, leverage: [0.02, 0.02] });
    const r = run(3, 100, [watchedHot, weak], [watchedHot, weak], profile({ entities: [
      { type: "team", id: "JPN", weight: 1, polarity: 1 }] }), ctx({ kind: "watching", matchId: "W" }));
    expect(r.emitted).toHaveLength(0);
  });

  it("S4 multi-game same sport: low-stake game watched, followed game heats up -> switch", () => {
    const r = run(3, 100, [frame("W"), hot("B")], [frame("W"), quiet("B")], profile(), ctx({ kind: "watching", matchId: "W" }));
    expect(r.emitted[0]!.action).toBe("switch");
    expect(r.emitted[0]!.copyKey).toContain("penalty_awarded.followed");
  });

  it("S5 cross-sport: a cricket moment on a followed player is delivered as open-only", () => {
    const cricket = frame("IPL", { sport: "cricket", openOnly: true, players: ["gill"], imminence: 0.9,
      leverage: [0.02, 0], triggers: [trig("within_one_hit", 100, "both")] });
    const p = profile({ entities: [{ type: "player", id: "gill", weight: 1, polarity: 1 }] });
    const r = run(3, 100, [cricket], [{ ...cricket, triggers: [], imminence: 0.1 }], p, ctx({ kind: "busy" }));
    expect(r.emitted).toHaveLength(1);
    expect(r.emitted[0]!.action).toBe("open");
    expect(r.emitted[0]!.copyKey).toContain("player");
  });

  it("S6 table leverage: another game moves my team's qualification", () => {
    const p = profile({ entities: [], linkedStakes: [{ teamId: "JPN", weight: 1 }] });
    const crcGer = frame("CG", { imminence: 0.9, leverage: [0, 0], tableLeverage: { JPN: 0.2 },
      triggers: [trig("corner_awarded", 100)] });
    const r = run(3, 100, [crcGer], [{ ...crcGer, triggers: [], imminence: 0.1 }], p, ctx({ kind: "busy" }));
    expect(r.emitted).toHaveLength(1);
    expect(r.emitted[0]!.copyKey).toContain("table");
    expect(r.emitted[0]!.parts.stake).toBeCloseTo(0.8, 5);
  });

  it("S7 asleep: only the wake list at the top tier gets through", () => {
    const p = profile({ entities: [{ type: "team", id: "JPN", weight: 1.5, polarity: 1 },
      { type: "team", id: "X", weight: 1.5, polarity: 1 }], prefs: { tiersEnabled: { t1: true, t2: true, t3: true }, voice: true, wakeList: ["JPN"] } });
    const wake = jpnFrame("A", { imminence: 0.95, triggers: [trig("penalty_awarded", 100)] });
    const notWake = frame("B", { home: { id: "X", name: "X" }, imminence: 0.95, triggers: [trig("penalty_awarded", 100)] });
    const r = run(3, 100, [notWake, wake], [quiet("A"), frame("B")], p, ctx({ kind: "asleep" }));
    expect(r.emitted).toHaveLength(1);
    expect(r.emitted[0]!.matchId).toBe("A");
    expect(r.log.find((d) => d.matchId === "B")?.suppressedBy).toBe("threshold");
  });

  it("S8 meeting: only the top tier, haptic only; DND blocks everything", () => {
    const strong = profile({ entities: [{ type: "team", id: "JPN", weight: 1.5, polarity: 1 }] });
    const meeting = run(3, 100, [hot("A")], [quiet("A")], strong, ctx({ kind: "meeting" }));
    expect(meeting.emitted).toHaveLength(1);
    expect(meeting.emitted[0]!.tier).toBe(3);
    expect(meeting.emitted[0]!.haptic).toBe(true);
    const weakMoment = jpnFrame("A", { imminence: 0.6, triggers: [trig("corner_awarded", 100)] });
    const m2 = run(3, 100, [weakMoment], [quiet("A")], profile(), ctx({ kind: "meeting" }));
    expect(m2.emitted).toHaveLength(0);
    const dnd = run(3, 100, [hot("A")], [quiet("A")], strong, ctx({ kind: "busy" }, { dnd: true }));
    expect(dnd.emitted).toHaveLength(0);
    expect(dnd.log[0]!.suppressedBy).toBe("dnd");
  });

  it("S9 collision: two moments in the collision window -> one alert, the stronger one", () => {
    const weak = frame("B", { home: { id: "JPN", name: "Japan" }, imminence: 0.6, leverage: [0.004, 0.004], triggers: [trig("corner_awarded", 100)] });
    const strong = hot("A");
    const r = run(3, 100, [weak, strong], [quiet("A"), frame("B")], profile(), ctx({ kind: "busy" }));
    expect(r.emitted).toHaveLength(1);
    expect(r.emitted[0]!.matchId).toBe("A");
    expect(r.log.some((d) => d.suppressedBy === "collision" && d.matchId === "B")).toBe(true);
  });

  it("S10 ignored alert: the same moment never repeats, and feedback moves the price", () => {
    const first = run(3, 100, [hot("A")], [quiet("A")], profile(), ctx({ kind: "busy" }));
    expect(first.emitted).toHaveLength(1);
    const again = run(2, 400, [hot("A", { imminence: 0.5 })], [quiet("A")], profile(), ctx({ kind: "busy" }), first.state);
    expect(again.emitted).toHaveLength(0);
    expect(again.log.some((d) => d.suppressedBy === "repeat")).toBe(true);
    const up = updateMultiplier(1, "not_worth_it", cfg);
    expect(up).toBeGreaterThan(1);
    const marginal = jpnFrame("A", { imminence: 0.5, leverage: [0.006, 0.006], triggers: [trig("corner_awarded", 100)] });
    const base = run(3, 100, [marginal], [quiet("A")], profile(), ctx({ kind: "busy" }));
    const pricier = run(3, 100, [marginal], [quiet("A")], profile({ priceMultiplier: 2 }), ctx({ kind: "busy" }));
    expect(pricier.emitted.length).toBeLessThanOrEqual(base.emitted.length);
  });

  it("S11 nothing happening: silence for ten minutes", () => {
    const quietFrames = [quiet("A"), frame("B")];
    const r = run(600, 0, quietFrames, quietFrames, profile(), ctx({ kind: "busy" }));
    expect(r.emitted).toHaveLength(0);
  });

  it("spoiler rule: an unpredictable red card uses the 'now' copy, never the outcome", () => {
    const red = jpnFrame("A", { imminence: 0.95, triggers: [trig("red_card", 100, "away")] });
    const r = run(3, 100, [red], [quiet("A")], profile(), ctx({ kind: "busy" }));
    expect(r.emitted[0]!.copyKey.endsWith(".now")).toBe(true);
    expect(r.emitted[0]!.spoilerSafe).toBe(true);
  });

  it("a hot frame without a trigger cannot re-fire the same moment later in that match", () => {
    const first = run(3, 100, [hot("A")], [quiet("A")], profile(), ctx({ kind: "busy" }));
    const peakLater = run(2, 150, [jpnFrame("A", { imminence: 0.95 })], [quiet("A")], profile(), ctx({ kind: "busy" }), first.state);
    expect(peakLater.emitted).toHaveLength(0);
  });

  it("peak moments are stable within a window and de-duplicated", () => {
    const peak = jpnFrame("A", { imminence: 0.95 });
    const r = run(30, 100, [peak], [peak], profile(), ctx({ kind: "busy" }));
    expect(r.emitted).toHaveLength(1);
  });

  it("collision window delays emission by 1.5 s and keeps the best", () => {
    const r = run(0, 100, [hot("A")], [], profile(), ctx({ kind: "busy" }));
    expect(r.emitted).toHaveLength(0);
    expect(r.state.pending?.matchId).toBe("A");
    const later = run(2, 101, [], [quiet("A")], profile(), ctx({ kind: "busy" }), r.state);
    expect(later.emitted).toHaveLength(1);
  });

  it("disabled tiers are skipped downward", () => {
    const p = profile({ prefs: { tiersEnabled: { t1: true, t2: true, t3: false }, voice: false, wakeList: [] } });
    const r = run(3, 100, [hot("A")], [quiet("A")], p, ctx({ kind: "busy" }));
    expect(r.emitted[0]!.tier).toBe(2);
  });

  it("learning update is bounded", () => {
    let m = 1;
    for (let i = 0; i < 50; i++) m = updateMultiplier(m, "not_worth_it", cfg);
    expect(m).toBe(cfg.learning.max);
    for (let i = 0; i < 100; i++) m = updateMultiplier(m, "should_have_called", cfg);
    expect(m).toBe(cfg.learning.min);
    expect(updateMultiplier(1, "worth_it", cfg)).toBe(1);
  });

  it("starts with an empty state", () => {
    expect(initialState().alerts).toEqual([]);
  });
});

describe("budget pressure", () => {
  it("the price of a match's next alert rises as that match's budget is spent", async () => {
    const { price } = await import("../src/index");
    const p = profile({ budget: { perMatch: 3, perHour: 99 } });
    const c = ctx({ kind: "busy" });
    const none = price(initialState(), 1000, p, c, cfg, 0, "A");
    const two = price({ ...initialState(), alerts: [0, 1].map((i) => ({ t: 100 + i, matchId: "A", momentId: `m${i}`, bid: 1 })) }, 1000, p, c, cfg, 0, "A");
    const otherMatch = price({ ...initialState(), alerts: [0, 1].map((i) => ({ t: 100 + i, matchId: "A", momentId: `m${i}`, bid: 1 })) }, 1000, p, c, cfg, 0, "B");
    expect(two).toBeGreaterThan(none);
    expect(otherMatch).toBeLessThan(two);
  });

  it("S12 (CR-2 S4) opted-in set piece in another game: T2 switch at the award, declared value shown, never T3", () => {
    const sp = (lev: number) => jpnFrame("B", { imminence: 0.3, triggers: [{ type: "corner_awarded", team: "home", w: 100, pGoal: 0.03, lev }] });
    const on = profile({ prefs: { tiersEnabled: { t1: true, t2: true, t3: true }, voice: true, wakeList: [], callFor: { setPieces: true } } });
    const busy = ctx({ kind: "busy" });
    const D = DEFAULT_CONFIG; // the shipped config: on it the model alone values a corner far below a switch
    const go = (f: ReturnType<typeof sp>, p: typeof on, c: typeof busy) => run(3, 100, [f], [quiet("B")], p, c, initialState(), D);
    const r = go(sp(D.optInS), on, busy);
    expect(r.emitted).toHaveLength(1);
    expect(r.emitted[0]!.tier).toBe(2);
    expect(r.emitted[0]!.action).toBe("switch");
    expect(r.emitted[0]!.declared).toBe(true);
    expect(r.emitted[0]!.modelBid!).toBeLessThan(r.emitted[0]!.bid);
    // below the opt-in cutoff, or without the opt-in, the model's own (small) value decides: silence
    expect(go(sp(D.optInS * 0.99), on, busy).emitted).toHaveLength(0);
    expect(go(sp(D.optInS), profile(), busy).emitted).toHaveLength(0);
    // guardrails still apply: meeting mode lets only T3 through, DND blocks all
    expect(go(sp(D.optInS), on, ctx({ kind: "meeting" })).emitted).toHaveLength(0);
    expect(go(sp(D.optInS), on, ctx({ kind: "busy" }, { dnd: true })).emitted).toHaveLength(0);
  });

  it("S13 (CR-2) the stay rule still holds for opted-in set pieces when the watched game is hotter", () => {
    const sp = jpnFrame("B", { imminence: 0.3, triggers: [{ type: "corner_awarded", team: "home", w: 100, pGoal: 0.03, lev: 0.02 }] });
    const on = profile({ prefs: { tiersEnabled: { t1: true, t2: true, t3: true }, voice: true, wakeList: [], callFor: { setPieces: true } } });
    const hotWatched = jpnFrame("W", { imminence: 1, leverage: [0.2, 0.2] });
    const r = run(3, 100, [hotWatched, sp], [hotWatched, quiet("B")], on, ctx({ kind: "watching", matchId: "W" }));
    expect(r.emitted.filter((d) => d.matchId === "B")).toHaveLength(0);
    expect(r.log.some((d) => d.matchId === "B" && d.suppressedBy === "stay")).toBe(true);
  });
});
