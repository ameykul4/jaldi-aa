"""Genuine checks + reports/03_features.md"""

from __future__ import annotations

from pathlib import Path

import pandas as pd

from jaldi.features.compute import compute_match_features
from jaldi.features.registry import REGISTRY, live_feature_names

ROOT = Path(__file__).resolve().parents[2]
META = {"match_id", "team_id", "opp_id", "period", "t_period_s", "t_match_s", "result",
        "goal_next_60", "goal_next_120", "shot_next_30"}


def load(split: str) -> pd.DataFrame:
    parts = [pd.read_parquet(p) for p in sorted((ROOT / "data" / "features" / split).glob("*.parquet"))]
    return pd.concat(parts, ignore_index=True)


def real_match_checks(reg: pd.DataFrame) -> list[str]:
    out: list[str] = []
    mid = 3857255
    r = reg[reg.match_id == mid].iloc[0]
    ev = pd.read_parquet(ROOT / "data" / "canonical" / f"{mid}.parquet")
    f = compute_match_features(ev, int(r.home_team_id), int(r.away_team_id), 10)
    esp = int(r.away_team_id)
    goal = ev[ev.is_goal & (ev.team_id == esp)].iloc[0]
    g = f[(f.team_id == esp) & (f.period == 1) & f.t_period_s.between(goal.t_period_s - 70, goal.t_period_s + 20)]
    out.append(f"Spain goal at P1 {goal.t_period_s:.0f}s (min {goal.minute}). Labels around it (Spain perspective):")
    out.append("")
    out.append(g[["t_period_s", "goal_next_60", "goal_next_120", "shot_next_30", "xg_for_60", "score_diff"]].to_markdown(index=False))
    # leakage on a real match: truncate and compare
    cut = 2000.0
    part = compute_match_features(ev[ev.t_match_s <= cut], int(r.home_team_id), int(r.away_team_id), 10)
    key = ["team_id", "t_match_s"]
    a = f[f.t_match_s <= cut - 1].set_index(key).sort_index()
    b = part[part.t_match_s <= cut - 1].set_index(key).sort_index().loc[a.index]
    cols = sorted(set(a.columns) - META)
    same = bool((a[cols].to_numpy() == b[cols].to_numpy()).all())
    out += ["", (f"Leakage check on real match {mid}: truncating the stream at t={cut:.0f}s leaves all "
            f"{len(cols)} features at t<={cut - 1:.0f}s identical: **{same}**")]
    assert same
    return out


def counter_sanity(reg: pd.DataFrame) -> list[str]:
    """fast_transition vs StatsBomb play_pattern == From Counter (post-hoc, diagnostic only)."""
    rows = []
    sample = reg[reg.split == "test"].match_id.tolist()[:60]
    for mid in sample:
        r = reg[reg.match_id == mid].iloc[0]
        ev = pd.read_parquet(ROOT / "data" / "canonical" / f"{mid}.parquet")
        f = compute_match_features(ev, int(r.home_team_id), int(r.away_team_id), 10)
        ev = ev[ev.period <= 4]
        # play_pattern of the possession currently in progress at each grid time
        idx = ev.t_match_s.searchsorted(f.t_match_s, side="right") - 1
        pp = ev.play_pattern.to_numpy()[idx.clip(0)]
        rows.append(pd.DataFrame({"fast": f.fast_transition_for.to_numpy(), "counter": pp == "From Counter",
                                  "owner": f.poss_owner_is_team.to_numpy()}))
    d = pd.concat(rows)
    d = d[d.owner == 1]
    return [
        f"Over {len(sample)} test matches, rows where the team owns the possession: {len(d):,}.",
        (f"- P(play_pattern = From Counter | fast_transition=1) = {d[d.fast == 1].counter.mean():.1%} "
        f"(n={int((d.fast == 1).sum()):,})"),
        f"- P(play_pattern = From Counter | fast_transition=0) = {d[d.fast == 0].counter.mean():.1%}",
    ]


def main() -> None:
    reg = pd.read_csv(ROOT / "data" / "match_registry.csv")
    tr, te = load("train"), pd.concat([load("test"), load("demo")], ignore_index=True)
    feats = live_feature_names()
    lab = ["goal_next_60", "goal_next_120", "shot_next_30"]
    out = ["# 03 — Features & labels", "",
           "- Grid step: 10 s of period time; rows per team per match; both team perspectives.",
           f"- Rows: train {len(tr):,} · test (incl. demo) {len(te):,}",
           (f"- Live-available registered features: {len(feats)} "
           f"(non-live candidates registered but never computed: "
           f"{[n for n, f in REGISTRY.items() if not f.live_available]})"), "",
           "## Base rates (share of rows with label = 1)", "",
           pd.DataFrame({"train": tr[lab].mean(), "test": te[lab].mean()}).round(4).to_markdown(), "",
           "## Result label distribution (team perspective: 0 loss, 1 draw, 2 win)", "",
           pd.DataFrame({"train": tr.result.value_counts(normalize=True),
                         "test": te.result.value_counts(normalize=True)}).round(3).to_markdown(), "",
           "## Strongest single-feature correlations with goal_next_60 (train)", ""]
    corr = tr[feats + ["goal_next_60"]].corr()["goal_next_60"].drop("goal_next_60").sort_values(key=abs, ascending=False)
    out += [corr.head(12).round(4).to_markdown(), ""]
    out += ["## Real-match checks", ""] + real_match_checks(reg)
    out += ["", "## Counter-attack detector vs StatsBomb `From Counter` (sanity only; post-hoc label is NOT a feature)", ""]
    out += counter_sanity(reg)
    out += ["", "## Limitations", "",
            ("- Open data has no explicit 'corner/free kick awarded' event for corners; corner kicks enter via 'corners taken'. "
            "Free kicks and penalties use the 'Foul Won' event (pending-state features)."),
            "- `under_pressure` and event `duration` are excluded (provider dependent).",
            "- Win-probability trend (plan item) is deferred to Slice 5 where it is computed from M-Result.",
            "- Fast-transition speed threshold is fixed a priori at 3.5 units/s (not tuned)."]
    (ROOT / "reports" / "03_features.md").write_text("\n".join(out) + "\n")
    print("\n".join(out[:14]))
    print("\n".join(real_match_checks(reg)[-2:]))


if __name__ == "__main__":
    main()
