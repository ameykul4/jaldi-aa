"""Feature registry. Training may only read features with live_available=True."""

from __future__ import annotations

from dataclasses import dataclass

WINDOWS = (60, 120, 300)
FAST_SPEED_THRESH = 3.5  # pitch units/s toward goal; fixed a priori, NOT tuned on test
GRID_STEP_S = 10  # sampling grid (config; STATE.md Constants)


@dataclass(frozen=True)
class Feature:
    name: str
    description: str
    window: str
    live_available: bool
    source_fields: tuple[str, ...]


def _build() -> dict[str, Feature]:
    f: list[Feature] = []

    def add(name: str, desc: str, window: str, fields: tuple[str, ...], live: bool = True) -> None:
        f.append(Feature(name, desc, window, live, fields))

    add("minute", "match minute in the current period scale (45/90/105 + period minute)", "now", ("period", "t_period_s"))
    add("score_diff", "goals for minus goals against (team perspective)", "cumulative", ("is_goal", "is_own_goal", "team_id"))
    add("reds_for", "red cards (incl. second yellow) for the team", "cumulative", ("card", "team_id"))
    add("reds_against", "red cards for the opponent", "cumulative", ("card", "team_id"))
    add("is_second_half", "period >= 2", "now", ("period",))
    add("in_stoppage", "period clock past 45:00 (P1/P2) or 15:00 (ET)", "now", ("period", "t_period_s"))
    add("is_home", "team is the home side", "static", ("match",))
    for who in ("for", "against"):
        for w in WINDOWS:
            for name, desc, flds in (
                ("f3_entries", "carries/complete passes entering final third (x>=80)", ("type", "x", "end_x", "outcome")),
                ("box_entries", "carries/complete passes entering the box", ("type", "x", "y", "end_x", "end_y", "outcome")),
                ("shots", "shots", ("type",)),
                ("xg", "sum of provider xG on shots", ("type", "xg")),
                ("corners", "corner kicks taken", ("type", "subtype")),
                ("passes", "passes attempted (possession share proxy)", ("type",)),
            ):
                add(f"{name}_{who}_{w}", f"{desc} ({who})", f"{w}s", flds)
    for who in ("for", "against"):
        add(f"recov_opp_half_{who}_120", f"ball recoveries in opponent half ({who})", "120s", ("type", "x"))
        add(f"pass_f3_{who}_120", f"complete passes from final third ({who})", "120s", ("type", "x", "outcome"))
        add(f"danger_fk_{who}_120", f"fouls won in attacking area x>=70 ({who})", "120s", ("type", "x"))
        add(f"pend_fk_{who}", "free kick pending: last event is a foul won in attacking area", "now", ("type", "x", "team_id"))
        add(f"pend_pen_{who}", "penalty pending: last event is a penalty foul won", "now", ("type", "outcome", "team_id"))
        add(f"fast_transition_{who}", "current possession is a fast transition", "possession", ("possession_id", "x", "end_x", "type"))
    add("poss_owner_is_team", "team owns the current possession", "possession", ("possession_id", "team_id"))
    add("poss_duration_s", "seconds since the current possession began", "possession", ("possession_id", "t_period_s"))
    add("poss_start_x", "x where the current possession began", "possession", ("possession_id", "x"))
    add("poss_max_x", "furthest x reached in the possession", "possession", ("possession_id", "x", "end_x"))
    add("poss_speed", "progression speed toward goal over the possession", "possession", ("possession_id", "x", "t_period_s"))
    add("poss_progressive", "progressive passes/carries (>=10 units forward) in the possession", "possession", ("type", "x", "end_x"))
    add("secs_since_event", "seconds since the last event (capped 60)", "now", ("t_period_s",))
    # candidates deliberately NOT live-available
    add("play_pattern_counter", "event play_pattern == From Counter", "event", ("play_pattern",), live=False)
    add("assist_flags", "pass.goal_assist / shot_assist", "event", ("pass.goal_assist",), live=False)
    add("related_events", "links to later events", "event", ("related_events",), live=False)
    add("under_pressure_count", "pressure events (provider dependent, excluded v1)", "120s", ("under_pressure",), live=False)
    add("shot_freeze_frame", "360 freeze frame at shot", "event", ("shot.freeze_frame",), live=False)
    return {x.name: x for x in f}


REGISTRY: dict[str, Feature] = _build()


def live_feature_names() -> list[str]:
    return [n for n, f in REGISTRY.items() if f.live_available]


def select_training_features(names: list[str]) -> list[str]:
    """Training entry point: refuses unknown or non-live features."""
    bad = [n for n in names if n not in REGISTRY or not REGISTRY[n].live_available]
    if bad:
        raise ValueError(f"features not allowed for training (non-live or unknown): {bad}")
    return names
