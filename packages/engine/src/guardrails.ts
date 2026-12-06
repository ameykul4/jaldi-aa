import type { EngineConfig } from "./config";
import type { Context, Decision, EngineState, FanProfile, Suppressed } from "./types";

/** Returns the reason a candidate must be suppressed, or undefined if it passes every guardrail. */
export function firstViolation(
  d: Decision, state: EngineState, profile: FanProfile, ctx: Context, cfg: EngineConfig,
  watched: number, wakeListed: boolean,
): Suppressed | undefined {
  if (ctx.dnd) return "dnd";
  // stay: never pull the fan off the game they are watching; a look-up nudge about that same game is not a pull (CR-2 S1)
  if (ctx.mode.kind === "watching" && (ctx.mode.matchId === d.matchId ? !d.lookUp : d.bid <= watched * cfg.stayFactor)) return "stay";
  if (d.tier === 0) return "threshold";
  if (ctx.mode.kind === "asleep" && !(wakeListed && d.tier >= cfg.wakeMinTier)) return "threshold";
  if (ctx.mode.kind === "meeting" && d.tier < 3) return "threshold";
  if (state.alerts.some((a) => a.momentId === d.momentId || (a.matchId === d.matchId && d.t - a.t < cfg.momentWindowS))) {
    return "repeat";
  }
  const last = state.alerts[state.alerts.length - 1];
  if (last && last.matchId !== d.matchId && d.t - last.t < cfg.hysteresisS && d.bid < last.bid * cfg.hysteresisBidRatio) {
    return "hysteresis";
  }
  if (last && d.t - last.t < cfg.cooldownS) return "cooldown";
  const perMatch = state.alerts.filter((a) => a.matchId === d.matchId).length;
  const perHour = state.alerts.filter((a) => d.t - a.t < cfg.hourWindowS).length;
  if (perMatch >= profile.budget.perMatch || perHour >= profile.budget.perHour) return "budget";
  return undefined;
}
