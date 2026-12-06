# 08 — Set-piece audit

How the three set-piece triggers are derived, and their real lead time (award → kick) in the open data. Medians and quartiles in seconds.

- **penalty_awarded**: the `Foul Won` event with outcome Penalty. Award time is exact in the open data.
- **free_kick_danger**: a `Foul Won` event at x ≥ 70 (attacking 40% of the pitch). Award time is exact.
- **corner_awarded**: open data has NO award event. The award time is **approximated** as the time of the event just before the kick (the ball going out), if within 90 s. A live feed provides 'corner awarded' explicitly; this approximation exists only to simulate that feed in replay and is never a model feature.

| split | kind | n | taken (kick found) | lead median | lead p25 | lead p75 | P(goal ≤15 s after kick) |
|---|---|---|---|---|---|---|---|
| train | corner | 23032 | 23032 | 25.6 | 20.6 | 31.3 | 0.029 |
| train | free_kick | 22389 | 20559 | 41.1 | 25.3 | 58.4 | 0.027 |
| train | penalty | 519 | 518 | 69.2 | 57.5 | 85.1 | 0.782 |
| test | corner | 1027 | 1027 | 31.6 | 24.4 | 38.0 | 0.025 |
| test | free_kick | 824 | 750 | 46.9 | 30.5 | 63.8 | 0.015 |
| test | penalty | 27 | 23 | 126.6 | 97.7 | 187.1 | 0.704 |
| tourval | corner | 1717 | 1717 | 30.9 | 24.1 | 38.6 | 0.034 |
| tourval | free_kick | 1669 | 1509 | 47.9 | 32.4 | 66.1 | 0.028 |
| tourval | penalty | 53 | 42 | 134.8 | 106.4 | 167.2 | 0.604 |

## P(goal | set-piece award) by zone (fit on train only, smoothed)

| kind | zone | P(goal) |
|---|---|---|
| corner | _type | 0.029 |
| corner | corner | 0.029 |
| free_kick | _type | 0.027 |
| free_kick | fk_far_central | 0.014 |
| free_kick | fk_far_wide | 0.009 |
| free_kick | fk_mid_central | 0.026 |
| free_kick | fk_mid_wide | 0.023 |
| free_kick | fk_near_central | 0.094 |
| free_kick | fk_near_wide | 0.038 |
| penalty | _type | 0.782 |
| penalty | penalty | 0.782 |

## High-stakes cutoff

S = P(goal) × |ΔV|; 90th percentile over 5971 train set pieces (sample of 300 train matches, seed 42) = **0.0125**. Fixed before tuning; used as the definition of a high-stakes set piece.
