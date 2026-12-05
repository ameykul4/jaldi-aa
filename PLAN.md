# PLAN.md — Jaldi Aa, slice-by-slice build plan

> Read `CLAUDE.md` (rules) and `STATE.md` (truth) before every slice. `STATE.md` overrides this file when they disagree.
> Each slice lists: **Goal · Inputs · Tasks · Outputs · Acceptance criteria · Tests · Risks/notes**.
> Priority tags: **[MUST]** core story · **[SHOULD]** strong polish · **[LITE]** in scope, minimal, not in video.

---

## Context recap (why this exists)

**Problem statement.** Fans juggle several live games, a second screen and their own lives — but nothing manages their attention across all of it. Today's alerts come from separate apps, after the moment, at the same volume for everything. So fans either drown in pings they don't care about, or miss the moments they do.

**How might we** get a fan to the right screen at the right moment — across every game they care about — without ever spamming them?

**Root causes we fix:** alerts are (1) after the moment, (2) the same for everyone, (3) per-app/per-game, (4) context-blind, (5) all look/sound the same, (6) ignore stream delay.

**Five original ideas:** (1) foresight not hindsight, (2) personal leverage across all games and sports, (3) table leverage (other games that move your team), (4) your stream delay is your head start (spoiler-safe), (5) a signal you recognise without looking (tiers + "Jaldi aa!" voice) with silence as the default.

**Demo:** "Match Night" living room — TV with channels (3D data broadcast from real 360 data), heat ticker, PiP, live Group E table; phone in hand with tiered sticker alerts; X-ray reveals the engine; Without/With toggle; story mode Acts 0–3; sandbox.

---

## Critical path & suggested order

```
S0 → S1 → S2 → S3 → S4 → S5 ─┐
                    S6 ──────┼→ S7
          S8 → S9 → S10, S11 ┤
                    S12 ─────┼→ S13 → S14 → S15 → S16 → S17
```
- S6 (engine) can start after S2 (needs schema) using fixture signals; finalise after S5.
- S8 (design system) can run in parallel with S3–S5.
- Fan interviews (human) run in parallel from day 1.

**Cut order if late:** 3D hero → 2D TV · voice setup → typed only · cricket lite → drop · 9-game sandbox → drop · learning loop → describe only.
**Never cut:** problem act, silence, decision log/X-ray, backtest numbers, working deployed link.

---

## Slice 0 — Repo bootstrap & guardrails [MUST]

**Goal.** A clean monorepo with rules, state, CI and tooling so every later slice is safe and reproducible.

**Inputs.** `CLAUDE.md`, `STATE.md`, `PLAN.md`, `README.md` skeleton, `SUBMISSION.md`.

**Tasks.**
1. Create layout per `CLAUDE.md §3`. Place the five docs at repo root.
2. `pipeline/`: `uv init`, deps (pandas, polars, pyarrow, scikit-learn, lightgbm, matplotlib, pydantic/pandera, requests, tqdm, pytest, ruff, mypy). `jaldi/` package skeleton with empty modules.
3. `packages/engine/`: TS package with vitest, strict tsconfig.
4. `app/`: Next.js (App Router, TS, Tailwind, ESLint). Placeholder page "Jaldi Aa — coming soon".
5. Root task runner (`justfile` or `Makefile`): `setup`, `data`, `features`, `train`, `signals`, `backtest`, `export`, `test`, `lint`, `dev`, `build`.
6. `.gitignore` (raw data, `.env*`, caches, large outputs), `.env.example` (LLM key name only).
7. CI workflow: Python lint/type/test; TS typecheck/lint/test/build.
8. `docs/research/interviews.md` template (from `SUBMISSION.md`) and `docs/research/evidence.md` (copy of STATE sources).
9. Licence/attribution file `ATTRIBUTION.md` (StatsBomb, Cricsheet, fonts, sounds, Rive assets).

**Outputs.** Repo skeleton, CI green, task runner.

**Acceptance criteria.** `just setup && just test && just lint && just build` succeed locally and in CI. No secrets committed.

**Tests.** Trivial placeholder tests in each package pass.

---

## Slice 1 — Data acquisition & audit [MUST]

**Goal.** Download exactly the data we need, reproducibly, and produce an audit that confirms (or corrects) every data assumption **before** modelling.

**Inputs.** StatsBomb open-data repo (raw GitHub URLs), Cricsheet downloads.

