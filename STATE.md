# STATE.md — Source of Truth

> This file is the human's proof of truth. It records every locked decision, every on-the-spot change, current status, computed numbers and sources.
> **Rule:** if this file and any other doc disagree, this file wins. Never delete history — supersede it in the change log.
> Last updated: 2026-12-06 (Slice 11 complete)

---

## 1. Status board

| Slice | Name | Status | Date done | Tag |
|---|---|---|---|---|
| 0 | Repo bootstrap & guardrails | ✅ done (local green; CI pending first push) | 2026-12-05 | slice-0 |
| 1 | Data acquisition & audit | ✅ done (open: FIFA+ URL) | 2026-12-06 | slice-1 |
| 2 | Canonical schema, normalisation & adapters | ✅ done | 2026-12-06 | slice-2 |
| 3 | Features & labels | ✅ done | 2026-12-06 | slice-3 |
| 4 | Models | ✅ done (with honest caveats) | 2026-12-06 | slice-4 |
| 5 | Signals, triggers & table simulation | ✅ done (human to spot-check 2 video links) | 2026-12-06 | slice-5 |
| 6 | Decision engine | ✅ done (thresholds provisional until Slice 7) | 2026-12-06 | slice-6 |
| 7 | Backtest & evaluation | ✅ done (modest absolute numbers, reported honestly) | 2026-12-06 | slice-7 |
| 8 | Design system & visual direction | ✅ done (voice line TBD; no visual screenshot review yet) | 2026-12-06 | slice-8 |
| 9 | App shell & scene | ✅ done (TV and phone are placeholders until Slices 10–11) | 2026-12-06 | slice-9 |
| 10 | 3D data-broadcast TV | ✅ done (fps measured on a laptop only) | 2026-12-06 | slice-10 |
| 11 | Phone & alerts | ✅ done (CH2 real-moment link disabled until human verifies FIFA+ URL) | 2026-12-06 | slice-11 |
| 12 | LLM services | ✅ done; LLM path now run with a valid key (model openai/gpt-oss-120b), fallbacks tested with LLM_DISABLED=1 | 2026-12-06 | slice-12 |
| 13 | Story mode (Acts 0–3) | ✅ done (checked in a real browser) | 2026-12-06 | slice-13 |
| 14 | Sandbox & secondary features | ✅ done (voice input untested in a real browser: headless has no mic) | 2026-12-06 | slice-14 |
| 15 | Quality: tests, perf, a11y | ✅ done (real-device fps still to be measured by the human; LCP 2.8 s on simulated slow mobile) | 2026-12-06 | slice-15 |
| 16 | Deploy | ✅ live at https://jaldi-aa.vercel.app (Vercel, root dir `app`, `.vercelignore` trims the upload) | 2026-12-06 | |
| CR-2 | Engine pre-moment alerts + UX/UI rebuild (light theme, landing, stage, story, tour) | ✅ done and deployed (live Lighthouse mobile 0.99–1.00 / a11y 1.00) | 2026-12-06 | |
| CR-3 | Attention-span story, alert appetite (Big / Balanced / Keep me hooked), brief panel, auto-tour, live story narration, agentic README | ✅ done (see change log and numbers) | 2026-12-06 | |
| CR-4 | Brief panel below the timeline, guide once per session, problem copy (reels/chats/watch-alongs, two sports one night, 'Jaldi aa!' line), results as one closing line | ✅ done | 2026-12-06 | |
| 17 | README, diagrams, video, note, submission | 🟨 drafted (waits on live URL, video recording, interviews) | 2026-12-06 | |

Legend: ⬜ not started · 🟨 in progress · ✅ done · ⛔ blocked

---

## 2. Locked decisions

### Product
- **Name:** Jaldi Aa (feature inside Dream11; "Match-day attention companion").
- **One-liner:** Watches every game you care about, knows what you're doing, and gets you to the right screen at the right moment — otherwise stays silent.
- **Core mental model:** "Attention market" — every live game *bids* for your attention; only bids above *your price* get through.
- **Bid formula:** `Bid = PersonalLeverage × Imminence × Catchability`; interrupt only if `Bid > Price`.
  - PersonalLeverage = Σ over affected entities (team/player/table position) of `stake_weight × leverage` (rivals count, with negative polarity).
  - Price = f(mode, bid of game currently watched, recency of last alert, budget used, learned multiplier).
- **Tiers:** T0 Quiet · T1 "Nazar rakh" (keep an eye) · T2 "Switch kar" (switch) · T3 "JALDI AA" (S-tier: room dims, phone flares, voice).
- **Guardrails:** one alert at a time · per-match & per-hour budget · cool-down · hysteresis · never repeat · collision window · "stay" rule · respect silent/DND · spoiler-safe copy · silence default.
- **Modes:** Watching(match) · Busy · Asleep (wake list only) · Meeting/DND.
- **Scenarios to support (S1–S11):** S1 watching + texting · S2 busy · S3 watching on phone, switched app · S4 multi-game same sport (switch) · S5 cross-sport · S6 other game affects my team (table leverage) · S7 asleep/wake list · S8 meeting/DND · S9 collision · S10 ignored alert → no repeat · S11 nothing happening → silence.

### Data
- **Primary source:** StatsBomb Open Data (GitHub `statsbomb/open-data`). Verified 2026-12-04: 80 competition-seasons, 3,961 matches total, 2,651 men's.
- **Demo night:** FIFA World Cup 2022, Group E final round, simultaneous kick-off (StatsBomb `match_date` 2022-12-01, `kick_off` 19:00:00):
  - CH1: **Japan 2–1 Spain** — StatsBomb `match_id` **3857255**, 360 available, 4,450 events.
  - CH2: **Costa Rica 2–4 Germany** — StatsBomb `match_id` **3857292** (confirmed Slice 1; kick-off 19:00:00, same as CH1; 360 available, 3,869 events).
- **Training:** men's club competitions (incl. full 2015/16 Premier League, La Liga, Serie A, Ligue 1, Bundesliga). **Test hold-out:** FIFA World Cup 2022 + UEFA Euro 2024. Exact IDs recorded in Slice 1.
- **Live-parity rule:** models use only live-available fields; 360 is presentation-only.
- **Secondary (in scope, lite, not featured in the video, no dedicated data pipeline):**
  - **9-game sandbox:** Premier League 2015/16 final day (2016-05-15, 9 simultaneous matches in StatsBomb data) — reuses the main pipeline's export, 2D view only, no 360.
  - **Cricket channel (lite):** one real IPL match from Cricsheet, **rule-based** signals (milestones, last-over equation, hat-trick ball), no trained model. Match to be chosen in Slice 1.
  - **Voice setup:** browser speech-to-text → same LLM profile parser.
  - **Learning loop:** client-side price-multiplier update from "worth it / not worth it / should've called me" feedback in sandbox.

### Footage
- In-app TV = **3D data broadcast reconstructed from real StatsBomb 360 positions** (both channels), 2D fallback.
- **Real footage only via outbound deep links:**
  - Japan v Spain: FIFA official YouTube full match `https://www.youtube.com/watch?v=DtzlyXc56f4` (embedding is **blocked by FIFA** — verified by the human 2026-12-04). Deep link with `&t=<seconds>`.
  - Costa Rica v Germany: **no official full match on YouTube** (verified by the human 2026-12-05). Use FIFA+ official highlights page (URL TBD Slice 1). Unofficial re-uploads are banned.

### Tech stack
- Pipeline: Python 3.11+, uv, pandas/polars, Parquet, scikit-learn, LightGBM, pytest, ruff, mypy.
- Engine: TypeScript package, pure, vitest.
- App: Next.js (App Router) + React + Tailwind + Zustand + React Three Fiber (3D) + GSAP (story timeline) + Motion (UI) + Rive (stickers/phone FX) + Howler (sound) + Web Worker (engine).
- LLM: server-side route handlers, zod-validated JSON, cached fallbacks, rate-limited. Provider: **Groq** (changed 2026-12-05, see change log; was TBD).
- Hosting: Vercel. Repo: GitHub.

### Process
- **Per-slice genuine check (added 2026-12-06):** a slice is not done until a real end-to-end run (actual data / actual app, not mocks) has been executed and its output shown as evidence.

### Deliverables
- Deployed link (no login) · 2-minute video · README · 200-word note · fan interviews (human-run).

---

## 3. Constants

| Constant | Value | Notes |
|---|---|---|
| JPN–ESP YouTube video id | `DtzlyXc56f4` | FIFA official, "FULL MATCH: Japan v Spain \| 2022 FIFA World Cup" |
| JPN–ESP 1st-half kick-off in video | **2:21 → 141 s** | provided by human 2026-12-05 |
| JPN–ESP 2nd-half kick-off in video | **50:11 → 3011 s** | provided by human 2026-12-05 |
| Video time mapping | 1st half: `141 + period_timestamp_s`; 2nd half: `3011 + period_timestamp_s` | StatsBomb `timestamp` resets each period. Verify on goals in Slice 5. |
| Deep-link lead time | 10 s before the moment | `t = max(0, mapped_t − 10)` |
| Random seed | 42 | all training/MC unless overridden |
| Table MC | 10,000 sims (Group E), 2,000 (PL sandbox); seed 42; τ=120 s; eval every 5 s (Group E) / 30 s (PL) + at each goal | `jaldi/table/timeline.py` |
| Expected total play time | 5,733 s | config/stoppage_reference.json (600 training matches) |
| Trigger cooldown (same type/team) | 30 s | `jaldi/signals/timeline.py` |
| Feature grid step | 10 s (period time) | `jaldi/features/registry.py` GRID_STEP_S |
| Fast-transition speed threshold | 3.5 pitch units/s, start_x<60, ≥20 units gained | `FAST_SPEED_THRESH`; fixed a priori, not tuned |
| Collision window | 1.5 s | `packages/engine/src/config.ts` collisionWindowS |
| Engine cooldown / hysteresis / moment window | 90 s / 180 s / 120 s | config.ts (provisional) |
| Engine tier margins (bid−price) T1/T2/T3 | 0 / 0.15 / 0.45 | config.ts (provisional, Slice 7) |
| Budget | TBD (Slice 6) | per match / per hour |
| Tier thresholds | busy 0.3 (watching 0.53, meeting 0.68, asleep 0.9 uncalibrated), t1 0.3 (t2 0.45, t3 0.75), matchLevRef 0.04, tableLevRef 1, tableSwingRef 0.1, spRefP 0.1, T3 max 1 per night | tournament validation (CR-1 A5); replaces the Slice 7 club-validation values |
| Set-piece opt-in cutoff (CR-2) | S ≥ 0.008784 (train p75 of S; p50 0.005939, p90 0.012471 = high-stakes cutoff, reproduced exactly) | `python -m jaldi.setpiece optin` → config/setpiece_stakes.json `opt_in_S`; mirrored in config.ts `optInS` |
| Look-up nudge types (CR-2) | penalty_awarded, free_kick_danger, corner_awarded, sustained_pressure, stoppage_close_game; T1 cap | config.ts `lookUpTypes` |
| Demo persona (CR-2) | Japan (weight 1) + Japan table stake; `callFor.setPieces`; price multiplier 0.85 (one 'Call me more' tap via `updateMultiplier`) | app/lib/profile.ts `DEMO_PERSONA` |
| Phone clock in the demo (CR-2) | 20:30 + night seconds (illustrative, not the real kick-off time in local time) | app/lib/store.ts `phoneClock` |
| Alert display time on the phone (CR-2) | T1 40 s, T2 70 s, T3 60 s of night time | app/lib/alerts.ts `DISPLAY_S` (design choice) |
| Why prompt | why.v3: adds `declared` (set-piece opt-in) and `lookUp` (own-game nudge); the route prepends the reason if the model omits it | app/lib/prompts/why.v1.ts, app/app/api/why/route.ts |
| Alert appetite presets (CR-3) | big: scale 1, reserve 0, no escalation, budget 3/match 6/hour (= CR-1 behaviour); balanced: scale 0.25, reserve 2, escalation, budget 10/16; hooked: scale 0.07, reserve 2, escalation, budget 10/16. Scale multiplies the price and the T1/T2 margins; the T3 bar and trigger-less 'peak' keep scale 1; a declared set piece keeps its unscaled value | config.ts `appetite`; scales chosen on tournament validation (`npx tsx scripts/backtest.ts appetite`) |
| Demo persona appetite (CR-3) | hooked (the human asked for 6–7 calls per match) | app/lib/profile.ts `DEMO_PERSONA` |
| Stream-delay defaults | TBD (Slice 6) | by source: OTT / cable / stadium; sourced values only |

