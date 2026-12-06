// CR-2 Part 1 diagnosis: on the real Group E night, list every PRE-MOMENT candidate (set pieces, penalties, pressure,
// stoppage) with its bid, price, tier and the guardrail that stopped it, for the contexts the demo uses.
// Run: npx tsx scripts/diag_night.ts [--persona] (uses the app's own frame builder and the shipped DEFAULT_CONFIG)
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_CONFIG, initialState, tick, type Context, type Decision, type FanProfile } from "../src/index";
import { frameAt } from "../../../app/lib/frames";
import { PROFILE } from "../../../app/lib/profile";
import type { GroupTable, Timeline } from "../../../app/lib/schemas";

const D = join(dirname(fileURLToPath(import.meta.url)), "../../../app/public/data/demo");
const J = <T>(f: string): T => JSON.parse(readFileSync(join(D, f), "utf8")) as T;
const ch1 = J<Timeline>("ch1_signals.json"), ch2 = J<Timeline>("ch2_signals.json"), table = J<GroupTable>("group_e_table.json");
const name = (id: string) => (id === String(ch1.match_id) ? "JPN-ESP" : "CRC-GER");
const PRE = new Set(["corner_awarded", "free_kick_danger", "penalty_awarded", "sustained_pressure", "stoppage_close_game"]);
const end = Math.floor(Math.max(ch1.end_wall_s, ch2.end_wall_s));

export function runNight(profile: FanProfile, ctx: Context): { emitted: Decision[]; log: Decision[]; candidates: Decision[] } {
  let st = initialState();
  const emitted: Decision[] = [], log: Decision[] = [];
  for (let t = 0; t <= end; t++) {
    const out = tick({ t, frames: [frameAt(ch1, table, t), frameAt(ch2, table, t)], profile, context: ctx }, st, DEFAULT_CONFIG);
    st = out.state; emitted.push(...out.emitted); log.push(...out.log);
  }
  return { emitted, log, candidates: [...emitted, ...log] };
}

const fmt = (d: Decision) =>
  `t=${String(d.t).padStart(5)} ${name(d.matchId)} ${d.triggerType.padEnd(19)} tier=${d.tier} bid=${d.bid.toFixed(3)} price=${d.price.toFixed(3)} margin=${(d.bid - d.price).toFixed(3)} stake=${d.parts.stake.toFixed(3)} imm=${d.parts.imminence.toFixed(2)} catch=${d.parts.catchability.toFixed(2)} ${d.suppressedBy ? "SUPPRESSED:" + d.suppressedBy : "EMITTED"}`;

const contexts: [string, Context][] = [
  ["watching CH1 (JPN-ESP), streaming", { mode: { kind: "watching", matchId: String(ch1.match_id) }, dnd: false, source: "ott" }],
  ["busy (app default), streaming", { mode: { kind: "busy" }, dnd: false, source: "ott" }],
];
if (process.argv[1] && process.argv[1].endsWith("diag_night.ts")) {
  console.log(`config: tierMargins t1=${DEFAULT_CONFIG.tierMargins.t1} basePrice busy=${DEFAULT_CONFIG.basePrice.busy} watching=${DEFAULT_CONFIG.basePrice.watching} matchLevRef=${DEFAULT_CONFIG.matchLevRef} logFloorRatio=${DEFAULT_CONFIG.logFloorRatio}`);
  // all pre-moment triggers that exist in the data, independent of the log floor
  const trig = [ch1, ch2].flatMap((tl) => tl.triggers.filter((x) => PRE.has(x.type)).map((x) => ({ m: tl === ch1 ? "JPN-ESP" : "CRC-GER", ...x })));
  console.log(`pre-moment triggers in data: ${trig.length}`);
  for (const [label, ctx] of contexts) {
    const r = runNight(PROFILE, ctx);
    const pre = r.candidates.filter((d) => PRE.has(d.triggerType)).sort((a, b) => a.t - b.t);
    const by: Record<string, number> = {};
    for (const d of pre) by[d.suppressedBy ?? "emitted"] = (by[d.suppressedBy ?? "emitted"] ?? 0) + 1;
    console.log(`\n== ${label}: emitted ${r.emitted.length} [${r.emitted.map((d) => `${d.t}s ${name(d.matchId)} ${d.triggerType} T${d.tier}`).join("; ")}]`);
    console.log(`pre-moment candidates above the log floor: ${pre.length} by outcome ${JSON.stringify(by)}; below the log floor (bid < ${DEFAULT_CONFIG.logFloorRatio} x price, not logged): ${trig.length - pre.length}`);
    for (const d of pre.sort((a, b) => b.bid - b.price - (a.bid - a.price)).slice(0, 12)) console.log("  " + fmt(d));
  }
}
