import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_CONFIG, initialState, tick, type Appetite, type Context, type Decision, type EngineConfig, type FanProfile, type SignalFrame, type TriggerType } from "../src/index";

export const BT_DIR = join(dirname(fileURLToPath(import.meta.url)), "../../../pipeline/data/backtest");

export interface Trig { w: number; type: string; team: "home" | "away" | "both"; p_goal?: number; lev?: number; hs?: boolean; kick_w?: number | null }
export interface Timeline {
  match_id: number; step_s: number; home: { id: number; name: string }; away: { id: number; name: string };
  p1_len_s: number; end_wall_s: number; period: number[]; tp: number[]; score: number[][];
  imminence: number[]; danger: number[][]; leverage: number[][]; confidence: number[];
  triggers: Trig[]; moments: { w: number; type: string; team: string; minute: number; period: number; xg?: number }[];
}
export interface Night {
  night_id: string; tournament: string; role: string; teams: string[]; match_ids: number[];
  table: { teams: string[]; step_s: number; stake: number[][]; table_leverage: number[][] };
}
export interface Alert { w: number; matchId: string; tier: number; momentId: string; copyKey: string; revealsOutcome: boolean; trig: string; hs: boolean; kickW: number | null }
export type BigKind = "goal" | "penalty" | "red" | "setpiece" | "chance" | "table";
export interface Big { w: number; matchId: string; kind: BigKind }

// Big-moment definition FIXED BEFORE TUNING (STATE.md A1): goals, penalties awarded, red cards, high-stakes set pieces,
// big chances (shot xG >= 0.3), table swings (|dP(qualify)| >= tableMoveX) for followed teams / linked stakes.
export const PARAMS = {
  horizonS: 120, leadMinS: 10, activeAlertS: 20, tableMoveX: 0.1, tableWindowS: 2, switchS: 6,
  // stream-delay assumptions (STATE sources: cable 5-10 s, HLS up to ~30 s)
  delayS: { ott: 20, cable: 7, stadium: 1 },
};

export const loadTimeline = (mid: number): Timeline => JSON.parse(readFileSync(join(BT_DIR, "timelines", `${mid}.json`), "utf8"));
export const loadNight = (id: string): Night => JSON.parse(readFileSync(join(BT_DIR, "nights", `${id}.json`), "utf8"));
export const loadIndex = (): { test: number[]; tourval: number[]; nights_test: string[]; nights_tourval: string[] } => JSON.parse(readFileSync(join(BT_DIR, "index.json"), "utf8"));

export type PersonaKind = "night_owl" | "office" | "multi_game";
export const PERSONA_LABEL: Record<PersonaKind, string> = {
  night_owl: "Night-owl fan (watching their team's game on cable, follows the table)",
  office: "Office fan (busy, streaming on the phone)",
  multi_game: "Multi-game fan (watching the other game via streaming, follows their team)",
};
const PERSONA_SOURCE: Record<PersonaKind, "ott" | "cable"> = { night_owl: "cable", office: "ott", multi_game: "ott" };

export function profileFor(team: string, appetite: Appetite = "big", cfg: EngineConfig = DEFAULT_CONFIG): FanProfile {
  return {
    entities: [{ type: "team", id: team, weight: 1, polarity: 1 }], linkedStakes: [{ teamId: team, weight: 1 }],
    prefs: { tiersEnabled: { t1: true, t2: true, t3: true }, voice: true, wakeList: [], ...(appetite !== "big" ? { appetite } : {}) },
    streamDelayS: PARAMS.delayS, budget: { ...cfg.appetite[appetite].budget }, priceMultiplier: 1,
  };
}

export function contextFor(kind: PersonaKind, team: string, matches: Timeline[]): Context {
  const source = PERSONA_SOURCE[kind];
  const mine = matches.find((m) => m.home.name === team || m.away.name === team);
  const other = matches.find((m) => m !== mine) ?? mine;
  if (kind === "office") return { mode: { kind: "busy" }, dnd: false, source };
  if (matches.length === 1 && kind === "multi_game") return { mode: { kind: "busy" }, dnd: false, source };
  return { mode: { kind: "watching", matchId: String((kind === "night_owl" ? mine : other)!.match_id) }, dnd: false, source };
}

/** |change in P(qualify)| per team around a goal, from the night's table simulation (window PARAMS.tableWindowS steps each side). */
export function tableSwingAt(night: Night, w: number): Record<string, number> {
  const st = night.table.stake, step = night.table.step_s, k = PARAMS.tableWindowS, c = Math.floor(w / step);
  const a = st[Math.max(0, c - k)]!, b = st[Math.min(st.length - 1, c + k)]!;
  return Object.fromEntries(night.teams.map((n, i) => [n, Math.abs(b[i]! - a[i]!)]));
}

