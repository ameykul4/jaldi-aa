"""360 export for the 3D/2D TV (presentation only; models never read this)."""

from __future__ import annotations

import json
from typing import Any

import pandas as pd

from jaldi.signals.timeline import BREAK_S, ROOT

BALL_TYPES = {"Pass": 0, "Carry": 1, "Shot": 2}


def export_360(match_id: int, home_id: int, tl: dict[str, Any]) -> dict[str, Any]:
    raw = json.loads((ROOT / "data" / "raw" / "statsbomb" / "three-sixty" / f"{match_id}.json").read_text())
    ev = pd.read_parquet(ROOT / "data" / "canonical" / f"{match_id}.parquet")
    ev = ev[ev.period <= 2].set_index("event_id")
    l1 = tl["p1_len_s"]

    def wall(period: int, tp: float) -> float:
        return float(tp if period == 1 else l1 + BREAK_S + tp)

    def mirror(x: float, y: float, away_actor: bool) -> list[float]:
        return [round(120 - x, 1), round(80 - y, 1)] if away_actor else [round(x, 1), round(y, 1)]

    frames: list[dict[str, Any]] = []
    for f in raw:
        e = ev.loc[f["event_uuid"]] if f["event_uuid"] in ev.index else None
        if e is None:
            continue
        away_actor = int(e.team_id) != home_id
        players = []
        for p in f["freeze_frame"]:
            is_home = bool(p["teammate"]) != away_actor
            flag = 2 if p["actor"] else (1 if p["keeper"] else 0)
            players.append([*mirror(p["location"][0], p["location"][1], away_actor), int(is_home), flag])
        frames.append({"w": round(wall(int(e.period), float(e.t_period_s)), 1), "players": players})
    frames.sort(key=lambda r: r["w"])

    moves: list[list[float]] = []
    for _, e in ev[ev.type.isin(BALL_TYPES) & ev.x.notna()].iterrows():
        away_actor = int(e.team_id) != home_id
        a = mirror(float(e.x), float(e.y), away_actor)
        b = mirror(float(e.end_x), float(e.end_y), away_actor) if pd.notna(e.end_x) else a
        moves.append([round(wall(int(e.period), float(e.t_period_s)), 1), BALL_TYPES[str(e.type)],
                      int(not away_actor), *a, *b, int(bool(e.is_goal))])
    moves.sort(key=lambda r: r[0])
    return {"match_id": match_id, "note": "Reconstructed from StatsBomb 360 snapshots; home attacks +x (0..120 x 0..80). "
            "Presentation only.", "frames": frames, "ball": moves}
