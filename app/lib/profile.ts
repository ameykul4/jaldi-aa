import type { Context, FanProfile } from "@jaldi/engine";

/** Demo fan: follows Japan. Stream delay values are illustrative (sourced range: a feed leads TV by ≥4 s, HLS up to 30 s late; see STATE Sources). */
export const PROFILE: FanProfile = {
  entities: [{ type: "team", id: "Japan", weight: 1, polarity: 1 }],
  linkedStakes: [{ teamId: "Japan", weight: 1 }],
  prefs: { tiersEnabled: { t1: true, t2: true, t3: true }, voice: true, wakeList: [] },
  streamDelayS: { ott: 20, cable: 7, stadium: 1 },
  budget: { perMatch: 3, perHour: 6 },
  priceMultiplier: 1,
};
export const CONTEXT: Context = { mode: { kind: "busy" }, dnd: false, source: "ott" };
