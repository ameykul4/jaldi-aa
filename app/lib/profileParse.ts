import { z } from "zod";

export const TEAMS_KNOWN = ["Japan", "Spain", "Costa Rica", "Germany", "Brazil", "Argentina", "France", "England", "Portugal", "Netherlands", "Belgium", "Croatia", "Morocco", "USA", "Mexico", "Italy", "Uruguay", "Senegal", "Korea", "Australia"];

export const profileOutSchema = z.object({
  entities: z.array(z.object({ type: z.enum(["team", "player", "competition"]), name: z.string().max(40), weight: z.number().min(0).max(1), polarity: z.union([z.literal(1), z.literal(-1)]) })).max(8),
  linked_stakes: z.array(z.string().max(40)).max(6),
  tiers: z.object({ t1: z.boolean(), t2: z.boolean(), t3: z.boolean() }),
  voice: z.boolean(), wake_list: z.array(z.string().max(40)).max(6),
  per_match: z.number().int().min(1).max(6), per_hour: z.number().int().min(1).max(12),
});
export type ParsedProfile = z.infer<typeof profileOutSchema>;

export const MAX_INPUT = 280;

/** Deterministic keyword fallback. Also the reference the LLM path is compared against in the eval set. */
export function parseProfileRules(text: string, known: readonly string[] = TEAMS_KNOWN): ParsedProfile {
  const t = text.slice(0, MAX_INPUT);
  const low = t.toLowerCase();
  const found = known.filter((n) => low.includes(n.toLowerCase()));
  const hateWords = /\b(hate|can't stand|cant stand|rival|against|want .* to lose|hope .* lose)\b/;
  const entities: ParsedProfile["entities"] = [];
  for (const n of found) {
    const i = low.indexOf(n.toLowerCase());
    // the clause up to this team (after the last comma/full stop/"but"), so "Germany fan, hate Spain" does not make Germany a rival
    const clauseStart = Math.max(low.lastIndexOf(",", i), low.lastIndexOf(".", i), low.lastIndexOf(" but ", i), 0);
    const before = low.slice(clauseStart, i + n.length);
    const rivalAfter = /^\s*(is|are)?\s*(my |our )?(rivals?|enem(y|ies)|nemesis)\b/.test(low.slice(i + n.length, i + n.length + 24));
    const negative = (hateWords.test(before) && !/\b(my|support|love|follow|fan of)\b/.test(before.slice(-30))) || rivalAfter;
    entities.push({ type: "team", name: n, weight: negative ? 0.8 : /\b(also|and also|like|a bit)\b/.test(before) ? 0.6 : 1, polarity: negative ? -1 : 1 });
  }
  const followed = entities.filter((e) => e.polarity === 1).map((e) => e.name);
  const linked = /\b(table|qualif|group|standing|go through|knockout)\b/.test(low) ? followed.slice(0, 2) : [];
  const few = /\b(only|just)\b.*\b(big|major|huge|important|critical)\b|\bfewer|\bless\b|\brarely|\bdon'?t spam|\bnot too many/.test(low);
  const biggest = /\b(only the biggest|only huge|only the huge|only critical|only the critical|only emergencies)\b/.test(low);
  const noVoice = /\b(no voice|no sound|silent|mute|quiet)\b/.test(low);
  const wake = (low.match(/wake me (?:up )?(?:for|if|when) ([a-z ]+)/)?.[1] ?? "").trim();
  const wakeList = known.filter((n) => wake.includes(n.toLowerCase()));
  const nMatch = low.match(/\b(?:at most|max(?:imum)?|no more than|only)\s+(\d)\s*(?:alerts?|pings?|times?|notifications?)/);
  const per = nMatch ? Math.min(6, Math.max(1, Number(nMatch[1]))) : few ? 2 : 3;
  return {
    entities, linked_stakes: linked, tiers: { t1: !(few || biggest), t2: !biggest, t3: true }, voice: !noVoice, wake_list: wakeList,
    per_match: per, per_hour: Math.min(12, per * 2),
  };
}

/** Maps a parsed profile into the engine's FanProfile shape (names double as ids in the demo). */
export function toFanProfile(p: ParsedProfile) {
  return {
    entities: p.entities.map((e) => ({ type: e.type, id: e.name, weight: e.weight, polarity: e.polarity })),
    linkedStakes: p.linked_stakes.map((n) => ({ teamId: n, weight: 1 })),
    prefs: { tiersEnabled: p.tiers, voice: p.voice, wakeList: p.wake_list },
    budget: { perMatch: p.per_match, perHour: p.per_hour },
  };
}
