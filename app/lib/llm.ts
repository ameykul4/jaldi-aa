import type { ZodType } from "zod";

/** Server-side only. The key never leaves the server and is never imported by client components. */
const MODEL = process.env.GROQ_MODEL ?? "llama-3.3-70b-versatile";

export const llmEnabled = (): boolean => !!process.env.GROQ_API_KEY && process.env.LLM_DISABLED !== "1";

export async function groqJson<T>(system: string, user: string, schema: ZodType<T>, maxTokens: number, timeoutMs = 6000): Promise<T> {
  const key = process.env.GROQ_API_KEY;
  if (!key || process.env.LLM_DISABLED === "1") throw new Error("llm_disabled");
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST", signal: ctl.signal,
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: MODEL, temperature: 0, max_tokens: maxTokens, response_format: { type: "json_object" },
        messages: [{ role: "system", content: system }, { role: "user", content: user }] }),
    });
    if (!res.ok) throw new Error(`groq_${res.status}`);
    const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const parsed = schema.safeParse(JSON.parse(body.choices?.[0]?.message?.content ?? "null"));
    if (!parsed.success) throw new Error("llm_schema");
    return parsed.data;
  } finally { clearTimeout(timer); }
}
