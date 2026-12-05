"""Data audit: python -m jaldi.ingest.audit -> reports/01_data_audit.md"""

from __future__ import annotations

import json
import statistics
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from typing import Any

import pandas as pd

from jaldi.ingest.statsbomb import StatsBombClient

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data"
REPORT = ROOT / "reports" / "01_data_audit.md"
EVENTS_DIR = DATA / "raw" / "statsbomb" / "events"


def scan_match(mid: int) -> dict[str, Any]:
    ev = json.loads((EVENTS_DIR / f"{mid}.json").read_text())
    types: Counter[str] = Counter()
    keys: Counter[str] = Counter()
    names: set[str] = set()
    goals = shots = pens = reds = own = xg_shots = 0
    for e in ev:
        t = e["type"]["name"]
        types[t] += 1
        for k in e:
            keys[k] += 1
        for k, v in e.items():
            if isinstance(v, dict):
                if "name" in v:
                    names.add(str(v["name"]))
                for vv in v.values():
                    if isinstance(vv, dict) and "name" in vv:
                        names.add(str(vv["name"]))
        if t == "Shot":
            shots += 1
            s = e["shot"]
            if "statsbomb_xg" in s:
                xg_shots += 1
            if s["outcome"]["name"] == "Goal":
                goals += 1
            if s.get("type", {}).get("name") == "Penalty":
                pens += 1
        if t == "Own Goal Against":
            own += 1
        card = (e.get("foul_committed") or {}).get("card") or (e.get("bad_behaviour") or {}).get(
            "card"
        )
        if card and card["name"] in ("Red Card", "Second Yellow"):
            reds += 1
    return {
        "mid": mid,
        "n": len(ev),
        "types": types,
        "keys": keys,
        "names": names,
        "goals": goals,
        "own": own,
        "shots": shots,
        "xg_shots": xg_shots,
        "pens": pens,
        "reds": reds,
    }


LIVE_PARITY = [
    ("type, team, player, period, timestamp/minute/second", "yes", "core of every live feed (Hudl, Sportradar)"),
    ("location (x, y) of event", "yes", "Sportradar x/y timeline; Hudl 2,400+ events/match with location"),
    ("pass end_location, carry end_location", "yes", "standard event attribute in live feeds"),
    ("shot.statsbomb_xg", "yes (provider xG)", "Hudl advertises live xG; value differs by provider, so we treat as 'live xG'"),
    ("shot outcome, goal, own goal", "yes", "match events"),
    ("cards (yellow/second yellow/red)", "yes", "match events"),
    ("substitutions, tactical shifts", "yes", "match events"),
    ("play_pattern (From Counter, From Free Kick ...)", "no (post-hoc tag)", "derived by annotators; do not use as a feature"),
    ("possession id / possession team", "partial", "derive our own possession sequences from events instead"),
    ("under_pressure flag", "uncertain", "pressure events are provider-dependent; excluded from v1 features until confirmed"),
    ("pass.goal_assist / pass.shot_assist", "no (post-hoc)", "defined by the outcome that follows"),
    ("related_events", "no (post-hoc)", "links to later events"),
    ("freeze_frame (shot) and 360 frames", "no", "presentation-only per CLAUDE.md rule 4"),
    ("event duration", "uncertain", "provider-dependent; excluded from v1 features"),
]


