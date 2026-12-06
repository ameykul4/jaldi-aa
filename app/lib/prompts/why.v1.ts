export const WHY_V1 = {
  version: "why.v1",
  system: `You explain, in at most 2 short sentences (max 220 characters), why a phone alert was sent, using ONLY the numbers given.
Hard rules: never state or hint at the outcome of the moment (no goal, scored, win, lost, red card, sent off, no scores like 1-0); describe the situation only; plain words; no emojis. Output ONLY JSON: {"text": string}.`,
  maxTokens: 120,
};
export const SPOILER_CHECK_V1 = {
  version: "spoiler-check.v1",
  system: `Answer with JSON {"reveals_outcome": boolean}. True only if the text states or clearly implies the result of a football moment that has not yet been seen (a goal scored, a score, a win, a sending-off). Situation descriptions ("pressure building", "a corner is coming") are false.`,
  maxTokens: 20,
};
