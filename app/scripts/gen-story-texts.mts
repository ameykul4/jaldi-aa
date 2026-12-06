// Pre-generates the story flavour lines (Slice 13). With a valid GROQ_API_KEY each line comes from the model and must pass the
// rule-based spoiler check and have no digits; any failure keeps the deterministic template. The app only ever reads the JSON.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { groqJson } from "../lib/llm.ts";
import { STORY_V1 } from "../lib/prompts/story.v1.ts";
import { FLAVOUR_FALLBACK } from "../lib/storyText.ts";
import { revealsOutcome } from "../lib/spoiler.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
try { for (const l of readFileSync(join(root, ".env.local"), "utf8").split("\n")) { const m = l.match(/^([A-Z_]+)=(.*)$/); if (m && !process.env[m[1]!]) process.env[m[1]!] = m[2]!.trim(); } } catch { /* no env file */ }

const BRIEF: Record<string, string> = {
  act0: "Scene: two football matches kick off at the same time, and one team's fate depends on both.",
  act1: "Scene: today's apps buzz after the moment already happened, so the phone tells you the score before you saw it.",
  act2: "Scene: a calm companion stays silent until something is about to matter to you, then points to the right screen.",
  act3: "Scene: the claims are measured on matches the model never saw, and are honest about limits.",
};
const out = z.object({ text: z.string().min(5).max(200) });
const flavour: Record<string, string> = {}; let llmCount = 0; const notes: string[] = [];
for (const [k, brief] of Object.entries(BRIEF)) {
  flavour[k] = FLAVOUR_FALLBACK[k]!;
  try {
    const r = await groqJson(STORY_V1.system, brief, out, STORY_V1.maxTokens, 10000);
    if (/\d/.test(r.text) || revealsOutcome(r.text)) { notes.push(`${k}: rejected by guard`); continue; }
    flavour[k] = r.text; llmCount++;
  } catch (e) { notes.push(`${k}: ${(e as Error).message}`); }
}
const source = llmCount === Object.keys(BRIEF).length ? `llm:${STORY_V1.version}` : llmCount > 0 ? `mixed:${STORY_V1.version}` : "template";
writeFileSync(join(root, "public/data/story_texts.json"), JSON.stringify({ source, flavour }, null, 1) + "\n");
console.log(`story_texts.json written: source=${source}; ${llmCount}/4 lines from the model`, notes.length ? notes : "");
