"""Canonical event schema: the only interface between sources and downstream code."""

from __future__ import annotations

from typing import Literal

import pandera.pandas as pa
from pydantic import BaseModel

SCHEMA_VERSION = 1


class CanonicalEvent(BaseModel):
    event_id: str
    match_id: int
    seq: int
    period: int
    t_period_s: float
    t_match_s: float
    minute: int
    second: int
    type: str
    subtype: str | None = None
    team_id: int | None = None
    team_name: str | None = None
    player_id: int | None = None
    player_name: str | None = None
    x: float | None = None
    y: float | None = None
    end_x: float | None = None
    end_y: float | None = None
    xg: float | None = None
    outcome: str | None = None
    play_pattern: str | None = None
    possession_id: int | None = None
    is_set_piece: bool = False
    card: str | None = None
    is_goal: bool = False
    is_own_goal: bool = False
    is_penalty: bool = False
    raw_ref: str | None = None
    version: int = 1
    deleted: bool = False


Op = Literal["add", "amend", "delete"]

COLUMNS = list(CanonicalEvent.model_fields)

# x in [0,120], y in [0,80] with +-1 tolerance (ball just outside the line; max seen 120.9 / 80.9,
# kept unclipped). Each team attacks left -> right (verified in 02_normalisation.md).
TOL = 1.0
DATAFRAME_SCHEMA = pa.DataFrameSchema(
    {
        "event_id": pa.Column(str, unique=True),
        "match_id": pa.Column(int),
        "seq": pa.Column(int),
        "period": pa.Column(int, pa.Check.isin([1, 2, 3, 4, 5])),
        "t_period_s": pa.Column(float, pa.Check.ge(0)),
        "t_match_s": pa.Column(float, pa.Check.ge(0)),
        "x": pa.Column(float, pa.Check.in_range(-TOL, 120 + TOL), nullable=True),
        "y": pa.Column(float, pa.Check.in_range(-TOL, 80 + TOL), nullable=True),
        "end_x": pa.Column(float, pa.Check.in_range(-TOL, 120 + TOL), nullable=True),
        "end_y": pa.Column(float, pa.Check.in_range(-TOL, 80 + TOL), nullable=True),
        "xg": pa.Column(float, pa.Check.in_range(0, 1), nullable=True),
    },
    checks=[
        pa.Check(lambda df: df["seq"].is_monotonic_increasing, error="seq not monotonic"),
        pa.Check(lambda df: df["period"].is_monotonic_increasing, error="period decreases"),
    ],
    strict=False,
)
