# Model card — M-Danger

**Task.** P(team scores in the next 60 s) from live-available match state (a 120 s variant is also trained).
**Intended use.** Ranking and sizing "imminence" inside the Jaldi Aa decision engine for a demo replay. Not for betting or fantasy scoring.
**Data.** StatsBomb Open Data, men's club seasons (2,294 matches, 2,618,632 rows, 10 s grid, both team perspectives). Held-out test: FIFA World Cup 2022 + UEFA Euro 2024 (115 matches). The 9 sandbox PL matches are excluded from training.
**Features.** 61 live-available features from the feature registry (windows, possession/transition state, pending set pieces, score, reds, minute). `is_home` is excluded (neutral venues). Training refuses any feature with `live_available=false`.
**Splits.** GroupKFold-style match folds (5), seed 42: fit 3 folds, early-stop 1, validate 1. No row-level splits.
**Model.** LightGBM binary ({'num_leaves': 15, 'min_data_in_leaf': 500}, 165 trees) + sigmoid calibration chosen on held-out validation matches.
**Test metrics.** Brier 0.01212 (base rate 0.01207), log-loss 0.06254 (base 0.06620), ROC-AUC 0.706, PR-AUC 0.0594 (base 0.0122).
**Limitations.** **Known limitation (reported, not tuned away):** on the held-out tournaments the model over-predicts on average (mean predicted 1.55% vs observed 1.22% for the 60 s horizon; 2.97% vs 2.41% for 120 s; measured by `python -m jaldi.models` + the check in STATE.md). Club-season goal rates are higher than World Cup/Euro rates. Ranking skill (AUC/PR-AUC) is unaffected; absolute probabilities are about 20-30% high on tournaments. No recalibration was done on the test set. Open data has no "corner awarded" event. Provider xG differs from StatsBomb xG in production. Signal is modest (AUC ~0.7): goals are rare and noisy.


## Addendum (CR-1 A5): re-calibration on tournament validation

**Why.** The club-trained model over-predicted in tournaments (mean prediction 0.0155 vs tournament base rate 0.0123 at 60 s).
**What.** Only the calibrator on the booster's raw output was refit, on a *tournament validation* set: WC 2018, Euro 2020, AFCON 2023, Copa América 2024 (199 matches, 242,402 rows; in neither train nor test). The booster is unchanged. The choice between club calibrator, Platt and isotonic was made by 5-fold CV by match inside that set: 60 s → **isotonic**, 120 s → **sigmoid**.
**Held-out test (WC22 + Euro24), evaluated once after tuning:**

| horizon | model | Brier | log-loss | ROC-AUC | PR-AUC |
|---|---|---|---|---|---|
| 60 s | club-calibrated | 0.011944 | 0.06175 | 0.7082 | 0.0603 |
| 60 s | tournament re-calibrated | 0.011613 | 0.06082 | 0.7073 | 0.0534 |
| 120 s | club-calibrated | 0.022700 | 0.10741 | 0.6621 | 0.0841 |
| 120 s | tournament re-calibrated | 0.022620 | 0.10673 | 0.6621 | 0.0841 |

Test base rates: 0.0120 (60 s), 0.0237 (120 s). **Honest reading:** calibration (Brier, log-loss) improves slightly; at 60 s isotonic lowers PR-AUC (ties flatten the ranking), so the ranking signal is not better. Imminence is now the percentile of the re-calibrated prediction on tournament validation. Plots: `pipeline/reports/04b_*`. Test data was also evaluated once before this change (Slice 4 and Slice 7); nothing was tuned from those results, and all tuning in CR-1 used tournament validation only.
