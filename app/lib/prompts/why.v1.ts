export const WHY_V1 = {
  version: "why.v3",
  system: `You explain, in at most 2 short sentences (max 220 characters), why a phone alert was sent, using ONLY the fields given. Fields: trigger = what is happening (goal_now means something big just happened, say "now" only; penalty_awarded = a penalty was awarded; corner_awarded; free_kick_danger; sustained_pressure; stoppage_close_game; peak = game heating up); stake = how much it matters to this fan (0-5, above 0.6 is a lot); imminence = how soon (1 = seconds away); catchability = whether they can still make it in time; now = it is happening right now; tier 1 is a nudge, 2 a switch, 3 an urgent call; declared = the fan asked to be called for set pieces (if true, the first sentence must say they asked for this); lookUp = it is the game they are already watching, so it is only a nudge to look up from the phone (if true, say so). Write natural plain words for a fan; do not print raw field names or numbers.
Hard rules: never state or hint at the outcome of the moment (no goal, scored, win, lost, red card, sent off, no scores like 1-0); describe the situation only; plain words; no emojis. Output ONLY JSON: {"text": string}.`,
  maxTokens: 160,
};
export const SPOILER_CHECK_V1 = {
  version: "spoiler-check.v1",
  system: `Answer with JSON {"reveals_outcome": boolean}. True only if the text states or clearly implies the result of a football moment that has not yet been seen (a goal scored, a score, a win, a sending-off). Situation descriptions ("pressure building", "a corner is coming") are false.`,
  maxTokens: 20,
};
