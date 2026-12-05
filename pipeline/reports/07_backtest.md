# 07 — Backtest & evaluation

Definitions: a *big moment* is a goal or red card involving a team the fan follows. An alert is **precise** if a big moment follows within 120 s; a big moment is **caught in time** if an alert arrived ≥10 s before it. Stream delay is applied per persona (see `PARAMS` in `packages/engine/scripts/backtest-lib.ts`).

## Calibration (validation matches only, 150 club matches)

Grid: busy price × t1 margin × matchLevRef = 54 configs. Objective: best F1 of precision and recall subject to ≤ 3 alerts/match. Winner: busy=0.05, t1=0.1, matchLevRef=0.04 (matchLevRef is at the **upper edge** of the grid, so a larger value may do slightly better; not explored). `tableLevRef` is NOT calibrated (club validation has no table stakes) and stays provisional.

| system (validation) | alerts/match | precision | recall | F1 |
|---|---|---|---|---|
| Jaldi (calibrated) | 2.62 | 0.130 | 0.081 | 0.100 |
| Every-event app | 6.20 | 0.024 | 0.044 | 0.031 |
| Close-game rule | 0.70 | 0.038 | 0.008 | 0.014 |

## Held-out test (WC 2022 + Euro 2024; evaluated once, config frozen)

14 simultaneous group-final nights × 4 followed teams × 3 personas; 95% bootstrap CIs resample nights (1000 draws, seed 42).

| persona | system | alerts/match | precision (95% CI) | recall in time (95% CI) | silent share | outcome-revealing |
|---|---|---|---|---|---|---|
| night_owl | jaldi | 0.09 | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.999 | 0.000 |
| night_owl | every_event | 2.61 | 0.021 [0.000, 0.042] | 0.000 [0.000, 0.000] | 0.985 | 0.808 |
| night_owl | close_game | 0.82 | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.995 | 0.000 |
| office | jaldi | 2.51 | 0.039 [0.017, 0.065] | 0.065 [0.028, 0.114] | 0.986 | 0.000 |
| office | every_event | 2.61 | 0.021 [0.000, 0.042] | 0.043 [0.000, 0.090] | 0.985 | 0.808 |
| office | close_game | 0.82 | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.995 | 0.000 |
| multi_game | jaldi | 1.21 | 0.059 [0.008, 0.125] | 0.040 [0.000, 0.078] | 0.993 | 0.000 |
| multi_game | every_event | 2.61 | 0.021 [0.000, 0.042] | 0.048 [0.000, 0.098] | 0.985 | 0.808 |
| multi_game | close_game | 0.82 | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.995 | 0.000 |

Single-match nights (office fan follows the home team, other test matches):

| system | alerts/match | precision | recall |
|---|---|---|---|
| jaldi | 2.69 | 0.077 | 0.053 |
| every_event | 5.62 | 0.012 | 0.026 |
| close_game | 0.78 | 0.059 | 0.018 |

## Honest reading

- Precision and recall are low in absolute terms: big moments are rare and hard to anticipate from open-data features. Jaldi's edge is **relative**: higher precision than the every-event app with a similar alert count, and zero outcome-revealing alerts (every-event baseline: ~81–84%).
- Night-owl persona (already watching their team's game): Jaldi is nearly silent by design (stay rule), so precision/recall there are ~0 and not a meaningful comparison.
- Several CIs include or touch zero; with 14 nights the test set is small. Do not over-claim.
- Thresholds were tuned on club matches and applied to tournament matches (distribution shift).

Reproduce: `python -m jaldi.backtest && cd packages/engine && npx tsx scripts/backtest.ts calibrate && npx tsx scripts/backtest.ts test '<chosen json>'`.