export function frameAt(tl: Timeline, i: number, w: number, night?: Night): SignalFrame {
  const ii = Math.min(i, tl.imminence.length - 1);
  const tableLev = night ? Object.fromEntries(night.teams.map((n, k) => [n, night.table.table_leverage[Math.min(i, night.table.table_leverage.length - 1)]![k]!])) : undefined;
  return {
    matchId: String(tl.match_id), sport: "football", home: { id: tl.home.name, name: tl.home.name }, away: { id: tl.away.name, name: tl.away.name },
    imminence: tl.imminence[ii]!, danger: tl.danger[ii] as [number, number], leverage: tl.leverage[ii] as [number, number], confidence: tl.confidence[ii]!,
    triggers: tl.triggers.filter((t) => t.w >= w && t.w < w + tl.step_s).map((t) => ({
      type: t.type as TriggerType, team: t.team, w: t.w,
      ...(t.p_goal !== undefined ? { pGoal: t.p_goal } : {}), ...(t.lev !== undefined ? { lev: t.lev } : {}), ...(t.hs !== undefined ? { hs: t.hs } : {}),
      ...(t.type === "goal_now" && night ? { tableSwing: tableSwingAt(night, t.w) } : {}),
    })),
    ...(tableLev ? { tableLeverage: tableLev } : {}),
  };
}

const involves = (tl: Timeline, team: string) => tl.home.name === team || tl.away.name === team;

/** Time at which the moment would reach the screen without help (before stream delay). */
export function bigMoments(team: string, matches: Timeline[], night?: Night): Big[] {
  const out: Big[] = [];
  const tIdx = night ? night.teams.indexOf(team) : -1;
  for (const tl of matches) {
    const id = String(tl.match_id);
    if (involves(tl, team)) {
      const goalTimes = tl.moments.filter((m) => m.type === "goal" || m.type === "own_goal").map((m) => m.w);
      for (const m of tl.moments) {
        if (m.type === "red_card") out.push({ w: m.w, matchId: id, kind: "red" });
        else if (m.type === "goal" || m.type === "own_goal") out.push({ w: m.w, matchId: id, kind: "goal" });
        else if (m.type === "big_chance" && !goalTimes.some((g) => Math.abs(g - m.w) < 2)) out.push({ w: m.w, matchId: id, kind: "chance" });
      }
      for (const t of tl.triggers) {
        if (t.type === "penalty_awarded") out.push({ w: t.w, matchId: id, kind: "penalty" });
        else if ((t.type === "free_kick_danger" || t.type === "corner_awarded") && t.hs && t.kick_w != null) out.push({ w: t.kick_w, matchId: id, kind: "setpiece" });
      }
    } else if (night && tIdx >= 0) {
      for (const m of tl.moments) {
        if (m.type !== "goal" && m.type !== "own_goal") continue;
        const k = PARAMS.tableWindowS, st = night.table.stake, step = night.table.step_s;
        const a = st[Math.max(0, Math.floor(m.w / step) - k)]![tIdx]!, b = st[Math.min(st.length - 1, Math.floor(m.w / step) + k)]![tIdx]!;
        if (Math.abs(b - a) >= PARAMS.tableMoveX) out.push({ w: m.w, matchId: id, kind: "table" });
      }
    }
  }
  return out.sort((x, y) => x.w - y.w);
}

const OUTCOME_TOKENS = /goal|score|win|red/i;
const toAlert = (d: Decision, kickW: Map<string, number | null>): Alert => ({
  w: d.t, matchId: d.matchId, tier: d.tier, momentId: d.momentId, copyKey: d.copyKey, trig: d.triggerType, hs: d.highStakes === true, kickW: kickW.get(d.momentId) ?? null,
  revealsOutcome: OUTCOME_TOKENS.test(d.copyKey.replace(/^t\d\.\w+\./, "").replace(/\.(followed|rival|player|table|other)$/, "")) && !d.copyKey.endsWith(".now"),
});

export function runJaldi(team: string, kind: PersonaKind, matches: Timeline[], cfg: EngineConfig, night?: Night, appetite: Appetite = "big"): Alert[] {
  const profile = profileFor(team, appetite, cfg), ctx = contextFor(kind, team, matches);
  const step = matches[0]!.step_s, end = Math.max(...matches.map((m) => m.end_wall_s));
  const kickW = new Map<string, number | null>();
  for (const m of matches) for (const t of m.triggers) kickW.set(`${m.match_id}:${t.type}:${t.team}:${Math.round(t.w)}`, t.kick_w ?? null);
  let st = initialState();
  const alerts: Alert[] = [];
  for (let i = 0; i * step < end; i++) {
    const w = i * step;
    const out = tick({ t: w, frames: matches.map((m) => frameAt(m, i, w, night)), profile, context: ctx }, st, cfg);
    st = out.state;
    for (const d of out.emitted) alerts.push(toAlert(d, kickW));
  }
  return alerts;
}

