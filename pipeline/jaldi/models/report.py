"""Generate reports/04_models.md and docs/model-cards/*.md from reports/04_metrics_final.json."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
CARDS = ROOT.parent / "docs" / "model-cards"

TEST_NOTE = (
    "**Known limitation (reported, not tuned away):** on the held-out tournaments the model "
    "over-predicts on average (mean predicted 1.55% vs observed 1.22% for the 60 s horizon; "
    "2.97% vs 2.41% for 120 s; measured by `python -m jaldi.models` + the check in STATE.md). "
    "Club-season goal rates are higher than World Cup/Euro rates. Ranking skill (AUC/PR-AUC) is "
    "unaffected; absolute probabilities are about 20-30% high on tournaments. No recalibration was "
    "done on the test set."
)


def fmt(d: dict[str, Any], keys: tuple[str, ...]) -> list[str]:
    return [f"{d[k]:.4f}" if k in d else "" for k in keys]


def table_binary(res: dict[str, Any]) -> str:
    rows = []
    for name in ("model", "base_rate", "heuristic"):
        r = res[name]
        rows.append([name, *fmt(r, ("brier", "logloss", "roc_auc", "pr_auc"))])
    return pd.DataFrame(rows, columns=["", "Brier", "log-loss", "ROC-AUC", "PR-AUC"]).to_markdown(index=False)


def main() -> None:
    data = json.loads((ROOT / "reports" / "04_metrics_final.json").read_text())
    m, log = data["metrics"], data["log"]
    out = ["# 04 — Models", "", "Run: `python -m jaldi.models final` (seed 42). Test set evaluated exactly once.", "",
           "## Selection log (validation only)", ""] + log + [""]
    for h in (60, 120):
        d = m[f"danger_{h}"]
        out += [f"## M-Danger, goal for team in next {h} s", "",
                f"Config {d['config']}, trees {d['n_trees']}, calibration **{d['calibration']}**.", "",
                "### Validation (calibrator fit on half the validation matches, scored on the other half)", "",
                table_binary(d["val"]), "", "### Test (WC 2022 + Euro 2024, 115 matches)", "",
                table_binary(d["test"]), ""]
        bm = pd.DataFrame(d["test"]["by_minute"])[["bucket", "base_rate", "brier", "logloss", "roc_auc", "pr_auc"]]
        out += ["By match-minute bucket (test):", "", bm.round(4).to_markdown(index=False), ""]
        if h == 60:
            vc = pd.DataFrame(d["val_by_competition"]).T[["base_rate", "logloss", "roc_auc", "pr_auc", "n"]]
            out += ["Validation by competition:", "", vc.round(4).to_markdown(), "",
                    "Top features by gain share: " + json.dumps(d["top_gain"]), "",
                    "Top features by mean |SHAP|: " + json.dumps(d["top_shap"]), ""]
            out += ["![reliability test](04_danger60_reliability_test.png)", ""]
        out += [TEST_NOTE, ""]
    r = m["result"]
    out += ["## M-Result, in-play win/draw/loss", "", f"Chosen: **{r['chosen']}**, calibration **{r['calibration']}**.", "",
            "### Validation", "", pd.DataFrame(r["val"]).T[["brier", "logloss", "accuracy"]].round(4).to_markdown(), "",
            "### Test", "", pd.DataFrame({k: r["test"][k] for k in ("model", "minute_score_only", "class_prior")}).T[["brier", "logloss", "accuracy"]].round(4).to_markdown(), "",
            "By minute (test log-loss):", "", pd.DataFrame(r["test"]["by_minute"]).round(4).to_markdown(index=False), "",
            "![result reliability](04_result_reliability_test.png)", ""]
    (ROOT / "reports" / "04_models.md").write_text("\n".join(out))

    CARDS.mkdir(parents=True, exist_ok=True)
    n_feats = int(log[0].split("features: ")[1].split(";")[0])
    d = m["danger_60"]
    card_d = f"""# Model card — M-Danger

**Task.** P(team scores in the next 60 s) from live-available match state (a 120 s variant is also trained).
**Intended use.** Ranking and sizing "imminence" inside the Jaldi Aa decision engine for a demo replay. Not for betting or fantasy scoring.
**Data.** StatsBomb Open Data, men's club seasons (2,294 matches, 2,618,632 rows, 10 s grid, both team perspectives). Held-out test: FIFA World Cup 2022 + UEFA Euro 2024 (115 matches). The 9 sandbox PL matches are excluded from training.
**Features.** {n_feats} live-available features from the feature registry (windows, possession/transition state, pending set pieces, score, reds, minute). `is_home` is excluded (neutral venues). Training refuses any feature with `live_available=false`.
**Splits.** GroupKFold-style match folds (5), seed 42: fit 3 folds, early-stop 1, validate 1. No row-level splits.
**Model.** LightGBM binary ({d['config']}, {d['n_trees']} trees) + {d['calibration']} calibration chosen on held-out validation matches.
**Test metrics.** Brier {d['test']['model']['brier']:.5f} (base rate {d['test']['base_rate']['brier']:.5f}), log-loss {d['test']['model']['logloss']:.5f} (base {d['test']['base_rate']['logloss']:.5f}), ROC-AUC {d['test']['model']['roc_auc']:.3f}, PR-AUC {d['test']['model']['pr_auc']:.4f} (base {d['test']['base_rate']['pr_auc']:.4f}).
**Limitations.** {TEST_NOTE} Open data has no "corner awarded" event. Provider xG differs from StatsBomb xG in production. Signal is modest (AUC ~0.7): goals are rare and noisy.
"""
    (CARDS / "m_danger.md").write_text(card_d)
    t = r["test"]
    card_r = f"""# Model card — M-Result

**Task.** In-play P(win / draw / loss) for a team from live-available state.
**Intended use.** Win-probability and "leverage" (expected |ΔWP| from a goal) inside the decision engine. Not for betting.
**Data / splits.** Same as M-Danger (club train, WC 2022 + Euro 2024 test, match-level folds, seed 42).
**Model.** Chosen on validation log-loss between multinomial logistic regression and LightGBM: **{r['chosen']}**; calibration: {r['calibration']}. Baselines: class prior; logistic on minute + score + reds only.
**Test metrics.** log-loss {t['model']['logloss']:.4f} (minute+score baseline {t['minute_score_only']['logloss']:.4f}, prior {t['class_prior']['logloss']:.4f}); Brier {t['model']['brier']:.4f} ({t['minute_score_only']['brier']:.4f}); accuracy {t['model']['accuracy']:.3f} ({t['minute_score_only']['accuracy']:.3f}).
**Limitations.** No team-strength prior (pre-match ratings are not in the data), so early-match probabilities are close to the base rates. Tournament log-loss is higher than club validation (draw share and variance differ). The gain over the minute-and-score baseline is real but small on the test set.
"""
    (CARDS / "m_result.md").write_text(card_r)
    print("\n".join(out[:6]))


if __name__ == "__main__":
    main()
