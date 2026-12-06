import { z } from "zod";
import { revealsOutcome } from "./spoiler";

export const whyInSchema = z.object({
  tier: z.number().int().min(1).max(3), trigger: z.string().max(40), stake: z.number().min(0).max(5), imminence: z.number().min(0).max(1),
  catchability: z.number().min(0).max(1), bid: z.number().min(0).max(10), price: z.number().min(0).max(10), now: z.boolean(),
  declared: z.boolean().optional(), lookUp: z.boolean().optional(),
});
export type WhyIn = z.infer<typeof whyInSchema>;
export const whyOutSchema = z.object({ text: z.string().min(5).max(240) });

const SIT: Record<string, string> = {
  penalty_awarded: "a penalty has been awarded", corner_awarded: "a corner is coming", free_kick_danger: "a dangerous free kick is coming",
  red_card: "a big incident", stoppage_close_game: "it is stoppage time in a close game", sustained_pressure: "pressure is building",
  goal_now: "something big just happened", penalty_kick_now: "a penalty is being taken", peak: "the game is heating up",
};

/** Deterministic template (the fallback and the reference). Never carries an outcome. */
export function whyTemplateText(w: WhyIn): string {
  const sit = SIT[w.trigger] ?? "the game is heating up";
  const care = w.stake >= 0.6 ? "it matters a lot to a team or table you follow" : "it matters a little to you";
  const catchLine = w.catchability >= 0.8 ? "you can still catch it live" : "only part of it is still catchable on your stream";
  const lead = w.declared ? "You asked to be called for set pieces. " : w.lookUp ? "It is the game you are already watching. " : "";
  return `${lead}${sit.charAt(0).toUpperCase()}${sit.slice(1)}; ${care}, and ${catchLine}.`;
}

/** Rule check on any candidate text (LLM or template). */
export const whySafe = (text: string): boolean => !revealsOutcome(text);
