"""python -m jaldi.setpiece -> config/setpiece_stakes.json + reports/08_setpiece_audit.md

P(goal | set-piece type/zone) is fitted on TRAIN matches only. The high-stakes cutoff (90th percentile of the
set-piece stakes score S = P(goal) x |dV| over a seeded sample of train set pieces) is fixed here, before any
tuning, and is the definition of "high-stakes set piece" in the big-moment definition (STATE A1d).
"""

from __future__ import annotations

import json
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import pandas as pd

from jaldi.features.compute import compute_match_features
from jaldi.setpiece.extract import extract
from jaldi.signals.timeline import ROOT, models

CANON = ROOT / "data" / "canonical"
SEED = 42
N_SAMPLE = 300


def _one(mid: int) -> pd.DataFrame:
    return extract(pd.read_parquet(CANON / f"{mid}.parquet"))


def _dv(args: tuple[int, int, int]) -> list[tuple[str, str, float]]:
    """(kind, zone, dV) for every set piece of one match, dV = change in V=P(win)+.5P(draw) if the taking team scores."""
    mid, home, away = args
    _, _, res = models()
    ev = pd.read_parquet(CANON / f"{mid}.parquet")
    sp = extract(ev)
    if sp.empty:
        return []
    f = compute_match_features(ev, home, away, 10.0)
    out: list[tuple[str, str, float]] = []
    for r in sp.itertuples():
        rows = f[(f.team_id == r.team_id)]
        rows = rows[rows.t_match_s <= r.t_kick_m]
        if rows.empty:
            continue
        base = rows.iloc[[-1]]
        up = base.copy()
        up["score_diff"] += 1
        p0, p1 = res.predict_proba(base)[0], res.predict_proba(up)[0]
        out.append((str(r.kind), str(r.zone), float((p1[2] + 0.5 * p1[1]) - (p0[2] + 0.5 * p0[1]))))
    return out


