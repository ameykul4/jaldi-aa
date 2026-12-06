import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_CONFIG, type Appetite, type EngineConfig } from "../src/index";
import {
  PARAMS, PERSONA_LABEL, bigMoments, contextFor, emptyCounts, loadIndex, loadNight, loadTimeline, merge, runCloseGame, runEveryEvent, runJaldi, runRandom,
  score, summarize, withCfg, type Counts, type Over, type PersonaKind,
} from "./backtest-lib";

const mode = process.argv[2] ?? "calibrate";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "../../../pipeline/reports");
const idx = loadIndex();
const PERSONAS: PersonaKind[] = ["night_owl", "office", "multi_game"];
const MAX_ALERTS_PER_MATCH = 3;
const lcg = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
type Sys = "jaldi" | "every_event" | "close_game" | "random";

interface NightRun { id: string; counts: Record<string, Counts> }

/** Runs every night x followed team x persona with a given system; returns counts keyed "system|persona". */
function runNights(ids: string[], systems: Sys[], cfg: EngineConfig, appetite: Appetite = "big"): NightRun[] {
  const rnd = lcg(42);
  return ids.map((nid) => {
    const night = loadNight(nid), matches = night.match_ids.map(loadTimeline), counts: Record<string, Counts> = {};
    const dur = Math.max(...matches.map((m) => m.end_wall_s));
    for (const team of night.teams) {
      const big = bigMoments(team, matches, night);
      for (const p of PERSONAS) {
        const ctx = contextFor(p, team, matches);
        const jaldi = runJaldi(team, p, matches, cfg, night, appetite);
        const by: Record<Sys, () => Counts> = {
          jaldi: () => score(jaldi, big, matches, ctx, dur),
          every_event: () => score(runEveryEvent(team, matches), big, matches, ctx, dur),
          close_game: () => score(runCloseGame(matches), big, matches, ctx, dur),
          // average of 20 random draws with the same number of alerts as Jaldi (a real count; mean taken by summing 20 runs)
          random: () => { let c = emptyCounts(); for (let k = 0; k < 20; k++) c = merge(c, score(runRandom(jaldi.length, matches, rnd), big, matches, ctx, dur)); return c; },
        };
        for (const s of systems) { const k = `${s}|${p}`; counts[k] = merge(counts[k] ?? emptyCounts(), by[s]()); }
      }
    }
    return { id: nid, counts };
  });
}
const pool = (runs: NightRun[], key: string): Counts => runs.reduce((c, n) => merge(c, n.counts[key] ?? emptyCounts()), emptyCounts());

function objective(cfg: EngineConfig) {
  const runs = runNights(idx.nights_tourval, ["jaldi"], cfg);
  let all = emptyCounts();
  for (const p of PERSONAS) all = merge(all, pool(runs, `jaldi|${p}`));
  const perPersona = PERSONAS.map((p) => summarize(pool(runs, `jaldi|${p}`)));
  const s = summarize(all);
  const feasible = perPersona.every((x) => x.alerts_per_match <= MAX_ALERTS_PER_MATCH) && s.outcome_revealing_share === 0 && s.t3_excess === 0;
  return { s, feasible };
}

function calibrate() {
  const rows: { over: Over; s: ReturnType<typeof summarize>; feasible: boolean }[] = [];
  const evalOver = (over: Over) => { const r = objective(withCfg(over)); rows.push({ over, ...r }); return r; };
  for (const busy of [0.02, 0.05, 0.08, 0.12, 0.2, 0.3])
    for (const t1 of [0, 0.1, 0.2])
      for (const matchLevRef of [0.01, 0.02, 0.04, 0.08, 0.16])
        for (const tableLevRef of [0.05, 0.1, 0.25, 0.5]) evalOver({ busy, t1, matchLevRef, tableLevRef });
  const better = (a: typeof rows[number], b: typeof rows[number]) =>
    a.s.recall_before_screen > b.s.recall_before_screen || (a.s.recall_before_screen === b.s.recall_before_screen && a.s.precision > b.s.precision);
  let best = rows.filter((r) => r.feasible).sort((a, b) => (better(a, b) ? -1 : 1))[0]!;
  // second pass: the watching-mode price offset, at the best first-pass config
  for (const watchOff of [0.05, 0.1, 0.23, 0.4, 0.6]) evalOver({ ...best.over, watchOff });
  best = rows.filter((r) => r.feasible).sort((a, b) => (better(a, b) ? -1 : 1))[0]!;
  const chosen = { ...best.over, watchOff: best.over.watchOff ?? DEFAULT_CONFIG.basePrice.watching - DEFAULT_CONFIG.basePrice.busy };
  const edge = (k: keyof Over, vals: number[]) => { const v = chosen[k]; return v !== undefined && (v === Math.min(...vals) || v === Math.max(...vals)); };
  const res = {
    objective: "max recall_before_screen (pooled personas, tournament-validation nights) s.t. alerts/match <= 3 per persona, 0 outcome-revealing, T3 <= 1 per night",
    n_nights: idx.nights_tourval.length, n_configs: rows.length, chosen, chosen_metrics: best.s,
    on_grid_edge: { busy: edge("busy", [0.02, 0.3]), t1: edge("t1", [0, 0.2]), matchLevRef: edge("matchLevRef", [0.01, 0.16]), tableLevRef: edge("tableLevRef", [0.05, 0.5]) },
    default_metrics: objective(DEFAULT_CONFIG).s, top10: rows.filter((r) => r.feasible).sort((a, b) => (better(a, b) ? -1 : 1)).slice(0, 10).map((r) => ({ over: r.over, recall_before_screen: r.s.recall_before_screen, precision: r.s.precision, apm: r.s.alerts_per_match })),
  };
  writeFileSync(join(OUT, "07_calibration.json"), JSON.stringify(res, null, 1));
  console.log(JSON.stringify({ chosen, metrics: best.s, edge: res.on_grid_edge, n: rows.length }, null, 1));
}

