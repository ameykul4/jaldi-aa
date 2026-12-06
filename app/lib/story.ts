import type { Decision } from "@jaldi/engine";
import { liveTable } from "./frames";
import type { DemoData } from "./loader";

/**
 * Story spotlights (CR-2 Part 1.4). Each id is an alert the engine emits for the demo persona watching Japan v Spain
 * (packages/engine/scripts/persona_night.ts → public/data/demo/persona_decisions.json). A test re-runs the engine and asserts
 * every id here is in its output; the live stage also only shows a callout when the live worker emitted the same alert.
 */
export const SPOTLIGHTS = [
  // CR-3 ("Keep me hooked" persona): one of each tier, in the night's own order
  "watching_ch1:508:3857255:corner_awarded:away:507",
  "watching_ch1:4627:3857292:corner_awarded:away:4625",
  "watching_ch1:5071:3857292:free_kick_danger:home:5070",
  "watching_ch1:5112:3857292:goal_now:home:5110",
  "watching_ch1:6378:3857255:stoppage_close_game:both:6376",
] as const;

export interface PersonaRow {
  id: string; t: number; match: string; matchId: string; trigger: string; tier: number; action: string; bid: number; modelBid: number; price: number;
  declared: boolean; lookUp: boolean; copyKey: string; kick_w: number | null; kick_lead_s: number | null;
  next_moment: { type: string; w: number; lead_s: number } | null;
}
export interface PersonaFile { watching_ch1: { emitted: PersonaRow[] }; busy: { emitted: PersonaRow[] } }

export const momentOf = (id: string) => id.split(":").slice(2).join(":");
export const teamOf = (momentId: string, home: string, away: string) => (momentId.split(":")[2] === "home" ? home : away);
const pct = (x: number) => `${Math.round(x * 100)}%`;

/** Narration for a spotlight, written from the decision and the match data only. Narration may be post-hoc; alert copy never is. */
export function spotlightCaption(r: PersonaRow, data: DemoData): { title: string; body: string } {
  const tl = r.matchId === String(data.ch1.match_id) ? data.ch1 : data.ch2;
  const team = teamOf(momentOf(r.id), tl.home.name, tl.away.name);
  const kind = r.trigger === "corner_awarded" ? "Corner" : r.trigger === "free_kick_danger" ? "Free kick" : r.trigger === "penalty_awarded" ? "Penalty" : "Pressure";
  const qual = (t: string, w: number) => liveTable(data.table, data.ch1, data.ch2, w).find((x) => x.team === t)!.pQual;
  if (r.trigger === "goal_now") {
    return { title: "JALDI AA, the other game, now", body: `Something big just happened in ${tl.home.name} v ${tl.away.name}. Missed the free-kick call? This is your second chance: your stream is ~20 s behind the data, so the call lands before your screen shows it, and it never says what happened.` };
  }
  if (r.lookUp && r.trigger === "stoppage_close_game") {
    return { title: "Nazar rakh, the last minutes", body: `Stoppage time in your game and it is close. Put the phone down: Japan's chance of going through is ${pct(qual("Japan", r.t))} and every second counts.` };
  }
  if (r.lookUp) {
    const lead = r.kick_lead_s !== null ? ` ${Math.round(r.kick_lead_s)} s before the kick` : "";
    return { title: "Nazar rakh, in your own game", body: `${kind === "Pressure" ? `Pressure building in ${tl.home.name} v ${tl.away.name}` : `${kind} to ${team} in your game`}. A quiet nudge${lead} to look up from the chat: not a switch, you are already on this game.${r.next_moment ? "" : " Nothing came of it, which is why it was only a nudge."}` };
  }
  const lead = r.kick_lead_s !== null ? ` ${Math.round(r.kick_lead_s)} s before the kick` : "";
  let after = "";
  if (r.next_moment) {
    const what = r.next_moment.type === "big_chance" ? "a big chance" : "a goal";
    after = ` ${what[0]!.toUpperCase()}${what.slice(1)} came ${Math.round(r.next_moment.lead_s)} s after the call.`;
    if (r.next_moment.type !== "big_chance") {
      const before = liveTable(data.table, data.ch1, data.ch2, r.t).find((x) => x.team === "Spain")!.pQual;
      const post = liveTable(data.table, data.ch1, data.ch2, r.next_moment.w + 5).find((x) => x.team === "Spain")!.pQual;
      if (Math.abs(post - before) >= 0.1) after += ` It moved Spain's chance of going through from ${pct(before)} to ${pct(post)}.`;
    }
  } else after = " Nothing came of this one. Tap “Too much” and Jaldi Aa raises your price.";
  return { title: `${kind} to ${team}, other game`, body: `Jaldi Aa called you${lead}.${after}` };
}

/** Is this spotlight present in the live engine output right now (same alert time and moment)? */
export const liveHas = (alerts: Decision[], id: string) => alerts.some((d) => `watching_ch1:${d.t}:${d.momentId}` === id);