def main() -> None:
    reg = pd.read_csv(ROOT / "data" / "match_registry.csv")
    ids = {
        s: reg[reg.split == s].match_id.astype(int).tolist()
        for s in ("train", "test", "tourval", "demo", "sandbox")
    }
    with ProcessPoolExecutor() as ex:
        frames = {
            s: pd.concat(list(ex.map(_one, v, chunksize=20)), ignore_index=True)
            for s, v in ids.items()
            if s in ("train", "test", "tourval")
        }
    tr = frames["train"]
    # P(goal | award) with Laplace smoothing toward the type-level rate (train only)
    pg: dict[str, dict[str, float]] = {}
    for kind, g in tr.groupby("kind"):
        type_rate = float(g.goal.mean())
        for zone, z in g.groupby("zone"):
            pg.setdefault(str(kind), {})[str(zone)] = float(
                (z.goal.sum() + 5 * type_rate) / (len(z) + 5)
            )
        pg[str(kind)]["_type"] = type_rate
    # dV and S for a seeded sample of train matches
    rng = np.random.default_rng(SEED)
    sample = rng.choice(np.array(ids["train"]), size=N_SAMPLE, replace=False)
    meta = reg.set_index("match_id")
    jobs = [
        (int(m), int(meta.loc[m, "home_team_id"]), int(meta.loc[m, "away_team_id"])) for m in sample
    ]
    with ProcessPoolExecutor() as ex:
        dvs = [x for r in ex.map(_dv, jobs, chunksize=10) for x in r]
    s_vals = np.array([pg[k].get(z, pg[k]["_type"]) * abs(dv) for k, z, dv in dvs])
    cutoff = float(np.quantile(s_vals, 0.9))
    cfg = {
        "p_goal": pg,
        "goal_window_s": 15,
        "fk_min_x": 70,
        "high_stakes_S": cutoff,
        "high_stakes_quantile": 0.9,
        "n_train_set_pieces": len(tr),
        "n_sample_matches": N_SAMPLE,
        "seed": SEED,
        "fit_split": "train",
    }
    (ROOT / "config" / "setpiece_stakes.json").write_text(json.dumps(cfg, indent=1))

    L = [
        "# 08 — Set-piece audit",
        "",
        "How the three set-piece triggers are derived, and their real lead time (award → kick) in the open data. Medians and quartiles in seconds.",
        "",
        "- **penalty_awarded**: the `Foul Won` event with outcome Penalty. Award time is exact in the open data.",
        "- **free_kick_danger**: a `Foul Won` event at x ≥ 70 (attacking 40% of the pitch). Award time is exact.",
        (
            "- **corner_awarded**: open data has NO award event. The award time is **approximated** as the time of the event just before the kick (the ball going out), if within 90 s. "
            "A live feed provides 'corner awarded' explicitly; this approximation exists only to simulate that feed in replay and is never a model feature."
        ),
        "",
        "| split | kind | n | taken (kick found) | lead median | lead p25 | lead p75 | P(goal ≤15 s after kick) |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for s, df in frames.items():
        for kind, g in df.groupby("kind"):
            ld = g.lead_s.dropna()
            L.append(
                f"| {s} | {kind} | {len(g)} | {int(g.lead_s.notna().sum())} | {ld.median():.1f} | {ld.quantile(0.25):.1f} | {ld.quantile(0.75):.1f} | {g.goal.mean():.3f} |"
            )
    L += [
        "",
        "## P(goal | set-piece award) by zone (fit on train only, smoothed)",
        "",
        "| kind | zone | P(goal) |",
        "|---|---|---|",
    ]
    L += [f"| {k} | {z} | {p:.3f} |" for k, d in pg.items() for z, p in sorted(d.items())]
    L += [
        "",
        "## High-stakes cutoff",
        "",
        (
            f"S = P(goal) × |ΔV|; 90th percentile over {len(s_vals)} train set pieces (sample of {N_SAMPLE} train matches, seed {SEED}) = **{cutoff:.4f}**. "
            "Fixed before tuning; used as the definition of a high-stakes set piece."
        ),
        "",
    ]
    (ROOT / "reports" / "08_setpiece_audit.md").write_text("\n".join(L))
    print("\n".join(L[:30]))
    print("cutoff", cutoff, "n S", len(s_vals))


if __name__ == "__main__":
    main()


def optin() -> None:
    """CR-2: the 'call me for set pieces' opt-in cutoff (75th percentile of S on the SAME seeded train sample).

    Re-derives S from the stored P(goal) table and the same seeded match sample, checks that the stored 90th-percentile
    cutoff is reproduced exactly, then records the 50/75/90th percentiles. Train only; nothing here looks at test or demo.
    """
    path = ROOT / "config" / "setpiece_stakes.json"
    cfg = json.loads(path.read_text())
    pg: dict[str, dict[str, float]] = cfg["p_goal"]
    reg = pd.read_csv(ROOT / "data" / "match_registry.csv")
    train = reg[reg.split == "train"].match_id.astype(int).tolist()
    rng = np.random.default_rng(SEED)
    sample = rng.choice(np.array(train), size=N_SAMPLE, replace=False)
    meta = reg.set_index("match_id")
    jobs = [
        (int(m), int(meta.loc[m, "home_team_id"]), int(meta.loc[m, "away_team_id"])) for m in sample
    ]
    with ProcessPoolExecutor() as ex:
        dvs = [x for r in ex.map(_dv, jobs, chunksize=10) for x in r]
    s_vals = np.array([pg[k].get(z, pg[k]["_type"]) * abs(dv) for k, z, dv in dvs])
    p90 = float(np.quantile(s_vals, 0.9))
    if abs(p90 - cfg["high_stakes_S"]) > 1e-12:
        raise SystemExit(f"cannot reproduce the stored cutoff: {p90} vs {cfg['high_stakes_S']}")
    cfg["stakes_quantiles"] = {q: float(np.quantile(s_vals, float(q))) for q in ("0.5", "0.75", "0.9")}
    cfg["opt_in_S"] = cfg["stakes_quantiles"]["0.75"]
    cfg["opt_in_quantile"] = 0.75
    path.write_text(json.dumps(cfg, indent=1))
    print(f"reproduced p90={p90:.6f}; n={len(s_vals)}; quantiles={cfg['stakes_quantiles']}")
