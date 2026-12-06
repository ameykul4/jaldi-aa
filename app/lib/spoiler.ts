/** Spoiler guard, step 1 (rules). Step 2 (LLM check) lives in the /api/why route. Rules run first and always. */
const OUTCOME = /\b(goal|goals|scored|scores|scoring|equali[sz]er|winner|wins?|won|lost|loses|beat|beats|defeat|red card|sent off|defeat|converted|sent\s+(?:\w+\s+){1,2}off|sending[- ]off|penalty (?:saved|missed|scored|converted))\b|\b\d+\s*[-–:]\s*\d+\b/i;
export const revealsOutcome = (text: string): boolean => OUTCOME.test(text);
