import type { Appetite, FanProfile } from "@jaldi/engine";
import { DEFAULT_CONFIG } from "@jaldi/engine";
import { MAX_INPUT, parseProfileRules, toFanProfile, type ParsedProfile } from "./profileParse";

/** Deterministic keyword checks applied after either parser (the LLM schema has no such fields). */
export const wantsSetPieces = (t: string) => /set[- ]?pieces?|corners?|free[- ]?kicks?/i.test(t);
export function appetiteFromText(t: string, current: Appetite): Appetite {
  if (/keep me hooked|every (big )?moment|all the action|call me (a lot|more|often)|don'?t let me miss|lots of alerts/i.test(t)) return "hooked";
  if (/only (the )?(big|biggest|huge|major)|fewer|rarely|don'?t spam|not too many|just the big/i.test(t)) return "big";
  if (/balanced|now and then|sometimes/i.test(t)) return "balanced";
  return current;
}
const explicitMax = (t: string) => { const m = t.toLowerCase().match(/\b(?:at most|max(?:imum)?|no more than|only)\s+(\d+)\s*(?:big\s+)?(?:alerts?|pings?|calls?|times?|notifications?)/); return m ? Number(m[1]) : null; };

export const EXAMPLES = [
  { label: "Japan fan, table, set pieces", text: "I support Japan and follow the group table. Call me for set pieces, keep me hooked." },
  { label: "Germany fan, hate Spain", text: "Germany fan, hate Spain. Only the big moments." },
  { label: "Just the biggest, no sound", text: "Only the biggest moments for Japan, no sound." },
];

export const APPETITES: { id: Appetite; label: string; line: string }[] = [
  { id: "big", label: "Big moments only", line: "rare, high precision" },
  { id: "balanced", label: "Balanced", line: "catches the most" },
  { id: "hooked", label: "Keep me hooked", line: "6–7 a match" },
];

/** Reads a free-text brief (server LLM, else the rule parser) into the engine's profile; keeps learning and appetite unless the text says otherwise. */
export async function readBrief(text: string, current: FanProfile): Promise<{ profile: FanProfile; source: "llm" | "rules" }> {
  const t = text.trim().slice(0, MAX_INPUT);
  let parsed: ParsedProfile; let source: "llm" | "rules" = "rules";
  try {
    const r = await fetch("/api/profile-parse", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: t }) });
    if (!r.ok) throw new Error(String(r.status));
    const j = (await r.json()) as { source: string; profile: ParsedProfile }; parsed = j.profile; source = j.source === "llm" ? "llm" : "rules";
  } catch { parsed = parseProfileRules(t); }
  // Switches (tiers, voice) come from the deterministic rules, which only turn something off when the text asks for it;
  // live check: the LLM read "Japan fan, keep me hooked" as T1-only with no voice. The LLM keeps teams, stakes and the wake list.
  const rules = parseProfileRules(t);
  const base = toFanProfile({ ...parsed, tiers: rules.tiers, voice: rules.voice });
  const appetite = appetiteFromText(t, current.prefs.appetite ?? "big");
  const max = explicitMax(t);
  const budget = max ? { perMatch: max, perHour: max * 2 } : { ...DEFAULT_CONFIG.appetite[appetite].budget };
  return {
    source,
    profile: { ...current, ...base, budget, prefs: { ...base.prefs, appetite, callFor: { setPieces: wantsSetPieces(t) || current.prefs.callFor?.setPieces === true } } },
  };
}

/** The profile as chips a fan can read. */
export function profileChips(p: FanProfile): string[] {
  const follows = p.entities.filter((e) => e.polarity === 1).map((e) => e.id), against = p.entities.filter((e) => e.polarity === -1).map((e) => e.id);
  return [
    ...follows.map((f) => `Follows ${f}`), ...against.map((f) => `Against ${f}`),
    ...(p.linkedStakes.length ? ["Cares about the table"] : []),
    ...(p.prefs.callFor?.setPieces ? ["Call me for set pieces"] : []),
    APPETITES.find((a) => a.id === (p.prefs.appetite ?? "big"))!.label,
    `Max ${p.budget.perMatch} calls a match`,
    ...(!p.prefs.tiersEnabled.t1 ? ["No nudges"] : []),
    ...(p.prefs.voice ? [] : ["No voice"]),
  ];
}
