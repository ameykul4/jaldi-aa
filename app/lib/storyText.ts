import type { Backtest } from "./schemas";

export const pct = (x: number | null | undefined, d = 0) => (x === null || x === undefined ? "n/a" : `${(x * 100).toFixed(d)}%`);
export const ratio = (x: number | null | undefined) => (x === null || x === undefined ? "n/a" : `${x.toFixed(1)}×`);

/** Fallback flavour lines (used when story_texts.json has no LLM text). Numbers are never part of the flavour line. */
export const FLAVOUR_FALLBACK: Record<string, string> = {
  act0: "Two games kick off at the same time. Your team is in one of them, and their fate depends on both.",
  act1: "The phone buzzes after the fact, and it tells you the score before you have seen it.",
  act2: "Jaldi Aa stays quiet until something is about to matter to you, then points at the right screen.",
  act3: "Claims here are relative and measured on matches the model never saw.",
};

export function act3Lines(b: Backtest) {
  const j = b.groups["jaldi|office"], e = b.groups["every_event|office"], r = b.groups["random|office"], lift = b.lift["office"];
  if (!j || !e || !r || !lift) return [];
  const ci = (k: string) => `${pct(j.ci95[k]?.[0], 0)}–${pct(j.ci95[k]?.[1], 0)}`;
  return [
    `Tested on ${b.n_nights} held-out group-final nights (World Cup 2022, Euro 2024) that were never used for tuning.`,
    `Alerts per match: ${j.alerts_per_match.toFixed(1)} with Jaldi Aa versus ${e.alerts_per_match.toFixed(1)} for an every-event app.`,
    `Precision: ${pct(j.precision)} (95% CI ${ci("precision")}) versus ${pct(e.precision)} for every-event and ${pct(r.precision)} for random alerts at the same count (${ratio(lift["precision_vs_random"])} random).`,
    `Caught before the moment reached the screen: ${pct(j.recall_before_screen)} (95% CI ${ci("recall_before_screen")}), versus ${pct(e.recall_before_screen)} for every-event, which cannot be told apart statistically. We do not claim every moment is caught.`,
    `Outcome-revealing alerts: ${pct(j.outcome_revealing_share)} for Jaldi Aa versus ${pct(e.outcome_revealing_share)} for every-event.`,
  ];
}
