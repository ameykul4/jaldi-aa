# Model card — M-Danger

**Task.** P(team scores in the next 60 s) from live-available match state (a 120 s variant is also trained).
**Intended use.** Ranking and sizing "imminence" inside the Jaldi Aa decision engine for a demo replay. Not for betting or fantasy scoring.
**Data.** StatsBomb Open Data, men's club seasons (2,294 matches, 2,618,632 rows, 10 s grid, both team perspectives). Held-out test: FIFA World Cup 2022 + UEFA Euro 2024 (115 matches). The 9 sandbox PL matches are excluded from training.
**Features.** 61 live-available features from the feature registry (windows, possession/transition state, pending set pieces, score, reds, minute). `is_home` is excluded (neutral venues). Training refuses any feature with `live_available=false`.
**Splits.** GroupKFold-style match folds (5), seed 42: fit 3 folds, early-stop 1, validate 1. No row-level splits.
**Model.** LightGBM binary ({'num_leaves': 15, 'min_data_in_leaf': 500}, 165 trees) + sigmoid calibration chosen on held-out validation matches.
**Test metrics.** Brier 0.01212 (base rate 0.01207), log-loss 0.06254 (base 0.06620), ROC-AUC 0.706, PR-AUC 0.0594 (base 0.0122).
**Limitations.** **Known limitation (reported, not tuned away):** on the held-out tournaments the model over-predicts on average (mean predicted 1.55% vs observed 1.22% for the 60 s horizon; 2.97% vs 2.41% for 120 s; measured by `python -m jaldi.models` + the check in STATE.md). Club-season goal rates are higher than World Cup/Euro rates. Ranking skill (AUC/PR-AUC) is unaffected; absolute probabilities are about 20-30% high on tournaments. No recalibration was done on the test set. Open data has no "corner awarded" event. Provider xG differs from StatsBomb xG in production. Signal is modest (AUC ~0.7): goals are rare and noisy.
