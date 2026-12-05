import numpy as np
import pandas as pd
import pytest

from jaldi.features.compute import compute_match_features
from jaldi.features.registry import REGISTRY, live_feature_names, select_training_features

H, A = 1, 2
META = {"match_id", "team_id", "opp_id", "period", "t_period_s", "t_match_s", "result",
        "goal_next_60", "goal_next_120", "shot_next_30"}


def synth(seed: int = 0, n: int = 600) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    rows = []
    t = 0.0
    for i in range(n):
        t += rng.uniform(1, 9)
        period = 1 if t < 2700 else 2
        tp = t if period == 1 else t - 2700
        typ = rng.choice(["Pass", "Carry", "Shot", "Ball Recovery", "Foul Won"], p=[.55, .2, .08, .1, .07])
        team = int(rng.choice([H, A]))
        x = float(rng.uniform(0, 120)); y = float(rng.uniform(0, 80))
        shot = typ == "Shot"
        rows.append({
            "event_id": f"e{i}", "match_id": 1, "seq": i + 1, "period": period, "t_period_s": tp,
            "t_match_s": t, "minute": int(tp // 60), "second": 0, "type": typ,
            "subtype": "Corner" if typ == "Pass" and rng.random() < .05 else None,
            "team_id": team, "x": x, "y": y,
            "end_x": float(min(120, x + rng.uniform(-10, 25))), "end_y": float(rng.uniform(0, 80)),
            "xg": float(rng.uniform(0, .5)) if shot else np.nan,
            "outcome": "Goal" if shot and rng.random() < .15 else ("Complete" if typ == "Pass" else None),
            "possession_id": i // 6, "is_goal": False, "is_own_goal": False, "card": None,
        })
    df = pd.DataFrame(rows)
    df["is_goal"] = (df.type == "Shot") & (df.outcome == "Goal")
    return df


def test_computed_columns_match_live_registry() -> None:
    f = compute_match_features(synth(), H, A, 10)
    feature_cols = set(f.columns) - META
    assert feature_cols == set(live_feature_names())


def test_non_live_features_refused() -> None:
    with pytest.raises(ValueError):
        select_training_features(["score_diff", "play_pattern_counter"])
    with pytest.raises(ValueError):
        select_training_features(["does_not_exist"])
    assert not REGISTRY["shot_freeze_frame"].live_available
    select_training_features(["score_diff", "xg_for_60"])


def test_no_future_leakage_features_identical_when_stream_truncated() -> None:
    ev = synth()
    cut = 1500.0
    full = compute_match_features(ev, H, A, 10)
    part = compute_match_features(ev[ev.t_match_s <= cut], H, A, 10)
    key = ["team_id", "t_match_s"]
    a = full[full.t_match_s <= cut - 1].set_index(key).sort_index()
    b = part[part.t_match_s <= cut - 1].set_index(key).sort_index()
    feat = sorted(set(a.columns) - META)
    pd.testing.assert_frame_equal(a[feat], b[feat].loc[a.index], check_exact=True)


def test_labels_only_use_future_events() -> None:
    ev = synth()
    f = compute_match_features(ev, H, A, 10)
    goals = ev[ev.is_goal]
    row = f[(f.team_id == H) & (f.period == 1)]
    for r in row.itertuples():
        g = goals[(goals.team_id == H) & (goals.t_match_s > r.t_match_s) & (goals.t_match_s <= r.t_match_s + 60)
                  & (goals.period == 1)]
        assert r.goal_next_60 == float(len(g) > 0)


def test_window_clipped_at_period_start() -> None:
    ev = synth()
    f = compute_match_features(ev, H, A, 10)
    first = f[(f.period == 2) & (f.t_period_s == 10) & (f.team_id == H)].iloc[0]
    p2 = ev[(ev.period == 2) & (ev.t_period_s <= 10) & (ev.type == "Shot") & (ev.team_id == H)]
    assert first.shots_for_60 == len(p2)