/** Baseline 1: notify on every goal/red card and kick-off/half-time/full-time of followed matches, after it happens. */
export function runEveryEvent(team: string, matches: Timeline[]): Alert[] {
  const out: Alert[] = [];
  const mk = (id: string, w: number, copyKey: string, reveals: boolean, key: string): Alert => ({ w, matchId: id, tier: 1, momentId: `${id}:${key}`, copyKey, revealsOutcome: reveals, trig: copyKey, hs: false, kickW: null });
  for (const tl of matches.filter((m) => involves(m, team))) {
    const id = String(tl.match_id);
    out.push(mk(id, 0, "ko", false, "ko"), mk(id, tl.p1_len_s, "ht", true, "ht"), mk(id, tl.end_wall_s, "ft", true, "ft"));
    for (const m of tl.moments.filter((x) => x.type !== "big_chance")) out.push(mk(id, m.w, m.type, true, String(m.w)));
  }
  return out.sort((a, b) => a.w - b.w);
}

/** Baseline 2: after minute 75, alert once per match when the margin is at most one goal. */
export function runCloseGame(matches: Timeline[]): Alert[] {
  const out: Alert[] = [];
  for (const tl of matches) {
    for (let i = 0; i < tl.period.length; i++) {
      if (tl.period[i] === 2 && tl.tp[i]! >= 30 * 60 && Math.abs(tl.score[i]![0]! - tl.score[i]![1]!) <= 1) {
        out.push({ w: i * tl.step_s, matchId: String(tl.match_id), tier: 1, momentId: `${tl.match_id}:close`, copyKey: "close", revealsOutcome: false, trig: "close", hs: false, kickW: null });
        break;
      }
    }
  }
  return out;
}

/** Random baseline: the same number of alerts as Jaldi, at uniformly random times in randomly chosen matches of the night. */
export function runRandom(n: number, matches: Timeline[], rnd: () => number): Alert[] {
  const end = Math.max(...matches.map((m) => m.end_wall_s));
  return Array.from({ length: n }, (_, k) => {
    const m = matches[Math.floor(rnd() * matches.length)]!;
    return { w: rnd() * end, matchId: String(m.match_id), tier: 1, momentId: `r${k}`, copyKey: "random", revealsOutcome: false, trig: "random", hs: false, kickW: null };
  }).sort((a, b) => a.w - b.w);
}

export interface Counts {
  alerts: number; matches: number; alertsHit: number; bigAlertable: number; bigCaughtAdvance: number; bigCaughtScreen: number; leadTimes: number[];
  silentFracSum: number; runs: number; outcomeRevealing: number; tiers: [number, number, number, number]; t3Excess: number;
  byTrigger: Record<string, number>; spHigh: number; spLow: number; preLeads: Record<string, number[]>;
}
export const emptyCounts = (): Counts => ({ alerts: 0, matches: 0, alertsHit: 0, bigAlertable: 0, bigCaughtAdvance: 0, bigCaughtScreen: 0, leadTimes: [], silentFracSum: 0, runs: 0, outcomeRevealing: 0, tiers: [0, 0, 0, 0], t3Excess: 0, byTrigger: {}, spHigh: 0, spLow: 0, preLeads: {} });

export function score(alerts: Alert[], big: Big[], matches: Timeline[], ctx: Context, nightDurationS: number): Counts {
  const c = emptyCounts();
  const delay = PARAMS.delayS[ctx.source];
  const watched = ctx.mode.kind === "watching" ? ctx.mode.matchId : undefined;
  const alertable = big.filter((b) => b.matchId !== watched);
  c.alerts = alerts.length; c.matches = matches.length; c.runs = 1; c.bigAlertable = alertable.length;
  // an alert is justified if a big moment of the same match falls within [alert - 10 s, alert + horizon] (the 10 s lets a post-event 'now' alert count its own moment)
  c.alertsHit = alerts.filter((a) => big.some((b) => b.matchId === a.matchId && b.w >= a.w - 10 && b.w - a.w <= PARAMS.horizonS)).length;
  for (const b of alertable) {
    const near = alerts.filter((a) => a.matchId === b.matchId && b.w - a.w <= PARAMS.horizonS);
    const adv = near.filter((a) => b.w - a.w >= PARAMS.leadMinS);
    if (adv.length) { c.bigCaughtAdvance++; c.leadTimes.push(b.w - Math.max(...adv.map((a) => a.w))); }
    // caught before it reaches the fan's screen: the alert plus the time to switch lands before the moment arrives on screen
    if (near.some((a) => a.w + PARAMS.switchS <= b.w + delay)) c.bigCaughtScreen++;
  }
  c.silentFracSum = Math.max(0, 1 - (alerts.length * PARAMS.activeAlertS) / nightDurationS);
  c.outcomeRevealing = alerts.filter((a) => a.revealsOutcome).length;
  for (const a of alerts) {
    c.tiers[a.tier]!++;
    c.byTrigger[a.trig] = (c.byTrigger[a.trig] ?? 0) + 1;
    if (a.trig === "corner_awarded" || a.trig === "free_kick_danger") { if (a.hs) c.spHigh++; else c.spLow++; }
    if (a.kickW !== null) (c.preLeads[a.trig] ??= []).push(a.kickW - a.w);
  }
  c.t3Excess = Math.max(0, c.tiers[3] - 1);
  return c;
}

