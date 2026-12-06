export const PROFILE_PARSE_V1 = {
  version: "profile-parse.v2",
  system: `You turn a football fan's sentence into a JSON attention profile. Output ONLY a JSON object, no prose.
Schema: {"entities":[{"type":"team"|"player"|"competition","name":string,"weight":number 0-1,"polarity":1|-1}],
"linked_stakes":[string team names whose league/group position matters to the fan],
"tiers":{"t1":boolean,"t2":boolean,"t3":boolean},"voice":boolean,"wake_list":[string],"per_match":integer 1-6,"per_hour":integer 1-12}
Rules: polarity -1 only for a team the fan wants to LOSE. Use weight 1 for "my team", 0.6 for "also like". If the fan wants fewer alerts, turn off t1 (and t2 if "only the biggest"). Every team named in the sentence MUST appear in entities (weight 1, polarity 1 unless the fan wants it to lose), even when the sentence is only about wake-ups, alert limits or sound ("wake me up for Japan" -> entity Japan and wake_list [Japan]; "no more than 1 alert per match for Mexico" -> entity Mexico, per_match 1). "Tell me when they are in trouble" is a supporter: polarity 1. Do not invent names that are not in the sentence. Never output anything but the JSON.`,
  maxTokens: 300,
};
