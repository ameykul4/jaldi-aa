import type { TriggerType } from "./types";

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
  t3: { triggers: TriggerType[]; maxPerNight: number; tableStake: number };
  learning: { step: number; min: number; max: number };
}

// Values marked "provisional" are calibrated on VALIDATION matches in Slice 7 (never on test).
export const DEFAULT_CONFIG: EngineConfig = {
  matchLevRef: 0.04, // calibrated on validation (Slice 7)
  tableLevRef: 0.25, // provisional
  playerBoost: 1.2,
  competitionFactor: 0.5,
  tierMargins: { t1: 0.1, t2: 0.25, t3: 0.55 }, // t1 calibrated on validation (Slice 7); t2/t3 keep default offsets
  basePrice: { watching: 0.28, busy: 0.05, meeting: 0.43, asleep: 0.9 }, // busy calibrated on validation (Slice 7); others keep offsets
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
  t3: { triggers: ["penalty_awarded", "red_card", "stoppage_close_game", "goal_now", "penalty_kick_now"], maxPerNight: 1, tableStake: 0.8 },
  learning: { step: 0.15, min: 0.5, max: 2.0 },
};
