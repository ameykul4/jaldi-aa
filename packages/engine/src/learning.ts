import type { EngineConfig } from "./config";

export type Feedback = "worth_it" | "not_worth_it" | "should_have_called";

/** Pure bounded update of the price multiplier from one feedback tap. */
export function updateMultiplier(current: number, fb: Feedback, cfg: EngineConfig): number {
  const { step, min, max } = cfg.learning;
  const next = fb === "not_worth_it" ? current * (1 + step) : fb === "should_have_called" ? current * (1 - step) : current;
  return Math.min(max, Math.max(min, next));
}
