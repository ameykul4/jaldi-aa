"""python -m jaldi.ingest [registry|events]"""

from __future__ import annotations

import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pandas as pd
from tqdm import tqdm

from jaldi.ingest.registry import classify
from jaldi.ingest.statsbomb import StatsBombClient

DATA = Path(__file__).resolve().parents[2] / "data"
REPORTS = Path(__file__).resolve().parents[2] / "reports"
DEMO_MATCH_IDS = {3857255, 3857292}  # Japan v Spain, Costa Rica v Germany (Group E, 19:00)
SANDBOX_DATE = "2016-05-15"


def build_registry(client: StatsBombClient) -> tuple[pd.DataFrame, pd.DataFrame]:
    comp_rows, match_rows = [], []
    for c in client.competitions():
        split, reason = classify(c)
        ms = client.matches(c["competition_id"], c["season_id"])
        comp_rows.append(
            {
                "competition_id": c["competition_id"],
                "season_id": c["season_id"],
                "competition": c["competition_name"],
                "season": c["season_name"],
                "gender": c["competition_gender"],
                "n_matches": len(ms),
                "has_360": c.get("match_available_360") is not None,
                "split": split,
                "reason": reason,
            }
        )
        for m in ms:
            msplit = split
            if m["match_id"] in DEMO_MATCH_IDS:
                msplit = "demo"
            if c["competition_id"] == 2 and c["season_id"] == 27 and m["match_date"] == SANDBOX_DATE:
                msplit = "sandbox"
            match_rows.append(
                {
                    "match_id": m["match_id"],
                    "competition_id": c["competition_id"],
                    "season_id": c["season_id"],
                    "match_date": m["match_date"],
                    "kick_off": m.get("kick_off"),
                    "home_team_id": m["home_team"]["home_team_id"],
                    "away_team_id": m["away_team"]["away_team_id"],
                    "home": m["home_team"]["home_team_name"],
                    "away": m["away_team"]["away_team_name"],
                    "home_score": m["home_score"],
                    "away_score": m["away_score"],
                    "stage": (m.get("competition_stage") or {}).get("name"),
                    "split": msplit,
                    "in_test": split == "test",
                }
            )
    return pd.DataFrame(comp_rows), pd.DataFrame(match_rows)


def download_events(client: StatsBombClient, ids: list[int], workers: int = 16) -> list[int]:
    failed: list[int] = []

    def one(mid: int) -> None:
        try:
            client.events(mid)
        except (RuntimeError, FileNotFoundError):
            failed.append(mid)

    with ThreadPoolExecutor(workers) as ex:
        list(tqdm(ex.map(one, ids), total=len(ids), desc="events"))
    return failed


def main(argv: list[str]) -> None:
    client = StatsBombClient()
    cmd = argv[0] if argv else "registry"
    comps, matches = build_registry(client)
    DATA.mkdir(exist_ok=True)
    comps.to_csv(DATA / "competition_registry.csv", index=False)
    matches.to_csv(DATA / "match_registry.csv", index=False)
    print(matches.groupby("split").size().to_string())
    if cmd == "events":
        need = matches[matches.split.isin(["train", "test", "demo", "sandbox", "tourval"])]
        failed = download_events(client, need.match_id.tolist())
        print("failed:", failed)


if __name__ == "__main__":
    main(sys.argv[1:])