export function merge(a: Counts, b: Counts): Counts {
  const byTrigger: Record<string, number> = { ...a.byTrigger };
  for (const [k, v] of Object.entries(b.byTrigger)) byTrigger[k] = (byTrigger[k] ?? 0) + v;
  const preLeads: Record<string, number[]> = { ...a.preLeads };
  for (const [k, v] of Object.entries(b.preLeads)) preLeads[k] = [...(preLeads[k] ?? []), ...v];
  return {
    alerts: a.alerts + b.alerts, matches: a.matches + b.matches, alertsHit: a.alertsHit + b.alertsHit, bigAlertable: a.bigAlertable + b.bigAlertable,
    bigCaughtAdvance: a.bigCaughtAdvance + b.bigCaughtAdvance, bigCaughtScreen: a.bigCaughtScreen + b.bigCaughtScreen, leadTimes: [...a.leadTimes, ...b.leadTimes],
    silentFracSum: a.silentFracSum + b.silentFracSum, runs: a.runs + b.runs, outcomeRevealing: a.outcomeRevealing + b.outcomeRevealing,
    tiers: a.tiers.map((x, i) => x + b.tiers[i]!) as Counts["tiers"], t3Excess: a.t3Excess + b.t3Excess, byTrigger, spHigh: a.spHigh + b.spHigh, spLow: a.spLow + b.spLow, preLeads,
  };
}

const median = (xs: number[]): number => { if (!xs.length) return NaN; const s = [...xs].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2; };
export function summarize(c: Counts) {
  const prec = c.alerts ? c.alertsHit / c.alerts : NaN;
  const adv = c.bigAlertable ? c.bigCaughtAdvance / c.bigAlertable : NaN, scr = c.bigAlertable ? c.bigCaughtScreen / c.bigAlertable : NaN;
  return {
    alerts: c.alerts, alerts_per_match: c.alerts / Math.max(1, c.matches), precision: prec, recall_in_advance: adv, recall_before_screen: scr,
    median_lead_s: median(c.leadTimes), silent_share: c.silentFracSum / Math.max(1, c.runs), outcome_revealing_share: c.alerts ? c.outcomeRevealing / c.alerts : 0,
    big_moments: c.bigAlertable, tiers: c.tiers, t3_excess: c.t3Excess, runs: c.runs, by_trigger: c.byTrigger,
    set_piece_alerts: { high_stakes: c.spHigh, low_stakes: c.spLow, high_share: c.spHigh + c.spLow ? c.spHigh / (c.spHigh + c.spLow) : NaN },
    pre_moment_lead_s: Object.fromEntries(Object.entries(c.preLeads).map(([k, v]) => [k, { n: v.length, median: median(v) }])),
  };
}

export type Over = { busy?: number; watchOff?: number; t1?: number; matchLevRef?: number; tableLevRef?: number };
export const withCfg = (o: Over): EngineConfig => {
  const b = DEFAULT_CONFIG;
  const busy = o.busy ?? b.basePrice.busy, t1 = o.t1 ?? b.tierMargins.t1;
  const watchOff = o.watchOff ?? b.basePrice.watching - b.basePrice.busy;
  return {
    ...b, matchLevRef: o.matchLevRef ?? b.matchLevRef, tableLevRef: o.tableLevRef ?? b.tableLevRef,
    basePrice: { ...b.basePrice, busy, watching: busy + watchOff, meeting: busy + (b.basePrice.meeting - b.basePrice.busy) },
    tierMargins: { t1, t2: t1 + (b.tierMargins.t2 - b.tierMargins.t1), t3: t1 + (b.tierMargins.t3 - b.tierMargins.t1) },
  };
};
