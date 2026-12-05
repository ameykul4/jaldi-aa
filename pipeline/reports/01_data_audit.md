# 01 — Data audit

Matches scanned: 2418 of 2418 registered (events downloaded).

## Counts per split

| split   |   matches |   events |   goals |   own_goals |   shots |   penalties |   red_cards |
|:--------|----------:|---------:|--------:|------------:|--------:|------------:|------------:|
| demo    |         2 |     8319 |       8 |           1 |      56 |           0 |           0 |
| sandbox |         9 |    31671 |      30 |           1 |     259 |           5 |           1 |
| test    |       113 |   414242 |     313 |          12 |    2778 |         100 |           9 |
| train   |      2294 |  8160174 |    6382 |         210 |   57555 |         667 |         580 |

(`in_test` matches incl. the 2 demo matches: 115 matches, 334 goals incl. own goals)

## Event type inventory

| type | count | share |
|---|---|---|
| Pass | 2407406 | 27.95% |
| Ball Receipt* | 2255068 | 26.18% |
| Carry | 1867582 | 21.68% |
| Pressure | 768432 | 8.92% |
| Ball Recovery | 250648 | 2.91% |
| Duel | 183845 | 2.13% |
| Clearance | 109630 | 1.27% |
| Block | 90683 | 1.05% |
| Dribble | 87166 | 1.01% |
| Goal Keeper | 73489 | 0.85% |
| Foul Committed | 73330 | 0.85% |
| Foul Won | 69725 | 0.81% |
| Miscontrol | 67760 | 0.79% |
| Dispossessed | 61592 | 0.71% |
| Shot | 60648 | 0.70% |
| Interception | 57605 | 0.67% |
| Dribbled Past | 54286 | 0.63% |
| Substitution | 14921 | 0.17% |
| Half Start | 9756 | 0.11% |
| Half End | 9756 | 0.11% |
| Injury Stoppage | 8879 | 0.10% |
| 50/50 | 6861 | 0.08% |
| Tactical Shift | 5994 | 0.07% |
| Starting XI | 4836 | 0.06% |
| Shield | 3152 | 0.04% |
| Referee Ball-Drop | 2243 | 0.03% |
| Player Off | 2230 | 0.03% |
| Player On | 2207 | 0.03% |
| Bad Behaviour | 2072 | 0.02% |
| Error | 1114 | 0.01% |
| Offside | 893 | 0.01% |
| Own Goal For | 224 | 0.00% |
| Own Goal Against | 224 | 0.00% |
| Camera On | 90 | 0.00% |
| Camera off | 59 | 0.00% |

## Top-level field availability (share of all events)

| field | share |
|---|---|
| id | 100.0% |
| index | 100.0% |
| period | 100.0% |
| timestamp | 100.0% |
| minute | 100.0% |
| second | 100.0% |
| type | 100.0% |
| possession | 100.0% |
| possession_team | 100.0% |
| play_pattern | 100.0% |
| team | 100.0% |
| player | 99.6% |
| position | 99.6% |
| location | 99.3% |
| related_events | 95.9% |
| duration | 73.8% |
| pass | 27.9% |
| carry | 21.7% |
| under_pressure | 20.5% |
| ball_receipt | 4.3% |
| counterpress | 3.2% |
| duel | 2.1% |
| off_camera | 1.5% |
| clearance | 1.3% |
| dribble | 1.0% |
| goalkeeper | 0.9% |
| out | 0.8% |
| shot | 0.7% |
| interception | 0.7% |
| foul_won | 0.3% |
| foul_committed | 0.3% |
| ball_recovery | 0.2% |
| substitution | 0.2% |
| tactics | 0.1% |
| 50_50 | 0.1% |
| block | 0.1% |
| miscontrol | 0.0% |
| bad_behaviour | 0.0% |
| injury_stoppage | 0.0% |
| half_start | 0.0% |
| player_off | 0.0% |
| half_end | 0.0% |

## Shots with xG

60648 of 60648 shots carry `statsbomb_xg`.

## VAR / review events

Searched all event type names and nested `name` values for 'VAR' or 'review'. Hits: NONE.

Conclusion: no explicit VAR/review event type exists in this data. A VAR trigger is NOT built; the corrections mechanism is exercised with a synthetic injected deletion only.

## 360 coverage for demo matches

| match | frames | median players/frame | min | max |
|---|---|---|---|---|
| Japan v Spain (3857255) | 3968 | 17.0 | 2 | 21 |
| Costa Rica v Germany (3857292) | 3371 | 15 | 1 | 21 |

## Live-parity matrix

| field | live-available | reasoning |
|---|---|---|
| type, team, player, period, timestamp/minute/second | yes | core of every live feed (Hudl, Sportradar) |
| location (x, y) of event | yes | Sportradar x/y timeline; Hudl 2,400+ events/match with location |
| pass end_location, carry end_location | yes | standard event attribute in live feeds |
| shot.statsbomb_xg | yes (provider xG) | Hudl advertises live xG; value differs by provider, so we treat as 'live xG' |
| shot outcome, goal, own goal | yes | match events |
| cards (yellow/second yellow/red) | yes | match events |
| substitutions, tactical shifts | yes | match events |
| play_pattern (From Counter, From Free Kick ...) | no (post-hoc tag) | derived by annotators; do not use as a feature |
| possession id / possession team | partial | derive our own possession sequences from events instead |
| under_pressure flag | uncertain | pressure events are provider-dependent; excluded from v1 features until confirmed |
| pass.goal_assist / pass.shot_assist | no (post-hoc) | defined by the outcome that follows |
| related_events | no (post-hoc) | links to later events |
| freeze_frame (shot) and 360 frames | no | presentation-only per CLAUDE.md rule 4 |
| event duration | uncertain | provider-dependent; excluded from v1 features |

Sources: Hudl live football data; Sportradar soccer push feed (see STATE.md Sources).

## Demo matches: goal reconciliation

| match_id | shot goals | own goals | registry score total |
|---|---|---|---|
| 3857255 | 3 | 0 | 3 |
| 3857292 | 5 | 1 | 6 |

## Known quirks

- `timestamp` resets each period (1st/2nd half), so a continuous clock must be built (Slice 2).
- Own goals appear as `Own Goal Against` (and `Own Goal For`); scores must add them (Slice 2 reducer).
- Many club seasons (La Liga etc.) contain only a subset of matches (e.g. one club's matches).
- Group-stage-only data: no penalty shootouts in the demo matches.