function bootstrapCI(nights: NightRun[], sys: string, persona: string, metric: (s: ReturnType<typeof summarize>) => number, n = 1000) {
  const r = lcg(42), vals: number[] = [], k = `${sys}|${persona}`;
  for (let b = 0; b < n; b++) { let c = emptyCounts(); for (let i = 0; i < nights.length; i++) c = merge(c, nights[Math.floor(r() * nights.length)]!.counts[k]!); vals.push(metric(summarize(c))); }
  vals.sort((a, b) => a - b);
  return [vals[Math.floor(0.025 * n)]!, vals[Math.floor(0.975 * n)]!];
}

function test(chosen: Over) {
  const cfg = withCfg(chosen);
  const systems: Sys[] = ["jaldi", "every_event", "close_game", "random"];
  const nights = runNights(idx.nights_test, systems, cfg);
  const nightMatchIds = new Set(idx.nights_test.flatMap((id) => loadNight(id).match_ids));
  const single: Record<string, Counts> = { jaldi: emptyCounts(), every_event: emptyCounts(), close_game: emptyCounts(), random: emptyCounts() };
  const rnd = lcg(43);
  for (const mid of idx.test.filter((m) => !nightMatchIds.has(m))) {
    const tl = loadTimeline(mid), team = tl.home.name, big = bigMoments(team, [tl]), ctx = contextFor("office", team, [tl]);
    const j = runJaldi(team, "office", [tl], cfg);
    single.jaldi = merge(single.jaldi!, score(j, big, [tl], ctx, tl.end_wall_s));
    single.every_event = merge(single.every_event!, score(runEveryEvent(team, [tl]), big, [tl], ctx, tl.end_wall_s));
    single.close_game = merge(single.close_game!, score(runCloseGame([tl]), big, [tl], ctx, tl.end_wall_s));
    for (let k = 0; k < 20; k++) single.random = merge(single.random!, score(runRandom(j.length, [tl], rnd), big, [tl], ctx, tl.end_wall_s));
  }
  const M: [string, (s: ReturnType<typeof summarize>) => number][] = [["alerts_per_match", (s) => s.alerts_per_match], ["precision", (s) => s.precision], ["recall_in_advance", (s) => s.recall_in_advance], ["recall_before_screen", (s) => s.recall_before_screen], ["silent_share", (s) => s.silent_share]];
  const groups: Record<string, unknown> = {};
  for (const p of PERSONAS) for (const sys of systems) {
    const c = pool(nights, `${sys}|${p}`), s = summarize(c);
    groups[`${sys}|${p}`] = { ...s, ci95: Object.fromEntries(M.map(([n, f]) => [n, bootstrapCI(nights, sys, p, f)])) };
  }
  const lift: Record<string, unknown> = {};
  for (const p of PERSONAS) {
    const j = groups[`jaldi|${p}`] as ReturnType<typeof summarize>, rd = groups[`random|${p}`] as ReturnType<typeof summarize>, ev = groups[`every_event|${p}`] as ReturnType<typeof summarize>, cg = groups[`close_game|${p}`] as ReturnType<typeof summarize>;
    const ratio = (a: number, b: number) => (b > 0 ? a / b : NaN);
    lift[p] = { precision_vs_random: ratio(j.precision, rd.precision), recall_before_screen_vs_random: ratio(j.recall_before_screen, rd.recall_before_screen),
      precision_vs_every_event: ratio(j.precision, ev.precision), recall_before_screen_vs_every_event: ratio(j.recall_before_screen, ev.recall_before_screen),
      precision_vs_close_game: ratio(j.precision, cg.precision), recall_before_screen_vs_close_game: ratio(j.recall_before_screen, cg.recall_before_screen) };
  }
  const result = { chosen, params: PARAMS, personas: PERSONA_LABEL, n_nights: nights.length, big_moment_definition: "goals, penalties awarded, red cards, high-stakes set pieces, big chances (xG>=0.3), table swings (|dP(qualify)|>=0.10); fixed before tuning (STATE A1)",
    groups, lift, single_match_office: Object.fromEntries(Object.entries(single).map(([k, v]) => [k, summarize(v)])) };
  writeFileSync(join(OUT, "07_backtest.json"), JSON.stringify(result, null, 1));
  console.log(JSON.stringify({ chosen, lift }, null, 1));
}

