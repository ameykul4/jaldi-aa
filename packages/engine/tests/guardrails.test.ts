import { describe, expect, it } from "vitest";
import { firstViolation, initialState, type Decision, type EngineState } from "../src/index";
import { cfg, ctx, profile } from "./helpers";

const d = (over: Partial<Decision> = {}): Decision => ({
  t: 1000, momentId: "m:1", matchId: "m", triggerType: "penalty_awarded", bid: 1, price: 0.1,
  parts: { leverage: 1, stake: 1, imminence: 1, catchability: 1, cost: 0.1 }, tier: 3, action: "switch",
  haptic: false, copyKey: "k", copySlots: {}, spoilerSafe: true, ...over,
});
const st = (alerts: EngineState["alerts"]): EngineState => ({ ...initialState(), alerts });
const v = (dec: Decision, s: EngineState, c = ctx(), p = profile(), watched = 0, wake = false) =>
  firstViolation(dec, s, p, c, cfg, watched, wake);

describe("guardrail branches", () => {
  it("passes a clean candidate", () => expect(v(d(), st([]))).toBeUndefined());
  it("dnd", () => expect(v(d(), st([]), ctx({ kind: "busy" }, { dnd: true }))).toBe("dnd"));
  it("threshold on tier 0", () => expect(v(d({ tier: 0 }), st([]))).toBe("threshold"));
  it("asleep: not wake-listed", () => expect(v(d(), st([]), ctx({ kind: "asleep" }), profile(), 0, false)).toBe("threshold"));
  it("asleep: wake-listed but below top tier", () => expect(v(d({ tier: 2 }), st([]), ctx({ kind: "asleep" }), profile(), 0, true)).toBe("threshold"));
  it("asleep: wake-listed top tier passes", () => expect(v(d(), st([]), ctx({ kind: "asleep" }), profile(), 0, true)).toBeUndefined());
  it("meeting below top tier", () => expect(v(d({ tier: 2 }), st([]), ctx({ kind: "meeting" }))).toBe("threshold"));
  it("meeting top tier passes", () => expect(v(d(), st([]), ctx({ kind: "meeting" }))).toBeUndefined());
  it("repeat", () => expect(v(d(), st([{ t: 1, matchId: "x", momentId: "m:1", bid: 1 }]))).toBe("repeat"));
  it("repeat: another alert in the same match inside the moment window", () =>
    expect(v(d({ t: 1000 + cfg.momentWindowS - 1 }), st([{ t: 1000, matchId: "m", momentId: "other", bid: 1 }]))).toBe("repeat"));
  it("same match after the moment window is not a repeat (cooldown/budget decide)", () =>
    expect(v(d({ t: 1000 + cfg.momentWindowS + 1 }), st([{ t: 1000, matchId: "m", momentId: "other", bid: 1 }]))).toBeUndefined());
  it("stay: same match", () => expect(v(d(), st([]), ctx({ kind: "watching", matchId: "m" }))).toBe("stay"));
  it("stay: other match with lower bid", () => expect(v(d({ bid: 0.5 }), st([]), ctx({ kind: "watching", matchId: "w" }), profile(), 0.9)).toBe("stay"));
  it("watching: other match with higher bid passes", () => expect(v(d({ bid: 1 }), st([]), ctx({ kind: "watching", matchId: "w" }), profile(), 0.2)).toBeUndefined());
  it("hysteresis: recent alert in another match, not much stronger", () =>
    expect(v(d({ t: 1100, bid: 1 }), st([{ t: 1000, matchId: "other", momentId: "o", bid: 0.9 }]))).toBe("hysteresis"));
  it("hysteresis does not apply when much stronger -> then cooldown", () =>
    expect(v(d({ t: 1050, bid: 2 }), st([{ t: 1000, matchId: "other", momentId: "o", bid: 0.9 }]))).toBe("cooldown"));
  it("hysteresis does not apply after the window", () =>
    expect(v(d({ t: 1000 + cfg.hysteresisS + 1, bid: 1 }), st([{ t: 1000, matchId: "other", momentId: "o", bid: 5 }]))).toBeUndefined());
  it("cooldown: other match, much stronger bid, inside cooldown", () =>
    expect(v(d({ t: 1000 + cfg.cooldownS - 1, bid: 9 }), st([{ t: 1000, matchId: "other", momentId: "o", bid: 1 }]))).toBe("cooldown"));
  it("budget per match", () => {
    const alerts = [1, 2, 3].map((i) => ({ t: 100 * i - 1000, matchId: "m", momentId: `o${i}`, bid: 1 }));
    expect(v(d({ t: 5000 }), st(alerts), ctx(), profile({ budget: { perMatch: 3, perHour: 99 } }))).toBe("budget");
  });
  it("budget per hour", () => {
    const alerts = [1, 2].map((i) => ({ t: 4000 + i, matchId: `x${i}`, momentId: `o${i}`, bid: 1 }));
    expect(v(d({ t: 5000 }), st(alerts), ctx(), profile({ budget: { perMatch: 99, perHour: 2 } }))).toBe("budget");
  });
  it("old alerts do not count towards the hourly budget", () => {
    const alerts = [{ t: 0, matchId: "x", momentId: "o", bid: 1 }];
    expect(v(d({ t: 5000 }), st(alerts), ctx(), profile({ budget: { perMatch: 99, perHour: 1 } }))).toBeUndefined();
  });
});
