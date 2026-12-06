import { z } from "zod";
import { llmEnabled, groqJson } from "../../../lib/llm";
import { PROFILE_PARSE_V1 } from "../../../lib/prompts/profile-parse.v1";
import { MAX_INPUT, parseProfileRules, profileOutSchema, type ParsedProfile } from "../../../lib/profileParse";
import { allow, clientIp } from "../../../lib/ratelimit";

const inSchema = z.object({ text: z.string().min(1).max(MAX_INPUT) });

/** Drops anything the model invented: names must appear in the user's sentence. */
export function grounded(p: ParsedProfile, text: string): ParsedProfile {
  const low = text.toLowerCase();
  const ok = (n: string) => low.includes(n.toLowerCase());
  return { ...p, entities: p.entities.filter((e) => ok(e.name)), linked_stakes: p.linked_stakes.filter(ok), wake_list: p.wake_list.filter(ok) };
}

export async function POST(req: Request) {
  if (!allow(clientIp(req))) return Response.json({ error: "rate_limited" }, { status: 429 });
  const body = inSchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "invalid_input", max: MAX_INPUT }, { status: 400 });
  const { text } = body.data;
  if (llmEnabled()) {
    try {
      const p = await groqJson(PROFILE_PARSE_V1.system, text, profileOutSchema, PROFILE_PARSE_V1.maxTokens);
      return Response.json({ source: "llm", prompt: PROFILE_PARSE_V1.version, profile: grounded(p, text) });
    } catch { /* fall through to rules; the user's text is never logged */ }
  }
  return Response.json({ source: "rules", profile: parseProfileRules(text) });
}
