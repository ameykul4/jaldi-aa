import asyncio

import pandas as pd

from jaldi.adapters.replay import Correction, ReplayAdapter
from jaldi.normalize.clock import parse_timestamp, period_offsets
from jaldi.normalize.schema import DATAFRAME_SCHEMA
from jaldi.normalize.state import EventLedger
from jaldi.normalize.statsbomb import to_canonical

H, A = 1, 2


def ev(i: int, period: int, ts: str, team: int, etype: str, outcome: str | None = None,
       card: str | None = None, minute: int = 1) -> dict:  # type: ignore[type-arg]
    e: dict = {  # type: ignore[type-arg]
        "id": f"id{i}", "index": i, "period": period, "timestamp": ts, "minute": minute,
        "second": 0, "type": {"id": 1, "name": etype}, "team": {"id": team, "name": f"T{team}"},
        "play_pattern": {"name": "Regular Play"}, "possession": 1, "location": [60.0, 40.0],
    }
    if etype == "Shot":
        e["shot"] = {"outcome": {"name": outcome or "Saved"}, "statsbomb_xg": 0.1,
                     "end_location": [120, 40, 1]}
    if card:
        e["foul_committed"] = {"card": {"name": card}}
    return e


RAW = [
    ev(1, 1, "00:00:00.000", H, "Pass"),
    ev(2, 1, "00:10:00.000", H, "Shot", "Goal"),
    ev(3, 1, "00:46:00.000", A, "Foul Committed", card="Red Card"),
    ev(4, 2, "00:05:00.000", A, "Own Goal Against"),
    ev(5, 2, "00:20:00.000", A, "Shot", "Goal"),
    ev(6, 5, "00:00:30.000", H, "Shot", "Goal"),  # shootout: must not count
]


def frame() -> pd.DataFrame:
    return to_canonical(RAW, 99)


def test_timestamp_and_offsets() -> None:
    assert parse_timestamp("00:11:00.474") == 660.474
    assert period_offsets({1: 2775.0, 2: 3000.0}) == {1: 0.0, 2: 2775.0}


def test_canonical_validates_and_clock_is_continuous() -> None:
    df = frame()
    DATAFRAME_SCHEMA.validate(df)
    p2 = df[df.period == 2].iloc[0]
    assert p2.t_match_s == 46 * 60 + 5 * 60  # period 1 lasted 46:00 here


def test_reducer_goals_own_goals_reds_and_shootout() -> None:
    ledger = EventLedger(H, A)
    from jaldi.normalize.schema import CanonicalEvent

    for rec in frame().to_dict("records"):
        ledger.apply("add", CanonicalEvent.model_validate({k: (None if pd.isna(v) else v) for k, v in rec.items()}))
    s = ledger.state()
    assert (s.home_score, s.away_score) == (2, 1)  # H goal + A own goal; A goal; shootout ignored
    assert s.reds == {A: 1}


def test_correction_rollback() -> None:
    adapter = ReplayAdapter([frame()], speed=1e9, corrections=[Correction(5000.0, "id2")],
                            sleep=lambda s: asyncio.sleep(0))

    async def run() -> list[tuple[int, int]]:
        ledger = EventLedger(H, A)
        seen: list[tuple[int, int]] = []
        async for env in adapter.stream():
            ledger.apply(env.op, env.event)
            s = ledger.state()
            seen.append((s.home_score, s.away_score))
        return seen

    seen = asyncio.run(run())
    assert max(h for h, _ in seen) == 2
    assert seen[-1] == (1, 1) or seen[-1][0] < 2  # the deleted goal rolled back


def test_replay_timing_speed_factor() -> None:
    slept: list[float] = []

    async def fake_sleep(s: float) -> None:
        slept.append(s)

    adapter = ReplayAdapter([frame()], speed=10.0, sleep=fake_sleep)

    async def run() -> None:
        async for _ in adapter.stream():
            pass

    asyncio.run(run())
    assert abs(sum(slept) - adapter.duration_wall_s / 10.0) < 1e-6


def test_two_matches_share_one_wall_clock() -> None:
    a, b = frame(), to_canonical(RAW, 100)
    adapter = ReplayAdapter([a, b], speed=1e9, sleep=lambda s: asyncio.sleep(0))

    async def run() -> list[int]:
        return [env.event.match_id async for env in adapter.stream()]

    order = asyncio.run(run())
    assert set(order) == {99, 100}
    # events at identical wall times interleave deterministically: both matches advance together
    assert order[:4] == [99, 100, 99, 100]


def test_period_regression_is_dropped_and_counted() -> None:
    raw = [ev(1, 1, "00:00:01.000", H, "Pass"), ev(2, 2, "00:00:01.000", H, "Pass"),
           ev(3, 1, "00:46:00.000", H, "Pass")]
    df = to_canonical(raw, 1)
    assert len(df) == 2
    assert df.attrs["dropped_events"] == 1
