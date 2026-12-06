"""Per-second (or per-step) signal timeline for one match on the wall clock.

Wall clock: P1 at w = t_period; half-time break of BREAK_S (period = 0, values held); P2 after.
Group-stage / league matches only (periods 1-2).
"""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd

from jaldi.features.compute import compute_match_features
from jaldi.normalize.clock import DEFAULT_BREAKS_S
from jaldi.setpiece.extract import extract as extract_set_pieces

ROOT = Path(__file__).resolve().parents[2]
BREAK_S = DEFAULT_BREAKS_S[2]
TRIGGER_COOLDOWN_S = 30.0  # min gap between same-type/same-team triggers


@lru_cache(maxsize=1)
def models() -> tuple[Any, Any, Any]:
    m = ROOT / "models"
    # M-Danger re-calibrated on tournament validation (jaldi.models.recalibrate); M-Result unchanged
    return (joblib.load(m / "m_danger_60_tour.joblib"), joblib.load(m / "m_danger_120_tour.joblib"),
            joblib.load(m / "m_result.joblib"))


@lru_cache(maxsize=1)
def setpiece_cfg() -> dict[str, Any]:
    cfg: dict[str, Any] = json.loads((ROOT / "config" / "setpiece_stakes.json").read_text())
    return cfg


@lru_cache(maxsize=1)
def imminence_ref() -> np.ndarray:
    q = json.loads((ROOT / "config" / "imminence_reference.json").read_text())["quantiles"]
    return np.asarray(q, dtype=float)


def imminence(p: np.ndarray) -> np.ndarray:
    ref = imminence_ref()
    out: np.ndarray = np.interp(p, ref, np.linspace(0.0, 1.0, len(ref)))
    return out


def cols(*arrays: np.ndarray) -> list[list[float]]:
    out: list[list[float]] = np.round(np.stack(arrays, axis=1).astype(float), 4).tolist()
    return out


def team_leverage(p_goal: np.ndarray, v_now: np.ndarray, v_after: np.ndarray) -> np.ndarray:
    """Expected |change in value| from a goal by this team within the horizon."""
    out: np.ndarray = p_goal * np.abs(v_after - v_now)
    return out


def vec(a: np.ndarray) -> list[float]:
    out: list[float] = np.round(a.astype(float), 4).tolist()
    return out


def edges(flag: np.ndarray) -> np.ndarray:
    prev = np.concatenate([[0.0], flag[:-1]])
    return np.flatnonzero((flag > 0) & (prev <= 0))


def corner_awarded_times(ev: pd.DataFrame) -> list[tuple[int, float, int]]:
    """Reconstructed 'corner awarded' feed events as (period, t_period_s, team_id).

    Open data has no award event; a live feed does. The award time is taken as the time of the
    event just before the kick (the ball going out). Used for the replay's triggers only,
    never as a model feature.
    """
    out: list[tuple[int, float, int]] = []
    ev = ev[ev.period <= 2].sort_values(["period", "t_period_s", "seq"]).reset_index(drop=True)
    for i in ev.index[(ev.type == "Pass") & (ev.subtype == "Corner")]:
        kick = ev.loc[i]
        t_award = float(kick.t_period_s)
        if i > 0:
            prior = ev.loc[i - 1]
            if prior.period == kick.period and kick.t_period_s - prior.t_period_s <= 90:
                t_award = float(prior.t_period_s)
        out.append((int(kick.period), t_award, int(kick.team_id)))
    return out


