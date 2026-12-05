import json
from pathlib import Path

import numpy as np
import pytest

from jaldi.export.run import video_map
from jaldi.signals.timeline import edges, team_leverage

SCHEMAS = Path(__file__).resolve().parents[2] / "docs" / "schema"


def test_leverage_math() -> None:
    # 10% chance of a goal that moves value from 0.50 to 0.80 -> expected swing 0.03
    out = team_leverage(np.array([0.10]), np.array([0.50]), np.array([0.80]))
    assert out[0] == pytest.approx(0.03)
    # no goal chance -> no leverage; a goal that changes nothing -> no leverage
    assert team_leverage(np.array([0.0]), np.array([0.5]), np.array([0.9]))[0] == 0.0
    assert team_leverage(np.array([0.3]), np.array([0.5]), np.array([0.5]))[0] == 0.0


def test_leverage_monotone_in_danger() -> None:
    p = np.linspace(0, 0.2, 20)
    lev = team_leverage(p, np.full(20, 0.5), np.full(20, 0.8))
    assert (np.diff(lev) >= 0).all()


def test_edges_detects_rising_only() -> None:
    assert edges(np.array([0, 1, 1, 0, 1, 1, 1], dtype=float)).tolist() == [1, 4]
    assert edges(np.array([1, 1, 0], dtype=float)).tolist() == [0]


def test_video_map_formula_and_lead_time() -> None:
    tl = {"moments": [{"w": 660.5, "type": "goal", "team": "away", "player": "x", "minute": 11, "period": 1, "tp": 660.5},
                      {"w": 3843.6, "type": "goal", "team": "home", "player": "y", "minute": 47, "period": 2, "tp": 168.3},
                      {"w": 5.0, "type": "goal", "team": "home", "player": "z", "minute": 0, "period": 1, "tp": 5.0}]}
    m = video_map(tl)["moments"]
    assert m[0]["video_t"] == 141 + 660 + 1 or m[0]["video_t"] == round(141 + 660.5)
    assert m[1]["video_t"] == round(3011 + 168.3) == 3179
    assert m[1]["link_t"] == 3179 - 10
    assert m[2]["link_t"] == 146 - 10  # P1 start offset applies from the first second
    assert m[0]["url"].endswith(f"&t={m[0]['link_t']}s") and "DtzlyXc56f4" in m[0]["url"]


def test_manifest_schema_accepts_valid_and_rejects_invalid() -> None:
    jsonschema = pytest.importorskip("jsonschema")
    schema = json.loads((SCHEMAS / "manifest.schema.json").read_text())
    ok = {"schema_version": 1, "attribution": "x", "files": [{"file": "a.json", "bytes": 1, "gzip_bytes": 1, "sha256": "0" * 64}]}
    jsonschema.validate(ok, schema)
    with pytest.raises(jsonschema.ValidationError):
        jsonschema.validate({**ok, "files": [{"file": "a.json"}]}, schema)


def test_timeline_schema_rejects_out_of_range_probability() -> None:
    jsonschema = pytest.importorskip("jsonschema")
    schema = json.loads((SCHEMAS / "signal_timeline.schema.json").read_text())
    base = {"match_id": 1, "step_s": 1, "home": {"id": 1, "name": "a"}, "away": {"id": 2, "name": "b"},
            "p1_len_s": 1, "p2_len_s": 1, "break_s": 900, "end_wall_s": 2, "period": [1], "tp": [0.0],
            "score": [[0, 0]], "wp": [[0.3, 0.3, 0.4]], "danger": [[0.01, 0.01]], "danger120": [[0.01, 0.01]],
            "imminence": [0.5], "leverage": [[0.0, 0.0]], "confidence": [1.0], "triggers": [], "moments": []}
    jsonschema.validate(base, schema)
    bad = {**base, "wp": [[1.3, 0.3, 0.4]]}
    with pytest.raises(jsonschema.ValidationError):
        jsonschema.validate(bad, schema)
