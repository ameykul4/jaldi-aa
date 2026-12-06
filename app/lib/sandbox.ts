import { DEFAULT_CONFIG, initialState, tick, type Context, type Decision, type FanProfile, type SignalFrame, type TriggerType } from "@jaldi/engine";
import { z } from "zod";
import { fetchValidated } from "./loader";
import { timelineSchema, type Timeline } from "./schemas";

export const sbIndexSchema = z.object({ date: z.string(), matches: z.array(z.object({ match_id: z.number(), home: z.string(), away: z.string(), file: z.string() })) });
export const sbTableSchema = z.object({ teams: z.array(z.string()), step_s: z.number(), stake: z.array(z.array(z.number())), table_leverage: z.array(z.array(z.number())), note: z.string() });
export const cricketSchema = z.object({
  match_id: z.string(), teams: z.tuple([z.string(), z.string()]), date: z.string(), target: z.number(), note: z.string(),
  outcome: z.object({ winner: z.string() }).passthrough(),
  balls: z.array(z.object({ w: z.number(), over: z.number(), runs: z.number(), batter: z.string(), bowler: z.string(), wicket: z.boolean(), total: z.number(), wickets: z.number(), needed: z.number(), balls_left: z.number(), heat: z.number(), batter_runs: z.number() })),
  triggers: z.array(z.object({ w: z.number(), type: z.enum(["milestone_near", "last_over_close", "within_one_hit"]), over: z.number() })),
});
export type SbTable = z.infer<typeof sbTableSchema>;
export type Cricket = z.infer<typeof cricketSchema>;
export interface SandboxData { date: string; games: Timeline[]; table: SbTable; cricket: Cricket }

export async function loadSandbox(): Promise<SandboxData> {
  const index = await fetchValidated("sandbox/index.json", sbIndexSchema);
  const [games, table, cricket] = await Promise.all([
    Promise.all(index.matches.map((m) => fetchValidated(m.file, timelineSchema))),
    fetchValidated("sandbox/pl_table.json", sbTableSchema),
    fetchValidated("cricket/ipl_1359544.json", cricketSchema),
  ]);
  return { date: index.date, games, table, cricket };
}

const at = (tl: Timeline, w: number) => Math.max(0, Math.min(Math.floor(w / tl.step_s), tl.imminence.length - 1));
export const sbScore = (tl: Timeline, w: number): [number, number] => tl.score[at(tl, w)] ?? [0, 0];
export const sbMinute = (tl: Timeline, w: number): string => {
  if (w >= tl.end_wall_s) return "FT";
  const i = at(tl, w), p = tl.period[i] ?? 0;
  return p === 0 ? "HT" : `${Math.floor((p === 1 ? 0 : 45) + (tl.tp[i] ?? 0) / 60)}'`;
};
export const sbHeat = (tl: Timeline, w: number): number => (w >= tl.end_wall_s ? 0 : (tl.imminence[at(tl, w)] ?? 0) * Math.min(1, Math.max(...(tl.leverage[at(tl, w)] ?? [0, 0])) / 0.04));

/** Football frame for one sandbox game. The table term uses the illustrative stake bands (pl_table.json note). */
export function plFrame(tl: Timeline, table: SbTable, w: number): SignalFrame {
  const i = at(tl, w), ti = Math.max(0, Math.min(Math.floor(w / table.step_s), table.table_leverage.length - 1));
  const lev = table.table_leverage[ti] ?? [];
  const live = w < tl.end_wall_s;
  return {
    matchId: String(tl.match_id), sport: "football", home: { id: tl.home.name, name: tl.home.name }, away: { id: tl.away.name, name: tl.away.name },
    imminence: live ? (tl.imminence[i] ?? 0) : 0, danger: (tl.danger[i] ?? [0, 0]) as [number, number], leverage: (live ? (tl.leverage[i] ?? [0, 0]) : [0, 0]) as [number, number],
    confidence: tl.confidence[i] ?? 1,
    triggers: tl.triggers.filter((t) => t.w >= Math.floor(w) && t.w < Math.floor(w) + 1).map((t) => ({
      type: t.type as TriggerType, team: t.team, w: t.w,
      ...(t.p_goal !== undefined ? { pGoal: t.p_goal } : {}), ...(t.lev !== undefined ? { lev: t.lev } : {}), ...(t.hs !== undefined ? { hs: t.hs } : {}),
    })),
    tableLeverage: Object.fromEntries(table.teams.map((n, k) => [n, lev[k] ?? 0])),
  };
}

/**
 * Cricket ball times are synthetic (Cricsheet has no per-ball timestamps), so the chase is placed on the night's clock so its
 * closing overs overlap the football climax. This is a presentation choice, recorded in STATE; the triggers are rule-based.
 */
export const CRICKET_SHIFT_S = 1400;
const DEATH_OVER = 17;
const lastBall = (c: Cricket, cw: number) => { let lo = -1; for (let k = 0; k < c.balls.length && c.balls[k]!.w <= cw; k++) lo = k; return lo < 0 ? null : c.balls[lo]!; };
/** Heat counts only from the death overs; before that the rule-based triggers have nothing to say. */
export const cricketHeat = (c: Cricket, w: number): number => { const b = lastBall(c, w + CRICKET_SHIFT_S); return b && b.over >= DEATH_OVER && w + CRICKET_SHIFT_S - b.w < 90 ? b.heat : 0; };
export const cricketBall = (c: Cricket, w: number) => lastBall(c, w + CRICKET_SHIFT_S);

/** Cricket-lite frame: rule-based triggers only, no trained model. */
export function cricketFrame(c: Cricket, w: number): SignalFrame {
  const h = cricketHeat(c, w), cw = w + CRICKET_SHIFT_S;
  return {
    matchId: c.match_id, sport: "cricket", home: { id: c.teams[0], name: c.teams[0] }, away: { id: c.teams[1], name: c.teams[1] },
    imminence: 0, danger: [0, 0], leverage: [0.04 * h, 0.04 * h], confidence: 1,
    triggers: c.triggers.filter((t) => t.w >= Math.floor(cw) && t.w < Math.floor(cw) + 1).map((t) => ({ type: t.type, team: "both" as const, w: t.w - CRICKET_SHIFT_S })),
  };
}

export interface NightOptions { profile: FanProfile; mode: Context["mode"]["kind"]; watchedId: string; source: Context["source"]; dnd: boolean; cricketOn: boolean }
export interface NightResult { alerts: Decision[]; log: Decision[] }

/** Whole-night recompute on the main thread (engine is pure; time is an input). */
export function runNight(d: SandboxData, o: NightOptions): NightResult {
  const end = Math.ceil(Math.max(...d.games.map((g) => g.end_wall_s), o.cricketOn ? d.cricket.balls.at(-1)!.w - CRICKET_SHIFT_S + 30 : 0));
  const mode: Context["mode"] = o.mode === "watching" ? { kind: "watching", matchId: o.watchedId } : ({ kind: o.mode } as Context["mode"]);
  let st = initialState(); const alerts: Decision[] = [], log: Decision[] = [];
  for (let t = 0; t <= end; t++) {
    const frames = d.games.map((g) => plFrame(g, d.table, t));
    if (o.cricketOn) frames.push(cricketFrame(d.cricket, t));
    const out = tick({ t, frames, profile: o.profile, context: { mode, dnd: o.dnd, source: o.source } }, st, DEFAULT_CONFIG);
    st = out.state; alerts.push(...out.emitted.filter((a) => a.tier > 0)); log.push(...out.log);
  }
  return { alerts, log };
}
