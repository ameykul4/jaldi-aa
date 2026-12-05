"""SourceAdapter protocol: every source (replay today, live feed in production) emits envelopes."""

from __future__ import annotations

from collections.abc import AsyncIterator
from dataclasses import dataclass
from typing import Protocol

from jaldi.normalize.schema import CanonicalEvent, Op


@dataclass(frozen=True)
class EnvelopedEvent:
    op: Op
    event: CanonicalEvent
    received_at: float  # wall-clock seconds on the replay/live clock


class SourceAdapter(Protocol):
    def stream(self) -> AsyncIterator[EnvelopedEvent]: ...
