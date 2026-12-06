import type { Decision } from "@jaldi/engine";
import { copyFor, TIER_LABEL } from "./alerts";
import { minuteAt } from "./frames";
import type { DemoData } from "./loader";

/** Plain words for each guardrail (shared by the X-ray log and the story's live commentary). */
export const HELD: Record<string, string> = {
  threshold: "below your price", budget: "alert budget used up", cooldown: "cool-down after the last alert", collision: "a better moment at the same time",
  stay: "you are already on the better game", repeat: "already called for this", dnd: "do not disturb", hysteresis: "no flip-flopping between games", late: "would arrive after your screen shows it",
};
export const TRIG: Record<string, string> = {
  peak: "peak pressure", sustained_pressure: "pressure", corner_awarded: "corner", free_kick_danger: "free kick", penalty_awarded: "penalty", goal_now: "big moment now",
  stoppage_close_game: "stoppage time, close game", red_card: "red card", penalty_kick_now: "penalty now",
};

const tlOf = (d: Decision, data: DemoData) => (d.matchId === String(data.ch1.match_id) ? data.ch1 : data.ch2);

/**
 * One line of live commentary from the engine's own output at night time w: the latest call it sent, else the latest moment it
 * weighed and held back (with the guardrail in words), else silence. Never invents a decision; reads only alerts and the log.
 */
export function liveLine(w: number, alerts: Decision[], log: Decision[], data: DemoData): { kind: "sent" | "held" | "quiet"; text: string } {
  const sent = alerts.filter((d) => d.tier > 0 && d.t <= w && w - d.t < 30).at(-1);
  if (sent) {
    const c = copyFor(sent);
    return { kind: "sent", text: `${minuteAt(tlOf(sent, data), sent.t).label} · ${TIER_LABEL[sent.tier]} sent: ${c.situation}, ${c.match}.` };
  }
  const held = log.filter((d) => d.suppressedBy && d.t <= w && w - d.t < 25).at(-1);
  if (held) {
    const tl = tlOf(held, data);
    return { kind: "held", text: `${minuteAt(tl, held.t).label} · ${TRIG[String(held.triggerType)] ?? "moment"} in ${tl.home.name} v ${tl.away.name}. Held back: ${HELD[held.suppressedBy!] ?? held.suppressedBy}.` };
  }
  return { kind: "quiet", text: `${minuteAt(data.ch1, w).label} · Both games quiet. Jaldi Aa watches every event and stays silent.` };
}
