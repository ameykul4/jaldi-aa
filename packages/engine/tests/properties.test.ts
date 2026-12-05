import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { bidParts, initialState, tick, type Context, type Decision, type SignalFrame, type TriggerType } from "../src/index";
import { cfg, ctx, frame, jpnFrame, profile } from "./helpers";

const TYPES: TriggerType[] = ["penalty_awarded", "free_kick_danger", "corner_awarded", "red_card", "fast_transition", "sustained_pressure"];

const frameArb = (id: string): fc.Arbitrary<SignalFrame> =>
  fc.record({
    imm: fc.double({ min: 0, max: 1, noNaN: true }), lev: fc.double({ min: 0, max: 0.05, noNaN: true }),
    trig: fc.option(fc.constantFrom(...TYPES), { nil: undefined }), w: fc.integer({ min: 0, max: 5000 }),
  }).map(({ imm, lev, trig, w }) => jpnFrame(id, { imminence: imm, leverage: [lev, lev],
    triggers: trig ? [{ type: trig, team: "home" as const, w }] : [] }));

const modeArb: fc.Arbitrary<Context> = fc.oneof(
  fc.constant(ctx({ kind: "busy" })), fc.constant(ctx({ kind: "meeting" })), fc.constant(ctx({ kind: "asleep" })),
  fc.constant(ctx({ kind: "watching", matchId: "A" })), fc.constant(ctx({ kind: "busy" }, { dnd: true })),
);

function simulate(ticks: SignalFrame[][], c: Context, p = profile()) {
  let st = initialState();
  const emitted: Decision[] = [];
  ticks.forEach((frames, i) => {
    const out = tick({ t: i * 3, frames, profile: p, context: c }, st, cfg);
    st = out.state;
    emitted.push(...out.emitted);
  });
  return emitted;
}

describe("properties", () => {
  const seq = fc.array(fc.tuple(frameArb("A"), frameArb("B")).map(([a, b]) => [a, b]), { minLength: 5, maxLength: 150 });

  it("never two simultaneous alerts: emitted alerts are at least the cool-down apart", () => {
    fc.assert(fc.property(seq, modeArb, (ticks, c) => {
      const e = simulate(ticks, c);
      for (let i = 1; i < e.length; i++) expect(e[i]!.t - e[i - 1]!.t).toBeGreaterThanOrEqual(cfg.cooldownS);
    }), { numRuns: 150 });
  });

  it("budget is never exceeded (per match and per hour)", () => {
    fc.assert(fc.property(seq, modeArb, (ticks, c) => {
      const p = profile({ budget: { perMatch: 2, perHour: 3 } });
      const e = simulate(ticks, c, p);
      expect(e.filter((d) => d.matchId === "A").length).toBeLessThanOrEqual(2);
      expect(e.filter((d) => d.matchId === "B").length).toBeLessThanOrEqual(2);
      expect(e.filter((d) => d.t < 3600).length).toBeLessThanOrEqual(3);
    }), { numRuns: 150 });
  });

  it("never repeats a moment, and never alerts under DND", () => {
    fc.assert(fc.property(seq, modeArb, (ticks, c) => {
      const e = simulate(ticks, c);
      expect(new Set(e.map((d) => d.momentId)).size).toBe(e.length);
      if (c.dnd) expect(e).toHaveLength(0);
    }), { numRuns: 150 });
  });

  it("monotonicity: a higher stake weight never lowers the bid", () => {
    fc.assert(fc.property(frameArb("A"), fc.double({ min: 0, max: 3, noNaN: true }), fc.double({ min: 0, max: 3, noNaN: true }),
      fc.constantFrom(...TYPES), (f, w1, w2, type) => {
        const [lo, hi] = w1 <= w2 ? [w1, w2] : [w2, w1];
        const mk = (w: number) => profile({ entities: [{ type: "team", id: "JPN", weight: w, polarity: 1 }] });
        const a = bidParts(f, type, mk(lo), ctx(), cfg).bid;
        const b = bidParts(f, type, mk(hi), ctx(), cfg).bid;
        expect(b).toBeGreaterThanOrEqual(a - 1e-12);
      }), { numRuns: 300 });
  });

  it("is deterministic and does not mutate its inputs", () => {
    fc.assert(fc.property(seq, (ticks) => {
      expect(simulate(ticks, ctx())).toEqual(simulate(ticks, ctx()));
      const f = ticks[0]![0]!;
      const copy = structuredClone(f);
      tick({ t: 0, frames: [f], profile: profile(), context: ctx() }, initialState(), cfg);
      expect(f).toEqual(copy);
    }), { numRuns: 60 });
  });

  it("more stream delay never lowers catchability", () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 60 }), fc.integer({ min: 0, max: 60 }), (a, b) => {
      const f = frame("A", { triggers: [] });
      const mk = (d: number) => profile({ streamDelayS: { ott: d, cable: d, stadium: d } });
      const lo = bidParts(f, "red_card", mk(Math.min(a, b)), ctx(), cfg).parts.catchability;
      const hi = bidParts(f, "red_card", mk(Math.max(a, b)), ctx(), cfg).parts.catchability;
      expect(hi).toBeGreaterThanOrEqual(lo);
    }));
  });
});