def build_timeline(events: pd.DataFrame, home_id: int, away_id: int, names: dict[int, str],
                   step_s: int = 1) -> dict[str, Any]:
    d60, d120, res = models()
    ev = events[events.period <= 2].sort_values(["period", "t_period_s", "seq"]).reset_index(drop=True)
    feats = compute_match_features(ev, home_id, away_id, float(step_s))
    l1 = float(ev[ev.period == 1].t_period_s.max())
    l2 = float(ev[ev.period == 2].t_period_s.max())

    def wall(period: pd.Series, tp: pd.Series) -> np.ndarray:
        return np.where(period == 1, tp, l1 + BREAK_S + tp).astype(float)

    home = feats[feats.team_id == home_id].reset_index(drop=True)
    away = feats[feats.team_id == away_id].reset_index(drop=True)
    ph60, pa60 = d60.predict(home), d60.predict(away)
    ph120, pa120 = d120.predict(home), d120.predict(away)
    wp = res.predict_proba(home)  # home perspective: [loss, draw, win]
    v0 = wp[:, 2] + 0.5 * wp[:, 1]
    up, dn = home.copy(), home.copy()
    up["score_diff"] += 1
    dn["score_diff"] -= 1
    pu, pd_ = res.predict_proba(up), res.predict_proba(dn)
    vu, vd = pu[:, 2] + 0.5 * pu[:, 1], pd_[:, 2] + 0.5 * pd_[:, 1]
    lev_h = team_leverage(ph60, v0, vu)
    lev_a = team_leverage(pa60, v0, vd)

    w_rows = wall(home.period, home.t_period_s)
    n_wall = int(np.ceil((l1 + BREAK_S + l2) / step_s)) + 1
    grid = np.arange(n_wall) * float(step_s)
    idx = np.clip(np.searchsorted(w_rows, grid, side="right") - 1, 0, len(w_rows) - 1)
    in_break = (grid > l1) & (grid <= l1 + BREAK_S)
    period = np.where(grid <= l1, 1, np.where(in_break, 0, 2))
    tp = np.where(period == 1, grid, np.where(period == 2, grid - l1 - BREAK_S, l1))
    after_end = grid > l1 + BREAK_S + l2
    idx = np.where(after_end, len(w_rows) - 1, idx)

    def at(a: np.ndarray) -> np.ndarray:
        return a[idx]

    conf_raw = np.clip(1 - home.secs_since_event.to_numpy() / 60.0, 0.2, 1.0)
    # score and reds on the wall clock from events
    ev_wall = wall(ev.period, ev.t_period_s)
    is_h_goal = ((ev.is_goal & (ev.team_id == home_id)) | (ev.is_own_goal & (ev.team_id == away_id))).to_numpy()
    is_a_goal = ((ev.is_goal & (ev.team_id == away_id)) | (ev.is_own_goal & (ev.team_id == home_id))).to_numpy()
    h_goals, a_goals = np.sort(ev_wall[is_h_goal]), np.sort(ev_wall[is_a_goal])
    score = np.stack([np.searchsorted(h_goals, grid, "right"), np.searchsorted(a_goals, grid, "right")], axis=1)

    triggers: list[dict[str, Any]] = []
    last_t: dict[tuple[str, str], float] = {}

    def add(w: float, kind: str, side: str, tp_s: float, period_n: int, extra: dict[str, Any] | None = None) -> None:
        k = (kind, side)
        if kind not in ("goal_now", "penalty_kick_now") and w - last_t.get(k, -1e9) < TRIGGER_COOLDOWN_S:
            return
        last_t[k] = w
        triggers.append({"w": round(float(w), 1), "type": kind, "team": side, "period": period_n, "tp": round(float(tp_s), 1), **(extra or {})})

    # Set pieces are first-class moments (award time -> kick time). Stakes = P(goal | type/zone) x |dV| for the team that
    # won the set piece. fast_transition is a model-input signal only and is NOT emitted as a trigger.
    sp_cfg = setpiece_cfg()
    dv_up, dv_dn = np.abs(vu - v0), np.abs(vd - v0)

    def dv(w: float, side: str) -> float:
        i = int(np.clip(np.searchsorted(w_rows, w, side="right") - 1, 0, len(w_rows) - 1))
        return float((dv_up if side == "home" else dv_dn)[i])

    def sp_extra(kind: str, zone: str, w: float, side: str, kick_w: float) -> dict[str, Any]:
        pg = sp_cfg["p_goal"][kind].get(zone, sp_cfg["p_goal"][kind]["_type"])
        lev = float(pg) * dv(w, side)
        return {"p_goal": round(float(pg), 4), "lev": round(lev, 5), "hs": bool(lev >= sp_cfg["high_stakes_S"]),
                "kick_w": None if not np.isfinite(kick_w) else round(float(kick_w), 1)}

    for r in extract_set_pieces(ev).itertuples():
        side = "home" if int(r.team_id) == home_id else "away"
        w_a = float(r.t_award if r.period == 1 else l1 + BREAK_S + r.t_award)
        w_k = float(r.t_kick if r.period == 1 else l1 + BREAK_S + r.t_kick) if np.isfinite(r.t_kick) else float("nan")
        kind = {"corner": "corner_awarded", "free_kick": "free_kick_danger", "penalty": "penalty_awarded"}[str(r.kind)]
        add(w_a, kind, side, float(r.t_award), int(r.period), sp_extra(str(r.kind), str(r.zone), w_a, side, w_k))
    for side, df in (("home", home), ("away", away)):
        ww = wall(df.period, df.t_period_s)
        press = ((df.box_entries_for_60 >= 2) | (df.xg_for_120 >= 0.35)).to_numpy().astype(float)
        for i in edges(press):
            add(float(ww[i]), "sustained_pressure", side, float(df.t_period_s[i]), int(df.period[i]))
    # post-event "now" triggers (goal, penalty kick): fire at the feed time of the event, copy never carries the outcome
    for _, r in ev[(ev.is_goal | ev.is_own_goal) & (ev.period <= 2)].iterrows():
        w_g = float(r.t_period_s if r.period == 1 else l1 + BREAK_S + r.t_period_s)
        scorer_home = (r.team_id == home_id) != bool(r.is_own_goal)
        g_side = "home" if scorer_home else "away"
        add(w_g, "goal_now", g_side, float(r.t_period_s), int(r.period),
            {"p_goal": 1.0, "lev": round(dv(w_g, g_side), 5), "hs": True, "kick_w": round(w_g, 1)})
    for _, r in ev[(ev.type == "Shot") & (ev.subtype == "Penalty") & (ev.period <= 2)].iterrows():
        w_p = float(r.t_period_s if r.period == 1 else l1 + BREAK_S + r.t_period_s)
        p_side = "home" if r.team_id == home_id else "away"
        pg_pen = float(sp_cfg["p_goal"]["penalty"]["_type"])
        add(w_p, "penalty_kick_now", p_side, float(r.t_period_s), int(r.period),
            {"p_goal": round(pg_pen, 4), "lev": round(pg_pen * dv(w_p, p_side), 5), "hs": True, "kick_w": round(w_p, 1)})
    for _, r in ev[ev.card.isin(["Red Card", "Second Yellow"])].iterrows():
        w_r = float(r.t_period_s if r.period == 1 else l1 + BREAK_S + r.t_period_s)
        add(w_r, "red_card", "home" if r.team_id == home_id else "away", float(r.t_period_s), int(r.period))
    # stoppage-time in a one-goal (or level) game: first second past 45:00 of the 2nd half
    p2 = np.flatnonzero((period == 2) & (tp > 2700))
    if len(p2):
        i0 = int(p2[0])
        if abs(int(score[i0, 0]) - int(score[i0, 1])) <= 1:
            add(float(grid[i0]), "stoppage_close_game", "both", float(tp[i0]), 2)
    triggers.sort(key=lambda t: t["w"])

    moments = []
    for _, r in ev[(ev.is_goal | ev.is_own_goal | ev.card.isin(["Red Card", "Second Yellow"])) & (ev.period <= 2)].iterrows():
        w_r = float(r.t_period_s if r.period == 1 else l1 + BREAK_S + r.t_period_s)
        scorer_home = (r.team_id == home_id) != bool(r.is_own_goal)
        kind = "red_card" if isinstance(r.card, str) else ("own_goal" if r.is_own_goal else "goal")
        side = ("home" if r.team_id == home_id else "away") if kind == "red_card" else ("home" if scorer_home else "away")
        moments.append({"w": round(w_r, 1), "type": kind, "team": side, "player": r.player_name,
                        "minute": int(r.minute), "period": int(r.period), "tp": round(float(r.t_period_s), 1)})
    # big chances (shot xG >= 0.3, excluding penalties and goals): a labelled moment type for the backtest and the X-ray
    for _, r in ev[(ev.type == "Shot") & (ev.xg >= 0.3) & (ev.subtype != "Penalty") & ~ev.is_goal & (ev.period <= 2)].iterrows():
        w_r = float(r.t_period_s if r.period == 1 else l1 + BREAK_S + r.t_period_s)
        moments.append({"w": round(w_r, 1), "type": "big_chance", "team": "home" if r.team_id == home_id else "away", "player": r.player_name,
                        "minute": int(r.minute), "period": int(r.period), "tp": round(float(r.t_period_s), 1), "xg": round(float(r.xg), 3)})
    moments.sort(key=lambda m: m["w"])

    return {
        "match_id": int(ev.match_id.iloc[0]), "step_s": step_s,
        "home": {"id": home_id, "name": names[home_id]}, "away": {"id": away_id, "name": names[away_id]},
        "p1_len_s": round(l1, 1), "p2_len_s": round(l2, 1), "break_s": BREAK_S,
        "end_wall_s": round(l1 + BREAK_S + l2, 1),
        "period": period.tolist(), "tp": np.round(tp, 1).tolist(),
        "score": score.tolist(),
        "wp": cols(at(wp[:, 2]), at(wp[:, 1]), at(wp[:, 0])),
        "danger": cols(at(ph60), at(pa60)),
        "danger120": cols(at(ph120), at(pa120)),
        "imminence": vec(np.maximum(imminence(at(ph60)), imminence(at(pa60)))),
        "leverage": cols(at(lev_h), at(lev_a)),
        "confidence": vec(at(conf_raw)),
        "triggers": triggers, "moments": moments,
    }
