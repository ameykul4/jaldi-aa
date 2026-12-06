# 04b — M-Danger re-calibration on tournament validation

Tournament validation: 199 matches (WC 2018, Euro 2020, AFCON 2023, Copa America 2024), 242,402 rows. Not train, not test.

## 60 s horizon

- base rate in tournaments 0.0123; mean prediction club-calibrated 0.0155 → re-calibrated 0.0123
- 5-fold CV by match, log-loss: {"club": 0.06209, "sigmoid": 0.0616, "isotonic": 0.06131}; Brier: {"club": 0.01223, "sigmoid": 0.012014, "isotonic": 0.011922}
- chosen: **isotonic**
- held-out test (WC22 + Euro24), evaluated once:

| model | Brier | log-loss | ROC-AUC | PR-AUC | base rate |
|---|---|---|---|---|---|
| club_calibrated | 0.011944 | 0.06175 | 0.7082 | 0.0603 | 0.0120 |
| tour_recalibrated | 0.011613 | 0.06082 | 0.7073 | 0.0534 | 0.0120 |

## 120 s horizon

- base rate in tournaments 0.0245; mean prediction club-calibrated 0.0295 → re-calibrated 0.0245
- 5-fold CV by match, log-loss: {"club": 0.10831, "sigmoid": 0.10786, "isotonic": 0.10788}; Brier: {"club": 0.023118, "sigmoid": 0.023089, "isotonic": 0.023068}
- chosen: **sigmoid**
- held-out test (WC22 + Euro24), evaluated once:

| model | Brier | log-loss | ROC-AUC | PR-AUC | base rate |
|---|---|---|---|---|---|
| club_calibrated | 0.022700 | 0.10741 | 0.6621 | 0.0841 | 0.0237 |
| tour_recalibrated | 0.022620 | 0.10673 | 0.6621 | 0.0841 | 0.0237 |
