import { z } from "zod";

const team = z.object({ id: z.number(), name: z.string() });
const trigger = z.object({
  w: z.number(),
  type: z.enum(["penalty_awarded", "free_kick_danger", "corner_awarded", "red_card", "stoppage_close_game", "fast_transition", "sustained_pressure", "goal_now", "penalty_kick_now"]),
  team: z.enum(["home", "away", "both"]),
  p_goal: z.number().optional(), lev: z.number().optional(), hs: z.boolean().optional(), kick_w: z.number().nullable().optional(),
});
const pair = z.tuple([z.number(), z.number()]);

export const timelineSchema = z
  .object({
    match_id: z.number().int(),
    step_s: z.number().int().min(1),
    home: team,
    away: team,
    p1_len_s: z.number(),
    p2_len_s: z.number(),
    break_s: z.number(),
    end_wall_s: z.number(),
    period: z.array(z.number().int().min(0).max(2)),
    tp: z.array(z.number().min(0)),
    score: z.array(z.tuple([z.number().int().min(0), z.number().int().min(0)])),
    wp: z.array(z.tuple([z.number(), z.number(), z.number()])),
    danger: z.array(pair),
    danger120: z.array(pair),
    imminence: z.array(z.number().min(0).max(1)),
    leverage: z.array(pair),
    confidence: z.array(z.number().min(0).max(1)),
    triggers: z.array(trigger),
    moments: z.array(z.object({ w: z.number(), type: z.string(), team: z.enum(["home", "away"]), minute: z.number(), period: z.number(), tp: z.number(), player: z.string().nullable().optional() })),
  })
  .refine((t) => [t.period, t.tp, t.score, t.wp, t.danger, t.imminence, t.leverage, t.confidence].every((a) => a.length === t.imminence.length), {
    message: "timeline arrays have different lengths",
  });
export type Timeline = z.infer<typeof timelineSchema>;

export const tableSchema = z.object({
  teams: z.array(z.string()).length(4),
  step_s: z.number(),
  stake: z.array(z.array(z.number()).length(4)),
  table_leverage: z.array(z.array(z.number()).length(4)),
  n_sims: z.number(),
  seed: z.number(),
  pre_round: z.object({ points: z.array(z.number()), gd: z.array(z.number()), gf: z.array(z.number()) }),
});
export type GroupTable = z.infer<typeof tableSchema>;

export const manifestSchema = z.object({
  schema_version: z.literal(1),
  files: z.array(z.object({ file: z.string(), bytes: z.number(), gzip_bytes: z.number(), sha256: z.string() })),
});

export const videoMapSchema = z.object({
  match_id: z.number(), video_id: z.string(), lead_s: z.number(),
  moments: z.array(z.object({ w: z.number(), type: z.string(), url: z.string(), link_t: z.number() }).passthrough()),
}).passthrough();
export type VideoMap = z.infer<typeof videoMapSchema>;

export const threeSixtySchema = z.object({
  match_id: z.number(), note: z.string(),
  frames: z.array(z.object({ w: z.number(), players: z.array(z.tuple([z.number(), z.number(), z.number(), z.number()])) })),
  ball: z.array(z.tuple([z.number(), z.number(), z.number(), z.number(), z.number(), z.number(), z.number(), z.number()])),
});
export type ThreeSixty = z.infer<typeof threeSixtySchema>;

const sysStats = z.object({
  alerts_per_match: z.number(), precision: z.number().nullable(), recall_in_advance: z.number(), recall_before_screen: z.number(),
  silent_share: z.number(), outcome_revealing_share: z.number(), tiers: z.array(z.number()),
  ci95: z.record(z.string(), z.tuple([z.number().nullable(), z.number().nullable()])),
}).passthrough();
export const backtestSchema = z.object({
  n_nights: z.number(), groups: z.record(z.string(), sysStats),
  lift: z.record(z.string(), z.record(z.string(), z.number().nullable())),
  chosen: z.record(z.string(), z.number()),
}).passthrough();
export type Backtest = z.infer<typeof backtestSchema>;

export const storyTextsSchema = z.object({ source: z.string(), flavour: z.record(z.string(), z.string()) });

/** CR-3 alert-appetite results (test set), exported by packages/engine/scripts/backtest.ts appetite-export. */
const apStats = z.object({ alerts_per_match: z.number(), precision: z.number(), recall_before_screen: z.number(), outcome_revealing_share: z.number() });
const apPersonas = z.object({ office: apStats, multi_game: apStats });
export const appetiteSchema = z.object({
  n_nights: z.number(), chosen: z.record(z.string(), z.number()),
  validation_office_alerts_per_match: z.object({ balanced: z.number(), hooked: z.number() }),
  test: z.object({ big: apPersonas, balanced: apPersonas, hooked: apPersonas, every_event: apPersonas }),
});
export type AppetiteFile = z.infer<typeof appetiteSchema>;
