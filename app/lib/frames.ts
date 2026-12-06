import type { SignalFrame, TriggerType } from "@jaldi/engine";
import type { GroupTable, Timeline } from "./schemas";

export const TEAMS = ["Japan", "Spain", "Costa Rica", "Germany"] as const;
const idx = (tl: Timeline, w: number) => Math.max(0, Math.min(Math.floor(w), tl.imminence.length - 1));

/** |change in P(qualify)| per team in the 2 s either side of a goal, from the Monte Carlo table timeline. */
function swingAround(table: GroupTable, w: number): Record<string, number> {
  const n = table.stake.length, a = table.stake[Math.max(0, Math.floor(w) - 2)]!, b = table.stake[Math.min(n - 1, Math.floor(w) + 2)]!;
  return Object.fromEntries(TEAMS.map((t, i) => [t, Math.abs(b[i]! - a[i]!)]));
}

export function frameAt(tl: Timeline, table: GroupTable, w: number): SignalFrame {
  const i = idx(tl, w);
  const ti = Math.max(0, Math.min(Math.floor(w), table.table_leverage.length - 1));
  return {
    matchId: String(tl.match_id), sport: "football",
    home: { id: tl.home.name, name: tl.home.name }, away: { id: tl.away.name, name: tl.away.name },
    imminence: tl.imminence[i] ?? 0, danger: tl.danger[i] as [number, number], leverage: tl.leverage[i] as [number, number],
    confidence: tl.confidence[i] ?? 1,
    triggers: tl.triggers.filter((t) => t.w >= Math.floor(w) && t.w < Math.floor(w) + 1).map((t) => ({
      type: t.type as TriggerType, team: t.team, w: t.w,
      ...(t.p_goal !== undefined ? { pGoal: t.p_goal } : {}), ...(t.lev !== undefined ? { lev: t.lev } : {}), ...(t.hs !== undefined ? { hs: t.hs } : {}),
      ...(t.type === "goal_now" ? { tableSwing: swingAround(table, t.w) } : {}),
    })),
    tableLeverage: Object.fromEntries(TEAMS.map((n, k) => [n, table.table_leverage[ti]![k] as number])),
  };
}

export const scoreAt = (tl: Timeline, w: number): [number, number] => tl.score[idx(tl, w)] ?? [0, 0];
export const minuteAt = (tl: Timeline, w: number): { period: number; label: string } => {
  const i = idx(tl, w);
  const p = tl.period[i] ?? 0;
  if (p === 0) return { period: 0, label: "HT" };
  const base = p === 1 ? 0 : 45;
  return { period: p, label: `${Math.floor(base + (tl.tp[i] ?? 0) / 60)}'` };
};

/** Heat 0..3 from the engine's own inputs: imminence scaled by the team-level leverage of the match. */
export function heatAt(tl: Timeline, w: number): 0 | 1 | 2 | 3 {
  const i = idx(tl, w);
  const lev = Math.max(...(tl.leverage[i] ?? [0, 0]));
  const x = (tl.imminence[i] ?? 0) * Math.min(1, lev / 0.04);
  return x > 0.5 ? 3 : x > 0.25 ? 2 : x > 0.08 ? 1 : 0;
}

export interface Row { team: string; pts: number; gd: number; gf: number; pQual: number }
/** Live Group E table: pre-round points/GD/GF plus the two live scores. */
export function liveTable(table: GroupTable, ch1: Timeline, ch2: Timeline, w: number): Row[] {
  const pts = [...table.pre_round.points], gd = [...table.pre_round.gd], gf = [...table.pre_round.gf];
  const apply = (a: number, b: number, [x, y]: [number, number]) => {
    gf[a]! += x; gf[b]! += y; gd[a]! += x - y; gd[b]! += y - x;
    if (x > y) pts[a]! += 3; else if (y > x) pts[b]! += 3; else { pts[a]! += 1; pts[b]! += 1; }
  };
  apply(0, 1, scoreAt(ch1, w));
  apply(2, 3, scoreAt(ch2, w));
  const ti = Math.max(0, Math.min(Math.floor(w), table.stake.length - 1));
  return TEAMS.map((team, k) => ({ team, pts: pts[k]!, gd: gd[k]!, gf: gf[k]!, pQual: table.stake[ti]![k]! }))
    .sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || TEAMS.indexOf(a.team as never) - TEAMS.indexOf(b.team as never));
}
