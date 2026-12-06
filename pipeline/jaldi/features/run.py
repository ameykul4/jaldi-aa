"""python -m jaldi.features -> data/features/{split}/{match_id}.parquet"""

from __future__ import annotations

from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import pandas as pd

from jaldi.features.compute import compute_match_features

ROOT = Path(__file__).resolve().parents[2]
CANON = ROOT / "data" / "canonical"
OUT = ROOT / "data" / "features"


def one(args: tuple[int, int, int, str, float]) -> tuple[int, int]:
    mid, home, away, split, step = args
    ev = pd.read_parquet(CANON / f"{mid}.parquet")
    feats = compute_match_features(ev, home, away, step)
    (OUT / split).mkdir(parents=True, exist_ok=True)
    feats.to_parquet(OUT / split / f"{mid}.parquet", index=False)
    return mid, len(feats)


def main(step: float = 10.0) -> None:
    reg = pd.read_csv(ROOT / "data" / "match_registry.csv")
    reg = reg[reg.split.isin(["train", "test", "demo", "sandbox", "tourval"])]
    jobs = [
        (int(r["match_id"]), int(r["home_team_id"]), int(r["away_team_id"]), str(r["split"]), step)
        for r in reg.to_dict("records")
    ]
    with ProcessPoolExecutor() as ex:
        res = list(ex.map(one, jobs, chunksize=20))
    print(f"matches {len(res)} rows {sum(n for _, n in res):,}")
