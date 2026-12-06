import { DEFAULT_CONFIG, initialState, tick, type Context, type Decision, type EngineConfig, type EngineState, type FanProfile, type SignalFrame, type TriggerType } from "../src/index";

// Scenario fixtures are hand-built against these fixed values so they stay deterministic when the
// shipped DEFAULT_CONFIG is re-calibrated (Slice 7). real_data.test.ts uses DEFAULT_CONFIG.
export const cfg: EngineConfig = {
  ...DEFAULT_CONFIG,
  matchLevRef: 0.02,
  tableLevRef: 0.25,
  tierMargins: { t1: 0.0, t2: 0.15, t3: 0.45 },
  basePrice: { watching: 0.35, busy: 0.12, meeting: 0.5, asleep: 0.9 },
};

export function profile(over: Partial<FanProfile> = {}): FanProfile {
  return {
    entities: [{ type: "team", id: "JPN", weight: 1, polarity: 1 }],
    linkedStakes: [],
    prefs: { tiersEnabled: { t1: true, t2: true, t3: true }, voice: true, wakeList: [] },
    streamDelayS: { ott: 10, cable: 6, stadium: 1 },
    budget: { perMatch: 3, perHour: 6 },
    priceMultiplier: 1,
    ...over,
  };
}

export function frame(matchId: string, over: Partial<SignalFrame> = {}): SignalFrame {
  return {
    matchId, sport: "football", home: { id: `${matchId}-h`, name: `${matchId} home` },
    away: { id: `${matchId}-a`, name: `${matchId} away` },
    imminence: 0.2, danger: [0.01, 0.01], leverage: [0.012, 0.012], confidence: 1, triggers: [], ...over,
  };
}

export const jpnFrame = (matchId: string, over: Partial<SignalFrame> = {}): SignalFrame =>
  frame(matchId, { home: { id: "JPN", name: "Japan" }, away: { id: "ESP", name: "Spain" }, ...over });

export function trig(type: TriggerType, w: number, team: "home" | "away" | "both" = "home") {
  return { type, team, w };
}

export const ctx = (mode: Context["mode"] = { kind: "busy" }, over: Partial<Context> = {}): Context =>
  ({ mode, dnd: false, source: "ott", ...over });

/** Runs ticks every second; frames at the first second carry the triggers, later seconds are quiet. */
export function run(
  seconds: number, t0: number, first: SignalFrame[], quiet: SignalFrame[], p: FanProfile, c: Context,
  state: EngineState = initialState(), config: EngineConfig = cfg,
): { emitted: Decision[]; log: Decision[]; state: EngineState } {
  const emitted: Decision[] = [];
  const log: Decision[] = [];
  let st = state;
  for (let i = 0; i <= seconds; i++) {
    const out = tick({ t: t0 + i, frames: i === 0 ? first : quiet, profile: p, context: c }, st, config);
    emitted.push(...out.emitted);
    log.push(...out.log);
    st = out.state;
  }
  return { emitted, log, state: st };
}
