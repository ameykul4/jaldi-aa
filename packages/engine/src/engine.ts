import { bidParts, price, watchedBid } from "./bid";
import { DEFAULT_CONFIG, type EngineConfig } from "./config";
import { firstViolation } from "./guardrails";
import type {
  Action, Context, Decision, EngineState, FanProfile, MomentTrigger, SignalFrame, Tier, TickInput, TickOutput, TriggerType,
} from "./types";

export const initialState = (): EngineState => ({ alerts: [], pending: null, pendingSince: 0 });

const SET_PIECES: TriggerType[] = ["corner_awarded", "free_kick_danger"];

/**
 * T3 is rare by rule (STATE A4): it needs a real trigger of an eligible type, a high-stakes set piece, or a table swing;
 * never leverage alone ("peak"); and at most cfg.t3.maxPerNight per night. Anything else is capped at T2.
 */
export function t3Allowed(cand: { type: TriggerType | "peak"; trig?: MomentTrigger }, table: number, state: EngineState, cfg: EngineConfig): boolean {
  if (cand.type === "peak") return false;
  if (state.alerts.filter((a) => a.tier === 3).length >= cfg.t3.maxPerNight) return false;
  const t = cand.type as TriggerType;
  return cfg.t3.triggers.includes(t) || (SET_PIECES.includes(t) && cand.trig?.hs === true) || table >= cfg.t3.tableStake;
}

function tierFor(margin: number, profile: FanProfile, cfg: EngineConfig, allowT3 = true): Tier {
  const en = profile.prefs.tiersEnabled;
  let tier: Tier = margin >= cfg.tierMargins.t3 && allowT3 ? 3 : margin >= cfg.tierMargins.t2 ? 2 : margin >= cfg.tierMargins.t1 ? 1 : 0;
  if (margin <= 0) return 0;
  while (tier > 0 && !(tier === 3 ? en.t3 : tier === 2 ? en.t2 : en.t1)) tier = (tier - 1) as Tier;
  return tier;
}

function relation(frame: SignalFrame, profile: FanProfile): string {
  const ents = profile.entities;
  const involved = (id: string) => id === frame.home.id || id === frame.away.id;
  if (ents.some((e) => e.type === "team" && e.polarity === 1 && involved(e.id))) return "followed";
  if (ents.some((e) => e.type === "team" && e.polarity === -1 && involved(e.id))) return "rival";
  if (ents.some((e) => e.type === "player" && frame.players?.includes(e.id))) return "player";
  if (profile.linkedStakes.some((s) => frame.tableLeverage?.[s.teamId] !== undefined)) return "table";
  return "other";
}

function action(tier: Tier, frame: SignalFrame): Action {
  if (tier === 0) return "none";
  if (tier === 1) return "nudge";
  return frame.openOnly ? "open" : "switch";
}

interface Candidate { frame: SignalFrame; type: TriggerType | "peak"; momentId: string; trig?: MomentTrigger }

function candidates(t: number, frames: SignalFrame[], cfg: EngineConfig): Candidate[] {
  const out: Candidate[] = [];
  for (const f of frames) {
    for (const tr of f.triggers) {
      if (cfg.nonAlerting.includes(tr.type)) continue;
      out.push({ frame: f, type: tr.type, momentId: `${f.matchId}:${tr.type}:${tr.team}:${Math.round(tr.w)}`, trig: tr });
    }
    if (!f.triggers.some((x) => !cfg.nonAlerting.includes(x.type)) && f.imminence >= cfg.peakImminence) {
      out.push({ frame: f, type: "peak", momentId: `${f.matchId}:peak:${Math.floor(t / cfg.momentWindowS)}` });
    }
  }
  return out;
}

export function tick(input: TickInput, state: EngineState, cfg: EngineConfig = DEFAULT_CONFIG): TickOutput {
  const { t, frames, profile, context } = input;
  const watched = watchedBid(frames, context, profile, cfg);
  const wake = new Set(profile.prefs.wakeList);
  const log: Decision[] = [];
  const survivors: Decision[] = [];

  for (const c of candidates(t, frames, cfg)) {
    const { bid, parts, table } = bidParts(c.frame, c.type, profile, context, cfg, c.trig);
    const p = price(state, t, profile, context, cfg, watched, c.frame.matchId);
    const tier = tierFor(bid - p, profile, cfg, t3Allowed(c, table, state, cfg));
    const unpredictable = cfg.unpredictable.includes(c.type as TriggerType);
    const rel = relation(c.frame, profile);
    const act = action(tier, c.frame);
    const d: Decision = {
      t, momentId: c.momentId, matchId: c.frame.matchId, triggerType: c.type, bid, price: p,
      parts: { ...parts, cost: p }, tier, action: act, haptic: context.mode.kind === "meeting",
      copyKey: unpredictable ? `t${tier}.${act}.now` : `t${tier}.${act}.${c.type}.${rel}`,
      copySlots: { home: c.frame.home.name, away: c.frame.away.name, trigger: c.type },
      spoilerSafe: true, highStakes: c.trig?.hs === true,
    };
    // head-start rule: an alert is only worth sending if it can still land before the moment reaches the fan's screen
    const eventT = c.trig ? c.trig.w + cfg.leadS[c.type] : undefined;
    const tooLate = eventT !== undefined && t + cfg.switchTimeS > eventT + profile.streamDelayS[context.source];
    const wakeListed = [c.frame.home.id, c.frame.away.id, ...(c.frame.players ?? [])].some((id) => wake.has(id));
    const why = firstViolation(d, state, profile, context, cfg, watched, wakeListed) ?? (tooLate ? ("late" as const) : undefined);
    if (why) {
      const suppressed: Decision = { ...d, action: "none", suppressedBy: why };
      if (bid >= p * cfg.logFloorRatio) log.push(suppressed);
    } else survivors.push(d);
  }

  let pending = state.pending;
  let pendingSince = state.pendingSince;
  survivors.sort((a, b) => b.bid - b.price - (a.bid - a.price));
  const best = survivors[0];
  for (const loser of survivors.slice(1)) log.push({ ...loser, action: "none", suppressedBy: "collision" });
  if (best) {
    if (!pending) {
      pending = best;
      pendingSince = t;
    } else if (best.bid - best.price > pending.bid - pending.price) {
      log.push({ ...pending, action: "none", suppressedBy: "collision" });
      pending = best;
    } else {
      log.push({ ...best, action: "none", suppressedBy: "collision" });
    }
  }

  const emitted: Decision[] = [];
  let alerts = state.alerts;
  if (pending && t - pendingSince >= cfg.collisionWindowS) {
    const out = { ...pending, t };
    emitted.push(out);
    alerts = [...alerts, { t, matchId: out.matchId, momentId: out.momentId, bid: out.bid, tier: out.tier }];
    pending = null;
  }
  return { state: { alerts, pending, pendingSince }, emitted, log };
}
