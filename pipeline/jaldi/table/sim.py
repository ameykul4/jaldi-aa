"""Seeded Monte Carlo for tables (group or league) with live matches.

Common random numbers: one uniform matrix drawn once, mapped through the Poisson inverse CDF,
so results are deterministic and change smoothly as the rates change.
Tie-breaks: points, goal difference, goals scored (all matches); for ties that remain, a
head-to-head bonus for the winner of the pairwise match (group mode); remaining ties (incl. 3-way
head-to-head and fair play, which cannot be simulated) are resolved by a seeded lot.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
from scipy.stats import poisson

SEED = 42


@dataclass
class TableSim:
    teams: list[str]
    pre_pts: np.ndarray
    pre_gd: np.ndarray
    pre_gf: np.ndarray
    matches: list[tuple[int, int]]  # (home_idx, away_idx) simulated matches (live or pending)
    n_sims: int = 10_000
    seed: int = SEED
    h2h: dict[tuple[int, int], int] = field(default_factory=dict)  # played pair (i,j) -> 1 i won, -1 j won, 0 draw
    use_h2h: bool = True
    u: np.ndarray = field(init=False)
    lot: np.ndarray = field(init=False)

    def __post_init__(self) -> None:
        rng = np.random.default_rng(self.seed)
        self.u = rng.random((self.n_sims, 2 * len(self.matches)))
        self.lot = rng.random((self.n_sims, len(self.teams))) * 0.1

    def ranks(self, cur: np.ndarray, lam_rem: np.ndarray) -> np.ndarray:
        """cur: (m,2) current goals; lam_rem: (m,2) expected remaining goals. Returns (S,T) ranks 0..T-1."""
        add = poisson.ppf(self.u, lam_rem.reshape(1, -1)).reshape(self.n_sims, len(self.matches), 2)
        fin = cur.reshape(1, -1, 2) + add
        t = len(self.teams)
        pts = np.tile(self.pre_pts.astype(float), (self.n_sims, 1))
        gd = np.tile(self.pre_gd.astype(float), (self.n_sims, 1))
        gf = np.tile(self.pre_gf.astype(float), (self.n_sims, 1))
        h2h_bonus = np.zeros((self.n_sims, t))
        for k, (hi, ai) in enumerate(self.matches):
            hg, ag = fin[:, k, 0], fin[:, k, 1]
            pts[:, hi] += np.where(hg > ag, 3, np.where(hg == ag, 1, 0))
            pts[:, ai] += np.where(ag > hg, 3, np.where(hg == ag, 1, 0))
            gd[:, hi] += hg - ag
            gd[:, ai] += ag - hg
            gf[:, hi] += hg
            gf[:, ai] += ag
        key = pts * 1e6 + (gd + 200) * 1e3 + gf
        if self.use_h2h:
            pair_res: list[tuple[int, int, np.ndarray]] = []
            for (i, j), r in self.h2h.items():
                pair_res.append((i, j, np.full(self.n_sims, r)))
            for k, (hi, ai) in enumerate(self.matches):
                hg, ag = fin[:, k, 0], fin[:, k, 1]
                pair_res.append((hi, ai, np.sign(hg - ag).astype(int)))
            for i, j, res in pair_res:
                tied = key[:, i] == key[:, j]
                h2h_bonus[:, i] += np.where(tied & (res > 0), 0.5, 0.0)
                h2h_bonus[:, j] += np.where(tied & (res < 0), 0.5, 0.0)
        total = key + h2h_bonus + self.lot
        order = np.argsort(-total, axis=1)
        ranks = np.empty_like(order)
        rows = np.arange(self.n_sims)[:, None]
        ranks[rows, order] = np.arange(t)[None, :]
        return ranks

    def rank_probs(self, cur: np.ndarray, lam_rem: np.ndarray) -> np.ndarray:
        r = self.ranks(cur, lam_rem)
        t = len(self.teams)
        return np.stack([(r == p).mean(axis=0) for p in range(t)], axis=0).T  # (T, positions)


def stake_value(rank_probs: np.ndarray, cutoffs: tuple[int, ...]) -> np.ndarray:
    """E[#cutoffs cleared] per team: sum_c P(rank < c) (cutoffs are 1-based positions)."""
    cum = np.cumsum(rank_probs, axis=1)
    return np.sum([cum[:, c - 1] for c in cutoffs], axis=0)


def table_leverage(
    sim: TableSim, cur: np.ndarray, lam_rem: np.ndarray, lam_now: np.ndarray, cutoffs: tuple[int, ...]
) -> tuple[np.ndarray, np.ndarray]:
    """Per team: expected |change in stake value| from the next goal in any live match.
    Returns (stake_now, leverage)."""
    base = stake_value(sim.rank_probs(cur, lam_rem), cutoffs)
    flat = lam_now.reshape(-1)
    w = flat / flat.sum() if flat.sum() > 0 else np.full(len(flat), 1 / len(flat))
    lev = np.zeros(len(sim.teams))
    for idx in range(len(flat)):
        if w[idx] < 1e-6:
            continue
        k, side = divmod(idx, 2)
        c2 = cur.copy()
        c2[k, side] += 1
        lev += w[idx] * np.abs(stake_value(sim.rank_probs(c2, lam_rem), cutoffs) - base)
    return base, lev
