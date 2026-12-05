# 04 — Models

Run: `python -m jaldi.models final` (seed 42). Test set evaluated exactly once.

## Selection log (validation only)

mode: FINAL (test evaluated); features: 61; train rows 2,618,632; seed 42
- danger_60s candidate {'num_leaves': 15, 'min_data_in_leaf': 500}: best_iter=165, val logloss=0.07329
- danger_60s candidate {'num_leaves': 31, 'min_data_in_leaf': 200}: best_iter=119, val logloss=0.07332
- danger_60s candidate {'num_leaves': 63, 'min_data_in_leaf': 100}: best_iter=81, val logloss=0.07330
- danger_60s calibration held-out logloss: {"none": 0.07372, "isotonic": 0.074, "sigmoid": 0.0737} -> **sigmoid**
- danger_120s candidate {'num_leaves': 15, 'min_data_in_leaf': 500}: best_iter=150, val logloss=0.12970
- danger_120s calibration held-out logloss: {"none": 0.13048, "isotonic": 0.13084, "sigmoid": 0.13047} -> **sigmoid**
- result logreg_full: val logloss=0.7382 brier=0.4307 acc=0.677
- result lgbm: val logloss=0.7019 brier=0.4110 acc=0.678
- result minute_score_only: val logloss=0.7391 brier=0.4333 acc=0.644
- result class_prior: val logloss=1.0702 brier=0.6489 acc=0.390
- result calibration held-out logloss none=0.6711 isotonic=0.6673 -> **isotonic**

## M-Danger, goal for team in next 60 s

Config {'num_leaves': 15, 'min_data_in_leaf': 500}, trees 165, calibration **sigmoid**.

### Validation (calibrator fit on half the validation matches, scored on the other half)

|           |   Brier |   log-loss |   ROC-AUC |   PR-AUC |
|:----------|--------:|-----------:|----------:|---------:|
| model     |  0.0146 |     0.0737 |    0.7038 |   0.083  |
| base_rate |  0.0152 |     0.0797 |    0.5    |   0.0154 |
| heuristic |  0.0152 |     0.0785 |    0.5848 |   0.0203 |

### Test (WC 2022 + Euro 2024, 115 matches)

|           |   Brier |   log-loss |   ROC-AUC |   PR-AUC |
|:----------|--------:|-----------:|----------:|---------:|
| model     |  0.0121 |     0.0625 |    0.7059 |   0.0594 |
| base_rate |  0.0121 |     0.0662 |    0.5    |   0.0122 |
| heuristic |  0.0121 |     0.066  |    0.5388 |   0.0136 |

By match-minute bucket (test):

| bucket   |   base_rate |   brier |   logloss |   roc_auc |   pr_auc |
|:---------|------------:|--------:|----------:|----------:|---------:|
| 0-15     |      0.0089 |  0.009  |    0.0486 |    0.7361 |   0.0427 |
| 15-30    |      0.0115 |  0.0111 |    0.0582 |    0.7194 |   0.1005 |
| 30-45    |      0.0118 |  0.0124 |    0.0615 |    0.7411 |   0.057  |
| 45-60    |      0.0127 |  0.0123 |    0.0638 |    0.7026 |   0.0818 |
| 60-75    |      0.0139 |  0.0136 |    0.0697 |    0.7031 |   0.0524 |
| 75-90    |      0.0127 |  0.0124 |    0.065  |    0.6681 |   0.0804 |
| 90-120   |      0.0146 |  0.0151 |    0.0753 |    0.6545 |   0.0446 |

Validation by competition:

|                |   base_rate |   logloss |   roc_auc |   pr_auc |      n |
|:---------------|------------:|----------:|----------:|---------:|-------:|
| La Liga        |      0.0173 |    0.0801 |    0.7162 |   0.0897 | 109178 |
| Ligue 1        |      0.0124 |    0.0628 |    0.6928 |   0.0603 |  46618 |
| Premier League |      0.0149 |    0.0729 |    0.6798 |   0.0754 |  46088 |
| Serie A        |      0.0131 |    0.0644 |    0.6994 |   0.0953 |  40256 |

Top features by gain share: {"pend_pen_for": 0.2722, "poss_owner_is_team": 0.1878, "poss_max_x": 0.0802, "pend_fk_for": 0.0471, "score_diff": 0.0399, "secs_since_event": 0.0394, "passes_for_300": 0.03, "minute": 0.0286, "poss_speed": 0.0194, "f3_entries_for_300": 0.0179, "poss_start_x": 0.0173, "passes_against_300": 0.0171}

