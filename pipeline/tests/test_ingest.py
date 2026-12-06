from pathlib import Path
from typing import Any

import pytest
import requests

from jaldi.ingest.registry import classify
from jaldi.ingest.statsbomb import StatsBombClient


class FakeResp:
    def __init__(self, status: int, payload: Any) -> None:
        self.status_code = status
        self._payload = payload

    def raise_for_status(self) -> None:
        if self.status_code >= 400:
            raise requests.HTTPError(str(self.status_code))

    def json(self) -> Any:
        return self._payload


class FakeSession:
    def __init__(self, responses: list[FakeResp]) -> None:
        self.responses = responses
        self.calls = 0

    def get(self, url: str, timeout: int) -> FakeResp:
        self.calls += 1
        return self.responses.pop(0)


def test_fetch_retries_then_caches(tmp_path: Path) -> None:
    sess = FakeSession([FakeResp(500, None), FakeResp(200, [{"id": 1}])])
    c = StatsBombClient(tmp_path, sess, backoff_s=0)  # type: ignore[arg-type]
    assert c.events(1) == [{"id": 1}]
    assert c.events(1) == [{"id": 1}]
    assert sess.calls == 2  # one failure + one success; second read from cache


def test_404_raises(tmp_path: Path) -> None:
    c = StatsBombClient(tmp_path, FakeSession([FakeResp(404, None)]), backoff_s=0)  # type: ignore[arg-type]
    with pytest.raises(FileNotFoundError):
        c.three_sixty(5)


def comp(cid: int, sid: int, season: str, gender: str = "male") -> dict[str, Any]:
    return {"competition_id": cid, "season_id": sid, "season_name": season,
            "competition_gender": gender}


def test_classify() -> None:
    assert classify(comp(43, 106, "2022"))[0] == "test"
    assert classify(comp(55, 282, "2024"))[0] == "test"
    assert classify(comp(2, 27, "2015/2016"))[0] == "train"
    assert classify(comp(16, 276, "1970/1971"))[0] == "exclude"
    assert classify(comp(43, 3, "2018"))[0] == "tourval"
    assert classify(comp(43, 55, "1990"))[0] == "exclude"
    assert classify(comp(223, 282, "2024"))[0] == "tourval"
    assert classify(comp(2, 27, "2015/2016", "female"))[0] == "exclude"


def test_cricsheet_describe(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    import json

    from jaldi.ingest import cricsheet

    match = {
        "info": {"dates": ["2023-05-21"], "teams": ["A", "B"], "outcome": {"winner": "B"}},
        "innings": [
            {},
            {"target": {"runs": 10}, "overs": [
                {"deliveries": [{"runs": {"total": 4}}]},
                {"deliveries": [{"runs": {"total": 6}}]},
            ]},
        ],
    }
    (tmp_path / "x.json").write_text(json.dumps(match))
    monkeypatch.setattr(cricsheet, "RAW", tmp_path)
    out = cricsheet.describe("x")
    assert out["needed_in_last_over"] == 6
    assert out["has_per_ball_timestamps"] is False
