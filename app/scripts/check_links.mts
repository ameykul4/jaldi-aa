/* eslint-disable @typescript-eslint/no-explicit-any -- evidence script reads untyped JSON */
// CR-1 B1: lists the real-moment deep links for the human to spot-check, using the app's own mapping code.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { momentTime, realMomentUrl } from "../lib/alerts.ts";

const D = join(dirname(fileURLToPath(import.meta.url)), "../public/data/demo");
const tl = JSON.parse(readFileSync(join(D, "ch1_signals.json"), "utf8"));
const video = JSON.parse(readFileSync(join(D, "video_map.json"), "utf8"));
const mk = (type: string, team: string, w: number, t: number) => ({ momentId: `${tl.match_id}:${type}:${team}:${Math.round(w)}`, t }) as never;
console.log("Goals (alert = goal_now at the goal's feed time; link = 10 s before the goal on the official video):");
for (const m of tl.moments.filter((x: any) => x.type === "goal")) {
  const trig = tl.triggers.find((t: any) => t.type === "goal_now" && Math.abs(t.w - m.w) < 1);
  const d = mk("goal_now", trig.team, trig.w, trig.w + 1.5);
  const mw = momentTime(d, tl)!;
  console.log(`  ${m.minute}' ${m.player}: match wall ${m.w}s, period ${m.period}, tp ${m.tp}s -> ${realMomentUrl("ch1", tl, video, mw)}`);
}
const fk = tl.triggers.find((t: any) => t.type === "free_kick_danger" && t.kick_w);
const d2 = mk("free_kick_danger", fk.team, fk.w, fk.w + 1.5);
console.log(`Set piece (free kick awarded ${fk.w}s, kicked ${fk.kick_w}s): ${realMomentUrl("ch1", tl, video, momentTime(d2, tl)!)}`);
const none = tl.triggers.find((t: any) => t.type === "free_kick_danger" && t.kick_w == null);
console.log("Free kick never taken ->", momentTime(mk("free_kick_danger", none.team, none.w, none.w + 1.5), tl), "(no link shown)");
console.log("p2_start_s =", video.p2_start_s, "(second-half link = p2_start_s + period time - 10)");
