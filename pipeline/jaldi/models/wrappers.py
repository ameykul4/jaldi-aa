"""Picklable model wrappers: booster/linear model + optional calibrator + feature list."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

import numpy as np
import pandas as pd


@dataclass
class DangerModel:
    booster: Any
    features: list[str]
    calibrator: Any = None  # IsotonicRegression | LogisticRegression (Platt) | None
    kind: str = "none"

    def predict(self, df: pd.DataFrame) -> np.ndarray:
        raw = np.asarray(self.booster.predict(df[self.features]), dtype=float)
        if self.kind == "isotonic":
            return np.asarray(self.calibrator.predict(raw), dtype=float)
        if self.kind == "sigmoid":
            z = np.log(np.clip(raw, 1e-7, 1 - 1e-7) / (1 - np.clip(raw, 1e-7, 1 - 1e-7)))
            return np.asarray(self.calibrator.predict_proba(z.reshape(-1, 1))[:, 1], dtype=float)
        return raw


@dataclass
class ResultModel:
    model: Any
    features: list[str]
    algo: str  # "lgbm" | "logreg"
    scaler: Any = None
    calibrators: list[Any] = field(default_factory=list)
    kind: str = "none"

    def _raw(self, df: pd.DataFrame) -> np.ndarray:
        x = df[self.features]
        if self.algo == "logreg":
            return np.asarray(self.model.predict_proba(self.scaler.transform(x)), dtype=float)
        return np.asarray(self.model.predict(x), dtype=float)

    def predict_proba(self, df: pd.DataFrame) -> np.ndarray:
        p = self._raw(df)
        if self.kind == "isotonic":
            p = np.column_stack([c.predict(p[:, k]) for k, c in enumerate(self.calibrators)])
            p = np.clip(p, 1e-6, None)
            p = p / p.sum(axis=1, keepdims=True)
        return p
