"""Imminence reference: empirical CDF of M-Danger(60 s) on the VALIDATION fold (never test)."""

from __future__ import annotations

import json

import joblib
import numpy as np
import pandas as pd

from jaldi.models.train import ROOT, fold_assign, load

OUT = ROOT / "config" / "imminence_reference.json"
STOPPAGE_OUT = ROOT / "config" / "stoppage_reference.json"


def main() -> None:
    reg = pd.read_csv(ROOT / "data" / "match_registry.csv").merge(
        pd.read_csv(ROOT / "data" / "competition_registry.csv")[["competition_id", "season_id", "competition"]],
        on=["competition_id", "season_id"],
    )
    tr = load(["train"], reg)
    fold = tr.match_id.map(fold_assign(tr.match_id.to_numpy()))
    val = tr[fold == 0]
    model = joblib.load(ROOT / "models" / "m_danger_60.joblib")
    p = model.predict(val)
    qs = np.quantile(p, np.linspace(0, 1, 201))
    OUT.write_text(json.dumps({"source": "validation fold 0 predictions of m_danger_60", "n": len(p),
                               "quantiles": [round(float(q), 6) for q in qs]}))
    # expected total playing time (periods 1-2) from training matches only
    lens = []
    for mid in tr.match_id.unique()[:600]:
        ev = pd.read_parquet(ROOT / "data" / "canonical" / f"{mid}.parquet", columns=["period", "t_period_s"])
        lens.append(ev[ev.period <= 2].groupby("period").t_period_s.max().sum())
    STOPPAGE_OUT.write_text(json.dumps({"mean_total_play_s": float(np.mean(lens)), "n_matches": len(lens),
                                        "base_rate_60s_train": float(tr.goal_next_60.mean())}))
    print(OUT.read_text()[:120], STOPPAGE_OUT.read_text())


if __name__ == "__main__":
    main()
