"""Standings computed from match results in the registry (never hand-typed)."""

from __future__ import annotations

import numpy as np
import pandas as pd


def standings(matches: pd.DataFrame, teams: list[str]) -> tuple[np.ndarray, np.ndarray, np.ndarray, dict[tuple[int, int], int]]:
    """pts, gd, gf arrays aligned to `teams`, and pairwise head-to-head results (i,j)->1/0/-1."""
    idx = {t: i for i, t in enumerate(teams)}
    pts, gd, gf = np.zeros(len(teams)), np.zeros(len(teams)), np.zeros(len(teams))
    h2h: dict[tuple[int, int], int] = {}
    for m in matches.to_dict("records"):
        if m["home"] not in idx or m["away"] not in idx:
            continue
        h, a = idx[m["home"]], idx[m["away"]]
        hs, as_ = int(m["home_score"]), int(m["away_score"])
        pts[h] += 3 if hs > as_ else (1 if hs == as_ else 0)
        pts[a] += 3 if as_ > hs else (1 if hs == as_ else 0)
        gd[h] += hs - as_
        gd[a] += as_ - hs
        gf[h] += hs
        gf[a] += as_
        h2h[(h, a)] = int(np.sign(hs - as_))
    return pts, gd, gf, h2h
