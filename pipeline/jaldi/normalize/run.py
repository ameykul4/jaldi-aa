"""python -m jaldi.normalize -> data/canonical/{match_id}.parquet + reports/02_normalisation.md"""

from __future__ import annotations

import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from typing import Any

import pandas as pd
import pandera.errors

from jaldi.normalize.schema import DATAFRAME_SCHEMA
from jaldi.normalize.statsbomb import to_canonical

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data" / "raw" / "statsbomb" / "events"
OUT = ROOT / "data" / "canonical"


def one(mid: int) -> dict[str, Any]:
    raw = json.loads((RAW / f"{mid}.json").read_text())
    df = to_canonical(raw, mid)
    err = None
    try:
        DATAFRAME_SCHEMA.validate(df)
    except pandera.errors.SchemaError as e:
        err = str(e)[:200].replace("\n", " ")
    df.to_parquet(OUT / f"{mid}.parquet", index=False)
    shots = df[(df.type == "Shot") & df.x.notna()]
    return {
        "mid": mid,
        "n": len(df),
        "err": err,
        "shot_x_mean": float(shots.x.mean()) if len(shots) else None,
        "periods": sorted(df.period.unique().tolist()),
        "dropped": df.attrs.get("dropped_events", 0),
    }


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    reg = pd.read_csv(ROOT / "data" / "match_registry.csv")
    ids = reg[reg.split.isin(["train", "test", "demo", "sandbox", "tourval"])].match_id.tolist()
    with ProcessPoolExecutor() as ex:
        res = list(ex.map(one, ids, chunksize=20))
    bad = [r for r in res if r["err"]]
    xs = [r["shot_x_mean"] for r in res if r["shot_x_mean"] is not None]
    et = sum(1 for r in res if any(p > 2 for p in r["periods"]))
    lines = [
        "# 02 — Normalisation",
        "",
        f"- Matches normalised: {len(res)}; events: {sum(r['n'] for r in res):,}",
        f"- Validation failures: {len(bad)}",
        (
            f"- Events dropped for period regression (source defect): "
            f"{sum(r['dropped'] for r in res)} in matches "
            f"{[r['mid'] for r in res if r['dropped']]}"
        ),
        f"- Matches with extra time/shootout periods: {et}",
        (
            f"- Mean shot x across matches: min {min(xs):.1f}, max {max(xs):.1f} "
            "(all > 60 ⇒ every team attacks left→right in the data)"
        ),
        "",
        "## Clock",
        (
            "`t_match_s` is continuous playing time: each period starts where the previous "
            "ended (stoppage included, half-time excluded). Wall clock adds 900 s before P2 "
            "and 300 s before ET periods."
        ),
        "",
        "## Validation failures",
    ]
    lines += [f"- {r['mid']}: {r['err']}" for r in bad] or ["- none"]
    (ROOT / "reports" / "02_normalisation.md").write_text("\n".join(lines) + "\n")
    print("\n".join(lines[:8]))


