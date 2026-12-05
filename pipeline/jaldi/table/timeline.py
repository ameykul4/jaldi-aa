"""Table (qualification / stakes) timeline on the wall clock, driven by match signals."""

from __future__ import annotations

import json
from collections.abc import Sequence
from pathlib import Path
from typing import Any

import numpy as np

from jaldi.table.sim import TableSim, stake_value, table_leverage

ROOT = Path(__file__).resolve().parents[2]
TAU_S = 120.0  # rate decays from the current danger to the base rate with this time constant


def _refs() -> tuple[float, float]:
    r = json.loads((ROOT / "config" / "stoppage_reference.json").read_text())
    return float(r["mean_total_play_s"]), float(r["base_rate_60s_train"])


def played_s(tl: dict[str, Any], i: int) -> float:
    p, tp = tl["period"][i], tl["tp"][i]
    if p == 1:
        return float(tp)
    if p == 0:
        return float(tl["p1_len_s"])
    return float(tl["p1_len_s"] + tp)


def remaining_s(tl: dict[str, Any], i: int, expected_total: float) -> float:
    w = i * tl["step_s"]
    if w >= tl["end_wall_s"]:
        return 0.0
    return max(expected_total - played_s(tl, i), 60.0)


def expected_remaining_goals(lam_now_per_s: float, lam0_per_s: float, rem_s: float) -> float:
    if rem_s <= 0:
        return 0.0
    return float(lam0_per_s * rem_s + (lam_now_per_s - lam0_per_s) * TAU_S * (1 - np.exp(-rem_s / TAU_S)))


def danger_to_rate(p: float) -> float:
    return float(-np.log(1 - min(p, 0.95)) / 60.0)


def build_table_timeline(
    sim: TableSim, timelines: Sequence[dict[str, Any] | None], match_team_idx: list[tuple[int, int]],
    cutoffs: tuple[int, ...], eval_step_s: int, out_step_s: int,
) -> dict[str, Any]:
    """timelines[k] is the signal timeline of sim.matches[k] (None = pending, not live)."""
    expected_total, base = _refs()
    lam0 = danger_to_rate(base)
    live = [t for t in timelines if t is not None]
    n = max(len(t["imminence"]) * t["step_s"] for t in live)
    evals = list(range(0, n, eval_step_s))
    # also evaluate exactly at every goal (and 1 s after) so swings are sharp
    goal_ws = {round(m["w"]) for t in live for m in t["moments"] if m["type"] in ("goal", "own_goal")}
    evals = sorted(set(evals) | {w for g in goal_ws for w in (g - 1, g + 1) if 0 <= w < n})
    names = sim.teams
    rows = []
    for w in evals:
        cur = np.zeros((len(timelines), 2))
        lam_now = np.zeros((len(timelines), 2))
        lam_rem = np.zeros((len(timelines), 2))
        for k, t in enumerate(timelines):
            if t is None:
                lam_now[k] = 1e-12
                lam_rem[k] = lam0 * expected_total
                continue
            i = min(w // t["step_s"], len(t["imminence"]) - 1)
            cur[k] = t["score"][i]
            rem = remaining_s(t, i, expected_total)
            on = t["period"][i] != 0 and rem > 0
            for side in (0, 1):
                lam_now[k, side] = danger_to_rate(t["danger"][i][side]) if on else lam0
                lam_rem[k, side] = expected_remaining_goals(lam_now[k, side], lam0, rem)
        rp = sim.rank_probs(cur, lam_rem)
        stake, lev = table_leverage(sim, cur, lam_rem, np.maximum(lam_now, 1e-9), cutoffs)
        rows.append({"w": w, "rank_probs": rp, "stake": stake, "lev": lev})
    # sample on out grid (step interpolation: last evaluated value at or before w)
    ew = np.array([r["w"] for r in rows])
    grid = np.arange(0, n, out_step_s)
    pick = np.clip(np.searchsorted(ew, grid, "right") - 1, 0, len(rows) - 1)
    rank_probs = np.stack([rows[j]["rank_probs"] for j in pick])  # (G, T, positions)
    cum = np.cumsum(rank_probs, axis=2)
    return {
        "teams": names, "step_s": out_step_s, "cutoffs": list(cutoffs),
        "p_rank_le": {str(c): np.round(cum[:, :, c - 1], 4).tolist() for c in cutoffs},
        "stake": np.round(np.stack([rows[j]["stake"] for j in pick]), 4).tolist(),
        "table_leverage": np.round(np.stack([rows[j]["lev"] for j in pick]), 4).tolist(),
        "n_sims": sim.n_sims, "seed": sim.seed, "tau_s": TAU_S, "expected_total_play_s": expected_total,
        "eval_step_s": eval_step_s,
    }


def final_stake(sim: TableSim, cur: np.ndarray, cutoffs: tuple[int, ...]) -> np.ndarray:
    return stake_value(sim.rank_probs(cur, np.zeros_like(cur)), cutoffs)
