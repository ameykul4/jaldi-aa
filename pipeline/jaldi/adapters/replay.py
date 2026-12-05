"""ReplayAdapter: streams historical canonical events as if live, on one shared wall clock."""

from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator, Awaitable, Callable
from dataclasses import dataclass

import pandas as pd

from jaldi.adapters.base import EnvelopedEvent
from jaldi.normalize.clock import DEFAULT_BREAKS_S, wall_offset
from jaldi.normalize.schema import CanonicalEvent


@dataclass(frozen=True)
class Correction:
    at_wall_s: float
    event_id: str
    op: str = "delete"


Sleep = Callable[[float], Awaitable[None]]


class ReplayAdapter:
    def __init__(
        self,
        matches: list[pd.DataFrame],
        speed: float = 1.0,
        corrections: list[Correction] | None = None,
        sleep: Sleep = asyncio.sleep,
        kickoff_offsets_s: list[float] | None = None,
    ) -> None:
        self.speed = speed
        self.sleep = sleep
        items: list[tuple[float, int, EnvelopedEvent]] = []
        by_id: dict[str, CanonicalEvent] = {}
        for i, df in enumerate(matches):
            ko = (kickoff_offsets_s or [0.0] * len(matches))[i]
            for rec in df.to_dict("records"):
                ev = CanonicalEvent.model_validate({k: (None if pd.isna(v) else v) for k, v in rec.items()})
                wall = ko + ev.t_match_s + wall_offset(ev.period, DEFAULT_BREAKS_S)
                by_id[ev.event_id] = ev
                items.append((wall, len(items), EnvelopedEvent("add", ev, wall)))
        for c in corrections or []:
            base = by_id[c.event_id]
            ev = base.model_copy(update={"version": base.version + 1})
            items.append((c.at_wall_s, len(items), EnvelopedEvent(c.op, ev, c.at_wall_s)))  # type: ignore[arg-type]
        self._items = sorted(items, key=lambda t: (t[0], t[1]))

    @property
    def duration_wall_s(self) -> float:
        return self._items[-1][0] if self._items else 0.0

    async def stream(self) -> AsyncIterator[EnvelopedEvent]:
        prev = 0.0
        for wall, _, env in self._items:
            delay = (wall - prev) / self.speed
            if delay > 0:
                await self.sleep(delay)
            prev = wall
            yield env