def main() -> None:
    client = StatsBombClient()
    matches = pd.read_csv(DATA / "match_registry.csv")
    use = matches[matches.split.isin(["train", "test", "demo", "sandbox"])]
    ids = [int(m) for m in use.match_id if (EVENTS_DIR / f"{m}.json").exists()]
    with ProcessPoolExecutor() as ex:
        rows = list(ex.map(scan_match, ids, chunksize=20))
    df = pd.DataFrame(
        [{k: v for k, v in r.items() if k not in ("types", "keys", "names")} for r in rows]
    ).merge(matches[["match_id", "split", "in_test"]], left_on="mid", right_on="match_id")

    types: Counter[str] = Counter()
    keys: Counter[str] = Counter()
    names: set[str] = set()
    for r in rows:
        types.update(r["types"])
        keys.update(r["keys"])
        names |= r["names"]
    total_events = sum(types.values())
    var_hits = sorted(n for n in names | set(types) if "var" in n.lower().split() or "review" in n.lower())

    out = ["# 01 — Data audit", "", f"Matches scanned: {len(rows)} of {len(use)} registered (events downloaded).", ""]
    out += ["## Counts per split", ""]
    g = (
        df.groupby("split")
        .agg(matches=("mid", "count"), events=("n", "sum"), goals=("goals", "sum"),
             own_goals=("own", "sum"), shots=("shots", "sum"), penalties=("pens", "sum"),
             red_cards=("reds", "sum"))
        .reset_index()
    )
    out += [g.to_markdown(index=False), ""]
    tmp = df[df.in_test]
    out += [f"(`in_test` matches incl. the 2 demo matches: {len(tmp)} matches, {int(tmp.goals.sum() + tmp.own.sum())} goals incl. own goals)", ""]
    out += ["## Event type inventory", "", "| type | count | share |", "|---|---|---|"]
    out += [f"| {t} | {c} | {c / total_events:.2%} |" for t, c in types.most_common()]
    out += ["", "## Top-level field availability (share of all events)", "", "| field | share |", "|---|---|"]
    out += [f"| {k} | {c / total_events:.1%} |" for k, c in keys.most_common()]
    out += ["", "## Shots with xG", "",
            f"{int(df.xg_shots.sum())} of {int(df.shots.sum())} shots carry `statsbomb_xg`.", ""]
    out += ["## VAR / review events", "",
            f"Searched all event type names and nested `name` values for 'VAR' or 'review'. Hits: {var_hits or 'NONE'}.",
            "", "Conclusion: " + ("explicit VAR/review events exist — see hits." if var_hits
                                   else "no explicit VAR/review event type exists in this data. A VAR trigger is NOT built; "
                                        "the corrections mechanism is exercised with a synthetic injected deletion only."), ""]

    out += ["## 360 coverage for demo matches", "", "| match | frames | median players/frame | min | max |", "|---|---|---|---|---|"]
    for mid, name in [(3857255, "Japan v Spain"), (3857292, "Costa Rica v Germany")]:
        t = client.three_sixty(mid)
        n = [len(f["freeze_frame"]) for f in t]
        out.append(f"| {name} ({mid}) | {len(t)} | {statistics.median(n)} | {min(n)} | {max(n)} |")
    out += ["", "## Live-parity matrix", "", "| field | live-available | reasoning |", "|---|---|---|"]
    out += [f"| {a} | {b} | {c} |" for a, b, c in LIVE_PARITY]
    out += ["", "Sources: Hudl live football data; Sportradar soccer push feed (see STATE.md Sources).", ""]

    demo = df[df.split == "demo"].set_index("mid")
    out += ["## Demo matches: goal reconciliation", "", "| match_id | shot goals | own goals | registry score total |", "|---|---|---|---|"]
    for demo_id, drow in demo.iterrows():
        m = matches[matches.match_id == demo_id].iloc[0]
        out.append(f"| {demo_id} | {drow.goals} | {drow.own} | {m.home_score + m.away_score} |")
    out += ["", "## Known quirks", "",
            "- `timestamp` resets each period (1st/2nd half), so a continuous clock must be built (Slice 2).",
            "- Own goals appear as `Own Goal Against` (and `Own Goal For`); scores must add them (Slice 2 reducer).",
            "- Many club seasons (La Liga etc.) contain only a subset of matches (e.g. one club's matches).",
            "- Group-stage-only data: no penalty shootouts in the demo matches.", ""]
    REPORT.write_text("\n".join(out))
    print(g.to_string())
    print("VAR hits:", var_hits)


if __name__ == "__main__":
    main()
