"""Cricsheet IPL archive download and the chosen cricket-lite match."""

from __future__ import annotations

import io
import json
import zipfile
from pathlib import Path
from typing import Any

import requests

URL = "https://cricsheet.org/downloads/ipl_json.zip"
RAW = Path(__file__).resolve().parents[2] / "data" / "raw" / "cricsheet_ipl"
CHOSEN_MATCH_ID = "1359544"  # RCB v GT, 2023-05-21: GT chased 198, won in the 20th over with a six


def download() -> int:
    RAW.mkdir(parents=True, exist_ok=True)
    resp = requests.get(URL, timeout=120)
    resp.raise_for_status()
    with zipfile.ZipFile(io.BytesIO(resp.content)) as z:
        z.extractall(RAW)
    return len(list(RAW.glob("*.json")))


def describe(match_id: str = CHOSEN_MATCH_ID) -> dict[str, Any]:
    d = json.loads((RAW / f"{match_id}.json").read_text())
    second = d["innings"][1]
    overs = second["overs"]
    before_last = sum(x["runs"]["total"] for o in overs[:-1] for x in o["deliveries"])
    return {
        "date": d["info"]["dates"][0],
        "teams": d["info"]["teams"],
        "target": second["target"]["runs"],
        "runs_before_last_over": before_last,
        "needed_in_last_over": second["target"]["runs"] - before_last,
        "outcome": d["info"]["outcome"],
        "has_per_ball_timestamps": any("timestamp" in x for o in overs for x in o["deliveries"]),
    }


if __name__ == "__main__":
    print(describe())
