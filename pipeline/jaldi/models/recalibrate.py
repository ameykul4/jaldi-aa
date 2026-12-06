"""python -m jaldi.models.recalibrate [final]

Re-calibrates M-Danger on the TOURNAMENT VALIDATION set (WC 2018, Euro 2020, AFCON 2023, Copa America 2024) to fix the
club -> tournament over-prediction found in Slice 4. The booster is untouched; only the calibrator on its raw output is refit.
Choice between club calibrator / Platt / isotonic is made by 5-fold CV by match inside tourval. `final` additionally evaluates
the held-out test set (WC22 + Euro24) ONCE, for the model card.
"""

from __future__ import annotations

import json
import sys
from typing import Any

import joblib
import numpy as np
import pandas as pd

from jaldi.models.metrics import binary_metrics, reliability_plot, reliability_points
from jaldi.models.train import REPORTS, ROOT, fit_calibrator, fold_assign, load
from jaldi.models.wrappers import DangerModel

OUT = ROOT / "config" / "imminence_reference.json"


def main(final: bool) -> None:
    reg = pd.read_csv(ROOT / "data" / "match_registry.csv").merge(
        pd.read_csv(ROOT / "data" / "competition_registry.csv")[
            ["competition_id", "season_id", "competition"]
        ],
        on=["competition_id", "season_id"],
    )
    tv = load(["tourval"], reg)
    fold = tv.match_id.map(fold_assign(tv.match_id.to_numpy(), 5))
    report: dict[str, Any] = {
        "n_rows": len(tv),
        "n_matches": int(tv.match_id.nunique()),
        "horizons": {},
    }
    lines = [
        "# 04b — M-Danger re-calibration on tournament validation",
        "",
        f"Tournament validation: {tv.match_id.nunique()} matches (WC 2018, Euro 2020, AFCON 2023, Copa America 2024), {len(tv):,} rows. Not train, not test.",
        "",
    ]
    for h in (60, 120):
        label = f"goal_next_{h}"
        old: DangerModel = joblib.load(ROOT / "models" / f"m_danger_{h}.joblib")
        raw = np.asarray(old.booster.predict(tv[old.features]), dtype=float)
        y = tv[label].to_numpy()
        p_club = old.predict(tv)
        scores: dict[str, list[float]] = {"club": [], "sigmoid": [], "isotonic": []}
        briers: dict[str, list[float]] = {"club": [], "sigmoid": [], "isotonic": []}
        for k in range(5):
            te, trn = (fold == k).to_numpy(), (fold != k).to_numpy()
            m = binary_metrics(y[te], p_club[te])
            scores["club"].append(m["logloss"])
            briers["club"].append(m["brier"])
            for kind in ("sigmoid", "isotonic"):
                cal = fit_calibrator(kind, raw[trn], y[trn])
                p = DangerModel(old.booster, old.features, cal, kind).predict(tv[te])
                m = binary_metrics(y[te], p)
                scores[kind].append(m["logloss"])
                briers[kind].append(m["brier"])
        mean_ll = {k: float(np.mean(v)) for k, v in scores.items()}
        mean_br = {k: float(np.mean(v)) for k, v in briers.items()}
        choice = min(("sigmoid", "isotonic"), key=lambda k: mean_ll[k])
        if mean_ll["club"] <= mean_ll[choice]:
            choice = "club"
        cal = None if choice == "club" else fit_calibrator(choice, raw, y)
        new = old if choice == "club" else DangerModel(old.booster, old.features, cal, choice)
        joblib.dump(new, ROOT / "models" / f"m_danger_{h}_tour.joblib")
        p_new = new.predict(tv)
        reliability_plot(
            {
                "club-calibrated": reliability_points(y, p_club, 12),
                "tournament re-calibrated (in-sample)": reliability_points(y, p_new, 12),
            },
            f"M-Danger {h} s on tournament validation",
            REPORTS / f"04b_danger{h}_tourval_reliability.png",
        )
        rec: dict[str, Any] = {
            "cv_logloss": mean_ll,
            "cv_brier": mean_br,
            "chosen": choice,
            "base_rate": float(y.mean()),
            "mean_pred_club": float(p_club.mean()),
            "mean_pred_tour": float(p_new.mean()),
        }
        if final:
            te = load(["test"], reg)
            yt = te[label].to_numpy()
            rec["test"] = {
                "club_calibrated": binary_metrics(yt, old.predict(te)),
                "tour_recalibrated": binary_metrics(yt, new.predict(te)),
            }
        report["horizons"][str(h)] = rec
        lines += [
            f"## {h} s horizon",
            "",
            f"- base rate in tournaments {rec['base_rate']:.4f}; mean prediction club-calibrated {rec['mean_pred_club']:.4f} → re-calibrated {rec['mean_pred_tour']:.4f}",
            f"- 5-fold CV by match, log-loss: {json.dumps({k: round(v, 5) for k, v in mean_ll.items()})}; Brier: {json.dumps({k: round(v, 6) for k, v in mean_br.items()})}",
            f"- chosen: **{choice}**",
        ]
        if final:
            lines += [
                "- held-out test (WC22 + Euro24), evaluated once:",
                "",
                "| model | Brier | log-loss | ROC-AUC | PR-AUC | base rate |",
                "|---|---|---|---|---|---|",
            ]
            for k, m in rec["test"].items():
                lines.append(
                    f"| {k} | {m['brier']:.6f} | {m['logloss']:.5f} | {m['roc_auc']:.4f} | {m['pr_auc']:.4f} | {m['base_rate']:.4f} |"
                )
        lines.append("")
        if h == 60:
            qs = np.quantile(p_new, np.linspace(0, 1, 201))
            OUT.write_text(
                json.dumps(
                    {
                        "source": "tournament-validation predictions of the re-calibrated m_danger_60",
                        "n": len(p_new),
                        "quantiles": [round(float(q), 6) for q in qs],
                    }
                )
            )
    (REPORTS / "04b_tour_recalibration.md").write_text("\n".join(lines))
    (REPORTS / "04b_tour_recalibration.json").write_text(json.dumps(report, indent=1))
    print("\n".join(lines))


if __name__ == "__main__":
    main(len(sys.argv) > 1 and sys.argv[1] == "final")
