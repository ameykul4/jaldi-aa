import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_CONFIG, type EngineConfig } from "../src/index";
import {
  PARAMS, PERSONA_LABEL, bigMoments, contextFor, emptyCounts, loadIndex, loadNight, loadTimeline, merge, runCloseGame, runEveryEvent, runJaldi,
  score, summarize, withCfg, type Counts, type PersonaKind, type Timeline,
} from "./backtest-lib";

const mode = process.argv[2] ?? "calibrate";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "../../../pipeline/reports");
const idx = loadIndex();
const rnd = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

// ---------- validation calibration (club matches only; office fan follows the home team) ----------
function validationCounts(cfg: EngineConfig): Counts {
  let c = emptyCounts();
  for (const mid of idx.val) {
    const tl = loadTimeline(mid);
    const team = tl.home.name;
    const alerts = runJaldi(team, "office", [tl], cfg);
    const big = bigMoments(team, [tl]);
    c = merge(c, score(alerts, big, [tl], contextFor("office", team, [tl]), tl.end_wall_s, "jaldi"));
  }
  return c;
}

const MAX_ALERTS_PER_MATCH = 3;
function calibrate() {
  const grid: { busy: number; t1: number; matchLevRef: number; s: ReturnType<typeof summarize> }[] = [];
  for (const busy of [0.05, 0.1, 0.2, 0.3, 0.4, 0.6])
    for (const t1 of [0, 0.1, 0.2])
      for (const matchLevRef of [0.01, 0.02, 0.04]) {
        const s = summarize(validationCounts(withCfg({ busy, t1, matchLevRef })));
        grid.push({ busy, t1, matchLevRef, s });
      }
  const ok = grid.filter((g) => g.s.alerts_per_match <= MAX_ALERTS_PER_MATCH && Number.isFinite(g.s.f1));
  ok.sort((a, b) => b.s.f1 - a.s.f1);
  const best = ok[0]!;
  const baseline = { every: emptyCounts(), close: emptyCounts() };
  for (const mid of idx.val) {
    const tl = loadTimeline(mid), team = tl.home.name, big = bigMoments(team, [tl]), ctx = contextFor("office", team, [tl]);
    baseline.every = merge(baseline.every, score(runEveryEvent(team, [tl]), big, [tl], ctx, tl.end_wall_s, "baseline"));
    baseline.close = merge(baseline.close, score(runCloseGame([tl]), big, [tl], ctx, tl.end_wall_s, "baseline"));
  }
  return { grid, best, validation_baselines: { every_event: summarize(baseline.every), close_game: summarize(baseline.close) } };
}

// ---------- final evaluation on the held-out test set ----------
interface NightRun { id: string; counts: Record<string, Counts> }

function evaluate(cfg: EngineConfig) {
  const personas: PersonaKind[] = ["night_owl", "office", "multi_game"];
  const key = (sys: string, p: string) => `${sys}|${p}`;
  const nights: NightRun[] = [];
  const nightMatchIds = new Set<number>();
  for (const nid of idx.nights) {
    const night = loadNight(nid);
    night.match_ids.forEach((m) => nightMatchIds.add(m));
    const matches = night.match_ids.map(loadTimeline);
    const counts: Record<string, Counts> = {};
    const dur = Math.max(...matches.map((m) => m.end_wall_s));
    for (const team of night.teams) {
      const big = bigMoments(team, matches, night);
      for (const p of personas) {
        const ctx = contextFor(p, team, matches);
        const sets: Record<string, ReturnType<typeof runJaldi>> = {
          jaldi: runJaldi(team, p, matches, cfg, night), every_event: runEveryEvent(team, matches), close_game: runCloseGame(matches),
        };
        for (const [sys, alerts] of Object.entries(sets)) {
          const k = key(sys, p);
          counts[k] = merge(counts[k] ?? emptyCounts(), score(alerts, big, matches, ctx, dur, sys === "jaldi" ? "jaldi" : "baseline"));
        }
      }
    }
    nights.push({ id: nid, counts });
  }
  // single-match nights: office fan follows the home team of every other test match
  const single: Record<string, Counts> = { jaldi: emptyCounts(), every_event: emptyCounts(), close_game: emptyCounts() };
  for (const mid of idx.test.filter((m) => !nightMatchIds.has(m))) {
    const tl = loadTimeline(mid), team = tl.home.name, big = bigMoments(team, [tl]), ctx = contextFor("office", team, [tl]);
    const sets = { jaldi: runJaldi(team, "office", [tl], cfg), every_event: runEveryEvent(team, [tl]), close_game: runCloseGame([tl]) };
    for (const [sys, alerts] of Object.entries(sets)) single[sys] = merge(single[sys]!, score(alerts, big, [tl], ctx, tl.end_wall_s, "baseline"));
  }
  return { nights, single };
}

function bootstrapCI(nights: NightRun[], sys: string, persona: string, metric: (s: ReturnType<typeof summarize>) => number, n = 1000) {
  const r = rnd(42), vals: number[] = [];
  const k = `${sys}|${persona}`;
  for (let b = 0; b < n; b++) {
    let c = emptyCounts();
    for (let i = 0; i < nights.length; i++) c = merge(c, nights[Math.floor(r() * nights.length)]!.counts[k]!);
    vals.push(metric(summarize(c)));
  }
  vals.sort((a, b) => a - b);
  return [vals[Math.floor(0.025 * n)]!, vals[Math.floor(0.975 * n)]!];
}

if (mode === "calibrate") {
  const res = calibrate();
  writeFileSync(join(OUT, "07_calibration.json"), JSON.stringify(res, null, 1));
  const b = res.best;
  console.log("BEST (validation, F1 s.t. alerts/match <=", MAX_ALERTS_PER_MATCH, "):", { busy: b.busy, t1: b.t1, matchLevRef: b.matchLevRef }, b.s);
  console.log("validation baselines:", res.validation_baselines);
} else {
  const chosen = JSON.parse(process.argv[3] ?? "{}") as { busy: number; t1: number; matchLevRef: number };
  const cfg = withCfg(chosen);
  const { nights, single } = evaluate(cfg);
  const personas = ["night_owl", "office", "multi_game"];
  const systems = ["jaldi", "every_event", "close_game"];
  const result: Record<string, unknown> = { chosen, params: PARAMS, personas: PERSONA_LABEL, n_nights: nights.length, groups: {}, single_match_office: {} };
  const metrics: [string, (s: ReturnType<typeof summarize>) => number][] = [["alerts_per_match", (s) => s.alerts_per_match], ["precision_ahead", (s) => s.precision_ahead], ["recall_in_time", (s) => s.recall_in_time], ["silent_share", (s) => s.silent_share]];
  for (const p of personas) for (const sys of systems) {
    let c = emptyCounts();
    for (const n of nights) c = merge(c, n.counts[`${sys}|${p}`]!);
    const s = summarize(c);
    const ci = Object.fromEntries(metrics.map(([name, f]) => [name, bootstrapCI(nights, sys, p, f)]));
    (result.groups as Record<string, unknown>)[`${sys}|${p}`] = { ...s, ci95: ci };
  }
  for (const sys of systems) (result.single_match_office as Record<string, unknown>)[sys] = summarize(single[sys]!);
  const demo = nights.find((n) => n.id.startsWith("WC22") && n.id.includes("Jap"));
  result.demo_night = demo ? Object.fromEntries(Object.entries(demo.counts).map(([k, c]) => [k, summarize(c)])) : null;
  writeFileSync(join(OUT, "07_backtest.json"), JSON.stringify(result, null, 1));
  console.log(JSON.stringify(result, null, 1).slice(0, 6000));
}