Top features by mean |SHAP|: {"poss_owner_is_team": 0.3558, "score_diff": 0.1228, "poss_max_x": 0.1082, "passes_for_300": 0.0778, "secs_since_event": 0.0639, "passes_against_300": 0.0526, "f3_entries_for_300": 0.0476, "pend_fk_against": 0.0463, "f3_entries_for_60": 0.0371, "minute": 0.033, "pend_fk_for": 0.0312, "box_entries_for_300": 0.0269}

![reliability test](04_danger60_reliability_test.png)

**Known limitation (reported, not tuned away):** on the held-out tournaments the model over-predicts on average (mean predicted 1.55% vs observed 1.22% for the 60 s horizon; 2.97% vs 2.41% for 120 s; measured by `python -m jaldi.models` + the check in STATE.md). Club-season goal rates are higher than World Cup/Euro rates. Ranking skill (AUC/PR-AUC) is unaffected; absolute probabilities are about 20-30% high on tournaments. No recalibration was done on the test set.

## M-Danger, goal for team in next 120 s

Config {'num_leaves': 15, 'min_data_in_leaf': 500}, trees 150, calibration **sigmoid**.

### Validation (calibrator fit on half the validation matches, scored on the other half)

|           |   Brier |   log-loss |   ROC-AUC |   PR-AUC |
|:----------|--------:|-----------:|----------:|---------:|
| model     |  0.0287 |     0.1305 |    0.6495 |   0.0866 |
| base_rate |  0.0296 |     0.1368 |    0.5    |   0.0306 |
| heuristic |  0.0296 |     0.1358 |    0.5536 |   0.0355 |

### Test (WC 2022 + Euro 2024, 115 matches)

|           |   Brier |   log-loss |   ROC-AUC |   PR-AUC |
|:----------|--------:|-----------:|----------:|---------:|
| model     |  0.0231 |     0.1088 |    0.6596 |   0.0828 |
| base_rate |  0.0235 |     0.114  |    0.5    |   0.0241 |
| heuristic |  0.0235 |     0.1135 |    0.5402 |   0.0268 |

By match-minute bucket (test):

| bucket   |   base_rate |   brier |   logloss |   roc_auc |   pr_auc |
|:---------|------------:|--------:|----------:|----------:|---------:|
| 0-15     |      0.0179 |  0.017  |    0.0856 |    0.6747 |   0.0981 |
| 15-30    |      0.0229 |  0.0217 |    0.1031 |    0.6915 |   0.1078 |
| 30-45    |      0.0234 |  0.0226 |    0.1048 |    0.7224 |   0.0886 |
| 45-60    |      0.0245 |  0.0233 |    0.1102 |    0.6577 |   0.0878 |
| 60-75    |      0.0284 |  0.027  |    0.1252 |    0.6172 |   0.0757 |
| 75-90    |      0.0251 |  0.024  |    0.1135 |    0.6252 |   0.0972 |
| 90-120   |      0.0274 |  0.0271 |    0.1245 |    0.6237 |   0.0537 |

**Known limitation (reported, not tuned away):** on the held-out tournaments the model over-predicts on average (mean predicted 1.55% vs observed 1.22% for the 60 s horizon; 2.97% vs 2.41% for 120 s; measured by `python -m jaldi.models` + the check in STATE.md). Club-season goal rates are higher than World Cup/Euro rates. Ranking skill (AUC/PR-AUC) is unaffected; absolute probabilities are about 20-30% high on tournaments. No recalibration was done on the test set.

## M-Result, in-play win/draw/loss

Chosen: **lgbm**, calibration **isotonic**.

### Validation

|                   |   brier |   logloss |   accuracy |
|:------------------|--------:|----------:|-----------:|
| logreg_full       |  0.4307 |    0.7382 |     0.6771 |
| lgbm              |  0.411  |    0.7019 |     0.6782 |
| minute_score_only |  0.4333 |    0.7391 |     0.6439 |
| class_prior       |  0.6489 |    1.0702 |     0.3896 |

### Test

|                   |   brier |   logloss |   accuracy |
|:------------------|--------:|----------:|-----------:|
| model             |  0.4662 |    0.8096 |     0.6301 |
| minute_score_only |  0.4738 |    0.8167 |     0.6191 |
| class_prior       |  0.6661 |    1.0982 |     0.3555 |

By minute (test log-loss):

| bucket   |   model_logloss |   minute_score_logloss |
|:---------|----------------:|-----------------------:|
| 0-15     |          1.0595 |                 1.093  |
| 15-30    |          1.0261 |                 1.0384 |
| 30-45    |          0.9572 |                 0.9709 |
| 45-60    |          0.7954 |                 0.8113 |
| 60-75    |          0.7092 |                 0.715  |
| 75-90    |          0.5121 |                 0.5241 |
| 90-120   |          0.4968 |                 0.4201 |

![result reliability](04_result_reliability_test.png)
