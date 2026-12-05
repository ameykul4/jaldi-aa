from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from jaldi.models.train import fit_binary, fit_calibrator
from jaldi.models.wrappers import DangerModel, ResultModel


def toy(seed: int = 0, n: int = 4000) -> tuple[pd.DataFrame, np.ndarray]:
    rng = np.random.default_rng(seed)
    x = pd.DataFrame({"a": rng.normal(size=n), "b": rng.normal(size=n)})
    p = 1 / (1 + np.exp(-(x.a * 1.5 - 2)))
    return x, (rng.random(n) < p).astype(int)


def test_training_is_reproducible_with_same_seed() -> None:
    x, y = toy()
    xe, ye = toy(1)
    cfg = {"num_leaves": 7, "min_data_in_leaf": 20}
    p1 = fit_binary(x, y, xe, ye, cfg).predict(xe)
    p2 = fit_binary(x, y, xe, ye, cfg).predict(xe)
    assert np.allclose(p1, p2, atol=1e-9)


def test_danger_model_roundtrip_and_calibration(tmp_path: Path) -> None:
    x, y = toy()
    xe, ye = toy(1)
    b = fit_binary(x, y, xe, ye, {"num_leaves": 7, "min_data_in_leaf": 20})
    raw = b.predict(xe)
    for kind in ("isotonic", "sigmoid"):
        m = DangerModel(b, ["a", "b"], fit_calibrator(kind, raw, ye), kind)
        path = tmp_path / f"{kind}.joblib"
        joblib.dump(m, path)
        p = joblib.load(path).predict(xe)
        assert p.shape == (len(xe),) and (p >= 0).all() and (p <= 1).all()
        assert abs(p.mean() - ye.mean()) < 0.02  # calibrated mean matches base rate


def test_result_model_probabilities_sum_to_one() -> None:
    from sklearn.linear_model import LogisticRegression
    from sklearn.preprocessing import StandardScaler

    rng = np.random.default_rng(0)
    x = pd.DataFrame({"a": rng.normal(size=600), "b": rng.normal(size=600)})
    y = rng.integers(0, 3, 600)
    sc = StandardScaler().fit(x)
    m = ResultModel(LogisticRegression(max_iter=200).fit(sc.transform(x), y), ["a", "b"], "logreg", sc)
    p = m.predict_proba(x)
    assert p.shape == (600, 3) and np.allclose(p.sum(axis=1), 1.0)
