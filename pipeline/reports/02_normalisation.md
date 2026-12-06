# 02 — Normalisation

- Matches normalised: 2617; events: 9,298,120
- Validation failures: 0
- Events dropped for period regression (source defect): 2 in matches [3825848]
- Matches with extra time/shootout periods: 39
- Mean shot x across matches: min 96.0, max 110.5 (all > 60 ⇒ every team attacks left→right in the data)

## Clock
`t_match_s` is continuous playing time: each period starts where the previous ended (stoppage included, half-time excluded). Wall clock adds 900 s before P2 and 300 s before ET periods.

## Validation failures
- none
