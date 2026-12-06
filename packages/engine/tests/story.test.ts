import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DEMO_PERSONA } from "../../../app/lib/profile";
import { SPOTLIGHTS } from "../../../app/lib/story";
import { runNight } from "../scripts/diag_night";

// CR-2 Part 7: every alert the story spotlights must be an alert the engine really emits on the real night for the demo persona.
const D = join(dirname(fileURLToPath(import.meta.url)), "../../../app/public/data/demo");
const ch1 = JSON.parse(readFileSync(join(D, "ch1_signals.json"), "utf8")) as { match_id: number };

describe("story spotlights are real engine decisions", () => {
  const r = runNight(DEMO_PERSONA, { mode: { kind: "watching", matchId: String(ch1.match_id) }, dnd: false, source: "ott" });
  const ids = new Set(r.emitted.map((d) => `watching_ch1:${d.t}:${d.momentId}`));
  it("has 4 to 6 spotlights", () => { expect(SPOTLIGHTS.length).toBeGreaterThanOrEqual(4); expect(SPOTLIGHTS.length).toBeLessThanOrEqual(6); });
  for (const id of SPOTLIGHTS) it(`engine emits ${id}`, () => expect(ids.has(id)).toBe(true));
  it("the exported persona_decisions.json matches a fresh engine run", () => {
    const file = JSON.parse(readFileSync(join(D, "persona_decisions.json"), "utf8")) as { watching_ch1: { emitted: { id: string }[] } };
    expect(file.watching_ch1.emitted.map((x) => x.id).sort()).toEqual([...ids].sort());
  });
  it("spotlit set pieces fire before the kick (pre-moment, not post-event)", () => {
    const file = JSON.parse(readFileSync(join(D, "persona_decisions.json"), "utf8")) as { watching_ch1: { emitted: { id: string; kick_lead_s: number | null; trigger: string }[] } };
    for (const row of file.watching_ch1.emitted.filter((x) => (SPOTLIGHTS as readonly string[]).includes(x.id) && x.kick_lead_s !== null)) expect(row.kick_lead_s!).toBeGreaterThan(0);
  });
});
