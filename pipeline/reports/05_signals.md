# 05 — Signals, triggers & table simulation

![qualification](05_group_e_qualification.png)

![foresight](05_foresight_before_goal.png)

## Qualification probability at real goals (Group E)

Pre-round results used (from data): ['Germany 1-2 Japan', 'Japan 0-1 Costa Rica', 'Spain 1-1 Germany', 'Spain 7-0 Costa Rica']

| moment | Japan | Spain | Costa Rica | Germany |
|---|---|---|---|---|
| kick-off (w=0) | 0.448 | 0.862 | 0.471 | 0.219 |
| CRC-GER before goal 9' (Serge Gnabry) (w=569) | 0.449 | 0.873 | 0.455 | 0.224 |
| CRC-GER after  goal 9' (w=573) | 0.434 | 0.943 | 0.237 | 0.386 |
| JPN-ESP before goal 11' (Álvaro Borja Morata Martín) (w=658) | 0.415 | 0.948 | 0.230 | 0.407 |
| JPN-ESP after  goal 11' (w=662) | 0.224 | 0.977 | 0.281 | 0.518 |
| JPN-ESP before goal 47' (Ritsu Doan) (w=3841) | 0.185 | 0.994 | 0.229 | 0.591 |
| JPN-ESP after  goal 47' (w=3845) | 0.498 | 0.975 | 0.149 | 0.378 |
| JPN-ESP before goal 50' (Ao Tanaka) (w=3987) | 0.532 | 0.973 | 0.142 | 0.353 |
| JPN-ESP after  goal 50' (w=3991) | 0.830 | 0.942 | 0.099 | 0.130 |
| CRC-GER before goal 57' (Yeltsin Ignacio Tejeda Valverde) (w=4420) | 0.854 | 0.949 | 0.087 | 0.110 |
| CRC-GER after  goal 57' (w=4424) | 0.849 | 0.797 | 0.316 | 0.039 |
| CRC-GER before own_goal 69' (Manuel Neuer) (w=5108) | 0.903 | 0.804 | 0.273 | 0.020 |
| CRC-GER after  own_goal 69' (w=5112) | 0.805 | 0.400 | 0.786 | 0.009 |
| CRC-GER before goal 72' (Kai Havertz) (w=5284) | 0.801 | 0.414 | 0.775 | 0.010 |
| CRC-GER after  goal 72' (w=5288) | 0.880 | 0.843 | 0.226 | 0.051 |
| CRC-GER before goal 84' (Kai Havertz) (w=6003) | 0.957 | 0.904 | 0.119 | 0.020 |
| CRC-GER after  goal 84' (w=6007) | 0.872 | 0.993 | 0.011 | 0.124 |
| CRC-GER before goal 88' (Niclas Füllkrug) (w=6254) | 0.899 | 0.998 | 0.004 | 0.100 |
| CRC-GER after  goal 88' (w=6258) | 0.882 | 1.000 | 0.000 | 0.117 |
| full time (w=6965) | 1.000 | 1.000 | 0.000 | 0.000 |

## Triggers fired

- Japan v Spain: corner_awarded 2, fast_transition 65, free_kick_danger 6, stoppage_close_game 1, sustained_pressure 6
- Costa Rica v Germany: corner_awarded 15, fast_transition 100, free_kick_danger 2, sustained_pressure 18

## Video sync (Japan v Spain) — **human to spot-check at least two links**

| moment | period time | video_t | link (10 s before) |
|---|---|---|---|
| goal 11' Álvaro Borja Morata Martín | P1 660s | 802s | https://www.youtube.com/watch?v=DtzlyXc56f4&t=792s |
| goal 47' Ritsu Doan | P2 168s | 3179s | https://www.youtube.com/watch?v=DtzlyXc56f4&t=3169s |
| goal 50' Ao Tanaka | P2 314s | 3325s | https://www.youtube.com/watch?v=DtzlyXc56f4&t=3315s |

## Export sizes

| file | kB | gzip kB |
|---|---|---|
| cricket/ipl_1359544.json | 22 | 3 |
| demo/ch1_360.json | 1222 | 249 |
| demo/ch1_signals.json | 676 | 78 |
| demo/ch2_360.json | 938 | 198 |
| demo/ch2_signals.json | 690 | 86 |
| demo/group_e_table.json | 607 | 37 |
| demo/video_map.json | 1 | 0 |
| sandbox/index.json | 1 | 0 |
| sandbox/pl_3753994.json | 136 | 25 |
| sandbox/pl_3754041.json | 132 | 23 |
| sandbox/pl_3754042.json | 136 | 26 |
| sandbox/pl_3754123.json | 133 | 23 |
| sandbox/pl_3754149.json | 138 | 27 |
| sandbox/pl_3754199.json | 145 | 27 |
| sandbox/pl_3754229.json | 139 | 27 |
| sandbox/pl_3754308.json | 140 | 26 |
| sandbox/pl_3754333.json | 135 | 24 |
| sandbox/pl_table.json | 859 | 17 |
