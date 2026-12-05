"""Per-match features + labels on a sampling grid.

Leak-free by construction: every feature at grid time t uses only events with
t_match_s <= t (windows are (t-w, t], clipped at the start of the period). Labels use only
events with t < t_event <= t+h, clipped at the end of the period.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from jaldi.features.registry import FAST_SPEED_THRESH, GRID_STEP_S, WINDOWS

MIN_BASE = {1: 0.0, 2: 45.0, 3: 90.0, 4: 105.0}
POSSESSION_TYPES = ("Pass", "Carry", "Ball Receipt*", "Dribble", "Shot")
LABELS = ["goal_next_60", "goal_next_120", "shot_next_30"]


def _count(times: np.ndarray, hi: np.ndarray, lo: np.ndarray) -> np.ndarray:
    return np.searchsorted(times, hi, "right") - np.searchsorted(times, lo, "right")


def _wsum(times: np.ndarray, vals: np.ndarray, hi: np.ndarray, lo: np.ndarray) -> np.ndarray:
    cum = np.concatenate([[0.0], np.cumsum(vals)])
    out: np.ndarray = cum[np.searchsorted(times, hi, "right")] - cum[np.searchsorted(times, lo, "right")]
    return out


def _possession_table(ev: pd.DataFrame) -> pd.DataFrame:
    """One row per possession-action event, with running stats per (possession, team).

    Causal: the owner of a row is the team of that action itself, and every running statistic
    (first/cummax/cumsum) only looks at the same group's earlier-or-equal rows.
    """
    o = ev[ev.type.isin(POSSESSION_TYPES) & ev.possession_id.notna()].copy()
    o["owner"] = o.team_id
    o["bx"] = np.fmax(o.x.to_numpy(dtype=float), o.end_x.to_numpy(dtype=float))
    g = o.groupby(["possession_id", "team_id"])
    o["start_t"] = g.t_match_s.transform("first")
    o["start_x"] = g.x.transform("first")
    o["max_x"] = g.bx.cummax()
    fwd = (o.type.isin(["Pass", "Carry"])) & ((o.end_x - o.x) >= 10)
    o["prog"] = fwd.astype(float).groupby([o.possession_id, o.team_id]).cumsum()
    return o[["t_match_s", "period", "possession_id", "owner", "start_t", "start_x", "max_x", "prog"]]


def compute_match_features(
    events: pd.DataFrame,
    home_id: int,
    away_id: int,
    step_s: float = GRID_STEP_S,
) -> pd.DataFrame:
    ev = events[events.period <= 4].sort_values(["period", "t_period_s", "seq"]).reset_index(drop=True)
    if ev.empty:
        return pd.DataFrame()
    tm = ev.t_match_s.to_numpy(dtype=float)
    typ = ev.type.to_numpy(dtype=object)
    team = ev.team_id.to_numpy(dtype=float)
    x, y = ev.x.to_numpy(dtype=float), ev.y.to_numpy(dtype=float)
    ex, ey = ev.end_x.to_numpy(dtype=float), ev.end_y.to_numpy(dtype=float)
    outcome = ev.outcome.to_numpy(dtype=object)
    subtype = ev.subtype.to_numpy(dtype=object)
    xg = np.nan_to_num(ev.xg.to_numpy(dtype=float))

    is_pass, is_carry = typ == "Pass", typ == "Carry"
    complete = outcome == "Complete"
    moving = is_carry | (is_pass & complete)
    in_box_end = (ex >= 102) & (ey >= 18) & (ey <= 62)
    in_box_start = (x >= 102) & (y >= 18) & (y <= 62)
    masks = {
        "f3_entries": moving & (x < 80) & (ex >= 80),
        "box_entries": moving & in_box_end & ~in_box_start,
        "shots": typ == "Shot",
        "xg": typ == "Shot",
        "corners": is_pass & (subtype == "Corner"),
        "passes": is_pass,
    }
    recov = (typ == "Ball Recovery") & (x >= 60)
    pass_f3 = is_pass & complete & (x >= 80)
    dfk = (typ == "Foul Won") & (x >= 70)

    goal_for = {
        tid: np.sort(tm[((ev.is_goal.to_numpy() & (team == tid)) | (ev.is_own_goal.to_numpy() & (team == other)))])
        for tid, other in ((home_id, away_id), (away_id, home_id))
    }
    red = ev.card.isin(["Red Card", "Second Yellow"]).to_numpy()
    red_t = {tid: np.sort(tm[red & (team == tid)]) for tid in (home_id, away_id)}
    shot_t = {tid: tm[(typ == "Shot") & (team == tid)] for tid in (home_id, away_id)}

    poss = _possession_table(ev)
    poss_t = poss.t_match_s.to_numpy(dtype=float)
    last_poss_id = ev.possession_id.to_numpy(dtype=float)

    # grid
    parts_t, parts_p, parts_off, parts_end = [], [], [], []
    for p, grp in ev.groupby("period"):
        length = float(grp.t_period_s.max())
        p_off = float((grp.t_match_s - grp.t_period_s).iloc[0])
        g = np.arange(step_s, length + 1e-9, step_s)
        parts_t.append(p_off + g)
        parts_p.append(np.full(len(g), p))
        parts_off.append(np.full(len(g), p_off))
        parts_end.append(np.full(len(g), p_off + length))
    t = np.concatenate(parts_t)
    if len(t) == 0:
        return pd.DataFrame()
    period = np.concatenate(parts_p)
    off = np.concatenate(parts_off)
    pend_t = np.concatenate(parts_end)
    t_in_period = t - off

    last = np.searchsorted(tm, t, "right") - 1
    has_last = last >= 0
    li = np.clip(last, 0, None)
    secs_since = np.where(has_last, np.minimum(t - tm[li], 60.0), 60.0)

    pi = np.searchsorted(poss_t, t, "right") - 1
    pii = np.clip(pi, 0, None)
    pr = poss.iloc[pii].reset_index(drop=True)
    same_poss = (
        (pi >= 0)
        & (pr.period.to_numpy() == period)
        & (pr.possession_id.to_numpy() == last_poss_id[li])
        & has_last
    )
    dur = np.where(same_poss, t_in_period - (pr.start_t.to_numpy() - off), 0.0)
    dur = np.clip(dur, 0, None)
    start_x = np.where(same_poss, np.nan_to_num(pr.start_x.to_numpy(dtype=float), nan=60.0), 0.0)
    max_x = np.where(same_poss, np.nan_to_num(pr.max_x.to_numpy(dtype=float), nan=60.0), 0.0)
    speed = np.where(same_poss, (max_x - start_x) / np.maximum(dur, 3.0), 0.0)
    prog = np.where(same_poss, pr.prog.to_numpy(dtype=float), 0.0)
    owner = np.where(same_poss, pr.owner.to_numpy(dtype=float), -1.0)
    fast = same_poss & (start_x < 60) & (speed >= FAST_SPEED_THRESH) & ((max_x - start_x) >= 20)

    frames = []
    for tid, oid, is_home in ((home_id, away_id, 1), (away_id, home_id, 0)):
        cols: dict[str, np.ndarray] = {
            "match_id": np.full(len(t), ev.match_id.iloc[0]),
            "team_id": np.full(len(t), tid),
            "opp_id": np.full(len(t), oid),
            "period": period,
            "t_period_s": t_in_period,
            "t_match_s": t,
            "minute": np.array([MIN_BASE[int(p)] for p in period]) + t_in_period / 60.0,
            "score_diff": (np.searchsorted(goal_for[tid], t, "right") - np.searchsorted(goal_for[oid], t, "right")).astype(float),
            "reds_for": np.searchsorted(red_t[tid], t, "right").astype(float),
            "reds_against": np.searchsorted(red_t[oid], t, "right").astype(float),
            "is_second_half": (period >= 2).astype(float),
            "in_stoppage": np.where(period <= 2, t_in_period > 2700, t_in_period > 900).astype(float),
            "is_home": np.full(len(t), float(is_home)),
        }
        for who, wt in (("for", tid), ("against", oid)):
            side = team == wt
            for w in WINDOWS:
                lo = np.maximum(t - w, off - 1e-6)
                for name, m in masks.items():
                    mm = m & side
                    if name == "xg":
                        cols[f"xg_{who}_{w}"] = _wsum(tm[mm], xg[mm], t, lo)
                    else:
                        cols[f"{name}_{who}_{w}"] = _count(tm[mm], t, lo).astype(float)
            lo120 = np.maximum(t - 120, off - 1e-6)
            for name, m in (("recov_opp_half", recov), ("pass_f3", pass_f3), ("danger_fk", dfk)):
                cols[f"{name}_{who}_120"] = _count(tm[m & side], t, lo120).astype(float)
            last_team_is = has_last & (team[li] == wt) & ((t - tm[li]) <= 120)
            cols[f"pend_fk_{who}"] = (last_team_is & (typ[li] == "Foul Won") & (x[li] >= 70)).astype(float)
            cols[f"pend_pen_{who}"] = (last_team_is & (typ[li] == "Foul Won") & (outcome[li] == "Penalty")).astype(float)
            cols[f"fast_transition_{who}"] = (fast & (owner == wt)).astype(float)
        cols["poss_owner_is_team"] = (owner == tid).astype(float)
        cols["poss_duration_s"] = dur
        cols["poss_start_x"] = start_x
        cols["poss_max_x"] = max_x
        cols["poss_speed"] = speed
        cols["poss_progressive"] = prog
        cols["secs_since_event"] = secs_since
        # labels (strictly future, clipped at period end)
        for h in (60, 120):
            hi = np.minimum(t + h, pend_t)
            cols[f"goal_next_{h}"] = (_count(goal_for[tid], hi, t) > 0).astype(float)
        hi = np.minimum(t + 30, pend_t)
        cols["shot_next_30"] = (_count(shot_t[tid], hi, t) > 0).astype(float)
        fin = len(goal_for[tid]) - len(goal_for[oid])
        cols["result"] = np.full(len(t), 2 if fin > 0 else (1 if fin == 0 else 0))
        frames.append(pd.DataFrame(cols))
    out = pd.concat(frames, ignore_index=True)
    f32 = [c for c in out.columns if out[c].dtype == np.float64 and c not in ("t_period_s", "t_match_s")]
    out[f32] = out[f32].astype(np.float32)
    return out
