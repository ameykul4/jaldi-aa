"""Set pieces as first-class moments: award time, kick time, location, outcome.

Open data has no 'corner awarded' event. For corners the award time is APPROXIMATED as the time of the
event just before the kick (ball going out). A live feed provides the award explicitly (CLAUDE.md rule 4:
used for the replay's triggers only, never as a model feature).
"""

from __future__ import annotations

import numpy as np
import pandas as pd

GOAL_WINDOW_S = (
    15.0  # a set piece "scores" if the taking team scores within this window after the kick
)
FK_MIN_X = 70.0  # free kicks won in the attacking 40% of the pitch count as dangerous (matches the old trigger)
CORNER_PRIOR_MAX_S = 90.0


def fk_zone(x: float, y: float) -> str:
    xb = "far" if x < 80 else ("mid" if x < 90 else "near")
    yb = "wide" if (y < 25 or y > 55) else "central"
    return f"fk_{xb}_{yb}"


def extract(ev: pd.DataFrame) -> pd.DataFrame:
    """One row per set piece. Columns: kind, zone, team_id, period, t_award, t_kick, x, y, goal, lead_s, approx."""
    ev = ev[ev.period <= 2].sort_values(["period", "t_period_s", "seq"]).reset_index(drop=True)
    goals = ev[(ev.is_goal) | (ev.is_own_goal)]
    goal_t = {
        int(tid): np.sort(g.t_match_s.to_numpy())
        for tid, g in goals.groupby(goals.team_id.where(~goals.is_own_goal, -goals.team_id))
    }
    rows: list[dict[str, object]] = []

    def scored(team: int, t_kick_m: float) -> bool:
        a = goal_t.get(team, np.array([]))
        return bool(((a > t_kick_m) & (a <= t_kick_m + GOAL_WINDOW_S)).any())

    for i, e in ev.iterrows():
        if e.type == "Pass" and e.subtype == "Corner":
            prior = ev.iloc[i - 1] if i > 0 else None
            has = (
                prior is not None
                and prior.period == e.period
                and e.t_period_s - prior.t_period_s <= CORNER_PRIOR_MAX_S
            )
            ta = float(prior.t_period_s) if has else float(e.t_period_s)
            rows.append(
                {
                    "kind": "corner",
                    "zone": "corner",
                    "team_id": int(e.team_id),
                    "period": int(e.period),
                    "t_award": ta,
                    "t_kick": float(e.t_period_s),
                    "t_kick_m": float(e.t_match_s),
                    "x": float(e.x),
                    "y": float(e.y),
                    "goal": scored(int(e.team_id), float(e.t_match_s)),
                    "approx": True,
                }
            )
        elif e.type == "Foul Won" and (e.outcome == "Penalty" or e.x >= FK_MIN_X):
            team, pen = int(e.team_id), e.outcome == "Penalty"
            nxt = ev[
                (ev.index > i)
                & (ev.team_id == team)
                & (ev.period == e.period)
                & (ev.t_period_s - e.t_period_s <= 240)
            ]
            want = (
                nxt[(nxt.type == "Shot") & (nxt.subtype == "Penalty")]
                if pen
                else nxt[(nxt.subtype == "Free Kick") & nxt.type.isin(["Pass", "Shot"])]
            )
            kick = want.iloc[0] if len(want) else None
            tk_m = float(kick.t_match_s) if kick is not None else float(e.t_match_s)
            rows.append(
                {
                    "kind": "penalty" if pen else "free_kick",
                    "zone": "penalty" if pen else fk_zone(float(e.x), float(e.y)),
                    "team_id": team,
                    "period": int(e.period),
                    "t_award": float(e.t_period_s),
                    "t_kick": float(kick.t_period_s) if kick is not None else np.nan,
                    "t_kick_m": tk_m,
                    "x": float(e.x),
                    "y": float(e.y),
                    "goal": scored(team, tk_m - 0.01) if kick is not None else False,
                    "approx": False,
                }
            )
    df = pd.DataFrame(rows)
    if df.empty:
        return df
    df["lead_s"] = df.t_kick - df.t_award
    df["match_id"] = int(ev.match_id.iloc[0])
    return df
