"""LiveFeedAdapter: PRODUCTION PATH, documented stub. Not called in the demo.

A commercial live feed (Hudl live football data, Sportradar soccer push feed; see STATE.md
Sources) delivers events over a push channel. Mapping to the canonical schema:

| canonical field        | typical live-feed field                     |
|------------------------|---------------------------------------------|
| event_id, version      | event uuid / sequence + revision counter    |
| type, subtype, outcome | event type, qualifiers                      |
| team_id, player_id     | competitor / player ids                     |
| x, y, end_x, end_y     | x/y pitch coordinates (rescale to 0-120/0-80, attack left->right) |
| xg                     | provider live xG                            |
| t_period_s, period     | match clock + period                        |
| op=delete              | deleted-event ids (e.g. VAR overturn)       |

Fields that are post-hoc in open data (play_pattern, assist flags, related_events) are NOT
produced here and are never used as model features.
"""

from __future__ import annotations

from collections.abc import AsyncIterator

from jaldi.adapters.base import EnvelopedEvent


class LiveFeedAdapter:
    def __init__(self, endpoint: str, token: str) -> None:
        self.endpoint = endpoint
        self.token = token

    async def stream(self) -> AsyncIterator[EnvelopedEvent]:
        raise NotImplementedError("production path: wire a provider client here")
        yield  # pragma: no cover
