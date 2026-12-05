"""Match clocks.

t_match_s  = continuous playing-time clock: period p starts where period p-1 ended
             (stoppage time included, half-time excluded). Built per match.
wall_s     = t_match_s plus a configurable break before each period >= 2, used to put
             simultaneous matches on one wall clock (the breaks are an approximation).
"""

from __future__ import annotations

from collections.abc import Mapping

DEFAULT_BREAKS_S: Mapping[int, float] = {2: 900.0, 3: 300.0, 4: 300.0, 5: 300.0}


def parse_timestamp(ts: str) -> float:
    h, m, s = ts.split(":")
    return int(h) * 3600 + int(m) * 60 + float(s)


def period_offsets(period_lengths_s: Mapping[int, float]) -> dict[int, float]:
    offsets: dict[int, float] = {}
    total = 0.0
    for p in sorted(period_lengths_s):
        offsets[p] = total
        total += period_lengths_s[p]
    return offsets


def wall_offset(period: int, breaks_s: Mapping[int, float] = DEFAULT_BREAKS_S) -> float:
    return sum(v for p, v in breaks_s.items() if p <= period)