// third pass: widen the grid where the optimum sat on an edge (t1 and tableLevRef), holding the rest at the previous optimum
function refine() {
  const prev = JSON.parse(readFileSync(join(OUT, "07_calibration.json"), "utf8"));
  const base = prev.chosen as Over;
  const rows: { over: Over; s: ReturnType<typeof summarize>; feasible: boolean }[] = [];
  for (const t1 of [0.2, 0.3, 0.4, 0.6])
    for (const tableLevRef of [0.5, 1, 2, 4])
      for (const matchLevRef of [0.04, 0.08, 0.16]) { const over = { ...base, t1, tableLevRef, matchLevRef }; rows.push({ over, ...objective(withCfg(over)) }); }
  const ok = rows.filter((r) => r.feasible).sort((a, b) => b.s.recall_before_screen - a.s.recall_before_screen || b.s.precision - a.s.precision);
  // Design constraint (documented in STATE): the unconstrained optimum drifts to the grid edge (table term effectively off).
  // Table-awareness is a core product claim, so the chosen config keeps tableLevRef <= 1; the unconstrained optimum is reported alongside.
  const unconstrained = ok[0]!;
  const best = ok.find((r) => (r.over.tableLevRef ?? 0.25) <= 1)!;
  const edge = (k: keyof Over, vals: number[]) => { const v = best.over[k]; return v !== undefined && (v === Math.min(...vals) || v === Math.max(...vals)); };
  const res = { ...prev, refine_pass: { n_configs: rows.length, grid: { t1: [0.2, 0.3, 0.4, 0.6], tableLevRef: [0.5, 1, 2, 4], matchLevRef: [0.04, 0.08, 0.16] } },
    chosen: best.over, chosen_metrics: best.s, unconstrained: { over: unconstrained.over, metrics: unconstrained.s }, on_grid_edge_after_refine: { t1: edge("t1", [0.2, 0.6]), tableLevRef: edge("tableLevRef", [0.5, 4]), matchLevRef: edge("matchLevRef", [0.04, 0.16]) } };
  writeFileSync(join(OUT, "07_calibration.json"), JSON.stringify(res, null, 1));
  console.log(JSON.stringify({ chosen: best.over, recall_before_screen: best.s.recall_before_screen, precision: best.s.precision, apm: best.s.alerts_per_match, edge: res.on_grid_edge_after_refine }, null, 1));
}

/**
 * CR-3 alert appetite. For each preset, pick the price/T1-T2 margin scale on TOURNAMENT-VALIDATION nights whose mean alerts/match
 * (pooled over the three personas) is closest to the human's target, subject to 0 outcome-revealing alerts and T3 <= 1 per night.
 * Then evaluate each chosen preset once on test. Output: pipeline/reports/07_appetite.json.
 */