**Tasks.**
1. `jaldi/ingest/statsbomb.py`: downloader with local cache (`pipeline/data/raw/statsbomb/...`), retry, checksum, resumable. Functions: `competitions()`, `matches(cid, sid)`, `events(match_id)`, `lineups(match_id)`, `three_sixty(match_id)`.
2. Build `competition_registry.csv`: id, season, name, gender, n_matches, has_360, **split** (`train` | `test` | `demo` | `sandbox` | `exclude`).
   - `test`: FIFA World Cup 2022 (43/106), UEFA Euro 2024 (55/282).
   - `train`: men's club competitions with event data (incl. PL/La Liga/Serie A/Ligue 1/Bundesliga 2015/16 and other men's club seasons). Decide on old/historic seasons (e.g. 1970s single matches) — likely `exclude` for training due to different era/coverage; record decision.
   - Women's competitions: `exclude` from training v1 (record decision; optional later experiment).
3. Locate **Costa Rica v Germany** (WC 2022) `match_id`; confirm both Group E matches share date/kick-off; download events + lineups + 360 for both.
4. Download events for all `train`/`test` matches (not 360). Log total size and time.
5. PL 2015/16 final day (2016-05-15): download events for the 9 matches (sandbox, no 360).
6. Cricsheet: download IPL JSON archive; select **one** match with a close last-over finish for the cricket lite channel; record choice + reason in STATE. Confirm whether per-ball timestamps exist (assumption: they don't).
7. **Audit report** `pipeline/reports/01_data_audit.md`:
   - counts per split (matches, events, goals, shots, penalties, red cards),
   - event type inventory and frequencies,
   - field availability matrix (timestamp, location, end_location, xG, play_pattern, possession id, under_pressure, etc.),
   - **whether VAR/review events exist** (search event types/qualifiers; report evidence — do not assume),
   - 360 coverage for demo matches (frames, players per frame, visible area),
   - **live-parity matrix**: each field → live-available yes/no with reasoning (cite Hudl/Sportradar docs in STATE sources),
   - known data quirks (period timestamps reset, stoppage time handling, own goals, penalties in shootouts n/a in group stage).
8. Find FIFA+ official highlights URL for Costa Rica v Germany (human may need to provide); record in STATE.

**Outputs.** Raw cache (git-ignored), `competition_registry.csv`, audit report, STATE updated (IDs, URLs, decisions, numbers).

**Acceptance criteria.** Audit report exists with real computed numbers; both demo match IDs confirmed; splits recorded; open questions 4–6 answered or explicitly escalated.

**Tests.** Downloader unit tests with mocked HTTP; registry schema test.

**Risks.** Large download → download events only, 360 only for demo; parallelise politely; cache.

---

## Slice 2 — Canonical schema, normalisation & adapters [MUST]

**Goal.** One canonical event format and a source-agnostic ingestion layer, so the same downstream code runs on replayed open data today and a live feed in production.

**Tasks.**
1. **Canonical event schema** (`jaldi/normalize/schema.py`, pydantic + Parquet schema):
   `event_id, match_id, seq, period, t_period_s, t_match_s, minute, second, type, subtype, team_id, team_name, player_id, player_name, x, y, end_x, end_y, xg, outcome, play_pattern, possession_id, is_set_piece, card, is_goal, is_own_goal, is_penalty, raw_ref, version, deleted`.
   - Coordinates normalised so each team attacks left→right (StatsBomb already provides team-relative direction; verify and document).
   - `t_match_s` continuous clock (period 2 starts at 45:00 match time; document stoppage-time handling).
2. **Match state reducer** (`jaldi/normalize/state.py`): from ordered events produce state snapshots: score, red cards per team, minute, possession team, last set piece, subs used.
3. **SourceAdapter protocol** (`jaldi/adapters/base.py`): `async def stream() -> AsyncIterator[EnvelopedEvent]` where envelope = `{op: "add"|"amend"|"delete", event, received_at}`.
   - `ReplayAdapter`: streams a match's canonical events at real timing × speed factor; supports synchronising multiple matches on one wall clock (simultaneous kick-off); can inject a scripted correction (e.g. delete a goal) for testing.
   - `LiveFeedAdapter` (stub + docs only): mapping table from a generic live-feed payload (fields as documented by Hudl/Sportradar: event type, x/y, match situation) → canonical schema. Not called in the demo. Explicitly labelled "production path".
4. **Corrections handling:** downstream consumers keyed by `event_id` + `version`; deletes roll back state (unit-tested).
5. Normalise all `train`/`test`/`demo`/`sandbox` matches → `pipeline/data/canonical/*.parquet`.
6. Data validation (pandera): types, ranges (x∈[0,120], y∈[0,80]), monotonic `seq`, period ∈ {1,2,(3,4,5 only if extra time)}.

**Outputs.** Canonical Parquet, adapters, validation report `02_normalisation.md`.

**Acceptance criteria.** All selected matches normalise without validation errors (or errors are listed and justified). Replay of both Group E matches on one clock reproduces final scores 2–1 and 2–4. Injected goal deletion correctly reverts score.

**Tests.** Schema tests, state reducer tests (goals, own goals, red cards), replay timing test (speed factor), correction rollback test, two-match clock sync test.

---

## Slice 3 — Features & labels [MUST]

**Goal.** Time-series features describing momentum and build-up, plus leak-free labels.

**Tasks.**
1. **Sampling grid:** for each match, snapshot every `Δ = 5 s` of match time (configurable) and at every event; features computed from events with `t <= t_now` only.
2. **Feature registry** (`jaldi/features/registry.py`) — each feature: name, description, window, `live_available`, source fields. Initial set (per team, plus differences):
   - Game state: minute, score diff (team perspective), red cards each side, is_second_half, stoppage-time flag.
   - Momentum windows (60 s / 120 s / 300 s): final-third entries, box entries, shots, xG sum, corners won, dangerous free kicks (free kick in final third), ball recoveries in opponent half, pressures (if live-available — decide in audit), possession share, passes completed in final third.
   - **Build-up / counter-attack:** current possession: duration, start zone, max x reached, **ball progression speed toward goal** (Δx / Δt over the possession), number of progressive actions; flag "fast transition" (recovery in own half then progression speed above threshold). Validate against StatsBomb `play_pattern = From Counter` as a sanity check (not as a feature — that label is post-hoc).
   - Set-piece state: set piece awarded and not yet taken (time since award), type (corner / free kick zone / penalty).
   - Win-probability trend (added after Slice 4 model exists — slope of WP over last 120 s).
3. **Labels:** `goal_for_team_next_60s`, `goal_for_team_next_120s`, `shot_for_team_next_30s`; match result (H/D/A) for the result model.
4. Leakage audit: assert no feature uses events after `t_now`; assert label windows do not overlap features.
5. Output `pipeline/data/features/{split}.parquet` + `03_features.md` (feature list, base rates, correlations, class balance).

**Acceptance criteria.** Registry complete; training code refuses `live_available=false`; leakage tests pass; base rates reported.

**Tests.** Window computation unit tests on synthetic event streams; counter-attack detector tests; leakage test.

---

## Slice 4 — Models [MUST]

**Goal.** Two calibrated, honest models with model cards.

**Models.**
- **M-Danger:** P(goal for team in next 60 s) (and 120 s variant). LightGBM binary classifier on Slice 3 features.
- **M-Result:** P(win/draw/loss) in-play from minute, score diff, red cards, momentum (xG windows). Multinomial logistic regression baseline + LightGBM; pick by validation log-loss.

**Tasks.**
1. GroupKFold by match on `train`; hyper-parameter search (small, time-boxed); early stopping.
2. Calibration (isotonic vs sigmoid, choose on validation).
3. **Baselines:** base rate; heuristic (e.g. danger = set-piece/box-entry rule); minute-and-score-only result model.
4. Evaluate on `test` (WC 2022 + Euro 2024) **once** at the end: Brier, log-loss, ROC-AUC, PR-AUC (danger), reliability plots, metrics by minute bucket.
5. Feature importance (gain + SHAP summary if time).
6. Export models (`pipeline/models/*.txt|.joblib`) + `docs/model-cards/m_danger.md`, `m_result.md`.
7. Record all metrics in STATE Numbers registry.

**Acceptance criteria.** Both models beat their baselines on validation and test (if not, report honestly and adjust); calibration plots saved; model cards complete.

**Tests.** Training reproducibility (same seed → same metrics within tolerance); model loads and predicts on fixture.

---

## Slice 5 — Signals, triggers & table simulation [MUST]

**Goal.** Turn models into per-second signals the engine consumes, including table leverage for Group E.

**Tasks.**
1. **Per-second signal timeline** for each demo/sandbox match: `t, wp{home,draw,away}, danger{team}, imminence, leverage{team}, triggers[], confidence`.
   - **Leverage** = expected |ΔWP| over the next horizon: `Σ_outcomes P(outcome) × |WP(after) − WP(now)|` with outcomes {home goal, away goal, none} from M-Danger rates and WP(after) from M-Result.
   - **Triggers** (rule-based, live-available): set piece awarded (corner / free kick in final third / penalty), red card, stoppage time in a one-goal game, fast transition detected, sustained pressure (window threshold). VAR trigger **only if** Slice 1 proved such events exist.
2. **Group E table & Monte Carlo** (`jaldi/table/`):
   - Pre-round standings computed **from the data** (all Group E matches before 2022-12-01) — not typed by hand.
   - Tie-breakers per FIFA WC 2022 regulations (verify; record in STATE).
   - At each second: simulate remaining time of both matches using per-team goal rates (from M-Danger / M-Result-implied rates), N=10,000 seeded sims → P(qualify) per team, P(finish 1st/2nd).
   - **Table leverage** per team = expected |ΔP(qualify)| from the next goal in *either* match.
3. **Video sync map** for Japan v Spain: `video_t = 141 + t_period_s` (P1), `3011 + t_period_s` (P2). Verify on the three goals (11', 47', 50' match minutes) by computing their video times; human spot-checks two of them on YouTube; record in STATE.
4. **360 export for 3D TV:** per event frame → player positions (team, x, y) + ball location; downsample; interpolation hints. Size budget per match JSON ≤ 3 MB gzipped (split by halves if needed).
5. **Cricket lite** (`jaldi/cricket_lite/`): from the chosen Cricsheet match, synthesise ball times (realistic spacing, documented), compute rule-based signals: required runs/balls, "within one hit", batter milestone proximity (90s), hat-trick ball, last two overs of a close chase. No model.
6. **Sandbox export:** PL 2015/16 final day 9 matches → signals (same code, no 360; table: final PL standings positions relevant to stakes, e.g. 2nd place race — compute from data).
7. Export app JSON to `app/public/data/` with a manifest (`manifest.json`: files, hashes, schema version).

**Acceptance criteria.** Signal timelines for both demo matches; Group E qualification probabilities visibly swing at real goals (e.g. after Japan's goals and Costa Rica's goals) — plotted in `05_signals.md`; video-time mapping verified on goals; exports within size budget; manifest validates.

**Tests.** Leverage math unit tests; Monte Carlo determinism with seed; tie-breaker tests on constructed cases; exporter schema tests (JSON Schema shared with app).

---

## Slice 6 — Decision engine (TypeScript) [MUST]

**Goal.** A pure, deterministic engine that turns signals + profile + context into decisions, implementing every product rule.

**Interfaces** (`packages/engine/src/types.ts`):
- `FanProfile { entities: {type: 'team'|'player'|'competition', id, weight, polarity: 1|-1}[], linkedStakes, prefs {tiersEnabled, voice, wakeList}, streamDelayS {ott, cable, stadium}, budget {perMatch, perHour}, priceMultiplier }`
- `Context { mode: {kind:'watching', matchId} | {kind:'busy'} | {kind:'asleep'} | {kind:'meeting'}, dnd: boolean, source: 'ott'|'cable'|'stadium' }`
- `SignalFrame` (from Slice 5 JSON schema)
- `Decision { t, momentId, matchId, bid, price, parts {leverage, stake, imminence, catchability, cost}, tier: 0|1|2|3, action: 'none'|'nudge'|'switch'|'open', suppressedBy?: 'threshold'|'budget'|'cooldown'|'collision'|'stay'|'repeat'|'dnd', copyKey, spoilerSafe }`

**Logic.**
1. **Candidate moments:** from triggers and leverage peaks per match (moment id stable across ticks).
2. **PersonalLeverage:** Σ entity stake × leverage (match WP leverage for followed/rival teams; table leverage via linked stakes; player milestone for cricket lite).
3. **Catchability:** sigmoid of (time-to-moment + stream delay − switch time); unpredictable moments use the delay window.
4. **Price:** base by mode (watching < busy < meeting; asleep = wake list only) + current-game bid (stay rule) + recency penalty + budget pressure, × learned multiplier.
5. **Tier mapping** by margin `bid − price` with thresholds from config (calibrated in Slice 7 on validation).
6. **Guardrails:** collision window (1.5 s) picks max; cool-down; hysteresis; budgets; never repeat a moment; DND/meeting caps; one active alert.
7. **Learning update:** `not_worth_it` → multiplier ↑, `should_have_called` → ↓, bounded; pure function.
8. **Copy keys** (not text): engine outputs keys + slots; app/LLM renders text. Spoiler-safe flag enforced for post-event-in-delay-window alerts.

**Acceptance criteria.** Golden scenario tests **S1–S11** pass with hand-built fixtures; property tests: never two simultaneous alerts, budget never exceeded, no repeats, monotonicity (higher stake ⇒ bid not lower).

**Tests.** vitest unit + scenario + property tests (fast-check). 100% branch coverage on guardrails.

---

## Slice 7 — Backtest & evaluation [MUST]

**Goal.** Prove it works with real numbers vs baselines.

**Tasks.**
1. Define **big moments** (ground truth, from outcomes): goals in followed matches, goals that move a followed team's P(qualify)/table position by ≥ X, red cards in followed matches; for each persona.
2. **Personas** (3, aligned with interviews): night-owl football fan, office fan (busy mode), multi-game fan (watching one, following others).
3. Run engine over test matches (WC 2022 + Euro 2024, incl. simultaneous group finales where available) via a Node backtest runner using exported signals.
4. **Baselines:** "every event" app (alert on every goal/card/corner after it happens) and "close-game rule" (alert when margin ≤ 1 after minute 75).
5. **Metrics:** alerts per match; precision (alert followed by big moment within horizon); recall-in-time (big moments with an alert ≥ L s before); median lead time; spoiler rate; % of time silent.
6. Threshold calibration on **validation matches only**; final numbers on test.
7. Export charts + `07_backtest.md`; copy headline numbers to STATE registry; export `backtest.json` for the app's Act 3 and X-ray.

**Acceptance criteria.** All metrics computed and registered; Jaldi Aa vs baselines table; honest discussion of failure cases.

---

## Slice 8 — Design system & visual direction [SHOULD → MUST for UI score]

**Goal.** A distinctive, cohesive visual language before building screens. Use the **frontend-design** skill.

**Tasks.**
1. Mood: dark live-broadcast graphics; living room at night lit by the TV; team colours as ambient light.
2. Tokens: colour (base, surfaces, team ambient, **tier colours**: T1 cool, T2 amber, T3 hot), typography (a condensed broadcast display face + clean UI face, licensed/free), spacing, radii, elevation, motion durations/easings.
3. **Tier spec**: visual, motion, haptic pattern (visualised ripple), sound, copy template, sticker per moment type.
4. **Sticker set** (Rive or Lottie): whistle (penalty), flame (pressure), lightning (counter-attack), stopwatch (stoppage time), table-flip (your team moves), siren (T3), eyes (T1). Original artwork only.
5. Sound list (licensed/CC0 or generated): stadium ambience, tier chimes, "Jaldi aa!" voice line (record by human or generated TTS with rights), channel-switch sting.
6. Component inventory & states: TV frame, scorebug, channel OSD, ticker chip (heat levels), PiP, table rows, phone frame, status pill, alert cards T1–T3, X-ray overlay, timeline scrubber, toggle, results cards.
7. Accessibility tokens: reduced-motion variants, contrast checks.

**Outputs.** `app/styles/tokens.css` (or TS), `docs/design/design-system.md`, sticker assets, sound assets with licences in ATTRIBUTION.md.

**Acceptance criteria.** Static style-guide page `/styleguide` rendering every component state.

---

## Slice 9 — App shell & scene [MUST]

**Goal.** The "Match Night" scene skeleton with data loading and a master clock.

**Tasks.**
1. Layout: living-room scene — TV (left/back, large), phone (front-right, slight 3D tilt via CSS perspective), controls bar (Without/With, X-ray, play/pause/speed, timeline). Mobile: stacked, phone first.
2. **Master clock** store (Zustand): match time, speed, play/pause, seek; drives everything.
3. Data loader: manifest → lazy-load signals/360/backtest JSON; schema validation (zod) on load.
4. Engine in a **Web Worker**: receives frames/context/profile, returns decisions; deterministic replay for story mode.
5. Channel model: CH1 JPN–ESP, CH2 CRC–GER (+ sandbox/cricket channels later); current channel in state.
6. Ticker (other channels: score + heat from bid), live Group E table (rows animate on change), timeline with alert markers.
7. Error boundaries and loading states.

**Acceptance criteria.** Scrubbing the timeline updates scores, table and ticker heat correctly; worker returns decisions consistent with engine tests.

---

## Slice 10 — 3D data-broadcast TV [MUST (2D fallback MUST), 3D SHOULD]

**Goal.** A TV that looks like a broadcast, built from real data.

**Tasks.**
1. **2D renderer first** (canvas/SVG): pitch, players from 360 frames, ball with trail, event highlights (shots, set pieces). This is the fallback and the sandbox renderer.
2. **3D renderer** (React Three Fiber): pitch mesh with stripes and lines, broadcast-style camera (elevated side view, gentle follow of ball), players as team-coloured tokens, ball trail, shot arcs; interpolation between 360 frames (ease, cap speed); label "Reconstructed from real tracking snapshots".
3. Broadcast overlay: scorebug, clock, channel number OSD, "LIVE" bug styled as ours (not a broadcaster's).
4. Channel switch transition (static/flicker + sting), PiP preview of the other channel when it heats up.
5. Capability detection → 2D fallback; reduced-motion → static camera.
6. Perf: instancing, frame budget monitoring, lazy-load three.js bundle.

**Acceptance criteria.** Both matches render through full time; goals visibly play out at the right timestamps; 60 fps target on mid-range device (record measured fps in STATE); fallback works.

---

## Slice 11 — Phone & alerts [MUST]

**Goal.** The hero: tiered alerts that feel premium and are recognisable without reading.

**Tasks.**
1. Phone frame with a status-bar pill that alerts grow from (original design, no OS clone/logos); screens: squad chat / watch-along chat (scripted, original content), work app (busy mode), lock screen (asleep).
2. **T1 Nazar rakh:** eyes sticker peeks, soft ripple, single haptic visual.
3. **T2 Switch kar:** rich card — live mini-preview of other match, heat meter, moment sticker, **head-start countdown ring** ("~Ns before it reaches your screen", from configured stream delay), primary action "Switch to CH2" / "Watch now".
4. **T3 JALDI AA:** room dims, phone flares (brightness), edge light around the screen, big animated eye, strong ripple, voice line (if sound on), swipe/tap "Take me there".
5. Actions: switch channel in-app; **"Watch the real moment"** for JPN–ESP → open `https://www.youtube.com/watch?v=DtzlyXc56f4&t=<mapped−10>s` in a new tab; CRC–GER → FIFA+ highlights link.
6. **"Why?"** sheet on every alert: engine parts rendered as plain language (LLM text from Slice 12, with template fallback).
7. Without-mode notifications: generic grey stack from "Score app / Streaming app / Football app", arriving **after** events.

**Acceptance criteria.** All tiers render with correct triggers from engine decisions; deep links open correct timestamps; reduced-motion variant; captions for voice.

---

## Slice 12 — LLM services [MUST for profile+why, LITE for voice]

**Goal.** AI that is visible and safe.

**Tasks.**
1. `POST /api/profile-parse`: free text (Hinglish/English) → `FanProfile` JSON (zod schema). Examples: "Japan supporter, can't stand Germany, wake me only for goals that change qualification".
2. `POST /api/why`: engine decision parts + match context → one-sentence explanation, spoiler-safe.
3. Spoiler guard: deterministic check (no score/outcome tokens for flagged alerts) + LLM classifier fallback.
4. Prompts versioned (`app/lib/prompts/*.md`), temperature low, max tokens capped.
5. Rate limit per IP, input length cap, timeouts, provider abstraction (Anthropic/OpenAI per STATE).
6. **Caching:** all story-mode texts pre-generated at build time and stored as JSON; live calls only in sandbox.
7. **Fallbacks:** keyword parser + preset profiles; template "why" strings.
8. **Eval sets:** 20+ profile-parse cases (incl. Hinglish, rivals, ambiguous), 20+ why cases; script reports pass rate; record in STATE.
9. Voice [LITE]: browser Web Speech API (where supported) → same parse endpoint; hidden when unsupported.

**Acceptance criteria.** Eval pass rates recorded; app works with API key removed (fallbacks); no key in client bundle (verify).

---

## Slice 13 — Story mode (Acts 0–3) [MUST]

**Goal.** A 2.5–3 minute guided narrative that shows problem → solution → proof.

**Beats.**
- **Act 0 — Cold open (≈10 s):** "Two games. One group. One phone." (exact copy finalised with human).
- **Act 1 — Without (≈45 s):** grey room; generic notifications pile up after events; fan misses the moments he cares about (computed list from backtest for the demo persona); counters: alerts received, moments missed, spoilers.
- **Act 2 — With Jaldi Aa (≈90 s):** colour returns; mostly silence (log: "stay quiet"); scenario cards appear only when they trigger naturally: S4 switch (other game's moment), S6 table leverage (your team's qualification swings), S2 busy-mode T3, S9 collision resolution, S11 silence; at the payoff, tap → channel switch → moment plays in 3D → "Watch the real moment" link offered.
- **Act 3 — Results (≈30 s):** side-by-side counters (computed for this night) + backtest headline chart (computed over test set).
- GSAP master timeline synced to the master clock; skip/next/prev controls; keyboard support; progress indicator.

**Acceptance criteria.** Story plays end-to-end without interaction; every number shown is from exported JSON; persona and scenario cards match engine decisions (not scripted text that could drift).

---

## Slice 14 — Sandbox & secondary features [SHOULD + LITE]

**Goal.** Let reviewers play and prove it's a real engine.

**Tasks.**
1. Free play on the Group E night: change mode, followed teams/rivals (typed → `/api/profile-parse`), stream source, drag timeline → decisions recompute live in worker. [SHOULD]
2. **X-ray mode:** ticker chips show bid vs price; decision log drawer; "Why?" everywhere. [MUST — may land in Slice 11/13]
3. **Learning loop [LITE]:** feedback buttons on alerts update the price multiplier; show effect on next decisions.
4. **9-game sandbox [LITE]:** PL 2015/16 final day, 2D TV, 9-channel ticker; same engine.
5. **Cricket lite channel [LITE]:** one IPL match on a parallel clock; rule-based signals → cross-sport alert (e.g. milestone / last-over equation); cricket broadcast layout (scorebug, over strip, required rate) — no 3D.
6. **Voice setup [LITE]:** mic button on profile input (Slice 12).

**Acceptance criteria.** Each feature works independently and never breaks story mode; lite features are reachable from a "More" menu and clearly labelled.

---

## Slice 15 — Quality: tests, performance, accessibility [MUST]

**Tasks.** Playwright smoke (load, play story, switch channel, open X-ray, toggle Without/With); visual snapshots of key states; Lighthouse (perf/a11y/best practices) with scores recorded; device test matrix (desktop Chrome/Safari/Firefox, Android mid-range, iPhone); reduced-motion pass; keyboard pass; bundle analysis; error/empty states; offline-ish behaviour (static data cached).

**Acceptance criteria.** Smoke tests green in CI; Lighthouse ≥ 90 perf on desktop, ≥ 75 on mobile (record actuals); no console errors.

---

## Slice 16 — Deploy [MUST]

**Tasks.** Vercel project; env vars (LLM key server-side only); caching headers for `/data`; custom domain optional; cold-start test from incognito on desktop and phone; verify no key in client; uptime check before submission; freeze a release tag.

**Acceptance criteria.** Public link loads in < 3 s on desktop; story runs; LLM-off fallback verified; link recorded in STATE.

---

## Slice 17 — README, diagrams, video, note, submission [MUST]

**Tasks.**
1. Complete `README.md` from the skeleton (all sections, real numbers from STATE, real quotes from interviews).
2. **Architecture diagrams** (Mermaid sources in `docs/architecture/`, exported SVG for README): (a) demo architecture, (b) production architecture at Dream11 scale, (c) data/ML pipeline, (d) decision flow, (e) user journey.
3. 2-minute video script + recording (story mode + brief X-ray + sandbox + a brief click-through to the official YouTube link — no re-uploaded footage).
4. 200-word note from `SUBMISSION.md` template (word-count check).
5. Submission package: one PDF/doc with links (app, video, repo, README) + the note; final checklist in `SUBMISSION.md`.

**Acceptance criteria.** README renders correctly on GitHub; every number has a registry entry; note ≤ 200 words; checklist complete.
