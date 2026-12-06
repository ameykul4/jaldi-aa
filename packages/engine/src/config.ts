import type { Appetite, TriggerType } from "./types";

export interface EngineConfig {
  matchLevRef: number;
  tableLevRef: number;
  playerBoost: number;
  competitionFactor: number;
  tierMargins: { t1: number; t2: number; t3: number };
  basePrice: { watching: number; busy: number; meeting: number; asleep: number };
  stayFactor: number;
  recencyPenalty: number;
  recencyTauS: number;
  budgetPressure: number;
  cooldownS: number;
  hysteresisS: number;
  hysteresisBidRatio: number;
  collisionWindowS: number;
  hourWindowS: number;
  switchTimeS: number;
  catchScaleS: number;
  peakImminence: number;
  momentWindowS: number;
  logFloorRatio: number;
  wakeMinTier: 3;
  leadS: Record<TriggerType | "peak", number>;
  triggerImminence: Record<TriggerType | "peak", number>;
  unpredictable: TriggerType[];
  /** Trigger types that are model inputs only and never alert. */
  nonAlerting: TriggerType[];
  /** Reference P(goal) for set pieces: table leverage is scaled by min(1, pGoal / spRefP). */
  spRefP: number;
  /** A goal elsewhere that moves a linked team's P(qualify) by this much counts as a full-stake table swing (the A1(f) threshold, not tuned). */
  tableSwingRef: number;
  t3: { triggers: TriggerType[]; maxPerNight: number; tableStake: number };
  learning: { step: number; min: number; max: number };
  /** CR-2 S1: pre-moment trigger types that may send a look-up nudge about the match being watched. */
  lookUpTypes: TriggerType[];
  /** CR-2 S4: set-piece types covered by the "call me for set pieces" opt-in. */
  setPieceTypes: TriggerType[];
  /** CR-2 S4: opt-in stakes cutoff on S = P(goal) x |dV| (train p75; pipeline/config/setpiece_stakes.json opt_in_S). */
  optInS: number;
  /**
   * CR-3 alert appetite presets. `scale` multiplies the price and the T1/T2 margins for real triggers ('peak' keeps scale 1: on
   * validation, lowering the bar for trigger-less peaks flooded the budget and cut recall). `reserve`: the last N budget slots are kept
   * for strong alerts (T2+ or a spoiler-free 'now'). `escalation`: a weaker earlier alert does not block a stronger one through the
   * repeat window or cooldown. `budget` is the per-match/per-hour budget the preset sets on the profile.
   */
  appetite: Record<Appetite, { scale: number; reserve: number; escalation: boolean; budget: { perMatch: number; perHour: number } }>;
}

// Calibrated on the TOURNAMENT-VALIDATION nights (WC18, Euro20, AFCON23, Copa24) in CR-1 A5 (never on test). asleep price is not calibrated.
export const DEFAULT_CONFIG: EngineConfig = {
  matchLevRef: 0.04, // calibrated on tournament-validation nights (CR-1 A5; on the widened grid's lower edge)
  tableLevRef: 1, // calibrated on tournament-validation nights (constrained <= 1 so the table term stays active; unconstrained optimum was within 0.002 recall)
  playerBoost: 1.2,
  competitionFactor: 0.5,
  tierMargins: { t1: 0.3, t2: 0.45, t3: 0.75 }, // t1 calibrated on tournament validation; t2/t3 keep the offsets +0.15 / +0.45
  basePrice: { watching: 0.53, busy: 0.3, meeting: 0.68, asleep: 0.9 }, // busy and watching offset calibrated on tournament validation; meeting keeps its +0.38 offset
  stayFactor: 1.0,
  recencyPenalty: 0.4,
  recencyTauS: 300,
  budgetPressure: 0.5,
  cooldownS: 90,
  hysteresisS: 180,
  hysteresisBidRatio: 1.5,
  collisionWindowS: 1.5,
  hourWindowS: 3600,
  switchTimeS: 6,
  catchScaleS: 4,
  peakImminence: 0.9,
  momentWindowS: 120,
  logFloorRatio: 0.25,
  wakeMinTier: 3,
  leadS: {
    // set-piece leads = p25 of award -> kick on TRAIN matches (reports/08_setpiece_audit.md): penalty 57 s, free kick 25 s, corner 21 s
    penalty_awarded: 57, free_kick_danger: 25, corner_awarded: 21, red_card: 0, goal_now: 0, penalty_kick_now: 0,
    stoppage_close_game: 60, fast_transition: 8, sustained_pressure: 20, within_one_hit: 20,
    last_over_close: 60, milestone_near: 30, hat_trick_ball: 15, peak: 10,
  },
  triggerImminence: {
    penalty_awarded: 0.95, free_kick_danger: 0.6, corner_awarded: 0.55, red_card: 0.9, goal_now: 0.95, penalty_kick_now: 0.95,
    stoppage_close_game: 0.5, fast_transition: 0.5, sustained_pressure: 0.5, within_one_hit: 0.8,
    last_over_close: 0.7, milestone_near: 0.6, hat_trick_ball: 0.9, peak: 0.9,
  },
  unpredictable: ["red_card", "goal_now", "penalty_kick_now"],
  nonAlerting: ["fast_transition"],
  spRefP: 0.1,
  tableSwingRef: 0.1,
  t3: { triggers: ["penalty_awarded", "red_card", "stoppage_close_game", "goal_now", "penalty_kick_now"], maxPerNight: 1, tableStake: 0.8 },
  learning: { step: 0.15, min: 0.5, max: 2.0 },
  lookUpTypes: ["penalty_awarded", "free_kick_danger", "corner_awarded", "sustained_pressure", "stoppage_close_game"],
  setPieceTypes: ["penalty_awarded", "free_kick_danger", "corner_awarded"],
  // CR-3: "big" is the CR-1 calibration, unchanged. Scales chosen on tournament-validation nights by `scripts/backtest.ts appetite`
  // (pipeline/reports/07_appetite.json): balanced = max recall-before-screen (0.25); hooked = office alerts/match closest to 6.5 (0.07).
  appetite: {
    big: { scale: 1, reserve: 0, escalation: false, budget: { perMatch: 3, perHour: 6 } },
    balanced: { scale: 0.25, reserve: 2, escalation: true, budget: { perMatch: 10, perHour: 16 } },
    hooked: { scale: 0.07, reserve: 2, escalation: true, budget: { perMatch: 10, perHour: 16 } },
  },
  optInS: 0.008783622413850181, // train p75 of S, same seeded sample as the p90 high-stakes cutoff (python -m jaldi.setpiece optin)
};
