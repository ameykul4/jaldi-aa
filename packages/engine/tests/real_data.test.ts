import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { initialState, tick, type Decision, type SignalFrame, type TriggerType } from "../src/index";
import { DEFAULT_CONFIG } from "../src/index";
import { ctx, profile } from "./helpers";

const DATA = join(__dirname, "../../../app/public/data/demo");
const have = existsSync(join(DATA, "ch1_signals.json"));
const TEAMS = ["Japan", "Spain", "Costa Rica", "Germany"];

interface Timeline {
  match_id: number; home: { name: string }; away: { name: string }; end_wall_s: number;
  imminence: number[]; danger: number[][]; leverage: number[][]; confidence: number[];
  triggers: { w: number; type: string; team: "home" | "away" | "both" }[]; moments: { w: number; type: string; minute: number }[];
}
const load = (f: string) => JSON.parse(readFileSync(join(DATA, f), "utf8"));

describe.skipIf(!have)("engine on the real Group E night (provisional config)", () => {
  const tls: Timeline[] = have ? [load("ch1_signals.json"), load("ch2_signals.json")] : [];
  const table = have ? load("group_e_table.json") : null;
  const frameAt = (tl: Timeline, w: number): SignalFrame => ({
    matchId: String(tl.match_id), sport: "football", home: { id: tl.home.name, name: tl.home.name },
    away: { id: tl.away.name, name: tl.away.name }, imminence: tl.imminence[w] ?? 0, danger: tl.danger[w] as [number, number],
    leverage: tl.leverage[w] as [number, number], confidence: tl.confidence[w] ?? 1,
    triggers: tl.triggers.filter((t) => t.w >= w && t.w < w + 1).map((t) => ({ type: t.type as TriggerType, team: t.team, w: t.w })),
    tableLeverage: Object.fromEntries(TEAMS.map((n, i) => [n, table.table_leverage[w][i] as number])),
  });

  function night(mode: Parameters<typeof ctx>[0]) {
    const p = profile({ entities: [{ type: "team", id: "Japan", weight: 1, polarity: 1 }], linkedStakes: [{ teamId: "Japan", weight: 1 }] });
    let st = initialState();
    const emitted: Decision[] = [];
    let candidates = 0;
    const end = Math.floor(Math.max(...tls.map((t) => t.end_wall_s)));
    for (let w = 0; w < end; w++) {
      const frames = tls.map((tl) => frameAt(tl, Math.min(w, tl.imminence.length - 1)));
      candidates += frames.reduce((n, f) => n + f.triggers.length, 0);
      const out = tick({ t: w, frames, profile: p, context: ctx(mode) }, st, DEFAULT_CONFIG);
      st = out.state;
      emitted.push(...out.emitted);
    }
    return { emitted, candidates };
  }

  it("a busy Japan fan gets a handful of alerts across ~113 minutes of two games, within budget", () => {
    const { emitted, candidates } = night({ kind: "busy" });
    console.log(`busy Japan fan: ${emitted.length} alerts from ${candidates} trigger candidates`);
    for (const d of emitted) console.log(`  t=${d.t}s match ${d.matchId} tier ${d.tier} ${d.triggerType} bid ${d.bid.toFixed(2)} price ${d.price.toFixed(2)} ${d.copyKey}`);
    expect(emitted.length).toBeGreaterThan(0);
    expect(emitted.length).toBeLessThan(candidates / 4);
    expect(emitted.length).toBeLessThanOrEqual(6);
  });
});
