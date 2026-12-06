import { z } from "zod";
import { groqJson, llmEnabled } from "../../../lib/llm";
import { SPOILER_CHECK_V1, WHY_V1 } from "../../../lib/prompts/why.v1";
import { allow, clientIp } from "../../../lib/ratelimit";
import { whyInSchema, whyOutSchema, whySafe, whyTemplateText } from "../../../lib/whyText";

const checkSchema = z.object({ reveals_outcome: z.boolean() });

export async function POST(req: Request) {
  if (!allow(clientIp(req))) return Response.json({ error: "rate_limited" }, { status: 429 });
  const body = whyInSchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "invalid_input" }, { status: 400 });
  const w = body.data;
  const template = whyTemplateText(w);
  if (llmEnabled()) {
    try {
      const out = await groqJson(WHY_V1.system, JSON.stringify(w), whyOutSchema, WHY_V1.maxTokens);
      // spoiler guard: rule check first, LLM check second; any failure falls back to the template
      if (whySafe(out.text)) {
        const chk = await groqJson(SPOILER_CHECK_V1.system, out.text, checkSchema, SPOILER_CHECK_V1.maxTokens);
        // the opt-in / look-up reason is the decision's actual cause: guarantee it is stated even if the model drops it
        const lead = w.declared && !/asked|set.?piece/i.test(out.text) ? "You asked to be called for set pieces. "
          : w.lookUp && !/already watching|your game|look up/i.test(out.text) ? "It is the game you are already watching. " : "";
        if (!chk.reveals_outcome) return Response.json({ source: "llm", prompt: WHY_V1.version, text: lead + out.text });
      }
    } catch { /* template below */ }
  }
  return Response.json({ source: "template", text: template });
}
