import { DEFAULT_CONFIG, updateMultiplier, type Context, type FanProfile } from "@jaldi/engine";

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

/**
 * CR-2 demo persona (CR-3: plus the 'Keep me hooked' appetite): "Multi-game fan, supports Japan, follows the table, wants to be called for set pieces".
 * Built only through the real paths: the set-piece opt-in preference, plus ONE "Call me more" tap through the engine's
 * own bounded learning update (price x 0.85). Nothing here edits a decision.
 */
export const DEMO_PERSONA: FanProfile = {
  ...PROFILE,
  // CR-3: "Keep me hooked" appetite (the human's 6-7 alerts per match), with the preset's own budget
  prefs: { ...PROFILE.prefs, callFor: { setPieces: true }, appetite: "hooked" },
  budget: { ...DEFAULT_CONFIG.appetite.hooked.budget },
  priceMultiplier: updateMultiplier(PROFILE.priceMultiplier, "should_have_called", DEFAULT_CONFIG),
};
export const DEMO_PERSONA_NOTE = "Supports Japan · follows the Group E table · call me for set pieces · keep me hooked";
