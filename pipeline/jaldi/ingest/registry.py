"""Competition registry: which StatsBomb competition-seasons are train/test/demo/sandbox."""

from __future__ import annotations

from typing import Any, Literal

Split = Literal["train", "test", "demo", "sandbox", "tourval", "exclude"]

TEST_COMPETITIONS = {(43, 106), (55, 282)}  # FIFA World Cup 2022, UEFA Euro 2024
TOURNAMENT_VAL = {(43, 3), (55, 43), (1267, 107), (223, 282)}  # WC 2018, Euro 2020, AFCON 2023, Copa America 2024
TRAIN_MIN_SEASON_YEAR = 1999  # earlier seasons: different era/coverage -> exclude
CLUB_COMPETITION_IDS = {
    2,  # Premier League
    7,  # Ligue 1
    9,  # 1. Bundesliga
    11,  # La Liga
    12,  # Serie A
    16,  # Champions League
    44,  # MLS
    87,  # Copa del Rey
    1238,  # Indian Super League
}


def season_start_year(season_name: str) -> int:
    return int(season_name[:4])


def classify(comp: dict[str, Any]) -> tuple[Split, str]:
    key = (comp["competition_id"], comp["season_id"])
    if comp["competition_gender"] != "male":
        return "exclude", "women's competition: excluded from v1 training"
    if key in TEST_COMPETITIONS:
        return "test", "held-out test set"
    if key in TOURNAMENT_VAL:
        return "tourval", "tournament validation (calibration of M-Danger and engine thresholds; not train, not test)"
    if comp["competition_id"] not in CLUB_COMPETITION_IDS:
        return "exclude", "national-team/other competition: not club training data"
    if season_start_year(comp["season_name"]) < TRAIN_MIN_SEASON_YEAR:
        return "exclude", f"season before {TRAIN_MIN_SEASON_YEAR}: different era/coverage"
    return "train", "men's club competition"
