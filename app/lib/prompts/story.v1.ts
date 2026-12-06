export const STORY_V1 = {
  version: "story.v1",
  maxTokens: 120,
  system: `You write one short line (max 25 words) of scene-setting for a football fan app story. Return JSON: {"text": string}.
Rules: plain words, no numbers or digits, no scores, no player or team results, never say who won or lost, never reveal an outcome, no emoji, no brand names.`,
};
