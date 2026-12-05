"""Rule-based cricket signals for one real IPL chase (no trained model).

Ball times are SYNTHETIC (Cricsheet has no per-ball timestamps): base spacing with seeded jitter,
extra time after boundaries and wickets, and an over break. Documented in STATE.md.
"""

from __future__ import annotations

import json
from typing import Any

import numpy as np

from jaldi.ingest.cricsheet import CHOSEN_MATCH_ID, RAW

SEED = 42
PAR_RUNS_PER_BALL = 1.5  # assumption for the heat index (not fitted)


def build(match_id: str = CHOSEN_MATCH_ID) -> dict[str, Any]:
    d = json.loads((RAW / f"{match_id}.json").read_text())
    inn = d["innings"][1]
    target = inn["target"]["runs"]
    rng = np.random.default_rng(SEED)
    t = 0.0
    runs = wk = legal = 0
    bat: dict[str, list[int]] = {}
    last_wk_legal: list[int] = []
    balls: list[dict[str, Any]] = []
    triggers: list[dict[str, Any]] = []
    seen_trig: set[str] = set()
    for ov_i, ov in enumerate(inn["overs"]):
        for dl in ov["deliveries"]:
            extras = dl.get("extras", {})
            is_legal = not ({"wides", "noballs"} & set(extras))
            r = dl["runs"]["total"]
            bt = dl["batter"]
            gap = float(np.clip(rng.normal(38, 8), 20, 70))
            if dl["runs"]["batter"] in (4, 6):
                gap += 10
            if "wickets" in dl:
                gap += 60
            t += gap
            runs += r
            legal += int(is_legal)
            b = bat.setdefault(bt, [0, 0])
            b[0] += dl["runs"]["batter"]
            b[1] += int(is_legal)
            wicket = "wickets" in dl
            wk += int(wicket)
            if is_legal:
                last_wk_legal = (last_wk_legal + [int(wicket)])[-3:]
            needed = target - runs
            left = 120 - legal
            heat = 0.0 if needed <= 0 else float(max(0.0, 1 - abs(needed - left * PAR_RUNS_PER_BALL) / max(8.0, left * PAR_RUNS_PER_BALL + 6)))
            fired = []
            if 0 < needed <= 6 and left >= 1 and "within_one_hit" not in seen_trig:
                fired.append("within_one_hit")
            if ov_i == 19 and 0 < needed <= 20 and "last_over_close" not in seen_trig:
                fired.append("last_over_close")
            if 90 <= b[0] <= 99 and f"milestone_{bt}" not in seen_trig:
                fired.append("milestone_near")
            if last_wk_legal[-2:] == [1, 1] and is_legal and f"hat_{ov_i}" not in seen_trig:
                fired.append("hat_trick_ball")
            for f in fired:
                seen_trig.add({"milestone_near": f"milestone_{bt}", "hat_trick_ball": f"hat_{ov_i}"}.get(f, f))
                triggers.append({"w": round(t, 1), "type": f, "over": ov_i + 1})
            balls.append({"w": round(t, 1), "over": ov_i + 1, "runs": r, "batter": bt, "bowler": dl["bowler"],
                          "wicket": wicket, "total": runs, "wickets": wk, "needed": max(needed, 0),
                          "balls_left": max(left, 0), "heat": round(heat, 3), "batter_runs": b[0]})
            if needed <= 0:
                break
        t += 120  # between-overs break
    return {"match_id": match_id, "teams": d["info"]["teams"], "date": d["info"]["dates"][0],
            "target": target, "outcome": d["info"]["outcome"], "balls": balls, "triggers": triggers,
            "note": "Rule-based signals. Ball times are synthetic (seeded); Cricsheet has no per-ball timestamps."}
