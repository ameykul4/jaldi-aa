"""StatsBomb open-data downloader with an on-disk cache."""

from __future__ import annotations

import hashlib
import json
import os
import time
from pathlib import Path
from typing import Any

import requests

BASE_URL = "https://raw.githubusercontent.com/statsbomb/open-data/master/data"
DEFAULT_CACHE = Path(__file__).resolve().parents[2] / "data" / "raw" / "statsbomb"


class StatsBombClient:
    def __init__(
        self,
        cache_dir: Path = DEFAULT_CACHE,
        session: requests.Session | None = None,
        retries: int = 4,
        backoff_s: float = 1.0,
    ) -> None:
        self.cache_dir = cache_dir
        self.session = session or requests.Session()
        self.retries = retries
        self.backoff_s = backoff_s

    def _get(self, rel_path: str) -> Any:
        target = self.cache_dir / rel_path
        if target.exists():
            return json.loads(target.read_text())
        last_err: Exception | None = None
        for attempt in range(self.retries):
            try:
                resp = self.session.get(f"{BASE_URL}/{rel_path}", timeout=60)
                if resp.status_code == 404:
                    raise FileNotFoundError(rel_path)
                resp.raise_for_status()
                data = resp.json()
                target.parent.mkdir(parents=True, exist_ok=True)
                tmp = target.with_suffix(f".tmp{os.getpid()}")
                tmp.write_text(json.dumps(data, separators=(",", ":")))
                tmp.replace(target)
                return data
            except FileNotFoundError:
                raise
            except (requests.RequestException, ValueError) as err:
                last_err = err
                time.sleep(self.backoff_s * (2**attempt))
        raise RuntimeError(f"failed to fetch {rel_path}: {last_err}")

    def competitions(self) -> list[dict[str, Any]]:
        return list(self._get("competitions.json"))

    def matches(self, competition_id: int, season_id: int) -> list[dict[str, Any]]:
        return list(self._get(f"matches/{competition_id}/{season_id}.json"))

    def events(self, match_id: int) -> list[dict[str, Any]]:
        return list(self._get(f"events/{match_id}.json"))

    def lineups(self, match_id: int) -> list[dict[str, Any]]:
        return list(self._get(f"lineups/{match_id}.json"))

    def three_sixty(self, match_id: int) -> list[dict[str, Any]]:
        return list(self._get(f"three-sixty/{match_id}.json"))

    def checksum(self, rel_path: str) -> str:
        return hashlib.sha256((self.cache_dir / rel_path).read_bytes()).hexdigest()
