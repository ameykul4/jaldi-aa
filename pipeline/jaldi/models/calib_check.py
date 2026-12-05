"""Mean predicted vs observed goal rate on the held-out tournaments (reported, not tuned)."""

from __future__ import annotations

import joblib
import pandas as pd

from jaldi.models.train import ROOT, load


def main() -> None:
    reg = pd.read_csv(ROOT / "data" / "match_registry.csv").merge(
        pd.read_csv(ROOT / "data" / "competition_registry.csv")[["competition_id", "season_id", "competition"]],
        on=["competition_id", "season_id"],
    )
    te = load(["test", "demo"], reg)
    for h in (60, 120):
        p = joblib.load(ROOT / "models" / f"m_danger_{h}.joblib").predict(te)
        print(f"danger_{h}: mean predicted {p.mean():.5f} vs observed {te[f'goal_next_{h}'].mean():.5f}")


if __name__ == "__main__":
    main()
