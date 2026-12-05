import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_CONFIG, initialState, tick, type Context, type Decision, type EngineConfig, type FanProfile, type SignalFrame, type TriggerType } from "../src/index";

export const BT_DIR = join(dirname(fileURLToPath(import.meta.url)), "../../../pipeline/data/backtest");

export interface Timeline {
  match_id: number; step_s: number; home: { id: number; name: string }; away: { id: number; name: string };
  p1_len_s: number; end_wall_s: number; period: number[]; tp: number[]; score: number[][];
  imminence: number[]; danger: number[][]; leverage: number[][]; confidence: number[];
  triggers: { w: number; type: string; team: "home" | "away" | "both" }[];
  moments: { w: number; type: string; team: string; minute: number; period: number }[];
}
export interface Night {
  night_id: string; tournament: string; teams: string[]; match_ids: number[];
  table: { teams: string[]; step_s: number; p_rank_le: Record<string, number[][]>; stake: number[][]; table_leverage: number[][] };
}
export interface Alert { w: number; matchId: string; tier: number; momentId: string; copyKey: string; revealsOutcome: boolean }
export interface Big { w: number; matchId: string; kind: "goal" | "red" | "table" }

export const PARAMS = {
  horizonS: 120, leadMinS: 10, activeAlertS: 20, tableMoveX: 0.1, tableWindowS: 2,
  delayS: { ott: 20, cable: 7, stadium: 1 }, // stream-delay assumptions (STATE sources: cable 5-10 s, HLS up to ~30 s)
};

export const loadTimeline = (mid: number): Timeline => JSON.parse(readFileSync(join(BT_DIR, "timelines", `${mid}.json`), "utf8"));
export const loadNight = (id: string): Night => JSON.parse(readFileSync(join(BT_DIR, "nights", `${id}.json`), "utf8"));
export const loadIndex = (): { test: number[]; val: number[]; nights: string[] } => JSON.parse(readFileSync(join(BT_DIR, "index.json"), "utf8"));

export type PersonaKind = "night_owl" | "office" | "multi_game";
export const PERSONA_LABEL: Record<PersonaKind, string> = {
  night_owl: "Night-owl fan (watching their team's game, follows the table)",
  office: "Office fan (busy, checks the phone)",
  multi_game: "Multi-game fan (watching the other game, follows their team)",
};

export function profileFor(team: string, cfgBudget = { perMatch: 3, perHour: 6 }): FanProfile {
  return {
    entities: [{ type: "team", id: team, weight: 1, polarity: 1 }], linkedStakes: [{ teamId: team, weight: 1 }],
    prefs: { tiersEnabled: { t1: true, t2: true, t3: true }, voice: true, wakeList: [] },
    streamDelayS: PARAMS.delayS, budget: cfgBudget, priceMultiplier: 1,
  };
}

export function contextFor(kind: PersonaKind, team: string, matches: Timeline[]): Context {
  const mine = matches.find((m) => m.home.name === team || m.away.name === team);
  const other = matches.find((m) => m !== mine) ?? mine;
  if (kind === "office") return { mode: { kind: "busy" }, dnd: false, source: "ott" };
  const watched = kind === "night_owl" ? mine : other;
  if (matches.length === 1 && kind === "multi_game") return { mode: { kind: "busy" }, dnd: false, source: "ott" };
  return { mode: { kind: "watching", matchId: String(watched!.match_id) }, dnd: false, source: "ott" };
}

export function frameAt(tl: Timeline, i: number, w: number, night?: Night): SignalFrame {
  const ii = Math.min(i, tl.imminence.length - 1);
  const tableLev = night ? Object.fromEntries(night.teams.map((n, k) => [n, night.table.table_leverage[Math.min(i, night.table.table_leverage.length - 1)]![k]!])) : undefined;
  return {
    matchId: String(tl.match_id), sport: "football", home: { id: tl.home.name, name: tl.home.name }, away: { id: tl.away.name, name: tl.away.name },
    imminence: tl.imminence[ii]!, danger: tl.danger[ii] as [number, number], leverage: tl.leverage[ii] as [number, number],
    confidence: tl.confidence[ii]!, triggers: tl.triggers.filter((t) => t.w >= w && t.w < w + tl.step_s).map((t) => ({ type: t.type as TriggerType, team: t.team, w: t.w })),
    ...(tableLev ? { tableLeverage: tableLev } : {}),
  };
}