function appetite() {
  const prev = JSON.parse(readFileSync(join(OUT, "07_calibration.json"), "utf8"));
  const base: EngineConfig = withCfg(prev.chosen as Over);
  const TARGET = { hooked: 6.5 };
  const grid = [1, 0.8, 0.65, 0.5, 0.4, 0.3, 0.25, 0.2, 0.15, 0.1, 0.07, 0.05];
  const val: Record<string, unknown> = {}, chosen: Record<string, number> = { big: 1 };
  const evalScale = (a: Appetite, scale: number, ids: string[], systems: Sys[] = ["jaldi"]) => {
    const cfg: EngineConfig = { ...base, appetite: { ...base.appetite, [a]: { ...base.appetite[a], scale } } };
    const runs = runNights(ids, systems, cfg, a);
    let all = emptyCounts(); for (const p of PERSONAS) all = merge(all, pool(runs, `jaldi|${p}`));
    return { runs, all: summarize(all), per: Object.fromEntries(PERSONAS.map((p) => [p, summarize(pool(runs, `jaldi|${p}`))])) };
  };
  for (const a of ["balanced", "hooked"] as const) {
    const rows = grid.map((scale) => { const r = evalScale(a, scale, idx.nights_tourval); return { scale, apm: r.all.alerts_per_match, prec: r.all.precision, rbs: r.all.recall_before_screen, rev: r.all.outcome_revealing_share, t3x: r.all.t3_excess, per: Object.fromEntries(Object.entries(r.per).map(([k, v]) => [k, v.alerts_per_match])) }; });
    const ok = rows.filter((r) => r.rev === 0 && r.t3x === 0);
    // balanced = the scale that catches the most big moments before the screen; hooked = the human's 6-7 alerts per match for the
    // casual multitasker (office persona: busy, streaming), i.e. office alerts/match closest to 6.5
    const best = a === "balanced"
      ? [...ok].sort((x, y) => y.rbs - x.rbs || y.prec - x.prec)[0]!
      : [...ok].sort((x, y) => Math.abs(x.per.office! - TARGET.hooked) - Math.abs(y.per.office! - TARGET.hooked))[0]!;
    chosen[a] = best.scale; val[a] = { rule: a === "balanced" ? "max recall_before_screen (pooled)" : "office alerts/match closest to 6.5", grid: rows, chosen: best };
    console.log(a, "-> scale", best.scale, "val apm", best.apm.toFixed(2), "office", best.per.office!.toFixed(2), "prec", best.prec.toFixed(3), "rbs", best.rbs.toFixed(3));
  }
  if (process.env.VAL_ONLY === "1") { for (const a of ["balanced", "hooked"]) console.log(a, JSON.stringify((val[a] as { grid: unknown[] }).grid)); const b = evalScale("big", 1, idx.nights_tourval); console.log("VAL big", b.all.alerts_per_match.toFixed(2), b.all.precision.toFixed(3), b.all.recall_before_screen.toFixed(3)); return; }
  const test: Record<string, unknown> = {};
  for (const a of ["big", "balanced", "hooked"] as const) {
    const r = evalScale(a, chosen[a]!, idx.nights_test, ["jaldi", "every_event"]);
    const ev = (p: string) => summarize(pool(r.runs, `every_event|${p}`));
    test[a] = { scale: chosen[a], pooled: r.all, per_persona: r.per, every_event: Object.fromEntries(PERSONAS.map((p) => [p, ev(p)])) };
    console.log("TEST", a, Object.fromEntries(PERSONAS.map((p) => [p, { apm: +r.per[p]!.alerts_per_match.toFixed(2), prec: +r.per[p]!.precision.toFixed(3), rbs: +r.per[p]!.recall_before_screen.toFixed(3), rev: r.per[p]!.outcome_revealing_share }])));
  }
  writeFileSync(join(OUT, "07_appetite.json"), JSON.stringify({ method: "scale chosen on tournament-validation nights (closest mean alerts/match to target, 0 outcome-revealing, T3<=1/night); test evaluated once", chosen, validation: val, test }, null, 1));
}

/** Compact app export of the appetite test results (office + multi-game personas, Jaldi per preset and the every-event baseline). */
function appetiteExport() {
  const r = JSON.parse(readFileSync(join(OUT, "07_appetite.json"), "utf8"));
  const keep = (x: Record<string, number>) => ({ alerts_per_match: x.alerts_per_match, precision: x.precision, recall_before_screen: x.recall_before_screen, outcome_revealing_share: x.outcome_revealing_share });
  const test: Record<string, Record<string, unknown>> = {};
  for (const a of ["big", "balanced", "hooked"]) test[a] = Object.fromEntries(["office", "multi_game"].map((p) => [p, keep(r.test[a].per_persona[p])]));
  test.every_event = Object.fromEntries(["office", "multi_game"].map((p) => [p, keep(r.test.big.every_event[p])]));
  const out = { source: "pipeline/reports/07_appetite.json (scripts/backtest.ts appetite)", n_nights: idx.nights_test.length, chosen: r.chosen,
    validation_office_alerts_per_match: { balanced: r.validation.balanced.chosen.per.office, hooked: r.validation.hooked.chosen.per.office }, test };
  writeFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../../app/public/data/appetite.json"), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out.test));
}

if (mode === "calibrate") calibrate();
else if (mode === "appetite") { appetite(); appetiteExport(); }
else if (mode === "appetite-export") appetiteExport();
else if (mode === "refine") refine();
else test(JSON.parse(process.argv[3] ?? "{}") as Over);
