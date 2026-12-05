"""Match-state reducer. State is a pure fold over the live (latest, non-deleted) events,
so amendments and deletions (e.g. a VAR overturn) roll back automatically."""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass, field

from jaldi.normalize.schema import CanonicalEvent

RED_CARDS = {"Red Card", "Second Yellow"}


@dataclass(frozen=True)
class MatchState:
    home_team_id: int
    away_team_id: int
    home_score: int = 0
    away_score: int = 0
    reds: dict[int, int] = field(default_factory=dict)
    subs: dict[int, int] = field(default_factory=dict)
    minute: int = 0
    possession_team_id: int | None = None
    last_set_piece: str | None = None

    def score_diff(self, team_id: int) -> int:
        d = self.home_score - self.away_score
        return d if team_id == self.home_team_id else -d


def reduce_events(events: Iterable[CanonicalEvent], home_team_id: int, away_team_id: int) -> MatchState:
    home = away = minute = 0
    reds: dict[int, int] = {}
    subs: dict[int, int] = {}
    possession: int | None = None
    last_sp: str | None = None
    for e in events:
        if e.deleted or e.team_id is None:
            continue
        minute = max(minute, e.minute)
        if e.type in ("Pass", "Carry", "Shot", "Dribble", "Ball Receipt*"):
            possession = e.team_id
        scoring_team: int | None = None
        if e.is_goal and e.period != 5:
            scoring_team = e.team_id
        elif e.is_own_goal:
            scoring_team = away_team_id if e.team_id == home_team_id else home_team_id
        if scoring_team == home_team_id:
            home += 1
        elif scoring_team == away_team_id:
            away += 1
        if e.card in RED_CARDS:
            reds[e.team_id] = reds.get(e.team_id, 0) + 1
        if e.type == "Substitution":
            subs[e.team_id] = subs.get(e.team_id, 0) + 1
        if e.is_set_piece and e.subtype:
            last_sp = e.subtype
    return MatchState(home_team_id, away_team_id, home, away, reds, subs, minute, possession, last_sp)


class EventLedger:
    """Keyed by event_id; keeps the highest version. Feed it envelopes, ask for state."""

    def __init__(self, home_team_id: int, away_team_id: int) -> None:
        self.home_team_id = home_team_id
        self.away_team_id = away_team_id
        self._events: dict[str, CanonicalEvent] = {}

    def apply(self, op: str, event: CanonicalEvent) -> None:
        cur = self._events.get(event.event_id)
        if op == "add" and cur is None or op == "amend" and cur is not None and event.version > cur.version:
            self._events[event.event_id] = event
        elif op == "delete" and cur is not None:
            self._events[event.event_id] = cur.model_copy(
                update={"deleted": True, "version": max(cur.version, event.version) + 1}
            )
        elif op == "add" and cur is not None and event.version > cur.version:
            self._events[event.event_id] = event

    def state(self) -> MatchState:
        ordered = sorted(self._events.values(), key=lambda e: (e.period, e.seq))
        return reduce_events(ordered, self.home_team_id, self.away_team_id)