const involves = (tl: Timeline, team: string) => tl.home.name === team || tl.away.name === team;

export function bigMoments(team: string, matches: Timeline[], night?: Night): Big[] {
  const out: Big[] = [];
  const tIdx = night ? night.teams.indexOf(team) : -1;
  for (const tl of matches) {
    for (const m of tl.moments) {
      const mine = involves(tl, team);
      const kind = m.type === "red_card" ? "red" : "goal";
      if (mine) out.push({ w: m.w, matchId: String(tl.match_id), kind });
      else if (night && tIdx >= 0 && (m.type === "goal" || m.type === "own_goal")) {
        const k = PARAMS.tableWindowS;
        const st = night.table.stake, step = night.table.step_s;
        const a = st[Math.max(0, Math.floor(m.w / step) - k)]![tIdx]!, b = st[Math.min(st.length - 1, Math.floor(m.w / step) + k)]![tIdx]!;
        if (Math.abs(b - a) >= PARAMS.tableMoveX) out.push({ w: m.w, matchId: String(tl.match_id), kind: "table" });
      }
    }
  }
  // a goal in a followed match that also moves the table is one moment
  return out.sort((x, y) => x.w - y.w);
}

export function runJaldi(team: string, kind: PersonaKind, matches: Timeline[], cfg: EngineConfig, night?: Night): Alert[] {
  const profile = profileFor(team);
  const ctx = contextFor(kind, team, matches);
  const step = matches[0]!.step_s;
  const end = Math.max(...matches.map((m) => m.end_wall_s));
  let st = initialState();
  const alerts: Alert[] = [];
  for (let i = 0; i * step < end; i++) {
    const w = i * step;
    const frames = matches.map((m) => frameAt(m, i, w, night));
    const out = tick({ t: w, frames, profile, context: ctx }, st, cfg);
    st = out.state;
    for (const d of out.emitted) alerts.push(toAlert(d));
  }
  return alerts;
}

const OUTCOME_TOKENS = /goal|score|win|red/i;
const toAlert = (d: Decision): Alert => ({ w: d.t, matchId: d.matchId, tier: d.tier, momentId: d.momentId, copyKey: d.copyKey, revealsOutcome: OUTCOME_TOKENS.test(d.copyKey.replace(/^t\d\.\w+\./, "").replace(/\.(followed|rival|player|table|other)$/, "")) && !d.copyKey.endsWith(".now") });

/** Baseline 1: notify on every goal/red card and kick-off/half-time/full-time of followed matches, after it happens. */
export function runEveryEvent(team: string, matches: Timeline[]): Alert[] {
  const out: Alert[] = [];
  for (const tl of matches.filter((m) => involves(m, team))) {
    const id = String(tl.match_id);
    out.push({ w: 0, matchId: id, tier: 1, momentId: `${id}:ko`, copyKey: "ko", revealsOutcome: false });
    out.push({ w: tl.p1_len_s, matchId: id, tier: 1, momentId: `${id}:ht`, copyKey: "ht", revealsOutcome: true });
    out.push({ w: tl.end_wall_s, matchId: id, tier: 1, momentId: `${id}:ft`, copyKey: "ft", revealsOutcome: true });
    for (const m of tl.moments) out.push({ w: m.w, matchId: id, tier: 1, momentId: `${id}:${m.w}`, copyKey: m.type, revealsOutcome: true });
  }
  return out.sort((a, b) => a.w - b.w);
}

/** Baseline 2: after minute 75, alert once per match when the margin is at most one goal. */
export function runCloseGame(matches: Timeline[]): Alert[] {
  const out: Alert[] = [];
  for (const tl of matches) {
    for (let i = 0; i < tl.period.length; i++) {
      if (tl.period[i] === 2 && tl.tp[i]! >= 30 * 60 && Math.abs(tl.score[i]![0]! - tl.score[i]![1]!) <= 1) {
        out.push({ w: i * tl.step_s, matchId: String(tl.match_id), tier: 1, momentId: `${tl.match_id}:close`, copyKey: "close", revealsOutcome: false });
        break;
      }
    }
  }
  return out;
}

