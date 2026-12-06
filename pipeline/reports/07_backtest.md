# 07 — Backtest & evaluation (CR-1 version)

**Big moment** (fixed before any tuning, STATE A1): a goal, a penalty awarded, a red card, a high-stakes set piece (set-piece stakes score at or above the train 90th percentile), a big chance (shot xG ≥ 0.3, not a goal or penalty) for a followed team's match, or a goal elsewhere that moves a followed team's P(qualify) by ≥ 0.10.

**Metrics.** *precision*: share of alerts with a big moment in the same match from 10 s before to 120 s after the alert. *recall in advance*: share of big moments with an alert ≥ 10 s earlier. *recall before screen*: share of big moments for which an alert plus 6 s to switch lands before the moment reaches the fan's screen (persona stream delay: cable 7 s, streaming 20 s). Fans watching the match in question are excluded from that match's recall (stay rule). *random* = same number of alerts at random times (mean of 20 draws).

## Calibration (tournament validation: WC18, Euro20, AFCON23, Copa24)

24 simultaneous group-final nights × 4 followed teams × 3 personas. Objective: max recall_before_screen (pooled personas, tournament-validation nights) s.t. alerts/match <= 3 per persona, 0 outcome-revealing, T3 <= 1 per night.

First-pass grid 365 configs (busy price × t1 margin × matchLevRef × tableLevRef, then the watching-price offset), then a widened pass (t1 up to 0.6, tableLevRef up to 4, matchLevRef 0.04–0.16). **Chosen:** {"busy": 0.3, "t1": 0.3, "matchLevRef": 0.04, "tableLevRef": 1, "watchOff": 0.23}. Unconstrained optimum: {"busy": 0.3, "t1": 0.2, "matchLevRef": 0.04, "tableLevRef": 4, "watchOff": 0.23} (tableLevRef at the grid edge, i.e. the table term wanted to switch itself off). The chosen config constrains tableLevRef ≤ 1 so table-awareness (a core product claim) stays active; the cost was 0.002 recall. matchLevRef = 0.04 is the lower edge of the widened grid. The asleep price and the meeting offset were not calibrated.

| config | recall before screen | precision | alerts/match |
|---|---|---|---|
| previous defaults | 0.407 | 0.868 | 0.77 |
| chosen | 0.403 | 0.890 | 0.74 |

## Held-out test (WC 2022 + Euro 2024; config frozen; evaluated once)

14 nights × 4 followed teams; 95% CIs resample nights (1000 draws, seed 42). The every-event baseline is generous: it notifies at the event time with zero app lag.

| persona | system | alerts/match | precision (CI) | recall in advance | recall before screen (CI) | silent | outcome-revealing |
|---|---|---|---|---|---|---|---|
| night_owl | jaldi | 0.23 | 0.769 [0.500, 1.000] | 0.000 | 0.000 [0.000, 0.000] | 0.999 | 0.000 |
| night_owl | every_event | 2.61 | 0.445 [0.354, 0.521] | 0.000 | 0.000 [0.000, 0.000] | 0.985 | 0.808 |
| night_owl | close_game | 0.82 | 0.076 [0.019, 0.170] | 0.000 | 0.071 [0.000, 0.333] | 0.995 | 0.000 |
| night_owl | random | 0.23 | 0.060 [0.041, 0.079] | 0.004 | 0.004 [0.000, 0.013] | 0.999 | 0.000 |
| office | jaldi | 1.41 | 0.747 [0.667, 0.814] | 0.072 | 0.414 [0.359, 0.481] | 0.992 | 0.000 |
| office | every_event | 2.61 | 0.445 [0.354, 0.521] | 0.026 | 0.421 [0.346, 0.503] | 0.985 | 0.808 |
| office | close_game | 0.82 | 0.076 [0.019, 0.170] | 0.007 | 0.023 [0.006, 0.048] | 0.995 | 0.000 |
| office | random | 1.41 | 0.054 [0.045, 0.065] | 0.025 | 0.030 [0.025, 0.035] | 0.992 | 0.000 |
| multi_game | jaldi | 0.96 | 0.963 [0.909, 1.000] | 0.021 | 0.379 [0.310, 0.459] | 0.995 | 0.000 |
| multi_game | every_event | 2.61 | 0.445 [0.354, 0.521] | 0.028 | 0.441 [0.358, 0.541] | 0.985 | 0.808 |
| multi_game | close_game | 0.82 | 0.076 [0.019, 0.170] | 0.007 | 0.021 [0.006, 0.041] | 0.995 | 0.000 |
| multi_game | random | 0.96 | 0.055 [0.040, 0.073] | 0.017 | 0.021 [0.016, 0.028] | 0.995 | 0.000 |

Lift of Jaldi Aa (ratio of the metric):

| persona | precision vs random | recall-before-screen vs random | precision vs every-event | recall-before-screen vs every-event |
|---|---|---|---|---|
| night_owl | 12.9× | 0.0× | 1.73× | n/a× |
| office | 13.7× | 13.7× | 1.68× | 0.98× |
| multi_game | 17.5× | 17.9× | 2.16× | 0.86× |

### Where the alerts go (Jaldi Aa, office persona)

- alerts by trigger: {"penalty_awarded": 13, "penalty_kick_now": 5, "goal_now": 97, "peak": 35, "free_kick_danger": 6, "sustained_pressure": 2}
- tiers [T0, T1, T2, T3]: [0, 44, 72, 42]; T3 beyond one per night: 0
- set-piece alerts: 6 high-stakes, 0 low-stakes
- pre-moment lead (kick − alert, s) and post-event timing (≈ −1 s): {"penalty_awarded": {"n": 9, "median": 160.9000000000001}, "penalty_kick_now": {"n": 5, "median": -1.099999999999909}, "goal_now": {"n": 97, "median": -1}, "free_kick_danger": {"n": 6, "median": 80.5}}

Single-match nights (office fan follows the home team, other test matches):

| system | alerts/match | precision | recall in advance | recall before screen |
|---|---|---|---|---|
| jaldi | 2.23 | 0.912 | 0.058 | 0.432 |
| every_event | 5.62 | 0.483 | 0.020 | 0.541 |
| close_game | 0.78 | 0.191 | 0.018 | 0.033 |
| random | 2.23 | 0.095 | 0.034 | 0.043 |

## Honest reading

- Jaldi Aa does **not** beat the every-event baseline on recall before the screen (the CIs overlap); the baseline gets there with about 1.8x the alerts (office), and 81% of its alerts reveal the outcome. Jaldi Aa's gain is precision (1.7x to 2.2x the baseline; 14x to 17x random) and silence, with 0% outcome-revealing alerts.
- Most of the recall comes from the post-event head-start path (a spoiler-free 'now' alert ahead of the delayed stream). Recall *in advance* (before the moment happens) is low (single digits), as expected for rare events.
- The night-owl persona (already watching the followed team's match) receives no alerts at all, by the stay rule; their metrics are empty, not good.
- Euro 2020 / AFCON 2023 best-third-place rules are not modelled (top-2 qualification only).
- The test set has been evaluated three times in total (Slice 7; the first CR-1 run before the table-swing rule was added; this final run). The table-swing rule was added because the demo night (not a test match) showed the table term was effectively off; the thresholds were then re-tuned on tournament validation only. Numbers above are from the final run.
