export type Tier = 0 | 1 | 2 | 3;
export type Appetite = "big" | "balanced" | "hooked";
export type Action = "none" | "nudge" | "switch" | "open";
export type Suppressed =
  | "threshold"
  | "budget"
  | "cooldown"
  | "collision"
  | "stay"
  | "repeat"
  | "dnd"
  | "hysteresis"
  | "late";

export interface Entity {
  type: "team" | "player" | "competition";
  id: string;
  weight: number;
  polarity: 1 | -1;
}

export interface LinkedStake {
  teamId: string;
  weight: number;
}

export interface FanProfile {
  entities: Entity[];
  linkedStakes: LinkedStake[];
  prefs: {
    tiersEnabled: { t1: boolean; t2: boolean; t3: boolean };
    voice: boolean;
    wakeList: string[];
    /** CR-2: the fan asked to be called for set pieces ("call me for set pieces"). See EngineConfig.optInS. */
    callFor?: { setPieces?: boolean };
    /** CR-3: how often the fan wants to be called. Scales the price and the T1/T2 margins (never T3). Default "big". */
    appetite?: Appetite;
  };
  streamDelayS: { ott: number; cable: number; stadium: number };
  budget: { perMatch: number; perHour: number };
  priceMultiplier: number;
}

export type Mode =
  | { kind: "watching"; matchId: string }
  | { kind: "busy" }
  | { kind: "asleep" }
  | { kind: "meeting" };

export interface Context {
  mode: Mode;
  dnd: boolean;
  source: "ott" | "cable" | "stadium";
}

export type TriggerType =
  | "penalty_awarded"
  | "free_kick_danger"
  | "corner_awarded"
  | "red_card"
  | "stoppage_close_game"
  | "fast_transition"
  | "sustained_pressure"
  | "within_one_hit"
  | "last_over_close"
  | "milestone_near"
  | "hat_trick_ball"
  | "goal_now"
  | "penalty_kick_now";

export interface MomentTrigger {
  type: TriggerType;
  team: "home" | "away" | "both";
  w: number;
  /** Set pieces / post-event moments: P(goal), P(goal) x |dV| for the team concerned, and the high-stakes flag (STATE A1d). */
  pGoal?: number;
  lev?: number;
  hs?: boolean;
  /** Post-event goals: |change in P(qualify)| per team id, measured from the table simulation just before/after the goal. */
  tableSwing?: Record<string, number>;
}

export interface SignalFrame {
  matchId: string;
  sport: "football" | "cricket";
  home: { id: string; name: string };
  away: { id: string; name: string };
  competitionId?: string;
  imminence: number;
  danger: [number, number];
  leverage: [number, number];
  confidence: number;
  triggers: MomentTrigger[];
  tableLeverage?: Record<string, number>;
  players?: string[];
  openOnly?: boolean;
}

export interface Parts {
  leverage: number;
  stake: number;
  imminence: number;
  catchability: number;
  cost: number;
}

export interface Decision {
  t: number;
  momentId: string;
  matchId: string;
  triggerType: TriggerType | "peak";
  bid: number;
  price: number;
  parts: Parts;
  tier: Tier;
  action: Action;
  haptic: boolean;
  suppressedBy?: Suppressed;
  copyKey: string;
  copySlots: Record<string, string>;
  spoilerSafe: boolean;
  highStakes?: boolean;
  /** CR-2 S1: a look-up nudge about the match the fan is already watching (T1 at most; never a switch). */
  lookUp?: boolean;
  /** CR-2 S4: the bid is the fan's declared value for an opted-in set piece (price + T2 margin), not the model's. */
  declared?: boolean;
  /** The model's own bid, before any declared value. Equals bid unless declared. */
  modelBid?: number;
}

export interface AlertRecord {
  tier?: Tier;
  t: number;
  matchId: string;
  momentId: string;
  bid: number;
}

export interface EngineState {
  alerts: AlertRecord[];
  pending: Decision | null;
  pendingSince: number;
}

export interface TickInput {
  t: number;
  frames: SignalFrame[];
  profile: FanProfile;
  context: Context;
}

export interface TickOutput {
  state: EngineState;
  emitted: Decision[];
  log: Decision[];
}
