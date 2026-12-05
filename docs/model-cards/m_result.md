# Model card — M-Result

**Task.** In-play P(win / draw / loss) for a team from live-available state.
**Intended use.** Win-probability and "leverage" (expected |ΔWP| from a goal) inside the decision engine. Not for betting.
**Data / splits.** Same as M-Danger (club train, WC 2022 + Euro 2024 test, match-level folds, seed 42).
**Model.** Chosen on validation log-loss between multinomial logistic regression and LightGBM: **lgbm**; calibration: isotonic. Baselines: class prior; logistic on minute + score + reds only.
**Test metrics.** log-loss 0.8096 (minute+score baseline 0.8167, prior 1.0982); Brier 0.4662 (0.4738); accuracy 0.630 (0.619).
**Limitations.** No team-strength prior (pre-match ratings are not in the data), so early-match probabilities are close to the base rates. Tournament log-loss is higher than club validation (draw share and variance differ). The gain over the minute-and-score baseline is real but small on the test set.
