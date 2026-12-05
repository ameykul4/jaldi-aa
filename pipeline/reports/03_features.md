# 03 — Features & labels

- Grid step: 10 s of period time; rows per team per match; both team perspectives.
- Rows: train 2,618,632 · test (incl. demo) 141,138
- Live-available registered features: 62 (non-live candidates registered but never computed: ['play_pattern_counter', 'assist_flags', 'related_events', 'under_pressure_count', 'shot_freeze_frame'])

## Base rates (share of rows with label = 1)

|               |   train |   test |
|:--------------|--------:|-------:|
| goal_next_60  |  0.015  | 0.0122 |
| goal_next_120 |  0.0297 | 0.0241 |
| shot_next_30  |  0.0616 | 0.0543 |

## Result label distribution (team perspective: 0 loss, 1 draw, 2 win)

|   result |   train |   test |
|---------:|--------:|-------:|
|        0 |   0.379 |  0.355 |
|        1 |   0.241 |  0.289 |
|        2 |   0.379 |  0.355 |

## Strongest single-feature correlations with goal_next_60 (train)

|                     |   goal_next_60 |
|:--------------------|---------------:|
| pend_pen_for        |         0.1662 |
| pend_fk_for         |         0.0722 |
| poss_owner_is_team  |         0.0582 |
| danger_fk_for_120   |         0.0474 |
| f3_entries_for_300  |         0.0357 |
| f3_entries_for_120  |         0.035  |
| passes_for_300      |         0.0347 |
| f3_entries_for_60   |         0.0342 |
| passes_against_60   |        -0.0334 |
| box_entries_for_300 |         0.0314 |
| passes_for_120      |         0.0306 |
| box_entries_for_120 |         0.0305 |

## Real-match checks

Spain goal at P1 660s (min 11). Labels around it (Spain perspective):

|   t_period_s |   goal_next_60 |   goal_next_120 |   shot_next_30 |   xg_for_60 |   score_diff |
|-------------:|---------------:|----------------:|---------------:|------------:|-------------:|
|          600 |              0 |               1 |              0 |    0        |            0 |
|          610 |              1 |               1 |              0 |    0        |            0 |
|          620 |              1 |               1 |              0 |    0        |            0 |
|          630 |              1 |               1 |              0 |    0        |            0 |
|          640 |              1 |               1 |              1 |    0        |            0 |
|          650 |              1 |               1 |              1 |    0        |            0 |
|          660 |              1 |               1 |              1 |    0        |            0 |
|          670 |              0 |               0 |              0 |    0.331067 |            1 |
|          680 |              0 |               0 |              0 |    0.331067 |            1 |

Leakage check on real match 3857255: truncating the stream at t=2000s leaves all 62 features at t<=1999s identical: **True**

## Counter-attack detector vs StatsBomb `From Counter` (sanity only; post-hoc label is NOT a feature)

Over 60 test matches, rows where the team owns the possession: 36,903.
- P(play_pattern = From Counter | fast_transition=1) = 2.6% (n=4,524)
- P(play_pattern = From Counter | fast_transition=0) = 0.7%

## Limitations

- Open data has no explicit 'corner/free kick awarded' event for corners; corner kicks enter via 'corners taken'. Free kicks and penalties use the 'Foul Won' event (pending-state features).
- `under_pressure` and event `duration` are excluded (provider dependent).
- Win-probability trend (plan item) is deferred to Slice 5 where it is computed from M-Result.
- Fast-transition speed threshold is fixed a priori at 3.5 units/s (not tuned).
