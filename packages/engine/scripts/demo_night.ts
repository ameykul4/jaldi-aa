// Prints the engine's alerts on the real demo night (exported signals) for several fan setups. Evidence for CR-1 B4.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_CONFIG, initialState, tick, type Context, type SignalFrame, type TriggerType } from "../src/index";
import { profileFor } from "./backtest-lib";

const D = join(dirname(fileURLToPath(import.meta.url)), "../../../app/public/data/demo");
const J = (f: string) => JSON.parse(readFileSync(join(D, f), "utf8"));
const tls = [J("ch1_signals.json"), J("ch2_signals.json")], table = J("group_e_table.json");
const TEAMS = ["Japan", "Spain", "Costa Rica", "Germany"];
const frameAt = (tl: any, w: number): SignalFrame => ({
  matchId: String(tl.match_id), sport: "football", home: { id: tl.home.name, name: tl.home.name }, away: { id: tl.away.name, name: tl.away.name },
  imminence: tl.imminence[w] ?? 0, danger: tl.danger[w], leverage: tl.leverage[w], confidence: tl.confidence[w] ?? 1,
  triggers: tl.triggers.filter((t: any) => t.w >= w && t.w < w + 1).map((t: any) => ({ type: t.type as TriggerType, team: t.team, w: t.w, pGoal: t.p_goal, lev: t.lev, hs: t.hs, ...(t.type === "goal_now" ? { tableSwing: Object.fromEntries(TEAMS.map((n, i) => [n, Math.abs(table.stake[Math.min(w + 2, table.stake.length - 1)][i] - table.stake[Math.max(0, w - 2)][i])])) } : {}) })),
  tableLeverage: Object.fromEntries(TEAMS.map((n, i) => [n, table.table_leverage[Math.min(w, table.table_leverage.length - 1)][i]])),
});
const setups: [string, Context][] = [
  ["busy fan (streaming)", { mode: { kind: "busy" }, dnd: false, source: "ott" }],
  ["watching CH2 (streaming)", { mode: { kind: "watching", matchId: String(tls[1].match_id) }, dnd: false, source: "ott" }],
  ["watching CH1 (cable)", { mode: { kind: "watching", matchId: String(tls[0].match_id) }, dnd: false, source: "cable" }],
  ["busy fan (stadium delay)", { mode: { kind: "busy" }, dnd: false, source: "stadium" }],
  ["meeting", { mode: { kind: "meeting" }, dnd: false, source: "ott" }],
];
const end = Math.floor(Math.max(...tls.map((t) => t.end_wall_s)));
for (const [label, ctx] of setups) {
  let st = initialState();
  const rows: string[] = []; let late = 0;
  for (let w = 0; w < end; w++) {
    const out = tick({ t: w, frames: tls.map((t) => frameAt(t, Math.min(w, t.imminence.length - 1))), profile: profileFor("Japan"), context: ctx }, st, DEFAULT_CONFIG);
    st = out.state; late += out.log.filter((d) => d.suppressedBy === "late").length;
    for (const d of out.emitted) rows.push(`  t=${w}s ${d.matchId === String(tls[0].match_id) ? "JPN-ESP" : "CRC-GER"} T${d.tier} ${d.triggerType} hs=${d.highStakes} bid=${d.bid.toFixed(2)} price=${d.price.toFixed(2)} ${d.copyKey}`);
  }
  console.log(`${label}: ${rows.length} alerts (suppressed as late: ${late})`); console.log(rows.join("\n"));
}
// the real set pieces nearest the high-stakes cutoff on this night (for the record)
const cut = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../../pipeline/config/setpiece_stakes.json"), "utf8")).high_stakes_S;
const sp = tls.flatMap((t, i) => t.triggers.filter((x: any) => x.lev !== undefined && ["corner_awarded", "free_kick_danger", "penalty_awarded"].includes(x.type)).map((x: any) => ({ ch: i + 1, w: x.w, type: x.type, lev: x.lev, hs: x.hs })));
console.log(`high-stakes cutoff S=${cut}; set pieces on the night: ${sp.length}, high-stakes: ${sp.filter((x) => x.hs).length}; top 3 by stakes:`, sp.sort((a, b) => b.lev - a.lev).slice(0, 3));
