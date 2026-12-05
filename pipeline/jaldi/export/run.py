"""python -m jaldi.export -> app/public/data/** + manifest.json (and reports/05_signals.md inputs)."""

from __future__ import annotations

import gzip
import hashlib
import json
import sys
from typing import Any

import pandas as pd

from jaldi.cricket_lite.signals import build as build_cricket
from jaldi.export.demo import DEMO_IDS, group_e_table, match_timeline, registry
from jaldi.export.threesixty import export_360
from jaldi.signals.timeline import ROOT
from jaldi.table.sim import TableSim
from jaldi.table.standings import standings
from jaldi.table.timeline import build_table_timeline

APP_DATA = ROOT.parent / "app" / "public" / "data"
CACHE = ROOT / "data" / "cache"
SCHEMA_VERSION = 1
SANDBOX_DATE = "2016-05-15"
PL_CUTOFFS = (1, 2, 4, 5, 17)  # title, runner-up, top four, top five, safe from relegation (illustrative stake bands)
JPN_ESP = 3857255
VIDEO_ID = "DtzlyXc56f4"
VIDEO_P1_START_S, VIDEO_P2_START_S, LEAD_S = 141, 3011, 10


def write(rel: str, obj: Any) -> None:
    path = APP_DATA / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, separators=(",", ":"), ensure_ascii=False))


def video_map(tl: dict[str, Any]) -> dict[str, Any]:
    def mapped(period: int, tp: float) -> int:
        return round((VIDEO_P1_START_S if period == 1 else VIDEO_P2_START_S) + tp)

    moments = []
    for m in tl["moments"]:
        vt = mapped(m["period"], m["tp"])
        link_t = max(0, vt - LEAD_S)
        moments.append({**m, "video_t": vt, "link_t": link_t,
                        "url": f"https://www.youtube.com/watch?v={VIDEO_ID}&t={link_t}s"})
    return {"match_id": JPN_ESP, "video_id": VIDEO_ID, "source": "FIFA official YouTube (outbound link only; embedding is blocked by FIFA)",
            "p1_start_s": VIDEO_P1_START_S, "p2_start_s": VIDEO_P2_START_S, "lead_s": LEAD_S,
            "formula": "video_t = p1_start_s + t_period_s (P1); p2_start_s + t_period_s (P2); link_t = max(0, video_t - lead_s)",
            "moments": moments, "verified_by_human": False}


def sandbox(reg: pd.DataFrame) -> dict[str, Any]:
    day = reg[(reg.competition_id == 2) & (reg.season_id == 27) & (reg.match_date == SANDBOX_DATE)]
    tls = [match_timeline(reg, int(m), 5) for m in day.match_id]
    league = reg[(reg.competition_id == 2) & (reg.season_id == 27)]
    teams = sorted(set(league.home) | set(league.away))
    pre = league[league.match_date < SANDBOX_DATE]
    pts, gd, gf, _ = standings(pre, teams)
    idx = {t: i for i, t in enumerate(teams)}
    live_pairs = [(idx[t["home"]["name"]], idx[t["away"]["name"]]) for t in tls]
    pending = league[league.match_date > SANDBOX_DATE]
    pend_pairs = [(idx[r.home], idx[r.away]) for r in pending.itertuples()]
    sim = TableSim(teams, pts, gd, gf, live_pairs + pend_pairs, n_sims=2000, use_h2h=False)
    table = build_table_timeline(sim, [*tls, *[None] * len(pend_pairs)], live_pairs + pend_pairs, PL_CUTOFFS,
                                 eval_step_s=30, out_step_s=5)
    table["pre_round"] = {"points": pts.tolist(), "gd": gd.tolist(), "gf": gf.tolist(),
                          "matches_played": len(pre), "pending_not_live": [f"{r.home} v {r.away} ({r.match_date})" for r in pending.itertuples()]}
    table["note"] = ("Stake bands are an illustrative modelling choice (title, runner-up, top four, top five, safe from relegation), "
                     "not data. Pre-round standings computed from the 2015/16 results in the open data.")
    return {"timelines": tls, "table": table}


def build_all(use_cache: bool = True) -> dict[str, Any]:
    reg = registry()
    CACHE.mkdir(parents=True, exist_ok=True)
    cache_file = CACHE / "demo_signals.json"
    if use_cache and cache_file.exists():
        demo = json.loads(cache_file.read_text())
    else:
        tls = [match_timeline(reg, mid, 1) for mid in DEMO_IDS.values()]
        demo = {"timelines": tls, "table": group_e_table(reg, tls)}
        cache_file.write_text(json.dumps(demo))
    sb_file = CACHE / "sandbox_signals.json"
    if use_cache and sb_file.exists():
        sb = json.loads(sb_file.read_text())
    else:
        sb = sandbox(reg)
        sb_file.write_text(json.dumps(sb))
    return {"demo": demo, "sandbox": sb, "reg": reg}


def export(use_cache: bool = True) -> dict[str, Any]:
    r = build_all(use_cache)
    _reg, demo, sb = r["reg"], r["demo"], r["sandbox"]
    for ch, tl in zip(DEMO_IDS, demo["timelines"], strict=True):
        write(f"demo/{ch.lower()}_signals.json", tl)
        write(f"demo/{ch.lower()}_360.json", export_360(tl["match_id"], tl["home"]["id"], tl))
    write("demo/group_e_table.json", demo["table"])
    write("demo/video_map.json", video_map(demo["timelines"][0]))
    for tl in sb["timelines"]:
        write(f"sandbox/pl_{tl['match_id']}.json", tl)
    write("sandbox/pl_table.json", sb["table"])
    write("sandbox/index.json", {"date": SANDBOX_DATE, "matches": [
        {"match_id": t["match_id"], "home": t["home"]["name"], "away": t["away"]["name"],
         "file": f"sandbox/pl_{t['match_id']}.json"} for t in sb["timelines"]]})
    write("cricket/ipl_1359544.json", build_cricket())
    entries = []
    for p in sorted(APP_DATA.rglob("*.json")):
        if p.name == "manifest.json":
            continue
        raw = p.read_bytes()
        entries.append({"file": str(p.relative_to(APP_DATA)), "bytes": len(raw), "gzip_bytes": len(gzip.compress(raw, 6)),
                        "sha256": hashlib.sha256(raw).hexdigest()})
    manifest = {"schema_version": SCHEMA_VERSION, "files": entries,
                "attribution": "StatsBomb Open Data (non-commercial, attribution required); Cricsheet (ODC-By)."}
    write("manifest.json", manifest)
    return manifest


def main(argv: list[str]) -> None:
    m = export(use_cache="--fresh" not in argv)
    for e in m["files"]:
        print(f"{e['file']:34s} {e['bytes'] / 1e3:9.0f} kB  gz {e['gzip_bytes'] / 1e3:8.0f} kB")
    print("total gz MB:", round(sum(e["gzip_bytes"] for e in m["files"]) / 1e6, 2))


if __name__ == "__main__":
    main(sys.argv[1:])
