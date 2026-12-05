"""Build the Group E demo night: signal timelines + qualification table timeline."""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

from jaldi.signals.timeline import ROOT, build_timeline
from jaldi.table.sim import TableSim
from jaldi.table.standings import standings
from jaldi.table.timeline import build_table_timeline

DEMO_IDS = {"CH1": 3857255, "CH2": 3857292}
GROUP_E = ["Japan", "Spain", "Costa Rica", "Germany"]


def registry() -> pd.DataFrame:
    return pd.read_csv(ROOT / "data" / "match_registry.csv")


def match_timeline(reg: pd.DataFrame, mid: int, step: int) -> dict[str, Any]:
    r = reg[reg.match_id == mid].iloc[0]
    ev = pd.read_parquet(ROOT / "data" / "canonical" / f"{mid}.parquet")
    names = {int(r.home_team_id): r.home, int(r.away_team_id): r.away}
    return build_timeline(ev, int(r.home_team_id), int(r.away_team_id), names, step)


def group_e_table(reg: pd.DataFrame, tls: list[dict[str, Any]], n_sims: int = 10_000) -> dict[str, Any]:
    pre = reg[(reg.competition_id == 43) & (reg.season_id == 106) & (reg.stage == "Group Stage")
              & (reg.match_date < "2022-12-01") & reg.home.isin(GROUP_E) & reg.away.isin(GROUP_E)]
    pts, gd, gf, h2h = standings(pre, GROUP_E)
    idx = {t: i for i, t in enumerate(GROUP_E)}
    matches = [(idx[t["home"]["name"]], idx[t["away"]["name"]]) for t in tls]
    sim = TableSim(GROUP_E, pts, gd, gf, matches, n_sims=n_sims, h2h=h2h)
    out = build_table_timeline(sim, tls, matches, (2,), eval_step_s=5, out_step_s=1)
    out["pre_round"] = {"matches": [f"{m.home} {m.home_score}-{m.away_score} {m.away}" for m in pre.itertuples()],
                        "points": pts.tolist(), "gd": gd.tolist(), "gf": gf.tolist()}
    out["pre_round_matches_n"] = len(pre)
    return out


def main() -> dict[str, Any]:
    reg = registry()
    tls = [match_timeline(reg, mid, 1) for mid in DEMO_IDS.values()]
    table = group_e_table(reg, tls)
    return {"timelines": tls, "table": table}


if __name__ == "__main__":
    res = main()
    t = res["table"]
    print(t["pre_round"])
    q = np.array(t["p_rank_le"]["2"])
    for w, label in [(0, "kick-off"), (650, "before Spain goal"), (670, "after Spain goal (JPN 0-1 ESP)"),
                     (3830, "before Doan"), (3850, "after Doan"), (3995, "after Tanaka"), (6800, "full time")]:
        w = min(w, len(q) - 1)
        print(f"{label:34s} w={w:5d}", dict(zip(GROUP_E, q[w].round(3).tolist(), strict=True)))