---

## 4. Change log

| Date | Change | Why | Requested by | Files |
|---|---|---|---|---|
| 2026-12-05 | Initial STATE created from planning conversation | Baseline | Human | all docs |
| 2026-12-05 | Cricket, voice setup, learning loop, 9-game sandbox moved from "out of scope" to **in scope (lite, not in video, no dedicated pipeline)** | Human: "this is in scope but not shown in video, no data pipeline on it" | Human | STATE, PLAN |

| 2026-12-05 | Deadline set to **tomorrow EOD (2026-12-06, exact time unknown)** — quoted: "idk tmrw eod". Closes Open Q1 (provisionally). | Human | Human | STATE |
| 2026-12-05 | LLM provider = **Groq** (was TBD Anthropic/OpenAI) — quoted: "groq". Key supplied in chat; stored only in git-ignored `app/.env.local`, never committed. Recommend rotating it after submission since it was pasted in chat. | Human | Human | STATE, app/.env.local |
| 2026-12-05 | GitHub: create repo under account **ameykul4** — quoted: "u create in my name my acnt - ameykul4". Vercel deferred — quoted: "later we will se". Local `git init` — quoted: "ok u decide" (done). | Human | Human | STATE |
| 2026-12-05 | Slice 0 built: monorepo layout, pipeline (uv, py3.13 locally), engine (vitest 5), app (Next 16 + Tailwind 4), Makefile, CI, ATTRIBUTION, research docs. Upgraded vitest to clear critical tinypool audit finding. | Slice 0 | Claude | all |
| 2026-12-06 | Slice 1 built: StatsBomb downloader+cache, competition/match registries, 2,418 event files, 360+lineups for demo, Cricsheet IPL, audit report. Decisions: train = men's club (comp ids 2,7,9,11,12,16,44,87,1238) seasons from 1999 on; test = WC2022 + Euro2024; the 2 Group E matches are tagged `demo` (still counted in `in_test`); the 9 PL 2016-05-15 matches are tagged `sandbox` and **excluded from training**; women's, national-team (other than test) and pre-1999 seasons excluded. No VAR/review events exist, so the VAR trigger is dropped. Cricket match = 1359544. | Slice 1 | Assistant | pipeline/jaldi/ingest/*, pipeline/data/*.csv, pipeline/reports/01_data_audit.md |
| 2026-12-06 | **No scope cuts.** Quoted: "then dont cut any scope bro" and "dont cancel things bro execute evrythng". The cut order in PLAN.md is a fallback only; all slices 0–17 incl. 3D TV, cricket lite, 9-game sandbox, voice, learning loop are to be built. | Human | Human | STATE |
| 2026-12-06 | Costa Rica v Germany YouTube link `mpVGFAbE7dE` proposed by human was checked via oEmbed: channel "Cuồng Thể Thao" (unofficial re-upload) → **rejected under CLAUDE.md rule 6**. FIFA+ URL still pending human verification. | Rights rule | Assistant | STATE |
| 2026-12-06 | Slice 2 built: canonical schema (pydantic+pandera), StatsBomb→canonical normaliser, state reducer + versioned EventLedger (amend/delete roll back), ReplayAdapter (multi-match wall clock, injectable corrections), LiveFeedAdapter documented stub. Decisions: `t_match_s` = continuous playing time (P2 starts when P1 actually ended, stoppage included, half-time excluded); wall clock adds 900 s break before P2, 300 s before ET periods; shootout (period 5) goals never count toward score; coordinate validation tolerance ±1 (real overshoot max 120.9/80.9, values kept unclipped); events whose period goes backwards are dropped and counted (source defect in match 3825848, 2 events). Registry now carries home/away team ids. | Slice 2 | Assistant | pipeline/jaldi/normalize/*, adapters/*, tests, reports/02_normalisation.md |
| 2026-12-06 | Slice 3 built: feature registry (62 live features, 5 registered non-live candidates that training refuses), vectorised per-match feature+label computation, grid step 10 s per period, both team perspectives. Windows clip at period start; label windows clip at period end. A leakage test caught a real bug (possession owner chosen using future events); fixed to a causal owner. Deviations: win-probability-trend feature deferred to Slice 5 (needs M-Result, as PLAN says); `under_pressure` excluded; corner awarded is not observable in open data (only the kick). Constants: grid 10 s, fast-transition speed 3.5 units/s (fixed a priori). | Slice 3 | Assistant | pipeline/jaldi/features/*, labels in compute.py, reports/03_features.md |
| 2026-12-06 | Slice 4 built: M-Danger (60 s + 120 s, LightGBM, sigmoid calibration chosen on held-out validation matches), M-Result (LightGBM multiclass chosen over logistic on validation; isotonic OvR calibration), baselines (base rate, 2-bin set-piece/box-entry heuristic, minute+score logistic, class prior). `is_home` excluded from models (neutral-venue tournaments) — decided from validation SHAP + reasoning before touching test. Match-level 5-fold assignment (seed 42): fit 3 / early-stop 1 / validate 1. Test set (WC22+Euro24, 115 matches) evaluated once via `python -m jaldi.models final`. **Honest findings:** danger model beats baselines on log-loss/ROC-AUC/PR-AUC but NOT on Brier at 60 s (0.01212 vs 0.01207) because it over-predicts on tournaments (mean predicted 1.55% vs observed 1.22%): base-rate shift club→tournament; not recalibrated on test. Result model beats minute+score baseline only modestly on test. | Slice 4 | Assistant | pipeline/jaldi/models/*, docs/model-cards/*, reports/04_* |
| 2026-12-06 | Slice 5 built: per-second signal timelines (wp, danger 60/120 s, imminence, leverage, confidence, triggers) for both demo matches (1 s) and the 9 PL sandbox matches (5 s); seeded Monte Carlo table simulator (Group E: top-2 qualification; PL: stake bands) with table leverage; video sync map; 360 export (home always attacks +x); cricket-lite signals (rule-based, synthetic ball times); app JSON + manifest in `app/public/data` (0.9 MB gz total). Decisions: imminence = percentile of M-Danger(60 s) on the VALIDATION fold (config/imminence_reference.json); match leverage per team = P(goal in 60 s) × |ΔV| with V = P(win)+0.5·P(draw) from M-Result with score_diff±1; MC goal rates decay from current danger to the training base rate with τ=120 s; expected total play time 5,733 s (mean of 600 training matches); 'corner awarded' is RECONSTRUCTED as the time of the event before the kick (replay simulation of a live feed's award event, never a model feature); tie-breaks = points, GD, GF, head-to-head winner bonus (pairwise only), then seeded lot (fair play cannot be simulated; 3-way h2h mini-tables approximated). Triggers fired are signals, not alerts: the engine (Slice 6) decides. Win-probability-trend feature NOT used (deferred; leverage uses M-Result counterfactuals instead). | Slice 5 | Assistant | pipeline/jaldi/signals, table, export, cricket_lite; docs/schema; app/public/data |
| 2026-12-06 | Slice 6 built: pure TS engine (`packages/engine`): PersonalLeverage × Imminence × Catchability bid; price = (mode base + stay term + recency + budget pressure) × learned multiplier; tiers by margin; guardrails in fixed order (dnd, stay, threshold, asleep/meeting rules, repeat, hysteresis, cooldown, budget); 1.5 s collision window held in state; learning update. Two design bugs found by scenario tests and fixed in the engine: (1) 'stay' is checked before 'threshold' so the watched game is always labelled stay; (2) a 'peak' candidate is not generated when the frame already carries a trigger, and any alert in the same match within the moment window (120 s) counts as a repeat. Per-match budget pressure added to price after the real-data replay showed the 3-alert match budget being spent on early low-value alerts. **All thresholds/base prices in `config.ts` are PROVISIONAL and are calibrated on validation matches in Slice 7.** Added optional Decision field `haptic` (meeting mode) and suppression reason `hysteresis` beyond the PLAN's enum. | Slice 6 | Assistant | packages/engine/** |
| 2026-12-06 | Slice 7 built: backtest data prep (265 timelines: 150 validation, 115 test; 14 simultaneous group-final nights), engine runner, calibration grid on VALIDATION only (54 configs; objective best F1 s.t. ≤3 alerts/match), one-shot test evaluation with night-level bootstrap CIs (seed 42). Engine `DEFAULT_CONFIG` updated to calibrated values; scenario tests now use a pinned fixture config in tests/helpers.ts so they stay deterministic. matchLevRef winner sits at the grid's upper edge (not explored further). tableLevRef not calibratable on club data, stays provisional. .gitignore: pipeline/data/backtest/. | Slice 7 | Assistant | packages/engine/{scripts,src/config.ts,tests}, pipeline/jaldi/backtest, pipeline/reports/07_*, app/public/data/backtest.json |
| 2026-12-06 | Slice 8 built: tokens (app/styles/tokens.css), tier spec + sticker mapping (app/lib/tiers.ts), 7 original SVG stickers, /styleguide route, design-system.md, ATTRIBUTION.md, computed contrast table. Decisions: fonts Big Shoulders (display) + Hanken Grotesk (UI); stickers are static SVG with CSS motion (not Rive/Lottie); sound is Web Audio synthesis, no audio files; the 'Jaldi aa!' voice line is TBD (needs human recording or licensed TTS). Tier haptic patterns are design choices, not measured. | Slice 8 | Assistant | app/**, docs/design, ATTRIBUTION.md |
| 2026-12-06 | Slice 9 built: zod-validated data loader, Zustand master clock (play/pause/speed/seek), engine in a Web Worker (forward seeks continue, backward seeks replay deterministically from 0), channel ticker with heat, live Group E table (pre-round points/GD/GF + live scores, P(top 2) from the Monte Carlo), timeline with goal and alert markers, error boundaries, loading/error states. Ticker heat = imminence × min(1, max team leverage / 0.04), thresholds 0.08/0.25/0.5 (display heuristic, not a model output). Live table order: points, GD, GF (head-to-head not applied in the live display). Playwright added as an app dev dependency. | Slice 9 | Assistant | app/{lib,workers,components,scripts}, next.config.ts |
| 2026-12-06 | Slice 10 built: 2D canvas renderer (fallback and PiP), lazy-loaded React Three Fiber 3D renderer (instanced players, ball trail, shot lines, ball-following broadcast camera), snapshot interpolation (greedy same-team matching, smoothstep, 9 m/s cap; players absent from a snapshot fade), scorebug, CH OSD, 'REPLAY · MATCH NIGHT' bug (ours, not a broadcaster's), goal banner for 8 s after a goal, channel-switch static, PiP when the other channel's heat ≥ hot, WebGL/weak-device detection → 2D, reduced-motion → static camera, fps monitor. Ball positions are reconstructed from event start/end points (pass/carry/shot), players only where 360 snapshots exist (visible players, not all 22): the label says so. Scorebug minute = floor(minutes) to match StatsBomb goal minute. No sting audio yet (Slice 11 sound). | Slice 10 | Assistant | app/components/tv, app/lib/tvstate.ts |
| 2026-12-06 | Slice 11 built: phone frame with status pill, screens by fan mode (watch-along chat, work app, meeting, lock screen; all original scripted content), T1/T2/T3 alert layers from real engine decisions (eyes/lightning/siren stickers, ripple, T2 head-start ring + live mini-preview + heat, T3 room dim + flare + caption), actions (switch channel; 'Watch the real moment' official deep link with timestamp = p1/p2 start + t_period − 10 s; CH2 link DISABLED, FIFA_PLUS_CRC_GER = null), 'Why?' sheet (template text; LLM in Slice 12), 'without' mode = generic 'Score/Streaming/Football app' notifications arriving 20/30/40 s after the event (illustrative lags, configurable, not claims about real apps). Engine context now follows a fan mode and a watch log (channel switches are recorded with their time, so a backward seek replays the same history). Sound: Web Audio chimes + browser speechSynthesis for the 'Jaldi aa!' voice, off until opted in, caption always shown (voice line is device TTS, not a recorded asset). Haptics are visual only (no navigator.vibrate). The head-start ring counts down the configured OTT stream delay (20 s, illustrative within the sourced range). | Slice 11 | Assistant | app/components/phone, app/lib/{alerts,profile,sound,store,use360}.ts, worker |
| 2026-12-06 | **CR-1 Phase A done.** (A1) big-moment definition fixed first (section 9). (A2) set pieces are first-class: `jaldi/setpiece` extracts award→kick for penalties, free kicks and corners; lead times measured on open data (reports/08_setpiece_audit.md: train median award→kick: corner 25.6 s, free kick 41.1 s, penalty 69.2 s; engine lead values use the train p25: 21 / 25 / 57 s). **Corner award time is an approximation** (the event before the kick, within 90 s) because open data has no award event; live feeds provide it. P(goal within 15 s after the kick | type/zone) is fitted on TRAIN only; stakes score = P(goal) x |dV|; high-stakes cutoff = train 90th percentile = 0.01247, fixed before tuning. (A3) head-start path: new triggers `goal_now` and `penalty_kick_now` fire at the event's feed time and use 'now' copy; a hard 'late' rule suppresses any alert that cannot land before the moment reaches the screen (t + 6 s switch <= event + stream delay). (A4) T3 needs an eligible real trigger, a high-stakes set piece, or a table swing; never 'peak' or leverage alone; max 1 per night; `fast_transition` is now model-input only. (A5) WC18, Euro20, AFCON23 and Copa24 were in neither train nor test, so they became the tournament validation set: the M-Danger calibrator was refit on them (isotonic 60 s, Platt 120 s) and engine thresholds were tuned on their 24 simultaneous group-final nights (grid, then widened grid; objective max recall-before-screen s.t. <=3 alerts/match, 0 outcome-revealing, T3 <=1/night). Chosen: busy 0.3, watching offset 0.23, t1 0.3 (t2 0.45, t3 0.75), matchLevRef 0.04 (lower edge of the widened grid), tableLevRef 1 (constrained <=1 so the table term stays active; the unconstrained optimum, 4, gave +0.002 recall). Added a post-event **table-swing** rule (a goal elsewhere that moves a linked team's P(qualify) by >=0.10 gets full table stake) because the demo night showed the table term was effectively off; this change was motivated by the demo night, not by test results. (A6) test evaluated on 14 held-out nights; (A7) 62 engine tests incl. head-start, set-piece stakes, T3 rarity, non-alerting fast_transition, table swing. **Disclosure:** the test set has been evaluated 3 times (Slice 7, first CR-1 run, final run); every tuning decision used tournament validation only. | CR-1 Phase A | Assistant | pipeline/jaldi/{setpiece,signals,models,backtest}, packages/engine/**, docs/schema, docs/model-cards |
| 2026-12-06 | **CR-1 Phase B (partial).** B1: 'Watch the real moment' links to the real moment (set piece: the kick; goal, penalty kick, red card: the event; pressure/peak: next real moment within 120 s, else no link) via `momentTime`; second-half mapping verified = 3011 + period time. B2: CH2 link stays disabled (FIFA_PLUS_CRC_GER = null) until the human confirms. B3: the Without-mode stack and Act 1 are labelled illustrative (20/30/40 s); Act 1 counters use real event order only. B4: on the real demo night 27 set pieces occur and **none** crosses the high-stakes cutoff (closest 0.0116 vs 0.0125), so no pre-moment set-piece alert appears on that night; the visible engine-driven alerts are the head-start 'now' alerts (JPN-ESP goals) and a table-swing alert for the CRC-GER goal at 5112 s (T1). High-stakes set-piece alerts are demonstrated in the PL sandbox (pl_3754229, free kick at 622 s). | CR-1 Phase B | Assistant | app/lib/alerts.ts, app/components/phone |
| 2026-12-05 | Task runner = **Makefile** (`just` not installed; PLAN allows either) | Tooling reality | Claude | Makefile |
| 2026-12-06 | New process rule: after every slice, run a **genuine end-to-end verification** (real data/real run, not only unit tests) and show the output. Quoted: "after evrey single slice a test case is run a genuine one to see things are working fine". | Human | Human | STATE, CLAUDE.md §10 |

*(Every future on-the-spot change goes here first, quoting the request.)*

---
| 2026-12-06 | CR-1 phase B1 + D1/D2/D3 build: (B1) `app/scripts/check_links.mts` prints the real-moment links from the app's own code: goals 11' → t=791, 47' → t=3169, 50' → t=3315 (second half = p2_start 3011 + period time − 10 s; the 11' link is first-half start offset + 660.5 − 10); a free kick that was never taken gets no link. **Human to spot-check these three.** (D1) Preferences box with Web Speech voice input (hidden if unsupported), rule-parse fallback, `/api/profile-parse` source shown ('read by rules' vs 'read by the language model'); rule parser fixed so 'Germany fan, hate Spain' no longer marks Germany a rival (clause-scoped hate words; evals 18→20/22); `/api/why` wired into the Why sheet and X-ray with the local template as fallback; story flavour generator `app/scripts/gen-story-texts.mts` + prompt `story.v1` (key expired, so `story_texts.json` is source=template). (D2) Story Acts 0–3 checked in a real browser against the engine and backtest.json. (D3) X-ray panel (bid vs price bars, held-back reason, Why), learning loop (Worth it / Too much / Call me more → `updateMultiplier` → profile.priceMultiplier → worker replay; effect shown), sandbox page `/sandbox`: 9 real PL games from the final day 2015/16 on the main thread (whole-night recompute ≈0.3 s), who-you-are controls (team, mode, source, DND, tiers, budget, cricket follow), cricket-lite channel with rule triggers only (milestone_near, last_over_close, within_one_hit) and a cross-sport alert. Disclosures: cricket ball times are synthetic (Cricsheet has none) and the chase is shifted by `CRICKET_SHIFT_S` = 1400 s so its closing overs overlap the football; cricket heat counts from over 17 only (earlier version fired 'peak' alerts at ball 1 because chase heat starts high); PL table stake bands are illustrative; sandbox goal_now alerts have no table-swing term. | CR-1 | Assistant | app/components/{Xray,ProfilePanel,sandbox/Sandbox}.tsx, app/lib/{sandbox,useWhy,store,profileParse}.ts, app/scripts/{check_links,check_sandbox,check_slice14,check_story,gen-story-texts}, pipeline report/ruff fixes |
| 2026-12-06 | Slice 15 quality: Playwright e2e suite `app/tests/smoke.spec.ts` (11 tests, all pass locally on the production build with the LLM forced off): story keyboard nav + Act 3 reads backtest.json; T3 alert + real-moment link; Without/With Jaldi Aa; channel switch + X-ray; learning loop; preferences box on rules fallback; sandbox DND + cross-sport; API fallbacks + input validation (400 on over-long input); no key in the client bundle; reduced motion; axe a11y (no serious/critical; colour-contrast rule covered by Lighthouse instead); visual snapshots (@visual, local only: platform-specific, not run in CI). CI runs `npm run e2e -w app`. Found and fixed: no `prefers-reduced-motion` handling in CSS (added), nested `<li>` in the sandbox, rule-parser rival bug. Default TV changed to 2D on screens < 900 px, weak devices and data-saver (3D stays one tap away): Lighthouse mobile performance 43 → 91. | Slice 15 | Assistant | app/tests, app/playwright.config.ts, .github/workflows, app/components/tv/Tv.tsx, app/app/globals.css |
| 2026-12-06 | Slice 17 docs: README rewritten with registered numbers only (results, limitations incl. the honest 'does not catch more than an every-event app'), five Mermaid diagrams `docs/architecture/*.mmd` rendered to SVG (journey, decision flow, demo architecture, ML pipeline, production), 200-word note (182 words in answers, 199 with question lines), 2-minute video script, checklist ticks. Placeholders that remain are human-dependent: live URL, video URL, interviews (section 2). | Slice 17 | Assistant | README.md, SUBMISSION.md, docs/architecture |
| 2026-12-06 | LLM path run with the replacement Groq key. Old default model `llama-3.3-70b-versatile` returns 404 (no longer served), so default model is now **openai/gpt-oss-120b** (chosen over gpt-oss-20b only on availability; both listed by Groq `/models`; 120b scored as above, 20b not scored). It is a reasoning model: with `max_tokens` alone it returned empty output (HTTP 400 json_validate_failed), so `lib/llm.ts` now sends `reasoning_effort: low` and +1000 token headroom. Prompts bumped `profile-parse.v1→v2` (every named team must be an entity; 'in trouble' is a supporter) and `why.v1→v2` (field glossary; no raw numbers) — old versions are in git history. Eval script paces calls and retries 429 (free-tier rate limit). Story flavour texts regenerated by the model (source=llm:story.v1); act 0 wording ('one club watches both battles') is loose and act 3 lacks a final full stop — flavour only, no numbers. LLM-off check: `LLM_DISABLED=1` returns source=template / rules. Observation: for 'Germany fan, hate Spain, wake me for Germany' the model also set per_match/per_hour to 1, which the sentence did not ask for — not yet fixed. | CR-1 | Assistant | app/lib/llm.ts, app/lib/prompts/{profile-parse.v1,why.v1}.ts, app/scripts/run-evals.mts, app/public/data/story_texts.json, app/evals/results.json |
| 2026-12-06 | Phase C / D5 deploy: Vercel project `jaldi-aa` (root dir `app`, install `cd .. && npm install`, files outside root enabled), production URL https://jaldi-aa.vercel.app. `.vercelignore` excludes pipeline/ (5 GB raw data) so the upload is ~2 MB. Live checks: / /sandbox and data JSON return 200; `/api/profile-parse` and `/api/why` answer with source=llm; 0 of the client JS chunks contain the Groq key. Not yet run: e2e/Lighthouse against the live URL. | CR-1 | Assistant | .vercelignore, .gitignore, README.md, STATE.md |
| 2026-12-06 | **CR-2 Part 1 (engine).** Diagnosis, from `packages/engine/scripts/diag_night.ts` on the real night with the shipped config: (a) watching Japan v Spain, every candidate about that match was suppressed by the stay rule, because `firstViolation` returned 'stay' whenever `d.matchId` was the watched match (6 logged: 5 sustained_pressure + stoppage, all 'stay'; 0 alerts all night); (b) set pieces never cleared the price: the bid scales a set piece by its P(goal) (corner 0.029), so the 27 set pieces bid 0.01 to 0.20 against a busy price of 0.30 plus a 0.30 T1 margin (Costa Rica v Germany set pieces bid at most 0.072 for a Japan fan); 0 of 27 are above the p90 high-stakes cutoff; there is no penalty on this night; (c) so the only alerts that cleared were post-event 'now' alerts after goals (goal_now with a measured table swing, bid 2.7 to 2.8). A one-tap 'Call me more' (price ×0.85, or even the 0.5 floor) cannot close a 10× gap, so a price change alone could not produce pre-moment alerts. Changes: **S1 look-up nudge**: about the watched match, pre-moment triggers the fan has a stake in may send a T1 nudge (never a switch), priced without the stay term; post-event moments in the watched match are still 'stay'. **S4 set-piece opt-in** (`prefs.callFor.setPieces`): set pieces with S ≥ train p75 (0.008784) in a match tied to the fan get a *declared* value of 'just worth a switch' (price without the stay term + T2 margin), recorded as `declared: true` with the model's own bid kept in `modelBid`; never T3; every other guardrail still applies (stay vs the watched game's own bid, budget, cooldown, hysteresis, repeat, meeting, DND). First version double-counted the stay term (price and guardrail), which turned every switch into T1, so it was fixed to count it once (the guardrail). Old S1 scenario ('a moment in the watched game is never an alert') replaced by S1–S1d; new S12/S13. Backtest re-run (test): office and multi-game Jaldi numbers unchanged; night-owl 0 → 26 look-up nudges; the random baseline shifted (shared RNG sized to Jaldi's alert counts). | CR-2 | Assistant | packages/engine/src/{engine,guardrails,config,types}.ts, tests/scenarios.test.ts, scripts/{diag_night,persona_night}.ts, pipeline/jaldi/setpiece/{stakes,__main__}.py, pipeline/config/setpiece_stakes.json, app/lib/profile.ts, app/public/data/{backtest.json,demo/persona_decisions.json}, pipeline/reports/07_backtest.* |
| 2026-12-06 | **CR-2 Parts 2–7 (UX/UI rebuild).** Light theme (paper #FAF9F6, ink #0E0E10, one accent #D9300A; tiers T1 blue #2457D6, T2 amber #F5A000, T3 red-orange; `-text` variants for AA contrast) — **supersedes CLAUDE.md §7's dark live-broadcast direction** by the human's later instruction; TV and phone screens stay dark. Fonts Big Shoulders (display) + Geist (UI). New pinned deps: motion 12.43.0, gsap 3.15.1, driver.js 1.14.0, lucide-react 1.88.0, @radix-ui/react-dialog 1.3.2, react-tooltip 1.4.2, react-toggle-group 1.2.2 (shadcn not used; Radix primitives directly). Landing: sticky nav, hero (exact headline/subline, CTAs, badges, GSAP loop of the real 5071 s free-kick decision), problem (80% stat with the Inc42 source), how it works (5-step loop + tier chips), demo section (lazy-loaded stage), results (4 cards read from backtest.json at build time), sandbox CTA, footer. Stage: TV (bezel, glare, stand, LED, scorebug, CH badge, LIVE REPLAY, static + OSD, PiP, 'between tracking snapshots' chip), guide tabs with heat bars, phone (dynamic island, status bar, fictional chat/work/meeting/lock screens, T1 banner, T2 card with countdown ring to the kick, T3 takeover with room dim + caption, shake + ripple), dock (play, 1/4/16×, timeline with goal and alert markers + tooltips, Without/With, X-ray, Personalise, sound, Guide; sticky 2-row dock on mobile), persona chips, group table with the 10,000-simulation line, preferences drawer (Radix Dialog), X-ray overlay (per-game gauge, grouped log, Why), story bar (night → without → 4 spotlights → results; auto-pause, dots, Back/Next, arrows, Skip), driver.js 6-step tour (localStorage, reopen via Guide). Old Scene/Story/Phone/Tv components removed. Screenshot review fixes: hero phone overlap, spoiler (score shown in T3 alert → removed from all alerts), goal banner wrong player name → team name, X-ray hidden behind phone, island overlapping clock at 1024, 29 px overflow at 390, ripple rings crossing the page (scale 2.4 → 1.18), coach callout covering labels, mobile dock 190 → 123 px. Found by axe repeat runs: the loop-step highlight faded through low-contrast frames → switched to step-end. Found by e2e: the server's 'Why' (template fallback, and the LLM prompt too) never received `declared`, so it did not say the fan had opted in to set pieces → `declared`/`lookUp` added to the why input, template leads with the reason, prompt why.v3, and the route prepends the reason if the model omits it. Note: Playwright always runs a local production build on :3112 with LLM_DISABLED=1 (PW_BASE is not read), so live checks are done with shots.mjs and curl. | CR-2 | Assistant | app/** (components/site, components/stage, lib/{story,site,store,alerts,useWhy,whyText}.ts, styles, tests, scripts/shots.mjs) |
| 2026-12-06 | Footer with StatsBomb and Cricsheet credits added to the app (CLAUDE.md §1.10 required it; it was missing, and the SUBMISSION checklist tick was premature until now); e2e test for it; README deploy steps for Vercel (root dir `app`, include files outside root, server-side key). | CLAUDE §1.10 | Assistant | app/app/layout.tsx, app/tests, README.md |
| 2026-12-06 | **CR-3 (human request quoted in §11).** Engine: alert appetite (`prefs.appetite`, `cfg.appetite` presets) scaling the price and T1/T2 margins; escalation (a higher tier or a 'now' moment is not blocked by the repeat window / cool-down of a weaker call); budget reserve (weak T1 calls cannot use the last 2 slots); declared set-piece value computed against the unscaled price (found: under 'hooked' it fell below the stay rule). Calibration on tournament validation only: naive scaling flooded 'peak' calls and cut recall, so peaks keep the strict bar; a bid-ratio escalation variant added nothing and was reverted. Balanced = max recall-before-screen on validation (scale 0.25); hooked = office alerts/match closest to 6.5 (scale 0.07). Test evaluated once for the three presets (this is the 4th evaluation of the test set in total). persona_night: kick lead only for set pieces; regenerated demo decisions. App: new Problem section (attention-span framing with the Bango survey, a data strip of the real Japan v Spain goal danger with an illustrative 'eyes' track, three fan cards with inline art); Results reads appetite.json; How it works uses agent / human-in-the-loop wording only where true; 'Brief your agent' panel in the stage (free text + mic, example chips, parsed profile, persona and appetite radios, whole-night plan from the worker with 'was N' delta, Fine-tune drawer); Dock 'Brief the AI'; tour auto-starts for first-time visitors when the TV is 30% visible (immediately on #demo), then hands over to the story; story travel shows live engine narration (`lib/narrate.ts`) instead of the static 'Watching both games for you…', fast-forwards at 16× to 2 min before each spotlight, five spotlights; README rewritten in the human's draft style (agentic / human-in-the-loop wording; RL stated as not used). Found on the live check after deploy: the LLM read "Japan fan, keep me hooked" as T1-only, no voice, 1 call/match; the brief now takes tiers and voice from the deterministic rules (they only switch something off when the text asks) and the budget from the appetite preset, and keeps the LLM for teams, stakes and wake list. | CR-3 | Assistant | packages/engine/{src/{types,config,bid,engine,guardrails}.ts,scripts/{backtest,backtest-lib,persona_night}.ts,tests/appetite.test.ts}, app/{lib/{profile,story,narrate,brief,store,schemas,site}.ts,workers/engine.worker.ts,components/{site/{Problem,AttentionStrip,Results,HowItWorks},stage/{BriefPanel,PrefsDrawer,Stage,tour,StoryBar,Dock,XrayPanel,useStageEngine}}.tsx,public/data/{appetite.json,demo/persona_decisions.json},tests/smoke.spec.ts,scripts/shots.mjs}, pipeline/reports/07_appetite.json, README.md |
| 2026-12-06 | **CR-4 (human request quoted in §12).** Stage: BriefPanel moved below the Dock; tour steps reordered (brief after the timeline). Guide 'seen' flag moved from localStorage to sessionStorage, so every new browser session that reaches the demo starts with the guide (e2e and shots set sessionStorage). Problem: card 1 'Reels, chats, watch-alongs' (new art: phone + chat bubbles), card 2 'Two sports, one night' (IPL chase on the TV, Champions League on the laptop; a scenario, no statistic), closing line in display type plus the 'Jaldi aa!' = 'come quick!' line. Results: cards and table replaced by one line from appetite.json (balanced 76% caught before the screen, 0 spoilers; every-event 42% / 81%); the full table stays in README and reports. Visual snapshot baseline of the phone updated (1 px vertical shift from the layout move; same content). Found: Playwright's webServer runs `next start` without building, so `next build` must run before e2e. | CR-4 | Assistant | app/components/stage/{Stage,tour}.tsx/.ts, app/components/site/{Problem,Results}.tsx, app/tests/smoke.spec.ts(+snapshot), app/scripts/shots.mjs |

## 5. Numbers registry (computed only)

| Metric | Value | Script | Commit | Date |
|---|---|---|---|---|
| StatsBomb competition-seasons | 80 | manual audit 2026-12-04 (to be re-run by Slice 1 script) | — | 2026-12-04 |
| StatsBomb matches (all / men's) | 3,961 / 2,651 | same | — | 2026-12-04 |
| JPN–ESP events | 4,450 | same | — | 2026-12-04 |
| PL 2015/16 final day simultaneous matches | 9 | same | — | 2026-12-04 |
| Registry: competition-seasons / matches | 80 / 3,961 | `python -m jaldi.ingest registry` | slice-1 | 2026-12-06 |
| Train competition-seasons / matches (incl. 9 sandbox in PL; training excludes them) | 42 / 2,303 → 2,294 trained | same | slice-1 | 2026-12-06 |
| Test matches (WC2022 + Euro2024) | 115 (113 + 2 demo) | same | slice-1 | 2026-12-06 |
| Events downloaded (train / test / demo / sandbox) | 8,160,174 / 414,242 / 8,319 / 31,671 | `python -m jaldi.ingest.audit` | slice-1 | 2026-12-06 |
| Goals (shot goals + own goals), train / test / demo / sandbox | 6,382+210 / 313+12 / 8+1 / 30+1 | same | slice-1 | 2026-12-06 |
| Penalties / red cards, train | 667 / 580 | same | slice-1 | 2026-12-06 |
| JPN–ESP 360 frames (median players/frame) | 3,968 (17) | same | slice-1 | 2026-12-06 |
| CRC–GER events / 360 frames (median players/frame) | 3,869 / 3,371 (15) | same | slice-1 | 2026-12-06 |
| Cricket match 1359544: target / runs before last over / needed in last over | 198 / 190 / 8 | `python -m jaldi.ingest.cricsheet` | slice-1 | 2026-12-06 |
| Canonical events (matches / events), validation failures | 2,418 / 8,614,404 / 0 | `python -m jaldi.normalize` | slice-2 | 2026-12-06 |
| Events dropped for period regression | 2 (match 3825848) | same | slice-2 | 2026-12-06 |
| Mean shot x range across matches (orientation check) | 96.0 – 110.5 | same | slice-2 | 2026-12-06 |
| Replay Group E final scores (JPN–ESP / CRC–GER) | 2–1 / 2–4 (as expected) | `python -m jaldi.normalize.replay_check` | slice-2 | 2026-12-06 |
| Feature rows train / test(+demo) | 2,618,632 / 141,138 | `python -m jaldi.features` | slice-3 | 2026-12-06 |
| Base rate goal_next_60 / goal_next_120 / shot_next_30 (train) | 1.50% / 2.97% / 6.16% | `python -m jaldi.features.report` | slice-3 | 2026-12-06 |
| Base rate goal_next_60 / goal_next_120 / shot_next_30 (test) | 1.22% / 2.41% / 5.43% | same | slice-3 | 2026-12-06 |
| Live features registered / non-live candidates refused | 62 / 5 | same | slice-3 | 2026-12-06 |
| P(From Counter \| fast_transition=1) vs (=0), 60 test matches | 2.6% vs 0.7% | same | slice-3 | 2026-12-06 |
| M-Danger 60 s TEST: log-loss / Brier / ROC-AUC / PR-AUC | 0.06254 / 0.01212 / 0.706 / 0.0594 | `python -m jaldi.models final` | slice-4 | 2026-12-06 |
| M-Danger 60 s TEST baselines — base rate log-loss/Brier/PR-AUC; heuristic log-loss/ROC-AUC | 0.06620/0.01207/0.0122; 0.06603/0.539 | `python -m jaldi.models final` | slice-4 | 2026-12-06 |
| M-Danger 120 s TEST: log-loss / Brier / ROC-AUC / PR-AUC | 0.10880 / 0.02305 / 0.660 / 0.0828 (base rate log-loss 0.11404, Brier 0.02351) | `python -m jaldi.models final` | slice-4 | 2026-12-06 |
| M-Danger 60 s VALIDATION: log-loss / ROC-AUC / PR-AUC | 0.07370 / 0.704 / 0.0830 (base rate log-loss 0.07972) | `python -m jaldi.models final` | slice-4 | 2026-12-06 |
| M-Result TEST: log-loss / Brier / accuracy | 0.8096 / 0.4662 / 0.630 (minute+score baseline 0.8167 / 0.4738 / 0.619; class prior log-loss 1.0982) | `python -m jaldi.models final` | slice-4 | 2026-12-06 |
| Mean predicted vs observed goal rate on test, 60 s / 120 s | 0.01551 vs 0.01221 / 0.02965 vs 0.02406 | `python -m jaldi.models.calib_check` | slice-4 | 2026-12-06 |
| Group E pre-round standings (pts / GD / GF: JPN, ESP, CRC, GER) | 3,4,3,1 / 0,+7,-6,-1 / 2,8,1,2 (computed from 4 played matches) | `python -m jaldi.export.demo` | slice-5 | 2026-12-06 |
| P(qualify) at kick-off: JPN / ESP / CRC / GER | 0.448 / 0.862 / 0.471 / 0.219 | `python -m jaldi.export` + `jaldi.export.report` | slice-5 | 2026-12-06 |
| P(qualify) Japan around real goals: before Doan 47' → after; after Tanaka 50' | 0.185 → 0.498; → 0.830 | same | slice-5 | 2026-12-06 |
| P(qualify) Spain around CRC 69' own goal (Neuer) and Havertz 72' | 0.804 → 0.400; 0.414 → 0.843 | same | slice-5 | 2026-12-06 |
| P(qualify) at full time: JPN / ESP / CRC / GER | 1.0 / 1.0 / 0.0 / 0.0 (matches reality) | same | slice-5 | 2026-12-06 |
| Triggers fired, JPN–ESP | corner_awarded 2, fast_transition 65, free_kick_danger 6, stoppage_close_game 1, sustained_pressure 6 | same | slice-5 | 2026-12-06 |
| Triggers fired, CRC–GER | corner_awarded 15, fast_transition 100, free_kick_danger 2, sustained_pressure 18 | same | slice-5 | 2026-12-06 |
| Video times of JPN–ESP goals (video_t) | 802 s, 3179 s, 3325 s (links use t−10 s) — NOT yet human-verified | same | slice-5 | 2026-12-06 |
| Export total size (gzip) | 0.9 MB (largest: ch1_360 249 kB) | `python -m jaldi.export` | slice-5 | 2026-12-06 |
| Cricket 1359544 triggers | milestone_near (over 18), last_over_close (over 20), within_one_hit (over 20); 123 deliveries | `jaldi.cricket_lite.signals` | slice-5 | 2026-12-06 |
| Engine tests / guardrails branch coverage | 49 passing (S1–S11 scenarios, guardrail branches, 6 property tests) / 100% | `npm test -w @jaldi/engine` | slice-6 | 2026-12-06 |
| PROVISIONAL-config replay, busy Japan fan, Group E night | 6 alerts from 215 trigger candidates (not a result: thresholds uncalibrated) | `tests/real_data.test.ts` | slice-6 | 2026-12-06 |
| Contrast: chalk/night, dim/night, T1/T2/T3 on raised | 17.46, 7.01, 8.55 / 9.50 / 5.00 :1 (T0 on night 3.49, non-text only) | inline script, output docs/design/contrast.txt | slice-8 | 2026-12-06 |
| Slice 9 real-browser check (built app, real data, worker) | w=700: Spain 7 pts 98% top-2, 3 alerts; w=3400 ticker CH2 'warm'; w=6700: JPN 2–1 ESP, table Japan 6 pts 95% / Spain 4 / Germany 4 / Costa Rica 0%; backward seek resets alerts; 0 page errors | `app/scripts/check_scene.mjs` | slice-9 | 2026-12-06 |
| Slice 10 real-browser check: goal banner at JPN–ESP 11' goal; both channels render to full time; 2D fallback with WebGL disabled; 0 page errors | `app/scripts/check_tv.mjs` | slice-10 | 2026-12-06 |
| TV frame rate (rolling 60 frames, 4× play) | 59–60 fps in headless Chromium on the dev laptop (3D and 2D). NOT a mid-range Android measurement. | `app/scripts/check_tv.mjs` | slice-10 | 2026-12-06 |
| Slice 11 real-browser check (busy Japan fan, calibrated engine) | w=98 T3 alert + room dim 0.72; w=256 T2 + link …&t=384s (= 141+253−10); T2 switch moves CH; w=1810 T1 on CH2; meeting mode suppresses the T2; 'without' mode shows generic notifications after events; 0 page errors | `app/scripts/check_phone.mjs` | slice-11 | 2026-12-06 |
| Tournament validation set | 199 matches (WC18 64, Euro20 51, AFCON23 52, Copa24 32), 242,402 grid rows, 24 simultaneous group-final nights | `jaldi.models.recalibrate`, `jaldi.backtest` | cr1 | 2026-12-06 |
| Set-piece lead time award to kick (train, median s) | corner 25.6 (approximated award), free kick 41.1, penalty 69.2 | `python -m jaldi.setpiece` (reports/08_setpiece_audit.md) | cr1 | 2026-12-06 |
| P(goal within 15 s after kick), train | corner 0.029, free kick 0.027, penalty 0.782 | same | cr1 | 2026-12-06 |
| High-stakes set-piece cutoff S | 0.01247 (train p90 of P(goal) x abs dV over 5,971 sampled set pieces) | same | cr1 | 2026-12-06 |
| M-Danger 60 s on test, club vs tournament-recalibrated | Brier 0.011944 to 0.011613; log-loss 0.06175 to 0.06082; PR-AUC 0.0603 to 0.0534 (ranking not better) | `jaldi.models.recalibrate final` | cr1 | 2026-12-06 |
| Calibration on tourval (24 nights): old defaults vs chosen | recall-before-screen 0.407 to 0.403; precision 0.868 to 0.890 | `scripts/backtest.ts calibrate/refine` | cr1 | 2026-12-06 |
| Test, 14 nights, office persona: Jaldi / every-event / random | alerts per match 1.41 / 2.61 / 1.41; precision 0.747 / 0.445 / 0.050; recall before screen 0.414 / 0.421 / 0.028; outcome-revealing 0 / 0.808 / 0 | `scripts/backtest.ts test` (reports/07_backtest.md) | cr1 | 2026-12-06 |
| Test, multi-game persona: Jaldi | precision 0.963 (CI 0.909 to 1.000), recall before screen 0.379, recall in advance 0.021 | same | cr1 | 2026-12-06 |
| Night-owl persona (watching own match) | 0 alerts (stay rule); metrics are empty, not good | same | cr1 | 2026-12-06 |
| Demo night, busy Japan fan (OTT) | 4 alerts: 3 JPN-ESP goal 'now' alerts (T3, T2, T2) + 1 table-swing alert for the CRC-GER goal at 5112 s (T1); 27 set pieces, 0 high-stakes | `packages/engine/scripts/demo_night.ts` | cr1 | 2026-12-06 |
| LLM evals, LLM path (openai/gpt-oss-120b, reasoning_effort low) | profile parse 21/22 with prompt profile-parse.v2 (17/22 with v1; the v2 wording was tuned on these same 22 cases, so treat 21/22 as a development score, not a held-out one); spoiler check 20/22 vs the rule guard's 19/22. Rules path unchanged at 20/22 | `app/scripts/run-evals.mts` (app/evals/results.json) | cr1 | 2026-12-06 |
| LLM evals, rules/template path (unchanged) | profile parse 20/22 pass (rules; 18/22 before the clause-scoped rival fix of 2026-12-06); spoiler rule guard 19/22 correct (0 missed outcomes, 3 conservative false alarms); why-template safe 18/18; LLM path not run (Groq key expired) | `app/scripts/run-evals.mts` (app/evals/results.json) | cr1 | 2026-12-06 |
| Raw data on disk | 5.1 GB | `du -sh pipeline/data/raw` | slice-1 | 2026-12-06 |
| Validation (150 matches): Jaldi calibrated vs every-event | alerts/match 2.62 vs 6.20; precision 0.130 vs 0.024; recall 0.081 vs 0.044 | `scripts/backtest.ts calibrate` | slice-7 | 2026-12-06 |
| Test, 14 nights, office persona: Jaldi vs every-event | alerts/match 2.51 vs 2.61; precision 0.039 vs 0.021; recall 0.065 vs 0.043; outcome-revealing 0 vs 0.808 | `scripts/backtest.ts test` (CIs in pipeline/reports/07_backtest.md) | slice-7 | 2026-12-06 |
| Test, multi-game persona: Jaldi vs every-event | precision 0.059 vs 0.021; recall 0.040 vs 0.048 | same | slice-7 | 2026-12-06 |

---
| Sandbox night, Arsenal + Gujarat Titans fan, busy, OTT (real PL final day + cricket-lite) | 5 alerts (T1 2, T2 2, T3 1); 3 without the cricket follow; 0 with DND; after one 'Too much' tap (price ×1.15) 4 alerts | `app/scripts/check_sandbox.mts`, `app/scripts/check_slice14.mjs` | cr1 | 2026-12-06 |
| Lighthouse 12 (mobile emulation, simulated 4G + 4x CPU slowdown), production build, home | performance 91, accessibility 100, best-practices 100, SEO 100; FCP 0.8 s, LCP 2.8 s (above the 2.5 s budget), TBT 210 ms, CLS 0 (before the 2D-on-small-screens default: performance 43, LCP 7.5 s, TBT 2.5 s) | `npx lighthouse@12` (manual, localhost) | cr1 | 2026-12-06 |
| Lighthouse, sandbox page (before the 2D change, unaffected by it) | performance 77, accessibility 100, best-practices 100, SEO 100; FCP 0.8 s, LCP 4.2 s | same | cr1 | 2026-12-06 |
| JS size, production build (gzip) | initial JS referenced by the home HTML 233 KB; all chunks 476 KB including the lazy three.js chunk (224.6 KB); budget 1.5 MB | `.next/static/chunks` gzip scan (python one-liner in the Slice 15 session) | cr1 | 2026-12-06 |
| Lighthouse 12 (default mobile throttling) on the live URL https://jaldi-aa.vercel.app, home | performance 0.64, accessibility 1.00, LCP 2.5 s, TBT 940 ms (local production build scored 91 earlier; the live number is lower and is the one to quote) | `npx lighthouse@12 https://jaldi-aa.vercel.app --only-categories=performance,accessibility` | 554aba5 | 2026-12-06 |
| Demo persona, watching Japan v Spain (CR-2): every alert the engine emits | 4: 4627 s CRC-GER corner T2 switch (declared; model bid 0.017; kick +25.5 s, big chance +38.3 s); 5071 s CRC-GER free kick T2 switch (declared; model 0.013; kick +33.1 s, goal +39.3 s); 5357 s JPN-ESP sustained pressure T1 look-up (bid 1.036 vs price 0.724; no goal/big chance within 60 s); 5598 s CRC-GER corner T2 switch (declared; kick +34.4 s; nothing followed) | `packages/engine/scripts/persona_night.ts` → app/public/data/demo/persona_decisions.json | cr2 | 2026-12-06 |
| Demo persona, busy (CR-2) | 6: goal 'now' 662 s T3, 3845 s T2, 3991 s T2 (JPN-ESP); declared set pieces 4627 s, 5071 s, 5522 s T2 (CRC-GER) | same | cr2 | 2026-12-06 |
| Test backtest after CR-2 engine change, night-owl persona | 26 alerts (0.23/match, all T1 look-up nudges: penalty 14, pressure 8, free kick 4); precision 0.769 [0.500, 1.000]; recall before screen 0 (the moment is on the fan's own screen by definition) | `scripts/backtest.ts test` + `python -m jaldi.backtest.report` | cr2 | 2026-12-06 |
| Test backtest after CR-2: random baseline (office / multi-game) | precision 0.054 / 0.055; recall before screen 0.030 / 0.021 (was 0.050 / 0.043 and 0.028 / 0.017: RNG sequence shift only). Jaldi office and multi-game rows unchanged | same | cr2 | 2026-12-06 |
| Set-piece stakes S quantiles, train sample (n = 5,971) | p50 0.005939, p75 0.008784, p90 0.012471 | `python -m jaldi.setpiece optin` | cr2 | 2026-12-06 |
| Engine tests (CR-2) | 67 passing; guardrails branch coverage 100%; engine.ts branches 96.5% | `npx vitest run --coverage` | cr2 | 2026-12-06 |
| Lighthouse 12 (mobile, default throttling) on the live URL https://jaldi-aa.vercel.app, home, after CR-2 (commit 9e4cad6) | performance 0.99 / 1.00 (two runs), accessibility 1.00; FCP 1.1 / 1.0 s, LCP 2.0 / 1.4 s, TBT 30 / 0 ms, CLS 0 (replaces the earlier live 0.64 as the number to quote) | `npx lighthouse@12 https://jaldi-aa.vercel.app/ --only-categories=performance,accessibility` | 9e4cad6 | 2026-12-06 |
| Live site screenshot check after CR-2 | 12 states × 1440/1024/390 on https://jaldi-aa.vercel.app: 0 page errors, 0 px overflow; live /api/why answers source=llm prompt why.v3 and names the opt-in | `app/scripts/shots.mjs https://jaldi-aa.vercel.app`, curl | 9e4cad6 | 2026-12-06 |
| Lighthouse 12 (mobile, default throttling), local production build, home, after CR-2 | performance 0.96 / 0.98 (two runs), accessibility 1.00; LCP 2.4 s, TBT 150 / 40 ms, CLS 0 | `npx lighthouse@12 http://localhost:3111/ --only-categories=performance,accessibility` | cr2 | 2026-12-06 |
| JS size after CR-2 (gzip) | initial JS referenced by the home HTML 182 KB; all chunks 609 KB incl. lazy three.js (224.6 KB); budget 1.5 MB | gzip scan of .next/static/chunks | cr2 | 2026-12-06 |
| E2E after CR-2 | 15/15 Playwright tests (incl. axe on home + sandbox, 10/10 repeat runs of the axe test; story spotlights; T2 countdown; T3 no score; X-ray Why names the opt-in); engine 74/74 incl. story.test.ts (every spotlight id exists in the engine's decisions) | `npx playwright test`, `npx vitest run` | cr2 | 2026-12-06 |
| Screenshot review (CR-2) | 12 states × 1440/1024/390: 0 page errors, 0 px horizontal overflow | `app/scripts/shots.mjs` | cr2 | 2026-12-06 |
| Appetite calibration on validation (24 tourval nights, office alerts/match) | balanced (scale 0.25) 4.42; hooked (scale 0.07) 6.37; grid 1 … 0.05 in pipeline/reports/07_appetite.json | `npx tsx packages/engine/scripts/backtest.ts appetite` | cr3 | 2026-12-06 |
| Appetite on TEST (14 nights, office persona): alerts/match / precision / recall before screen / outcome-revealing | big 1.41 / 0.747 / 0.414 / 0; balanced 4.79 / 0.439 / 0.757 / 0; hooked 6.68 / 0.230 / 0.503 / 0; every-event 2.61 / 0.445 / 0.421 / 0.808 | same → app/public/data/appetite.json (`appetite-export`) | cr3 | 2026-12-06 |
| Appetite on TEST, multi-game persona | big 0.96 / 0.963 / 0.379; balanced 3.45 / 0.565 / 0.734; hooked 6.08 / 0.261 / 0.510 (alerts/match / precision / recall before screen) | same | cr3 | 2026-12-06 |
| Demo night calls (CR-3) | hooked, watching CH 1: 13 (7 Japan v Spain, 6 Costa Rica v Germany); hooked, busy: 20; balanced, watching: 9; big, watching: 4 | `npx tsx packages/engine/scripts/persona_night.ts` / worker plan | cr3 | 2026-12-06 |
| Engine tests (CR-3) | 83 passing; guardrails branch coverage 100% | `npx vitest run --coverage` | cr3 | 2026-12-06 |
| E2E after CR-3 | 15/15 Playwright tests (story with live narration and 3 spotlights, brief panel re-plans by appetite, first-visit tour, axe) | `npx playwright test` | cr3 | 2026-12-06 |
| E2E / screenshots after CR-4 | 15/15 Playwright; screenshots 1440/1024/390: 0 page errors, 0 px horizontal overflow | `npx playwright test`, `app/scripts/shots.mjs` | cr4 | 2026-12-06 |
| Secret scan | GROQ key value found in 0 files under app/.next and 0 tracked files | grep of the key value (not printed) | cr1 | 2026-12-06 |

## 6. Sources (for README / note / claims)

- Dream11 pivot to second-screen after Online Gaming Act 2025 — https://www.outlookbusiness.com/start-up/news/dream11-pivots-to-second-screen-sports-entertainment-after-real-money-gaming-ban
- Dream11 as companion to broadcasters, creator watch-alongs — https://www.analyticsinsight.net/news/dream11-reveals-second-screen-sports-platform-as-it-exits-real-money-gaming
- Dream11 internal research: "80% of customers use a second screen during live matches" (Inc42, 28 Mar 2026; shown on the landing page as "80% of Dream11 users are on a second screen during live matches") — https://inc42.com/features/ipl-2026-the-ai-led-second-screen-economy-takes-off/ (same article as https://inc42.com/?p=553398)
- Dream11 app features (Watch Along, Hit or Miss, Squad Goals) — https://apps.apple.com/us/app/-/id1077286074
- UCL Matchday 8: all 18 matches simultaneously — https://www.si.com/onsi/soccer/chelsea/news/why-napoli-vs-chelsea-will-kick-off-at-same-time-as-every-other-champions-league-game-revealed-01kfy4wed6rs
- UCL MD8: qualification changed minute by minute — https://www.sofascore.com/nl/news/ucl-round-8-review
- Notification fatigue (40% opt out at 3–6 alerts/week) — https://www.thetechoutlook.com/?p=225793
- Fans check phones for updates at work (55%) — https://www.adgully.com/62-of-indian-cricket-fans-plan-to-skip-work-during-the-world-cup-60845.html
- Workers check scores throughout the day (58%) — https://mid-east.info/?p=319097
- Data feed ≥4 s ahead of TV; HLS up to 30 s late — https://blog.benjojo.co.uk/post/beating-the-broadcast-delay-world-cup
- Cable 5–10 s latency — https://www.advanced-television.com/2017/05/23/wowza-low-latency-crucial-for-sports-streaming-apps/
- Direct data feed faster than cable TV (Northwestern study) — https://networks.cs.northwestern.edu/website/publications/gi18.pdf
- Stream latency spread across viewers — https://www.tomsguide.com/uk/entertainment/peacock/peacock-may-be-the-best-streamer-to-watch-live-sports-heres-why
- NFL RedZone (whip-around of simultaneous games) — https://Www.Wikipedia.org/wiki/NFL_RedZone ; https://npr.org/2014/12/14/370379435/seven-chaotic-hours-behind-the-scenes-at-nfl-redzone
- Close-game alerts (generic margin rule) — https://forums.xfinity.com/conversations/x1/sports-app-question/65ad857a22d9f633de7eee79
- Spoiler-free apps (prior art) — https://apps.apple.com/app/hidescore/id6766885311
- StatsBomb Open Data — https://github.com/statsbomb/open-data
- Cricsheet — https://cricsheet.org/
- Hudl live football data (2,400+ events/match, live xG) — https://www.hudl.com/blog/introducing-live-football-data-by-hudl
- Sportradar push feed match situation (safe/dangerous/attack), x/y timeline — https://developer.sportradar.com/soccer/reference/soccer-push-statistics ; https://developer.sportradar.com/soccer/reference/soccer-extended-overview
- Sportradar deleted-event UUIDs (corrections) — https://docs.sportradar.com/live-data/introduction/change-log
- WC 2022 group tie-break order (secondary sources; FIFA regulations PDF not read directly): https://www.dazn.com/en-US/news/soccer/world-cup-2022-how-many-teams-qualify-from-each-group/1jftqcqjvag5h10axd0685gmog ; https://global.espn.com/football/story/_/id/37634215/world-cup-22-tiebreakers-group-stage-points-level-explained ; https://www.si.com/soccer/2022/11/25/fifa-world-cup-group-tiebreaker-rules-explained
- Cricsheet IPL archive (1,243 matches) — https://cricsheet.org/downloads/ipl_json.zip
- Attention / second screen among young fans (Bango survey of 2,500 US adults, May 2026, press release 16 Jun 2026): 58% of 18–34s use a second screen while watching live sport; 47% of 18–24s and 51% of 25–34s say highlights are replacing live games for them — https://www.stocktitan.net/news/BGOPF/51-of-gen-z-say-highlights-are-replacing-live-games-for-them-ilvedpygk1xf.html (original release: https://www.globenewswire.com/NewsRoom/ReleaseNg/7663566). A PwC '1% watch a full match' figure was seen in secondary coverage but NOT verified; not used.
- FIFA+ Japan v Spain highlights — https://www.plus.fifa.com/en/content/b410c3ac-7de7-456c-91a4-38d37bd2a2a4

---

## 7. Open questions

1. ~~Deadline~~ → provisional: 2026-12-06 EOD; **exact time still unknown**. → Human.
2. ~~LLM provider~~ → Groq (answered). Model name to pick in Slice 12.
3. ~~GitHub~~ → ameykul4 (repo being created). Vercel → deferred to Slice 16.
4. ~~match_id~~ → 3857292. **FIFA+ highlights URL still unverified.** A search surfaced `https://www.plus.fifa.com/en/content/costa-rica-v-germany-group-e-fifa-world-cup-qatar-2022/80e0e005-8bfc-43e2-915a-a83968fafa12`, but plus.fifa.com now 301-redirects to dazn.com so I could not confirm what it is. The search also hints a full-match replay may exist on FIFA+ (contradicts the earlier "no official full match" note). → **Human to open the URL and confirm: highlights or full match, and whether it plays.** Until then CH2 "Watch the real moment" stays disabled.
5. ~~VAR events~~ → **none exist** in the data (audit). VAR trigger dropped.
6. ~~IPL match~~ → 1359544 (RCB v GT, 2023-05-21): GT needed 8 in the last over and won with a six in the 20th over. Per-ball timestamps do not exist (confirmed). My automatic filter was loose; selection verified by inspecting the last over by hand.
7. ~~Tie-breaker order~~ → implemented: points, GD, GF, head-to-head, fair play, lots (verified against DAZN/ESPN/SI summaries; **FIFA regulations PDF itself not read** — human may confirm). Fair play is not simulated.
9. **Human: spot-check ≥2 JPN–ESP video links** in `pipeline/reports/05_signals.md` (video sync offsets 141 s / 3011 s).
10. PL sandbox stake bands (title, runner-up, top-4, top-5, safe-from-relegation) are an illustrative modelling choice; add a source for PL 2015/16 structure before README claims it.
8. Fan interviews (10) — human to run; results into `docs/research/interviews.md`.

---

## 8. Known issues / risks

| Risk | Mitigation |
|---|---|
| Open-data fields differ from assumptions | Slice 1 audit done; findings: no VAR events, play_pattern/related_events/assist flags are post-hoc (not live) |
| Training set skew: La Liga seasons (17) and UCL seasons (15) are partial-coverage competitions (e.g. one club's matches / selected games) | Split by match; report metrics by competition in Slice 4; consider caveat in model card |
| Scope vs deadline | Cut order in PLAN.md; never cut problem act, silence, decision log, backtest, working link |
| 3D performance on low-end devices | Lazy-load 3D, 2D fallback, perf budget |
| LLM outage during review | Cached responses + preset fallback |
| Footage rights | Deep links only, official sources only |
- **Calibrated config emits T3 'JALDI AA' at 1:36 of Japan–Spain** (bid 0.70 vs price 0.05, a peak with no trigger). T3 rarity was not part of the calibration objective. Any retune must be done on validation matches, not by hand on the demo night. Revisit before Slice 13 (story mode).

---

## 9. Change request CR-1 (2026-12-06, human)

Quoted in full, recorded before implementation (CLAUDE.md §9):

> ok needs much
> You'll need to do these yourself; they can't go in the prompt:
> - Revoke the old Groq key and create a new one.
> - Open the three Japan vs Spain links and the Costa Rica vs Germany FIFA+ link.
> - Make the repo public before you submit.
> - Run the fan interviews.
>
> Here's the single prompt with nothing cut. It deploys a working version early, which is a safety net rather than a cut.
>
> CHANGE REQUEST — record in STATE.md first, quoting this whole message, then execute. Nothing is cut. The deadline is today EOD, so follow the order below. Every step: show evidence, update STATE.md (status, change log, numbers registry, sources), commit with no co-author line, push. Note in STATE.md as deviations: the old "no scope cuts" entry is superseded by this plan; work went to main without branch/PR (record it, keep doing so).
>
> PHASE A — Correctness of the core idea (engine + pipeline)
> A1. Big-moment definition, FIXED BEFORE ANY TUNING and written to STATE.md: goals, penalties awarded, red cards, high-stakes set pieces, big chances (shot xG >= 0.3), table swings (|ΔP(qualify)| >= current threshold) for followed teams/linked stakes. Do not change it after seeing test results.
> A2. Set pieces are first-class moments, not goal predictors. a) Audit how corner_awarded, free_kick_danger and penalty_awarded are derived, and report each trigger's real lead time (award -> kick) in the open data. b) If corners only fire at the kick: estimate the award time from the preceding ball-out event, label it as an approximation in the code, STATE and README, and note that live feeds provide "corner awarded" explicitly. c) Add a set-piece stakes score: P(goal | set-piece type/zone, from training data) × leverage (match WP + table) for followed teams. Low-stakes set pieces stay quiet; high-stakes ones (e.g. late, one goal changes qualification) alert at T1/T2.
> A3. Head-start path: add a post-event spoiler-free "now" alert for goals and penalties in followed games when it can still arrive before the moment reaches the fan's screen (alert_t + switch_s <= event_t + stream_delay). Copy says "now", never the outcome. Penalties awarded keep their pre-kick alert.
> A4. T3 rarity: T3 requires a real trigger, a high-stakes set piece or a table swing; max 1 per night; never from leverage alone. fast_transition becomes model-input only (non-alerting) unless a much stricter version is justified on validation. Resolve the logged early-T3 (1:36 JPN–ESP) through these rules, not by hand-tuning on the demo night.
> A5. Tournament calibration set: check the registry. If WC 2018, Euro 2020, AFCON 2023 and Copa América 2024 are in neither train nor test, use them as a "tournament validation" set: a) re-calibrate M-Danger on it (fix the club->tournament over-prediction); b) tune engine thresholds on their simultaneous group-final nights: price per mode, tier margins, matchLevRef (widen the grid, the old optimum was at the edge) and tableLevRef (no longer provisional). Objective: maximise caught-before-screen recall on big moments, subject to <= 3 alerts per match, T3 <= 1 per night, 0 outcome-revealing alerts. If any of those tournaments are in train/test, stop and tell me.
> A6. Backtest re-run (test set once, after tuning): Metrics: alerts/match; precision (big moment within horizon); recall-in-advance (old metric); recall caught-before-screen (new metric, per persona stream delay); share of alert budget spent on high- vs low-stakes set pieces; outcome-revealing share; silent share; lift vs random alerts and vs both baselines (every-event, close-game); per-trigger counts and lead times; bootstrap CIs. Update M-Danger test metrics, the model card and the numbers registry. Re-export the demo signals/decisions.
> A7. Re-run all engine tests + golden scenarios S1–S11. Add tests for the head-start path, set-piece stakes, T3 rarity and fast_transition being non-alerting.
>
> PHASE B — Demo truthfulness
> B1. Deep links: "Watch the real moment" must point to the actual moment (goal/set piece/penalty), never to the alert time. If the alert's moment didn't happen, show no link. Verify second-half mapping = 3011 + period time (test with a real second-half alert). Re-list the three goal links (t=792, 3169, 3315) for me to spot-check.
> B2. CRC–GER: keep the button disabled ("Official highlights: link pending") until I confirm the FIFA+ URL in chat; then wire it.
> B3. Without-mode: label the 20/30/40 s generic-app delays as illustrative in the UI, STATE and README. Act 1 counters may only use counts derived from real event order and engine output.
> B4. Make sure the night's real high-stakes set pieces and the head-start moments produce visible engine-driven alerts in the demo (not hand-placed).
>
> PHASE C — Safety deploy (checkpoint, not a cut). Deploy the current app to Vercel now (server-side env only; verify no key in the client bundle; LLM-off fallback works). Record the URL in STATE. Redeploy after each later phase.
>
> PHASE D — Remaining slices, in full
> D1. Slice 12 LLM (Groq, model choice recorded in STATE): /api/profile-parse and /api/why with zod schemas, versioned prompts, rate limit, token caps, rule-then-LLM spoiler guard, eval sets (>= 20 cases each, pass rates in the registry). Story-mode texts pre-generated at build time; keyword/template fallbacks. Voice setup via the Web Speech API, hidden if unsupported.
> D2. Slice 13 story mode: Acts 0–3 driven by real engine decisions and exported numbers. Act 3 shows honest relative claims (lift, budget, 0% spoilers, caught-before-screen); never "0 moments missed".
> D3. Slice 14 sandbox in full: mode/source/profile changes recompute live; X-ray (bid vs price, decision log, Why?); learning loop (feedback -> price multiplier, visible effect); 9-game PL sandbox (2D); cricket lite channel with a cross-sport alert; voice setup. All reachable without breaking the story.
> D4. Slice 15 quality: Playwright smoke (story, switch, X-ray, Without/With, sandbox), visual snapshots, Lighthouse scores recorded, keyboard + reduced-motion pass, bundle analysis. Record real-device fps once I test on an Android phone.
> D5. Slice 16 final deploy + release tag.
> D6. Slice 17: complete README (problem + evidence, interview section waiting on my quotes, attention market, user journey with S1–S11, how it works, AI + model cards, results with honest reading, production design, rollout, limitations incl. corner-award approximation and illustrative Without delays, built-with-AI), 5 Mermaid diagrams exported to SVG, 2-minute video script, 200-word note draft (word-count checked; no unregistered numbers or quotes), submission checklist.
>
> At the end: list what's still waiting on me (interview quotes, link checks, CRC–GER URL, public repo, new key in Vercel).
> more polsihing that we will see later for now

**Deviations recorded:** (1) the earlier "don't cut scope" instruction is superseded by this plan's order; (2) work has gone straight to `main` with tags and no branch/PR per slice (CLAUDE.md §4 says one branch/PR per slice) and will continue so.

**Human-only tasks (cannot be automated):** revoke the old Groq key and create a new one; open the three Japan v Spain links and the Costa Rica v Germany FIFA+ link; make the repo public before submitting; run the fan interviews.

**A1 – Big-moment definition (FIXED before any tuning; do not change after seeing results).** For a followed team or linked stake, a *big moment* is any of: (a) a goal; (b) a penalty awarded; (c) a red card; (d) a high-stakes set piece (set-piece stakes score at or above the cutoff fixed in A2c); (e) a big chance: a shot with xG ≥ 0.3; (f) a table swing: |ΔP(qualify)| ≥ 0.10 within the horizon (the existing `tableMoveX` constant, unchanged).
- Vercel deploy done 2026-12-06. Note: the Vercel project is connected to the GitHub repo, so pushes to main redeploy. `GROQ_API_KEY` is set for Production only (sensitive).

---

## 10. Change request CR-2 (2026-12-06, human)

Quoted, recorded before implementation (CLAUDE.md §9). Parts 1-7 are reproduced in full; the closing quality-gate list is Part 7.

> CHANGE REQUEST — record in STATE.md first (quote this), then execute. Use the frontend-design skill. Show screenshots at every step.
>
> GOAL: A reviewer who lands on the site cold, with 60 seconds to spare, must instantly understand (1) the fan problem, (2) what Jaldi Aa does, (3) how to use the demo, and must think "this is the most polished submission I've seen". Today the page is dark, cluttered, unexplained, unresponsive and tells no story. Rebuild the UX/UI from scratch on the existing engine and data.
>
> PART 1 — ENGINE: real pre-moment alerts in the demo (no faking)
> 1. Diagnose why, on the Group E night, no alert fires BEFORE set pieces/pressure in the match the fan is watching (S1 "Nazar rakh" nudge), and why the visible alert came after a goal in the other match. Report the cause with evidence.
> 2. Fix it in the engine (not in the UI): S1: when watching match X, a T1 nudge for X's own high-stakes set pieces / penalties / sustained pressure (the stay rule must not suppress nudges about the match being watched). S4: for the other match, a T2 "Switch kar" fires at set-piece award / penalty award / dangerous pressure, i.e. BEFORE the kick or chance, using the measured lead times. Keep the post-event head-start "now" alerts, but in the story they are secondary.
> 3. Demo persona: a profile like "Multi-game fan, supports Japan, follows the table, wants to be called for set pieces" (equivalent to "Call me more"), applied through the real profile/price-multiplier path. Re-run the engine on the night and list every decision (time, match, trigger, tier, lead time to the moment, bid vs price).
> 4. Story mode spotlights 4–6 of THOSE real decisions (pick the clearest pre-moment ones; prefer real set pieces before goals or chances). Every alert shown must exist in the engine's output. Re-run the tests and the backtest if engine logic changed; update the registry.
>
> PART 2 — INFORMATION ARCHITECTURE (one long scrolling landing page + full-screen demo)
> Top nav (sticky, minimal): logo "Jaldi Aa ⚡" · How it works · Demo · Results · Sandbox · GitHub · README. Primary button on the right: "Watch the demo". Sections, in order: (1) HERO: headline "Never miss the moment that matters to you." Subline "An AI agent that watches every game you care about and calls you back to the screen just before something big happens." CTAs [▶ Watch the 90-sec demo] and [How it works]; a live mini-loop of TV + phone; badge row "Real World Cup 2022 data · Trained ML models · Live decision engine". (2) THE PROBLEM: one big stat "80% of fans use a second screen during live matches" (source link from STATE), three illustrated cards (texting in the watch-along and misses the goal; two games at once; multitasking, wants to stay hooked), one line "Today's alerts arrive after the moment, all equally loud, and often spoil it." (3) HOW IT WORKS: horizontal animated 5-step loop Perceive → Predict → Decide → Act → Learn, plus the 3 tiers as phone-notification chips. (4) THE DEMO: "Live it: World Cup 2022, Group E final night", "Japan v Spain and Costa Rica v Germany kick off together. You support Japan." (5) RESULTS: 3–4 big number cards from the STATE numbers registry only, plus methodology link; no unregistered numbers. (6) SANDBOX CTA full-width card "Make it yours — 9 Premier League games + an IPL chase…" [Open sandbox]. (7) FOOTER: GitHub, README, methodology, data credits, "No footage hosted — official FIFA links", "Design prototype for the Dream11 FDE assignment".
>
> PART 3 — THE DEMO STAGE: TV (~65%) and phone (~25%) side by side on one baseline, labels "YOUR TV — the match you're watching" / "YOUR PHONE — where Jaldi Aa reaches you". TV looks like a modern TV (thin bezel, glare, stand, standby LED; 3D pitch with 2D fallback; scorebug, CH badge, LIVE REPLAY bug; channel switch = static + OSD; TV-guide tabs with heat bar; PiP when the other channel heats up). PHONE looks real (frame, side buttons, dynamic island, status bar with match-clock time, signal/Wi-Fi/battery icons, home indicator; default screen = squad group chat or work app; alerts as real notification banners; T1 compact banner, T2 card with mini preview + countdown ring + [Switch to CH 2], T3 full-screen takeover with dimmed page + glow + "Jaldi aa!" caption + optional voice; haptics = shake + ripple rings). CONTROL DOCK: Play/Pause · speed 1×/4×/16× · timeline with markers and tooltips · [Without Jaldi Aa | With Jaldi Aa] · [X-ray] · [? Guide]. "YOU ARE" persona chips: Watching Japan, texting friends / Busy at work / In a meeting / Asleep (wake me). GROUP TABLE compact live card under the TV with the 10,000-simulation explainer. PREFERENCES in a right slide-over drawer "Tell the AI what you care about" (text + mic, example chips, parsed-profile preview). X-RAY as overlay panel on the stage (bid-vs-price gauge per game; grouped, deduplicated, newest-first log; plain-words Why per alert). STORY NARRATION: cinema-subtitle caption bar + coach-marks, auto-pause on each spotlighted decision; steps The night → Without → With → Results; progress dots, Back/Next, arrow keys, Skip.
>
> PART 4 — ONBOARDING TOUR (first visit): driver.js (or react-joyride), 6 steps, skippable, re-openable via "? Guide"; "tour seen" in localStorage (try/catch). Steps: TV; phone; press play and watch alerts arrive BEFORE big moments; the other channel heats up; X-ray; tell the AI what you care about.
>
> PART 5 — VISUAL SYSTEM (LIGHT THEME, premium): warm off-white page (#FAF9F6-ish), white cards, ink text (#0E0E10), hairline borders, soft large shadows on TV and phone only; one accent, a vivid live red-orange for T3 and the primary CTA; tier colours T1 calm blue, T2 amber, T3 red; team colours as small accents. Type: condensed sports display (Big Shoulders / Anton / Bebas Neue) for headlines and scorebugs; Inter or Geist for UI; tabular numerals. Motion: Motion (framer-motion) for UI/layout, GSAP for the story timeline and hero loop, Lenis optional; purposeful, respects prefers-reduced-motion. Components: shadcn/ui primitives (Drawer, Tooltip, Toggle Group, Dialog), Lucide icons, Sonner optional. 8-pt grid, max width ~1280, 12/16/24 radius, ≤2 font sizes per card, no text walls (≤2 lines per explainer). TV and phone screens stay dark inside.
>
> PART 6 — RESPONSIVE: breakpoints 1440 / 1024 / 768 / 390. ≥1024 TV and phone side by side; 768 TV on top, phone beside it, smaller; 390 TV then phone stacked, dock sticky at the bottom, X-ray and preferences as bottom sheets, hero CTA visible without scrolling. No horizontal scroll at any width.
>
> PART 7 — QUALITY GATE: Playwright screenshots of hero, problem, how it works, stage (Without), stage (With, T2 visible), T3 takeover, X-ray, drawer, tour step 1, results, footer at 1440, 1024 and 390; look at every screenshot and fix clutter/overlap/misalignment; show the final set. Cold-visitor test: the 5 things a first-time reviewer sees in the first 10 seconds, each understandable in ≤2 lines. Lighthouse (mobile): performance ≥ 85, accessibility ≥ 95, record actual numbers in STATE. All engine tests pass; a test asserts every story alert id exists in the engine's decisions. Deploy to Vercel, update STATE, commit (no co-author line), push.

**Assistant notes on the change request (recorded up front, not yet decisions):**
- Supersedes parts of CLAUDE.md §7 (dark live-broadcast direction → light page with dark TV/phone screens). CLAUDE.md is the rulebook; this is the human's explicit later instruction, so it is followed and CLAUDE.md §7 is to be updated to match.
- "80% of fans use a second screen" must have a source in STATE › Sources before it is shown; "0% spoilers vs 81%" and "~half the alerts" must exist in the Numbers registry before they are shown. If a number is not registered it is shown as TBD or dropped (CLAUDE.md §1.1).
- New dependencies requested (driver.js, framer-motion, GSAP, shadcn/Radix primitives, Lucide): to be pinned and checked against the 1.5 MB gzipped JS budget; heavy ones lazy-loaded.

**CR-2 quality gate result (2026-12-06).** Cold-visitor test, the first 10 seconds at 1440 px (hero above the fold):
1. Headline "Never miss the moment that matters to you." → what it promises.
2. Subline → an AI agent that watches your games and calls you back *before* the big moment.
3. Live loop of TV + phone: a "Switch kar" card lands on the phone while the TV plays → what an alert looks like.
4. Primary CTA "Watch the 90-sec demo" (red, left) → what to do next.
5. Badges "Real World Cup 2022 data · Trained ML models · Live decision engine" → it is built on real data and models, not a mock.
Deviation: on mobile the dock is sticky as requested, so it covers the bottom ~123 px of the viewport while scrolling the stage.

---

## 11. Change request CR-3 (2026-12-06, human)

Quoted, recorded before implementation (CLAUDE.md §9). The human attached a README draft (pasted in chat) and two screenshots of the live site (problem section; demo stage during the story showing "With Jaldi Aa · Watching both games for you…").

> bro theres changes i want
> [README draft pasted]
> somehting like this readme i want like i want more larp words witch will catch attention of reviewrs as they want agentic words and human in the loop reinforcement learinig etc like that
> simialrly
> based on that make change in website
>
> ill be honest im liking the current one a lot compared to the last one but few changes must
> ive attached a a scrrenshot no story there like thats the most imp and catchy part why the problme we solve and we completely miss it to make it good
> with more attention to detail like
>
> texting in watchalong whatis that someone might be using [hone to watch reels when match is getting boring as everyone has lost the attention span nowadays
> so long games become boring so its important to have somehting whchi brings backs the attention to the game thts one of the main problem sports is facing so include somthing like this in readme too
> so like inlcude some graphics or something in the ui too like artwork or idk what goes there u think and do it but not too much space taking
> also attached another ss
> see there first of all at top play the story part many of them are just
> With Jaldi Aa
>
> Watching both games for you…
>
> then guide button should be working directly without presseing if person is visiting first time there for him to understand what we cooking|
>
> then personalise with ai good feature is just hidden in corner bro no one is gonna give attention to it think more what can be done
> then in my opinion there should be more alert just 3 per game seems too low even a casual wold put atleast 6 7 alert per match u think abt this too
>
> do these things

**Assistant notes (recorded up front):**
- README/site wording: agentic / human-in-the-loop language is used **only where it is true of the code**. The learning loop is an online, bounded update of the fan's price from explicit feedback (a reward signal from the human); it is described as human-in-the-loop feedback learning, **not** as a trained reinforcement-learning policy (CLAUDE.md §1.2: no fabricated facts).
- The attention-span / short-form-video framing needs a source before any number about it is shown; without one it is stated as the product's framing, not as a statistic.
- Alerts per match: the ≤3/match cap was a calibration constraint (CR-1 A5), not a law. Proposed: an **alert-appetite** setting chosen by the fan (Big moments only / Balanced / Keep me hooked), each preset calibrated on the tournament-validation nights to a target alerts/match (hooked ≈ 6–7 per the human), evaluated once on test; the demo persona defaults to "Keep me hooked". Notification-fatigue source (40% opt out at 3–6 alerts/week) is kept in README as the counter-argument, which is why it is a choice.

## 12. Change request CR-4 (2026-12-06, human)

Quoted, recorded before implementation. The human attached a screenshot of the live demo section (brief panel at the top of the stage, "New here?" story prompt, TV and phone below).

> not liking this
> that ai agent looks wasteful and it sjhould not be at the top when some one clciks on take me to demo
> demo so put it beloow the timeline bar
> and by default guide me steps should be done as soon as i land on the demo page
> other than that include
> this make change u will understnad where ot change this
> Today's alerts arrive after the moment, all equally loud, and often spoil it. Jaldi Aa calls you back before it happens.
> Jaldi Aa ("come quick!", what every Indian fan yells from the TV room) this include there giving it a personal touch
>
> in that part above that where we have 3 images
> change 1st comment to include Scrolling reels in the lull or texting on phone or watchalong chat u manage how it iwll look good
>
> Two games, one table
> this to mutple sports at the same time too like ipl and ucl match like that idk u decide
>
> do these please rest looks decent
>
> and end is just results etc
> [pasted: the results table — Setting / Calls a match / Caught before your screen / Calls about a real big moment / Spoilers]
> remove this these looks unimpressive on a website
> nothing catchy killer end you do semthing with that too but not entire page for that a line would work
> u decide that

**Assistant notes:** the brief panel moves below the dock (timeline bar); the guide starts on every arrival at the demo in a new browser session (sessionStorage), not only on the very first visit ever; the results section becomes one headline line built from registered numbers (appetite.json), with the full table kept in the README and reports; the cross-sport card is a scenario (no statistic), so it needs no source.
