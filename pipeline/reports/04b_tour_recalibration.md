# 04b — M-Danger re-calibration on tournament validation

Tournament validation: 199 matches (WC 2018, Euro 2020, AFCON 2023, Copa America 2024), 242,402 rows. Not train, not test.

## 60 s horizon

- base rate in tournaments 0.0123; mean prediction club-calibrated 0.0155 → re-calibrated 0.0123
- 5-fold CV by match, log-loss: {"club": 0.06209, "sigmoid": 0.0616, "isotonic": 0.06131}; Brier: {"club": 0.01223, "sigmoid": 0.012014, "isotonic": 0.011922}
- chosen: **isotonic**

## 120 s horizon

- base rate in tournaments 0.0245; mean prediction club-calibrated 0.0295 → re-calibrated 0.0245
- 5-fold CV by match, log-loss: {"club": 0.10831, "sigmoid": 0.10786, "isotonic": 0.10788}; Brier: {"club": 0.023118, "sigmoid": 0.023089, "isotonic": 0.023068}
- chosen: **sigmoid**
