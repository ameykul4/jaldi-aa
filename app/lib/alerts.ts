import type { Decision } from "@jaldi/engine";
import type { Timeline, VideoMap } from "./schemas";

const MOMENT_WINDOW_S = 120;
const REAL_MOMENTS = new Set(["goal", "own_goal", "red_card", "big_chance"]);

/**
 * The wall time of the REAL moment an alert was about (never the alert time), or null if the moment did not happen.
 * Set pieces: the kick. Post-event alerts: the event itself. Pressure/peak alerts: the next real moment within 120 s.
 */
export function momentTime(d: Decision, tl: Timeline): number | null {
  const trig = tl.triggers.find((t) => `${tl.match_id}:${t.type}:${t.team}:${Math.round(t.w)}` === d.momentId);
  if (trig) {
    if (trig.type === "goal_now" || trig.type === "penalty_kick_now" || trig.type === "red_card") return trig.w;
    if (trig.type === "corner_awarded" || trig.type === "free_kick_danger" || trig.type === "penalty_awarded") return trig.kick_w ?? null;
  }
  const next = tl.moments.filter((m) => REAL_MOMENTS.has(m.type) && m.w >= d.t && m.w - d.t <= MOMENT_WINDOW_S).sort((a, b) => a.w - b.w)[0];
  return next ? next.w : null;
}

/** Official FIFA+ highlights page for Costa Rica v Germany. null until the human verifies the URL (STATE Q4). */
export const FIFA_PLUS_CRC_GER: string | null = null;
export const FIFA_PLUS_JPN_ESP = "https://www.plus.fifa.com/en/content/b410c3ac-7de7-456c-91a4-38d37bd2a2a4";

export const DISPLAY_S: Record<number, number> = { 1: 6, 2: 15, 3: 12 };
export const TIER_LABEL = ["Quiet", "Nazar rakh", "Switch kar", "JALDI AA"];

const SITUATION: Record<string, string> = {
  penalty_awarded: "penalty awarded", corner_awarded: "corner coming", free_kick_danger: "dangerous free kick", red_card: "red card",
  stoppage_close_game: "stoppage time in a close game", fast_transition: "counter-attack building", sustained_pressure: "pressure building", goal_now: "something big just happened", penalty_kick_now: "a penalty is being taken", peak: "the game is heating up",
};

export interface AlertCopy { title: string; line: string; match: string; now: boolean }
/** Template copy. Pre-moment alerts describe the situation; "now" alerts never say the outcome (spoiler rule). */
export function copyFor(d: Decision): AlertCopy {
  const match = `${d.copySlots.home ?? ""} v ${d.copySlots.away ?? ""}`;
  const now = d.copyKey.endsWith(".now");
  const sit = SITUATION[d.copySlots.trigger ?? "peak"] ?? "the game is heating up";
  const line = now ? "Something big is happening. Look now." : sit.charAt(0).toUpperCase() + sit.slice(1) + ".";
  const title = d.tier === 3 ? "JALDI AA" : d.tier === 2 ? "Switch kar" : "Nazar rakh";
  return { title, line, match, now };
}

/** Engine parts in plain words (template fallback; the LLM explanation arrives in Slice 12). */
export function whyTemplate(d: Decision): string[] {
  const p = d.parts, pct = (x: number) => `${Math.round(x * 100)}%`;
  const out: string[] = [];
  out.push(p.stake > 0.1 ? "A team you follow is involved, or this game changes the table for your team." : "This game only matters a little to you.");
  out.push(p.imminence >= 0.9 ? "The model rates this as one of the most dangerous spells it sees (top 10% of moments)." : `The model rates this spell at the ${pct(p.imminence)} mark of danger.`);
  out.push(p.catchability >= 0.8 ? "You can still catch it live." : `Only about ${pct(p.catchability)} of it is catchable given your stream delay.`);
  out.push(`Your bid for attention was ${d.bid.toFixed(2)} against a price of ${d.price.toFixed(2)}, so it crossed the line${d.tier === 3 ? " by a wide margin" : ""}.`);
  return out;
}

export const chOf = (matchId: string, ch1Id: number): "ch1" | "ch2" => (matchId === String(ch1Id) ? "ch1" : "ch2");

/** Deep link to the official source at the moment. Outbound only; never embedded (CLAUDE.md rule 6). */
export function realMomentUrl(ch: "ch1" | "ch2", tl: Timeline, video: VideoMap, w: number): string | null {
  if (ch === "ch2") return FIFA_PLUS_CRC_GER;
  const i = Math.max(0, Math.min(Math.floor(w), tl.tp.length - 1));
  const period = tl.period[i] ?? 1;
  const v = video as unknown as { p1_start_s: number; p2_start_s: number };
  const base = period === 2 ? v.p2_start_s : v.p1_start_s;
  const t = Math.max(0, Math.round(base + (tl.tp[i] ?? 0) - video.lead_s));
  return `https://www.youtube.com/watch?v=${video.video_id}&t=${t}s`;
}

export interface Generic { app: string; text: string; w: number; key: string }
export const GENERIC_LAG_S: Record<string, number> = { "Score app": 20, "Streaming app": 30, "Football app": 40 }; // illustrative, configurable
/** "Today's apps" without Jaldi Aa: generic, outcome-revealing, arriving after the event. */
export function genericFeed(tls: Timeline[], w: number): Generic[] {
  const apps = Object.keys(GENERIC_LAG_S);
  const all: Generic[] = [];
  tls.forEach((tl) => tl.moments.forEach((m, k) => {
    const app = apps[(k + tl.match_id) % 3]!;
    const i = Math.min(Math.floor(m.w + GENERIC_LAG_S[app]!), tl.score.length - 1);
    const [h, a] = tl.score[i] ?? [0, 0];
    all.push({ app, w: m.w + GENERIC_LAG_S[app]!, key: `${tl.match_id}-${m.w}`, text: `${m.type === "red_card" ? "Red card" : "Goal"}. ${tl.home.name} ${h}–${a} ${tl.away.name} (${m.minute}′)` });
  }));
  return all.filter((g) => g.w <= w).sort((x, y) => y.w - x.w).slice(0, 3);
}

/** Number of generic-app notifications that have arrived by wall time w (both matches, all goals and red cards). */
export function genericCount(tls: Timeline[], w: number): number {
  const apps = Object.keys(GENERIC_LAG_S);
  let n = 0;
  tls.forEach((tl) => tl.moments.filter((m) => m.type === "goal" || m.type === "own_goal" || m.type === "red_card").forEach((m, k) => { if (m.w + GENERIC_LAG_S[apps[(k + tl.match_id) % 3]!]! <= w) n++; }));
  return n;
}
