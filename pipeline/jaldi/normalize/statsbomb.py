"""StatsBomb raw events -> canonical events."""

from __future__ import annotations

from typing import Any

import pandas as pd

from jaldi.normalize.clock import parse_timestamp, period_offsets
from jaldi.normalize.schema import COLUMNS

SET_PIECE_SUBTYPES = {"Corner", "Free Kick", "Throw-in", "Goal Kick", "Kick Off", "Penalty"}


def _subtype(e: dict[str, Any]) -> str | None:
    for k, v in e.items():
        if k != "type" and isinstance(v, dict) and isinstance(v.get("type"), dict):
            return str(v["type"]["name"])
    return None


def _payload(e: dict[str, Any]) -> dict[str, Any]:
    for k in ("pass", "shot", "carry", "dribble", "duel", "goalkeeper", "foul_committed"):
        if isinstance(e.get(k), dict):
            return e[k]  # type: ignore[no-any-return]
    return {}


def drop_period_regressions(raw: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], int]:
    """Source defect guard: drop events whose period goes backwards (e.g. match 3825848)."""
    kept: list[dict[str, Any]] = []
    top = 0
    for e in raw:
        if e["period"] < top:
            continue
        top = e["period"]
        kept.append(e)
    return kept, len(raw) - len(kept)


def to_canonical(raw: list[dict[str, Any]], match_id: int) -> pd.DataFrame:
    raw, dropped = drop_period_regressions(raw)
    lengths: dict[int, float] = {}
    for e in raw:
        p = e["period"]
        lengths[p] = max(lengths.get(p, 0.0), parse_timestamp(e["timestamp"]))
    offsets = period_offsets(lengths)

    rows: list[dict[str, Any]] = []
    for e in raw:
        etype = e["type"]["name"]
        sub = _subtype(e)
        body = _payload(e)
        loc = e.get("location")
        end = body.get("end_location")
        shot = e.get("shot") or {}
        outcome = (body.get("outcome") or {}).get("name")
        if etype == "Pass" and outcome is None:
            outcome = "Complete"
        if etype == "Foul Won" and (e.get("foul_won") or {}).get("penalty"):
            outcome = "Penalty"
        card = ((e.get("foul_committed") or {}).get("card") or (e.get("bad_behaviour") or {}).get("card"))
        t_period = parse_timestamp(e["timestamp"])
        rows.append(
            {
                "event_id": e["id"],
                "match_id": match_id,
                "seq": e["index"],
                "period": e["period"],
                "t_period_s": t_period,
                "t_match_s": offsets[e["period"]] + t_period,
                "minute": e["minute"],
                "second": e["second"],
                "type": etype,
                "subtype": sub,
                "team_id": e["team"]["id"],
                "team_name": e["team"]["name"],
                "player_id": (e.get("player") or {}).get("id"),
                "player_name": (e.get("player") or {}).get("name"),
                "x": loc[0] if loc else None,
                "y": loc[1] if loc else None,
                "end_x": end[0] if end else None,
                "end_y": end[1] if end else None,
                "xg": shot.get("statsbomb_xg"),
                "outcome": outcome,
                "play_pattern": e["play_pattern"]["name"],
                "possession_id": e.get("possession"),
                "is_set_piece": sub in SET_PIECE_SUBTYPES,
                "card": card["name"] if card else None,
                "is_goal": etype == "Shot" and outcome == "Goal",
                "is_own_goal": etype == "Own Goal Against",
                "is_penalty": etype == "Shot" and sub == "Penalty",
                "raw_ref": e["id"],
                "version": 1,
                "deleted": False,
            }
        )
    df = pd.DataFrame(rows, columns=COLUMNS)
    for c in ("x", "y", "end_x", "end_y", "xg", "t_period_s", "t_match_s"):
        df[c] = df[c].astype("float64")
    df.attrs["dropped_events"] = dropped
    return df
