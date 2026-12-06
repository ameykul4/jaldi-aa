// Slice 14 evidence: runs the real engine over the 9 real PL games (+ cricket) from the exported JSON.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_CONFIG } from "@jaldi/engine";
import { cricketSchema, runNight, sbIndexSchema, sbTableSchema, type NightOptions, type SandboxData } from "../lib/sandbox.ts";
import { timelineSchema } from "../lib/schemas.ts";
import { PROFILE } from "../lib/profile.ts";

const D = join(dirname(fileURLToPath(import.meta.url)), "../public/data");
const rd = (p: string) => JSON.parse(readFileSync(join(D, p), "utf8"));
const index = sbIndexSchema.parse(rd("sandbox/index.json"));
const data: SandboxData = {
  date: index.date, games: index.matches.map((m) => timelineSchema.parse(rd(m.file))),
  table: sbTableSchema.parse(rd("sandbox/pl_table.json")), cricket: cricketSchema.parse(rd("cricket/ipl_1359544.json")),
};
const prof = (team: string, cricketTeam?: string) => ({ ...PROFILE, entities: [{ type: "team" as const, id: team, weight: 1, polarity: 1 as const }, ...(cricketTeam ? [{ type: "team" as const, id: cricketTeam, weight: 1, polarity: 1 as const }] : [])], linkedStakes: [{ teamId: team, weight: 1 }] });
const base: Omit<NightOptions, "profile"> = { mode: "busy", watchedId: String(data.games[0]!.match_id), source: "ott", dnd: false, cricketOn: true };
void DEFAULT_CONFIG;
for (const [label, o] of [
  ["Arsenal fan, busy", { ...base, profile: prof("Arsenal") }],
  ["Arsenal fan, busy, price x1.5 (after 'too much' taps)", { ...base, profile: { ...prof("Arsenal"), priceMultiplier: 1.52 } }],
  ["Arsenal fan, busy, DND on", { ...base, profile: prof("Arsenal"), dnd: true }],
  ["Arsenal + Gujarat Titans fan, busy", { ...base, profile: prof("Arsenal", "Gujarat Titans") }],
  ["Leicester City fan, busy", { ...base, profile: prof("Leicester City") }],
  ["Manchester City fan, asleep", { ...base, profile: prof("Manchester City"), mode: "asleep" as const }],
] as [string, NightOptions][]) {
  const r = runNight(data, o);
  console.log(`\n${label}: ${r.alerts.length} alerts; held back ${r.log.filter((d) => d.tier === 0 && d.suppressedBy).length}`);
  for (const a of r.alerts) console.log(`  ${Math.floor(a.t / 60)}m${String(Math.floor(a.t % 60)).padStart(2, "0")} T${a.tier} ${a.copySlots.home} v ${a.copySlots.away} ${a.triggerType} bid ${a.bid.toFixed(2)} price ${a.price.toFixed(2)}`);
}
