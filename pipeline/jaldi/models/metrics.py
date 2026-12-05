from __future__ import annotations

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from sklearn.metrics import average_precision_score, brier_score_loss, log_loss, roc_auc_score


def binary_metrics(y: np.ndarray, p: np.ndarray) -> dict[str, float]:
    p = np.clip(p, 1e-7, 1 - 1e-7)
    return {
        "brier": float(brier_score_loss(y, p)),
        "logloss": float(log_loss(y, p)),
        "roc_auc": float(roc_auc_score(y, p)) if 0 < y.sum() < len(y) else float("nan"),
        "pr_auc": float(average_precision_score(y, p)) if y.sum() > 0 else float("nan"),
        "base_rate": float(y.mean()),
        "n": float(len(y)),
    }


def multiclass_metrics(y: np.ndarray, p: np.ndarray) -> dict[str, float]:
    p = np.clip(p, 1e-7, 1.0)
    p = p / p.sum(axis=1, keepdims=True)
    onehot = np.eye(3)[y.astype(int)]
    return {
        "brier": float(((p - onehot) ** 2).sum(axis=1).mean()),
        "logloss": float(log_loss(y, p, labels=[0, 1, 2])),
        "accuracy": float((p.argmax(axis=1) == y).mean()),
        "n": float(len(y)),
    }


def reliability_plot(curves: dict[str, tuple[np.ndarray, np.ndarray]], title: str, path: Path) -> None:
    fig, ax = plt.subplots(figsize=(4.6, 4.6))
    hi = max(max(x.max(), y.max()) for x, y in curves.values()) * 1.1
    ax.plot([0, hi], [0, hi], "k--", lw=1, label="perfect")
    for name, (pred, obs) in curves.items():
        ax.plot(pred, obs, marker="o", ms=3, lw=1.2, label=name)
    ax.set_xlabel("predicted probability")
    ax.set_ylabel("observed frequency")
    ax.set_title(title, fontsize=10)
    ax.legend(fontsize=8)
    fig.tight_layout()
    fig.savefig(path, dpi=130)
    plt.close(fig)


def reliability_points(y: np.ndarray, p: np.ndarray, bins: int = 10) -> tuple[np.ndarray, np.ndarray]:
    order = np.argsort(p)
    chunks = np.array_split(order, bins)
    return (np.array([p[c].mean() for c in chunks]), np.array([y[c].mean() for c in chunks]))
