"""Build backtest inputs: step-2 s signal timelines (test matches + a validation sample) and
table timelines for the 14 simultaneous group-final nights (WC 2022, Euro 2024).

python -m jaldi.backtest      -> data/backtest/{timelines,nights}/*.json
"""

from __future__ import annotations

import json
from concurrent.futures import ProcessPoolExecutor
from typing import Any

import numpy as np
import pandas as pd

from jaldi.export.demo import match_timeline
from jaldi.models.train import fold_assign
from jaldi.signals.timeline import ROOT
from jaldi.table.sim import TableSim
from jaldi.table.standings import standings
from jaldi.table.timeline import build_table_timeline

OUT = ROOT / "data" / "backtest"
STEP = 2
# (competition_id, season_id, role). "test" = held-out (evaluated once); "tourval" = tournament validation (calibration).
TOURNAMENTS = {"WC22": (43, 106, "test"), "EURO24": (55, 282, "test"), "WC18": (43, 3, "tourval"), "EURO20": (55, 43, "tourval"),
               "AFCON23": (1267, 107, "tourval"), "COPA24": (223, 282, "tourval")}
N_VAL = 150
SEED = 42


def groups_and_nights(reg: pd.DataFrame) -> list[dict[str, Any]]:
    nights = []
    skipped: list[str] = []
    for name, (cid, sid, role) in TOURNAMENTS.items():
        g = reg[(reg.competition_id == cid) & (reg.season_id == sid) & (reg.stage == "Group Stage")]
        parent: dict[str, str] = {}

        def find(x: str, parent: dict[str, str] = parent) -> str:
            while parent.setdefault(x, x) != x:
                parent[x] = parent[parent[x]]
                x = parent[x]
            return x

        for r in g.itertuples():
            parent[find(str(r.home))] = find(str(r.away))
        root = g.apply(lambda r: find(str(r.home)), axis=1)
        for key, grp in g.groupby(root):
            grp = grp.sort_values(["match_date", "kick_off"])
            final2, earlier = grp.tail(2), grp.iloc[:-2]
            if final2.match_date.nunique() != 1 or len(grp) != 6:
                skipped.append(f"{name} {key}: final matches on different dates or group size {len(grp)}")
                continue
            teams = sorted(set(grp.home) | set(grp.away))
            nights.append({"night_id": f"{name}_{'-'.join(t[:3] for t in teams)}", "tournament": name, "role": role, "teams": teams,
                           "match_ids": [int(m) for m in final2.match_id],
                           "kick_offs_recorded": final2.kick_off.tolist(),
                           "earlier": earlier[["home", "away", "home_score", "away_score"]].to_dict("records")})
    print("skipped groups:", skipped)
    return nights


def timeline_job(args: tuple[int, str]) -> int:
    mid, split = args
    reg = pd.read_csv(ROOT / "data" / "match_registry.csv")
    tl = match_timeline(reg, mid, STEP)
    keep = ["match_id", "step_s", "home", "away", "p1_len_s", "p2_len_s", "end_wall_s", "period", "tp", "score",
            "imminence", "danger", "leverage", "confidence", "triggers", "moments"]
    d = {k: tl[k] for k in keep}
    d["split"] = split
    (OUT / "timelines").mkdir(parents=True, exist_ok=True)
    (OUT / "timelines" / f"{mid}.json").write_text(json.dumps(d, separators=(",", ":")))
    return mid


def night_job(night: dict[str, Any]) -> str:
    teams = night["teams"]
    tls = [json.loads((OUT / "timelines" / f"{m}.json").read_text()) for m in night["match_ids"]]
    pre = pd.DataFrame(night["earlier"])
    pts, gd, gf, h2h = standings(pre, teams)
    idx = {t: i for i, t in enumerate(teams)}
    matches = [(idx[t["home"]["name"]], idx[t["away"]["name"]]) for t in tls]
    sim = TableSim(teams, pts, gd, gf, matches, n_sims=3000, h2h=h2h)
    table = build_table_timeline(sim, tls, matches, (2,), eval_step_s=20, out_step_s=STEP)
    table["pre_round"] = {"points": pts.tolist(), "gd": gd.tolist(), "gf": gf.tolist()}
    (OUT / "nights").mkdir(parents=True, exist_ok=True)
    (OUT / "nights" / f"{night['night_id']}.json").write_text(
        json.dumps({**{k: night[k] for k in ("night_id", "tournament", "role", "teams", "match_ids", "kick_offs_recorded")},
                    "table": {k: table[k] for k in ("teams", "step_s", "p_rank_le", "stake", "table_leverage", "n_sims", "seed")}},
                   separators=(",", ":")))
    return str(night["night_id"])


def main() -> None:
    reg = pd.read_csv(ROOT / "data" / "match_registry.csv")
    test_ids = reg[reg.in_test].match_id.astype(int).tolist()
    tv_ids = reg[reg.split == "tourval"].match_id.astype(int).tolist()
    jobs = [(m, "test") for m in test_ids] + [(m, "tourval") for m in tv_ids]
    with ProcessPoolExecutor(6) as ex:
        done = list(ex.map(timeline_job, jobs, chunksize=4))
    print("timelines:", len(done), "(test", len(test_ids), "tourval", len(tv_ids), ")")
    nights = groups_and_nights(reg)
    with ProcessPoolExecutor(6) as ex:
        out = list(ex.map(night_job, nights))
    print("nights:", len(out), {r: sum(1 for n in nights if n["role"] == r) for r in ("test", "tourval")})
    (OUT / "index.json").write_text(json.dumps({"test": test_ids, "tourval": tv_ids,
                                                "nights_test": [n["night_id"] for n in nights if n["role"] == "test"],
                                                "nights_tourval": [n["night_id"] for n in nights if n["role"] == "tourval"]}))
