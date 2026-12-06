// CR-2 Part 1.3 (CR-3: persona now uses the 'Keep me hooked' appetite): replay the real Group E night for the demo persona and list EVERY decision the engine emits,
// plus the pre-moment candidates it held back. Writes app/public/data/demo/persona_decisions.json (the only source
// the story may spotlight). Run: npx tsx scripts/persona_night.ts
import { writeFileSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_CONFIG, type Context, type Decision } from "../src/index";
import { DEMO_PERSONA } from "../../../app/lib/profile";
import type { Timeline } from "../../../app/lib/schemas";
import { runNight } from "./diag_night";

const D = join(dirname(fileURLToPath(import.meta.url)), "../../../app/public/data/demo");
const J = <T>(f: string): T => JSON.parse(readFileSync(join(D, f), "utf8")) as T;
const ch1 = J<Timeline>("ch1_signals.json"), ch2 = J<Timeline>("ch2_signals.json");
const tlOf = (id: string) => (id === String(ch1.match_id) ? ch1 : ch2);
const nm = (id: string) => (id === String(ch1.match_id) ? "JPN-ESP" : "CRC-GER");

/** What actually happened next in that match: the set piece's real kick, and the first goal / big chance within 60 s. */
function after(d: Decision) {
  const tl = tlOf(d.matchId);
  const w0 = Number(d.momentId.split(":").pop()); // momentId = match:type:team:round(w)
  const sp = ["corner_awarded", "free_kick_danger", "penalty_awarded"].includes(d.triggerType); // only set pieces have a kick
  const trig = !sp ? undefined : tl.triggers.find((x) => x.type === d.triggerType && Math.round(x.w) === w0);
  const kick = (trig as { kick_w?: number | null } | undefined)?.kick_w ?? null;
  const next = d.triggerType === "goal_now" || d.triggerType === "penalty_kick_now" ? null : (tl.moments.find((m) => m.w >= d.t && m.w <= d.t + 60) ?? null);
  return { kick_w: kick, kick_lead_s: kick !== null ? +(kick - d.t).toFixed(1) : null,
    next_moment: next ? { type: next.type, w: next.w, lead_s: +(next.w - d.t).toFixed(1) } : null };
}

const contexts: Record<string, Context> = {
  watching_ch1: { mode: { kind: "watching", matchId: String(ch1.match_id) }, dnd: false, source: "ott" },
  busy: { mode: { kind: "busy" }, dnd: false, source: "ott" },
};
const out: Record<string, unknown> = { persona: { callFor: DEMO_PERSONA.prefs.callFor, priceMultiplier: DEMO_PERSONA.priceMultiplier,
  entities: DEMO_PERSONA.entities, linkedStakes: DEMO_PERSONA.linkedStakes, streamDelayS: DEMO_PERSONA.streamDelayS }, optInS: DEFAULT_CONFIG.optInS };
for (const [k, ctx] of Object.entries(contexts)) {
  const r = runNight(DEMO_PERSONA, ctx);
  const rows = r.emitted.map((d) => ({ id: `${k}:${d.t}:${d.momentId}`, t: d.t, match: nm(d.matchId), matchId: d.matchId, trigger: d.triggerType,
    tier: d.tier, action: d.action, bid: +d.bid.toFixed(3), modelBid: +(d.modelBid ?? d.bid).toFixed(3), price: +d.price.toFixed(3),
    declared: d.declared === true, lookUp: d.lookUp === true, copyKey: d.copyKey, ...after(d) }));
  const held = r.log.filter((d) => DEFAULT_CONFIG.lookUpTypes.includes(d.triggerType as never)).map((d) => ({ t: d.t, match: nm(d.matchId),
    trigger: d.triggerType, tier: d.tier, bid: +d.bid.toFixed(3), price: +d.price.toFixed(3), declared: d.declared === true, why: d.suppressedBy }));
  out[k] = { emitted: rows, heldPreMoment: held };
  console.log(`\n== ${k}: ${rows.length} alerts`);
  for (const x of rows) console.log(`  t=${String(x.t).padStart(5)} ${x.match} ${x.trigger.padEnd(19)} T${x.tier} ${x.action.padEnd(6)} bid=${x.bid} (model ${x.modelBid}) price=${x.price}${x.declared ? " DECLARED" : ""}${x.lookUp ? " LOOK-UP" : ""} kick+${x.kick_lead_s ?? "-"}s next=${x.next_moment ? `${x.next_moment.type}+${x.next_moment.lead_s}s` : "-"}`);
  console.log(`  held-back pre-moment candidates: ${held.length} ${JSON.stringify(held.reduce((a: Record<string, number>, h) => ((a[h.why!] = (a[h.why!] ?? 0) + 1), a), {}))}`);
  for (const h of held.filter((h) => h.declared || h.tier > 0)) console.log(`    t=${h.t} ${h.match} ${h.trigger} T${h.tier} bid=${h.bid} price=${h.price}${h.declared ? " DECLARED" : ""} -> ${h.why}`);
}
writeFileSync(join(D, "persona_decisions.json"), JSON.stringify(out, null, 1));
