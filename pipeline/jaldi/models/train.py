"""Train M-Danger (goal in next 60/120 s) and M-Result (in-play W/D/L).

python -m jaldi.models        -> dev mode: validation only, test set NOT touched
python -m jaldi.models final  -> additionally evaluates the held-out test set (run once)
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

import joblib
import lightgbm as lgb
import numpy as np
import pandas as pd
from sklearn.isotonic import IsotonicRegression
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler

from jaldi.features.registry import live_feature_names, select_training_features
from jaldi.models.metrics import (
    binary_metrics,
    multiclass_metrics,
    reliability_plot,
    reliability_points,
)
from jaldi.models.wrappers import DangerModel, ResultModel

ROOT = Path(__file__).resolve().parents[2]
SEED = 42
MODELS = ROOT / "models"
REPORTS = ROOT / "reports"
# is_home is meaningless at the neutral venues of the held-out tournaments, so models never see it.
EXCLUDE_FROM_MODELS = {"is_home"}
BUCKETS = [(0, 15), (15, 30), (30, 45), (45, 60), (60, 75), (75, 90), (90, 200)]

DANGER_CANDIDATES = [
    {"num_leaves": 15, "min_data_in_leaf": 500},
    {"num_leaves": 31, "min_data_in_leaf": 200},
    {"num_leaves": 63, "min_data_in_leaf": 100},
]


def load(splits: list[str], reg: pd.DataFrame) -> pd.DataFrame:
    parts = []
    for s in splits:
        parts += [pd.read_parquet(p) for p in sorted((ROOT / "data" / "features" / s).glob("*.parquet"))]
    df = pd.concat(parts, ignore_index=True)
    names = reg.set_index("match_id")["competition"]
    df["competition"] = df.match_id.map(names)
    return df


def fold_assign(match_ids: np.ndarray, k: int = 5) -> dict[int, int]:
    rng = np.random.default_rng(SEED)
    ids = np.array(sorted(set(match_ids.tolist())))
    rng.shuffle(ids)
    return {int(m): i % k for i, m in enumerate(ids)}


def lgb_params(extra: dict[str, Any]) -> dict[str, Any]:
    return {
        "learning_rate": 0.05, "feature_fraction": 0.8, "bagging_fraction": 0.8, "bagging_freq": 1,
        "lambda_l2": 1.0, "seed": SEED, "deterministic": True, "force_row_wise": True,
        "num_threads": 8, "verbose": -1, **extra,
    }


def fit_binary(x: pd.DataFrame, y: np.ndarray, xe: pd.DataFrame, ye: np.ndarray, extra: dict[str, Any]) -> Any:
    ds = lgb.Dataset(x, y)
    de = lgb.Dataset(xe, ye, reference=ds)
    return lgb.train(
        lgb_params({"objective": "binary", **extra}), ds, num_boost_round=800, valid_sets=[de],
        callbacks=[lgb.early_stopping(40, verbose=False)],
    )


def fit_calibrator(kind: str, raw: np.ndarray, y: np.ndarray) -> Any:
    if kind == "isotonic":
        return IsotonicRegression(out_of_bounds="clip", y_min=1e-6, y_max=1 - 1e-6).fit(raw, y)
    z = np.log(np.clip(raw, 1e-7, 1 - 1e-7) / (1 - np.clip(raw, 1e-7, 1 - 1e-7)))
    return LogisticRegression(C=1e6).fit(z.reshape(-1, 1), y)


def heuristic_rule(df: pd.DataFrame) -> np.ndarray:
    return np.asarray(
        (df.box_entries_for_60 >= 1) | (df.pend_pen_for == 1) | (df.pend_fk_for == 1) | (df.corners_for_60 >= 1)
    )


def by_bucket(df: pd.DataFrame, y: np.ndarray, p: np.ndarray) -> list[dict[str, Any]]:
    out = []
    for lo, hi in BUCKETS:
        m = ((df.minute >= lo) & (df.minute < hi)).to_numpy()
        if m.sum() > 500:
            r = binary_metrics(y[m], p[m])
            out.append({"bucket": f"{lo}-{min(hi, 120)}", **r})
    return out


def train_danger(horizon: int, tr: pd.DataFrame, fold: pd.Series, feats: list[str],
                 test: pd.DataFrame | None, log: list[str], cfg: dict[str, Any] | None = None) -> tuple[DangerModel, dict[str, Any]]:
    label = f"goal_next_{horizon}"
    fit_m, es_m, val_m = fold >= 2, fold == 1, fold == 0
    x_fit, y_fit = tr.loc[fit_m, feats], tr.loc[fit_m, label].to_numpy()
    x_es, y_es = tr.loc[es_m, feats], tr.loc[es_m, label].to_numpy()
    val = tr[val_m]
    y_val = val[label].to_numpy()

    best, best_ll = None, 9.0
    cands = [cfg] if cfg else DANGER_CANDIDATES
    for c in cands:
        b = fit_binary(x_fit, y_fit, x_es, y_es, c)
        ll = binary_metrics(y_val, b.predict(val[feats]))["logloss"]
        log.append(f"- danger_{horizon}s candidate {c}: best_iter={b.best_iteration}, val logloss={ll:.5f}")
        if ll < best_ll:
            best, best_ll, best_cfg = b, ll, c
    assert best is not None

    # calibration choice: fit on half of the validation matches, score on the other half
    vm = val.match_id.to_numpy()
    half = np.array([hash_half(m) for m in vm])
    raw = best.predict(val[feats])
    scores: dict[str, float] = {"none": binary_metrics(y_val[half == 1], raw[half == 1])["logloss"]}
    for kind in ("isotonic", "sigmoid"):
        cal = fit_calibrator(kind, raw[half == 0], y_val[half == 0])
        m = DangerModel(best, feats, cal, kind)
        scores[kind] = binary_metrics(y_val[half == 1], m.predict(val[half == 1]))["logloss"]
    kind = min(scores, key=lambda k: scores[k])
    log.append(f"- danger_{horizon}s calibration held-out logloss: {json.dumps({k: round(v, 5) for k, v in scores.items()})} -> **{kind}**")
    cal = None if kind == "none" else fit_calibrator(kind, raw, y_val)
    model = DangerModel(best, feats, cal, kind)

    # honest validation metrics: calibrator fit on half A, evaluated on half B (+ baselines)
    cal_a = None if kind == "none" else fit_calibrator(kind, raw[half == 0], y_val[half == 0])
    mva = DangerModel(best, feats, cal_a, kind)
    vb = val[half == 1]
    yb = y_val[half == 1]
    base = float(tr.loc[fit_m, label].mean())
    rule_fit = heuristic_rule(tr[fit_m])
    r1, r0 = float(y_fit[rule_fit].mean()), float(y_fit[~rule_fit].mean())
    heur = np.where(heuristic_rule(vb), r1, r0)
    metrics: dict[str, Any] = {
        "config": best_cfg, "calibration": kind, "n_trees": best.best_iteration,
        "val": {"model": binary_metrics(yb, mva.predict(vb)),
                "base_rate": binary_metrics(yb, np.full(len(yb), base)),
                "heuristic": binary_metrics(yb, heur)},
        "val_by_competition": {},
    }
    pv = mva.predict(vb)
    for comp, g in vb.groupby("competition"):
        if len(g) > 20000 and g[label].sum() > 20:
            metrics["val_by_competition"][comp] = binary_metrics(g[label].to_numpy(), pv[(vb.competition == comp).to_numpy()])
    if test is not None:
        y_t = test[label].to_numpy()
        p_t = model.predict(test)
        metrics["test"] = {
            "model": binary_metrics(y_t, p_t),
            "base_rate": binary_metrics(y_t, np.full(len(y_t), base)),
            "heuristic": binary_metrics(y_t, np.where(heuristic_rule(test), r1, r0)),
            "by_minute": by_bucket(test, y_t, p_t),
        }
        if horizon == 60:
            reliability_plot({"M-Danger (test)": reliability_points(y_t, p_t, 12)},
                             "M-Danger 60 s: reliability (WC22 + Euro24)", REPORTS / "04_danger60_reliability_test.png")
    reliability_plot({"M-Danger (val)": reliability_points(yb, pv, 12),
                      "uncalibrated": reliability_points(yb, best.predict(vb[feats]), 12)},
                     f"M-Danger {horizon} s: reliability (validation)", REPORTS / f"04_danger{horizon}_reliability_val.png")
    # importance
    gain = pd.Series(best.feature_importance("gain"), index=feats).sort_values(ascending=False)
    metrics["top_gain"] = {k: round(float(v / gain.sum()), 4) for k, v in gain.head(12).items()}
    if horizon == 60:
        samp = val.sample(min(20000, len(val)), random_state=SEED)
        contrib = best.predict(samp[feats], pred_contrib=True)[:, :-1]
        shap = pd.Series(np.abs(contrib).mean(axis=0), index=feats).sort_values(ascending=False)
        metrics["top_shap"] = {k: round(float(v), 4) for k, v in shap.head(12).items()}
    return model, metrics


def hash_half(match_id: int) -> int:
    return int(np.random.default_rng(int(match_id) + SEED).integers(0, 2))


def train_result(tr: pd.DataFrame, fold: pd.Series, feats: list[str], test: pd.DataFrame | None,
                 log: list[str]) -> tuple[ResultModel, dict[str, Any]]:
    fit_m, es_m, val_m = fold >= 2, fold == 1, fold == 0
    y = tr.result.to_numpy().astype(int)
    val = tr[val_m]
    y_val = y[val_m.to_numpy()]
    cand: dict[str, ResultModel] = {}

    simple = ["minute", "score_diff", "reds_for", "reds_against"]
    tr2 = tr.assign(sd_x_min=tr.score_diff * tr.minute)
    s_feats = [*simple, "sd_x_min"]
    sc = StandardScaler().fit(tr2.loc[fit_m, s_feats])
    lr0 = LogisticRegression(max_iter=300).fit(sc.transform(tr2.loc[fit_m, s_feats]), y[fit_m.to_numpy()])
    base_model = ResultModel(lr0, s_feats, "logreg", sc)
    val2 = val.assign(sd_x_min=val.score_diff * val.minute)

    sc2 = StandardScaler().fit(tr.loc[fit_m, feats])
    lr = LogisticRegression(max_iter=300).fit(sc2.transform(tr.loc[fit_m, feats]), y[fit_m.to_numpy()])
    cand["logreg_full"] = ResultModel(lr, feats, "logreg", sc2)

    ds = lgb.Dataset(tr.loc[fit_m, feats], y[fit_m.to_numpy()])
    de = lgb.Dataset(tr.loc[es_m, feats], y[es_m.to_numpy()], reference=ds)
    gb = lgb.train(lgb_params({"objective": "multiclass", "num_class": 3, "num_leaves": 31, "min_data_in_leaf": 200}),
                   ds, num_boost_round=600, valid_sets=[de], callbacks=[lgb.early_stopping(40, verbose=False)])
    cand["lgbm"] = ResultModel(gb, feats, "lgbm")

    pm = {k: multiclass_metrics(y_val, m.predict_proba(val)) for k, m in cand.items()}
    pm["minute_score_only"] = multiclass_metrics(y_val, base_model.predict_proba(val2))
    prior = np.bincount(y[fit_m.to_numpy()], minlength=3) / fit_m.sum()
    pm["class_prior"] = multiclass_metrics(y_val, np.tile(prior, (len(y_val), 1)))
    for k, v in pm.items():
        log.append(f"- result {k}: val logloss={v['logloss']:.4f} brier={v['brier']:.4f} acc={v['accuracy']:.3f}")
    algo = min(cand, key=lambda k: pm[k]["logloss"])
    chosen = cand[algo]

    # optional OvR isotonic calibration, choose on held-out half of validation
    vm = val.match_id.to_numpy()
    half = np.array([hash_half(m) for m in vm])
    raw = chosen._raw(val)
    cals = [IsotonicRegression(out_of_bounds="clip", y_min=1e-6, y_max=1 - 1e-6).fit(raw[half == 0, k], (y_val[half == 0] == k).astype(int)) for k in range(3)]
    trial = ResultModel(chosen.model, feats, chosen.algo, chosen.scaler, cals, "isotonic")
    ll_none = multiclass_metrics(y_val[half == 1], chosen.predict_proba(val[half == 1]))["logloss"]
    ll_iso = multiclass_metrics(y_val[half == 1], trial.predict_proba(val[half == 1]))["logloss"]
    use_iso = ll_iso < ll_none
    log.append(f"- result calibration held-out logloss none={ll_none:.4f} isotonic={ll_iso:.4f} -> **{'isotonic' if use_iso else 'none'}**")
    if use_iso:
        cals_full = [IsotonicRegression(out_of_bounds="clip", y_min=1e-6, y_max=1 - 1e-6).fit(raw[:, k], (y_val == k).astype(int)) for k in range(3)]
        model = ResultModel(chosen.model, feats, chosen.algo, chosen.scaler, cals_full, "isotonic")
    else:
        model = chosen
    metrics: dict[str, Any] = {"chosen": algo, "calibration": "isotonic" if use_iso else "none", "val": pm}
    if test is not None:
        y_t = test.result.to_numpy().astype(int)
        test2 = test.assign(sd_x_min=test.score_diff * test.minute)
        metrics["test"] = {
            "model": multiclass_metrics(y_t, model.predict_proba(test)),
            "minute_score_only": multiclass_metrics(y_t, base_model.predict_proba(test2)),
            "class_prior": multiclass_metrics(y_t, np.tile(prior, (len(y_t), 1))),
        }
        rows = []
        for lo, hi in BUCKETS:
            m = ((test.minute >= lo) & (test.minute < hi)).to_numpy()
            if m.sum() > 500:
                rows.append({"bucket": f"{lo}-{min(hi, 120)}",
                             "model_logloss": multiclass_metrics(y_t[m], model.predict_proba(test[m]))["logloss"],
                             "minute_score_logloss": multiclass_metrics(y_t[m], base_model.predict_proba(test2[m]))["logloss"]})
        metrics["test"]["by_minute"] = rows
        pw = model.predict_proba(test)[:, 2]
        reliability_plot({"M-Result P(win) (test)": reliability_points((y_t == 2).astype(float), pw, 12)},
                         "M-Result P(win): reliability (WC22 + Euro24)", REPORTS / "04_result_reliability_test.png")
    pwv = chosen.predict_proba(val)[:, 2]
    reliability_plot({"M-Result P(win) (val)": reliability_points((y_val == 2).astype(float), pwv, 12)},
                     "M-Result P(win): reliability (validation)", REPORTS / "04_result_reliability_val.png")
    return model, metrics


def main(argv: list[str]) -> None:
    final = bool(argv and argv[0] == "final")
    MODELS.mkdir(exist_ok=True)
    reg = pd.read_csv(ROOT / "data" / "match_registry.csv")
    comp = pd.read_csv(ROOT / "data" / "competition_registry.csv")[["competition_id", "season_id", "competition"]]
    reg = reg.merge(comp, on=["competition_id", "season_id"])
    feats = select_training_features([f for f in live_feature_names() if f not in EXCLUDE_FROM_MODELS])
    tr = load(["train"], reg)
    test = load(["test", "demo"], reg) if final else None
    folds = fold_assign(tr.match_id.to_numpy())
    fold = tr.match_id.map(folds)
    log: list[str] = [(f"mode: {'FINAL (test evaluated)' if final else 'dev (test untouched)'}; features: {len(feats)}; "
                      f"train rows {len(tr):,}; seed {SEED}")]

    out: dict[str, Any] = {}
    d60, out["danger_60"] = train_danger(60, tr, fold, feats, test, log)
    d120, out["danger_120"] = train_danger(120, tr, fold, feats, test, log, out["danger_60"]["config"])
    res, out["result"] = train_result(tr, fold, feats, test, log)
    joblib.dump(d60, MODELS / "m_danger_60.joblib")
    joblib.dump(d120, MODELS / "m_danger_120.joblib")
    joblib.dump(res, MODELS / "m_result.joblib")
    suffix = "final" if final else "dev"
    (REPORTS / f"04_metrics_{suffix}.json").write_text(json.dumps({"log": log, "metrics": out}, indent=2))
    print("\n".join(log))
    print(json.dumps({k: v.get("val", v) for k, v in out.items() if k != "result"}, indent=1)[:1800])
    if final:
        print(json.dumps({k: v["test"] for k, v in out.items() if "test" in v and k != "result"}, indent=1)[:2500])
        print(json.dumps(out["result"]["test"], indent=1)[:1500])


if __name__ == "__main__":
    main(sys.argv[1:])
