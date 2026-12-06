import type { EngineConfig } from "./config";
import type { Context, EngineState, FanProfile, MomentTrigger, Parts, SignalFrame, TriggerType } from "./types";

const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

export interface Leverage {
  swing: number;
  stake: number;
  /** the table part of the stake alone (used by the T3 table-swing rule) */
  table: number;
}

/** PersonalLeverage = sum over affected entities of stake_weight x leverage (rivals count by magnitude). */
export function personalLeverage(frame: SignalFrame, profile: FanProfile, cfg: EngineConfig, trig?: MomentTrigger): Leverage {
  // a set piece / post-event trigger carries its own stakes (P(goal) x |dV|); otherwise use the match's 60 s leverage
  const swing = clamp((trig?.lev !== undefined ? trig.lev : frame.leverage[0] + frame.leverage[1]) / cfg.matchLevRef, 0, 1.5);
  const tableScale = trig?.pGoal !== undefined ? Math.min(1, trig.pGoal / cfg.spRefP) : 1;
  let table = 0;
  let stake = 0;
  for (const e of profile.entities) {
    if (e.type === "team" && (e.id === frame.home.id || e.id === frame.away.id)) stake += e.weight * swing;
    else if (e.type === "player" && frame.players?.includes(e.id)) stake += e.weight * swing * cfg.playerBoost;
    else if (e.type === "competition" && e.id === frame.competitionId) stake += e.weight * swing * cfg.competitionFactor;
  }
  for (const s of profile.linkedStakes) {
    const swing = trig?.tableSwing?.[s.teamId];
    if (swing !== undefined) { table += s.weight * clamp(swing / cfg.tableSwingRef, 0, 1.5); continue; } // post-event: the actual swing
    const tl = frame.tableLeverage?.[s.teamId];
    if (tl !== undefined) table += s.weight * clamp(tl / cfg.tableLevRef, 0, 1.5) * tableScale;
  }
  stake += table;
  return { swing, stake, table };
}

export function effectiveImminence(frame: SignalFrame, type: TriggerType | "peak", cfg: EngineConfig): number {
  const base = Math.max(frame.imminence, cfg.triggerImminence[type]);
  return clamp(base * (0.5 + 0.5 * clamp(frame.confidence, 0, 1)), 0, 1);
}

/** Can the fan still reach the moment? Lead time + stream delay vs the time needed to switch. */
export function catchability(type: TriggerType | "peak", ctx: Context, profile: FanProfile, cfg: EngineConfig): number {
  const delay = profile.streamDelayS[ctx.source];
  const lead = cfg.leadS[type];
  const x = (lead + delay - cfg.switchTimeS) / cfg.catchScaleS;
  return 1 / (1 + Math.exp(-x));
}

export function bidParts(
  frame: SignalFrame, type: TriggerType | "peak", profile: FanProfile, ctx: Context, cfg: EngineConfig, trig?: MomentTrigger,
): { bid: number; parts: Omit<Parts, "cost">; table: number } {
  const lev = personalLeverage(frame, profile, cfg, trig);
  const imminence = effectiveImminence(frame, type, cfg);
  const catchab = catchability(type, ctx, profile, cfg);
  return { bid: lev.stake * imminence * catchab, parts: { leverage: lev.swing, stake: lev.stake, imminence, catchability: catchab }, table: lev.table };
}

/** Ambient bid of the game the fan is watching: used by the "stay" rule. */
export function watchedBid(frames: SignalFrame[], ctx: Context, profile: FanProfile, cfg: EngineConfig): number {
  if (ctx.mode.kind !== "watching") return 0;
  const matchId = ctx.mode.matchId;
  const f = frames.find((x) => x.matchId === matchId);
  if (!f) return 0;
  const lev = personalLeverage(f, profile, cfg);
  return lev.stake * effectiveImminence(f, "peak", cfg);
}

/** Fraction of the tighter budget (hourly or this match's) already spent, in [0, 1]. */
export function budgetUsed(state: EngineState, t: number, profile: FanProfile, cfg: EngineConfig, matchId: string): number {
  const hour = state.alerts.filter((a) => t - a.t < cfg.hourWindowS).length;
  const match = state.alerts.filter((a) => a.matchId === matchId).length;
  return clamp(Math.max(hour / Math.max(1, profile.budget.perHour), match / Math.max(1, profile.budget.perMatch)), 0, 1);
}

/** CR-3: the fan's alert appetite (default 'big' = scale 1). */
export const appetitePreset = (profile: FanProfile, cfg: EngineConfig) => cfg.appetite[profile.prefs.appetite ?? "big"];
export const appetiteScale = (profile: FanProfile, cfg: EngineConfig, type?: string): number =>
  type === "peak" ? 1 : appetitePreset(profile, cfg).scale;

export function price(
  state: EngineState, t: number, profile: FanProfile, ctx: Context, cfg: EngineConfig, watched: number, matchId: string, type?: string,
): number {
  const base = cfg.basePrice[ctx.mode.kind];
  const stay = ctx.mode.kind === "watching" ? cfg.stayFactor * watched : 0;
  const last = state.alerts[state.alerts.length - 1];
  const recency = last ? cfg.recencyPenalty * Math.exp(-(t - last.t) / cfg.recencyTauS) : 0;
  const pressure = cfg.budgetPressure * budgetUsed(state, t, profile, cfg, matchId);
  return (base + stay + recency + pressure) * profile.priceMultiplier * appetiteScale(profile, cfg, type);
}