export interface Counts {
  alerts: number; matches: number; alertsHit: number; bigAlertable: number; bigCaught: number; leadTimes: number[];
  silentFracSum: number; runs: number; outcomeRevealing: number; tiers: [number, number, number, number];
}
export const emptyCounts = (): Counts => ({ alerts: 0, matches: 0, alertsHit: 0, bigAlertable: 0, bigCaught: 0, leadTimes: [], silentFracSum: 0, runs: 0, outcomeRevealing: 0, tiers: [0, 0, 0, 0] });

export function score(alerts: Alert[], big: Big[], matches: Timeline[], ctx: Context, nightDurationS: number, kind: "jaldi" | "baseline"): Counts {
  const c = emptyCounts();
  const watched = ctx.mode.kind === "watching" ? ctx.mode.matchId : undefined;
  const bigAlertable = big.filter((b) => b.matchId !== watched);
  c.alerts = alerts.length; c.matches = matches.length; c.runs = 1;
  c.alertsHit = alerts.filter((a) => big.some((b) => b.matchId === a.matchId && b.w > a.w && b.w - a.w <= PARAMS.horizonS)).length;
  c.bigAlertable = bigAlertable.length;
  for (const b of bigAlertable) {
    const pre = alerts.filter((a) => a.matchId === b.matchId && b.w - a.w >= PARAMS.leadMinS && b.w - a.w <= PARAMS.horizonS);
    if (pre.length) { c.bigCaught++; c.leadTimes.push(b.w - Math.max(...pre.map((a) => a.w))); }
  }
  c.silentFracSum = Math.max(0, 1 - (alerts.length * PARAMS.activeAlertS) / nightDurationS);
  c.outcomeRevealing = alerts.filter((a) => a.revealsOutcome).length;
  for (const a of alerts) c.tiers[a.tier]!++;
  void kind;
  return c;
}

export function merge(a: Counts, b: Counts): Counts {
  return { alerts: a.alerts + b.alerts, matches: a.matches + b.matches, alertsHit: a.alertsHit + b.alertsHit, bigAlertable: a.bigAlertable + b.bigAlertable,
    bigCaught: a.bigCaught + b.bigCaught, leadTimes: [...a.leadTimes, ...b.leadTimes], silentFracSum: a.silentFracSum + b.silentFracSum, runs: a.runs + b.runs,
    outcomeRevealing: a.outcomeRevealing + b.outcomeRevealing, tiers: a.tiers.map((x, i) => x + b.tiers[i]!) as Counts["tiers"] };
}

const median = (xs: number[]): number => { if (!xs.length) return NaN; const s = [...xs].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2; };
export function summarize(c: Counts) {
  const prec = c.alerts ? c.alertsHit / c.alerts : NaN, rec = c.bigAlertable ? c.bigCaught / c.bigAlertable : NaN;
  return {
    alerts: c.alerts, alerts_per_match: c.alerts / Math.max(1, c.matches), precision_ahead: prec, recall_in_time: rec,
    f1: prec + rec > 0 ? (2 * prec * rec) / (prec + rec) : 0, median_lead_s: median(c.leadTimes),
    silent_share: c.silentFracSum / Math.max(1, c.runs), outcome_revealing_share: c.alerts ? c.outcomeRevealing / c.alerts : 0,
    big_moments: c.bigAlertable, tiers: c.tiers, runs: c.runs,
  };
}

export const withCfg = (over: { busy?: number; t1?: number; matchLevRef?: number }): EngineConfig => {
  const base = DEFAULT_CONFIG;
  const busy = over.busy ?? base.basePrice.busy;
  const t1 = over.t1 ?? base.tierMargins.t1;
  return { ...base, matchLevRef: over.matchLevRef ?? base.matchLevRef,
    basePrice: { ...base.basePrice, busy, watching: busy + (base.basePrice.watching - base.basePrice.busy), meeting: busy + (base.basePrice.meeting - base.basePrice.busy) },
    tierMargins: { t1, t2: t1 + (base.tierMargins.t2 - base.tierMargins.t1), t3: t1 + (base.tierMargins.t3 - base.tierMargins.t1) } };
};
