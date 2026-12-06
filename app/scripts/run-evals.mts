// Evals for the two LLM tasks. The deterministic (rules/template) path is always scored; the LLM path only when a valid key is set.
// Run: npx tsx scripts/run-evals.ts   (loads .env.local for GROQ_API_KEY if present)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { groqJson } from "../lib/llm.ts";
import { profileOutSchema, parseProfileRules, type ParsedProfile } from "../lib/profileParse.ts";
import { PROFILE_PARSE_V1 } from "../lib/prompts/profile-parse.v1.ts";
import { SPOILER_CHECK_V1 } from "../lib/prompts/why.v1.ts";
import { revealsOutcome } from "../lib/spoiler.ts";
import { whyTemplateText, whySafe } from "../lib/whyText.ts";

const here = dirname(fileURLToPath(import.meta.url));
try { for (const l of readFileSync(join(here, "../.env.local"), "utf8").split("\n")) { const m = l.match(/^([A-Z_]+)=(.*)$/); if (m && !process.env[m[1]!]) process.env[m[1]!] = m[2]!; } } catch { /* no env file */ }

interface PCase { id: string; text: string; expect: { teams: string[]; neg?: string[]; t1?: boolean; t2?: boolean; voice?: boolean; per_match?: number; wake?: string[]; linked?: boolean } }
const pcases: PCase[] = JSON.parse(readFileSync(join(here, "../evals/profile-parse.cases.json"), "utf8"));
const scases: { text: string; reveals: boolean }[] = JSON.parse(readFileSync(join(here, "../evals/why-spoiler.cases.json"), "utf8"));

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
function checkProfile(c: PCase, p: ParsedProfile): string[] {
  const fails: string[] = [], e = c.expect;
  if (!sameSet(p.entities.map((x) => x.name), e.teams)) fails.push(`teams ${JSON.stringify(p.entities.map((x) => x.name))}`);
  if (e.neg && !sameSet(p.entities.filter((x) => x.polarity === -1).map((x) => x.name), e.neg)) fails.push("polarity");
  if (e.t1 !== undefined && p.tiers.t1 !== e.t1) fails.push("t1");
  if (e.t2 !== undefined && p.tiers.t2 !== e.t2) fails.push("t2");
  if (e.voice !== undefined && p.voice !== e.voice) fails.push("voice");
  if (e.per_match !== undefined && p.per_match !== e.per_match) fails.push("per_match");
  if (e.wake && !sameSet(p.wake_list, e.wake)) fails.push("wake");
  if (e.linked && p.linked_stakes.length === 0) fails.push("linked");
  return fails;
}

const out: Record<string, unknown> = { prompts: [PROFILE_PARSE_V1.version, SPOILER_CHECK_V1.version], n_profile: pcases.length, n_spoiler: scases.length };
const rule = pcases.map((c) => ({ id: c.id, fails: checkProfile(c, parseProfileRules(c.text)) }));
out.profile_rules = { pass: rule.filter((r) => !r.fails.length).length, total: rule.length, failed: rule.filter((r) => r.fails.length) };

// spoiler guard (rules): confusion matrix against labels
const rs = scases.map((c) => ({ ...c, flagged: revealsOutcome(c.text) }));
const tp = rs.filter((x) => x.reveals && x.flagged).length, fn = rs.filter((x) => x.reveals && !x.flagged).length, fp = rs.filter((x) => !x.reveals && x.flagged).length, tn = rs.filter((x) => !x.reveals && !x.flagged).length;
out.spoiler_rules = { tp, fn, fp, tn, accuracy: (tp + tn) / rs.length, missed: rs.filter((x) => x.reveals && !x.flagged).map((x) => x.text), false_alarms: rs.filter((x) => !x.reveals && x.flagged).map((x) => x.text) };
// the template path must always be safe (rule guard) for every trigger type
const trigs = ["penalty_awarded", "corner_awarded", "free_kick_danger", "red_card", "stoppage_close_game", "sustained_pressure", "goal_now", "penalty_kick_now", "peak"];
const tmpl = trigs.flatMap((trigger) => [0.1, 0.9].map((stake) => whyTemplateText({ tier: 2, trigger, stake, imminence: 0.9, catchability: 0.9, bid: 1, price: 0.5, now: false })));
out.why_template = { safe: tmpl.filter(whySafe).length, total: tmpl.length };

// Free-tier Groq rate-limits (HTTP 429): pace the calls and retry, so the eval measures the model, not the quota.
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function paced<T>(f: () => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) {
    try { const r = await f(); await sleep(700); return r; }
    catch (e) { if ((e as Error).message !== "groq_429" || i >= 6) throw e; await sleep(5000 * (i + 1)); }
  }
}

if (process.env.GROQ_API_KEY) {
  try {
    const llm = [];
    for (const c of pcases) { const p = await paced(() => groqJson(PROFILE_PARSE_V1.system, c.text, profileOutSchema, PROFILE_PARSE_V1.maxTokens, 20000)); llm.push({ id: c.id, fails: checkProfile(c, p) }); }
    out.profile_llm = { pass: llm.filter((r) => !r.fails.length).length, total: llm.length, failed: llm.filter((r) => r.fails.length) };
    const chk = z.object({ reveals_outcome: z.boolean() });
    let ok = 0;
    for (const c of scases) { const r = await paced(() => groqJson(SPOILER_CHECK_V1.system, c.text, chk, SPOILER_CHECK_V1.maxTokens, 20000)); if (r.reveals_outcome === c.reveals) ok++; }
    out.spoiler_llm = { pass: ok, total: scases.length };
  } catch (e) { out.llm_status = `LLM path not run: ${(e as Error).message}`; }
} else out.llm_status = "LLM path not run: no GROQ_API_KEY";
writeFileSync(join(here, "../evals/results.json"), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
