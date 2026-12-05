"""Genuine check: replay the two Group E matches on one clock; verify scores and a correction."""

from __future__ import annotations

import asyncio

import pandas as pd

from jaldi.adapters.replay import Correction, ReplayAdapter
from jaldi.ingest.statsbomb import StatsBombClient
from jaldi.normalize.state import EventLedger
from jaldi.normalize.statsbomb import to_canonical

MATCHES = {3857255: (2, 1), 3857292: (2, 4)}


async def run(corrections: list[Correction]) -> dict[int, tuple[int, int]]:
    reg = pd.read_csv(__import__("pathlib").Path(__file__).resolve().parents[2] / "data" / "match_registry.csv")
    client = StatsBombClient()
    frames = [to_canonical(client.events(m), m) for m in MATCHES]
    ledgers = {}
    for m in MATCHES:
        r = reg[reg.match_id == m].iloc[0]
        ledgers[m] = EventLedger(int(r.home_team_id), int(r.away_team_id))

    async def no_sleep(_: float) -> None:
        return None

    adapter = ReplayAdapter(frames, speed=1.0, corrections=corrections, sleep=no_sleep)
    async for env in adapter.stream():
        ledgers[env.event.match_id].apply(env.op, env.event)
    return {m: (lg.state().home_score, lg.state().away_score) for m, lg in ledgers.items()}


def main() -> None:
    final = asyncio.run(run([]))
    for m, score in final.items():
        print(m, "final", score, "expected", MATCHES[m], "OK" if score == MATCHES[m] else "MISMATCH")
        assert score == MATCHES[m]
    client = StatsBombClient()
    df = to_canonical(client.events(3857255), 3857255)
    goal = df[df.is_goal].iloc[0]
    after = asyncio.run(run([Correction(at_wall_s=goal.t_match_s + 60, event_id=goal.event_id)]))
    print("after deleting", goal.player_name, f"{int(goal.minute)}'", "->", after[3857255], "(expected (2, 0))")
    assert after[3857255] == (2, 0)


if __name__ == "__main__":
    main()
