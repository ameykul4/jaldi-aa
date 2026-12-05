# CLAUDE.md — Jaldi Aa Rulebook

> Claude Code reads this file automatically. These rules are **binding** for every slice.
> If a rule blocks you, stop and ask — do not silently work around it.
> The single source of truth for decisions and current status is **`STATE.md`**. Read it before every slice. Update it after every slice.

---

## 0. What we are building (one paragraph)

**Jaldi Aa** is a match-day attention companion designed as a feature inside Dream11. It watches every live game a fan cares about, predicts what is *about to* matter **for that fan**, and gets them to the right screen in time — through a tiered alert ("Nazar rakh" → "Switch kar" → "JALDI AA") — and otherwise stays silent. The submission is a deployed web demo that **simulates a real match night** (FIFA World Cup 2022, Group E finale: Japan v Spain and Costa Rica v Germany, played simultaneously) using **real historical event data**, **trained models**, and a **live decision engine**, plus a README, video and a 200-word note for the Dream11 FDE internship assignment.

Evaluation criteria we optimise for (in priority order when time is short):
**Execution > Problem Identification > Understanding of Sports Fans > UI & Design > Use of AI > Creativity & Originality.**
All six must be top-notch; the order only decides what gets cut first.

---

## 1. Non-negotiables (never break these)

1. **No fabricated numbers.** Every metric shown in the UI, README, video or note must be computed by code in this repo and recorded in `STATE.md › Numbers registry` with the script that produced it. If a number is not yet computed, show a placeholder (`TBD`) — never a guess.
2. **No fabricated facts.** Any claim about the world (stats, product facts, latency figures) must have a source URL listed in `STATE.md › Sources`. If you can't source it, don't write it.
3. **No fabricated fan quotes.** Interview quotes come only from `docs/research/interviews.md`, entered by the human.
4. **Live-parity rule.** Models may only use features that a commercial **live** football feed provides (event type, x/y location, timing, team, player, xG, cards, set pieces, substitutions, score/clock). **StatsBomb 360 freeze-frames are presentation-only** (3D TV animation). Every feature in the feature registry carries `live_available: true|false`; training code must refuse `false` features.
5. **No leakage.** Labels are computed from the future; features only from the past (strictly `t_event <= t_now`). Splits are **by match**, never by row. The World Cup 2022 test set is never used for tuning.
6. **Footage rights.** Never download, re-host, embed-rip or screen-capture-and-re-upload match footage. Real footage appears **only** as an outbound deep link to official sources:
   - FIFA official YouTube full match Japan v Spain (`DtzlyXc56f4`) with `&t=` timestamps.
   - FIFA+ official highlights page for Costa Rica v Germany (URL to be confirmed in Slice 1 and recorded in `STATE.md`).
   - **Never** use unofficial re-uploads (e.g. the unofficial Costa Rica v Germany upload found during research).
7. **No brand impersonation.** "Today's apps" in the demo are generic: "Score app", "Streaming app", "Football app". No real third-party logos, names or UI clones. Dream11 is referenced as the host product context only — no Dream11 logo unless the human explicitly provides one and approves.
8. **Secrets.** API keys live only in server-side env vars (`.env.local`, Vercel env). Never in client bundles, never committed. `.env*` is git-ignored. Public endpoints that call an LLM are rate-limited and token-capped.
9. **The demo must never break for a reviewer.** No login, no API key needed by the reviewer, every LLM-dependent feature has a cached/preset fallback, and the core story runs fully from static pre-computed JSON.
10. **Data licences.** StatsBomb Open Data: non-commercial use under their user agreement, attribution required. Cricsheet: Open Data Commons Attribution. Credit both in the app footer and README.
11. **Update `STATE.md`** at the end of every slice (status, decisions, changes, numbers, open questions). A slice is not done until `STATE.md` is updated.

---

## 2. How to work a slice

1. Read `STATE.md` (locked decisions, change log, open questions) and the slice in `PLAN.md`.
2. Restate the slice goal and acceptance criteria in 3–5 lines before coding.
3. If anything in the slice conflicts with `STATE.md`, **`STATE.md` wins** (it contains the human's latest on-the-spot changes). Flag the conflict.
4. Build in small commits. Run tests/lint before each commit.
5. Verify against acceptance criteria. Show evidence (test output, screenshots, printed metrics).
6. Update `STATE.md` (see §9) and report: what was done, evidence, deviations, next step.
7. If you discover a data reality that contradicts the plan (e.g. a field doesn't exist), **stop, report, propose options** — do not invent data.

---

## 3. Repository layout (monorepo)

```
jaldi-aa/
├─ CLAUDE.md            # this rulebook
├─ STATE.md             # source of truth (decisions, status, change log, numbers)
├─ PLAN.md              # slice plan
├─ README.md            # final public README (built up through slices)
├─ SUBMISSION.md        # note draft, interview guide, submission checklist
├─ pipeline/            # Python: ingestion, features, models, signals, backtest
│  ├─ pyproject.toml    # managed with uv
│  ├─ jaldi/            # package
│  │  ├─ ingest/        # downloaders, raw cache, data audit
│  │  ├─ normalize/     # canonical event schema, clock, state
│  │  ├─ adapters/      # SourceAdapter protocol, ReplayAdapter, LiveFeedAdapter (stub)
│  │  ├─ features/      # rolling windows, feature registry
│  │  ├─ labels/
│  │  ├─ models/        # training, calibration, model cards
│  │  ├─ signals/       # per-second signals, leverage, triggers
│  │  ├─ table/         # group table + Monte Carlo
│  │  ├─ cricket_lite/  # rule-based cricket signals (no trained model)
│  │  ├─ backtest/
│  │  └─ export/        # JSON exporters for the app
│  ├─ tests/
│  └─ reports/          # generated audit/eval reports (markdown + png)
├─ packages/
│  └─ engine/           # TypeScript decision engine (pure, deterministic, tested)
├─ app/                 # Next.js app (demo)
│  ├─ public/data/      # exported JSON (generated, versioned by hash)
│  └─ ...
├─ docs/
│  ├─ architecture/     # diagrams (mermaid sources + exported svg)
│  ├─ research/         # interviews.md, evidence.md
│  └─ model-cards/
└─ .github/workflows/   # CI
```

Raw data (`pipeline/data/raw/`) and large intermediates are **git-ignored**; downloads are reproducible via scripts with a cache.

---

## 4. Engineering standards

**General**
- Reproducible: every artefact is produced by a script; `make` (or `just`) targets for each pipeline stage.
- Deterministic: fixed random seeds (record them in `STATE.md`). Monte Carlo uses seeded RNG.
- Config over constants: video offsets, thresholds, budgets live in versioned config files, mirrored in `STATE.md › Constants`.
- Small pure functions, typed interfaces, no hidden globals.
- Fail loudly on bad data (schema validation), never silently coerce.

**Python (pipeline)**
- Python 3.11+, `uv` for env, `ruff` (lint + format), `mypy` (strict on `jaldi/`), `pytest`.
- Data: `pandas`/`polars`, Parquet for intermediates. Schema validation with `pandera` or `pydantic`.
- Models: `scikit-learn`, `lightgbm`. Calibration via `CalibratedClassifierCV` (isotonic or sigmoid — choose by validation, record choice).
- Plots: `matplotlib` saved to `pipeline/reports/`.

**TypeScript (engine + app)**
- `strict: true`, no `any` without a comment justifying it.
- Engine (`packages/engine`) is **pure**: no DOM, no network, no clock reads — time is an input. 100% of scenario logic covered by tests (`vitest`).
- App: Next.js (App Router), React, Tailwind for layout primitives, Zustand for state, Web Worker for the engine.
- Lint: `eslint` + `prettier`. Type-check in CI.

**Git**
- Conventional commits (`feat:`, `fix:`, `data:`, `model:`, `docs:`, `chore:`, `test:`).
- One slice ≈ one branch → PR → merge. Tag each completed slice `slice-N`.
- Never commit raw data, secrets, or generated files >5 MB.

**CI (GitHub Actions)**
- Python: ruff, mypy, pytest (small fixture data only, no network).
- TS: typecheck, lint, vitest, build.
- Playwright smoke test on the built app (from Slice 15).

---

## 5. Data & ML rules (AI engineering)

- **Canonical event schema** (see `PLAN.md` Slice 2) is the only interface between sources and everything downstream. Sources plug in via the `SourceAdapter` protocol.
- **Corrections-aware:** the pipeline must handle event amendments/deletions (live feeds do this, e.g. VAR overturns). The replay adapter can inject a correction for testing.
- **Feature registry:** every feature has `name, description, window, live_available, source_fields`. Training reads only from the registry.
- **Splits:** train on men's club competitions (2015/16 big-five leagues + other men's club seasons); validate with GroupKFold by match; **hold out FIFA World Cup 2022 and UEFA Euro 2024 as test**. Record exact competition/season IDs in `STATE.md`.
- **Metrics:** probabilistic models are judged on Brier score, log-loss, calibration (reliability plots), plus ROC-AUC / PR-AUC for the danger model. Always compare to a **baseline** (base rate; simple heuristic).
- **Model cards** in `docs/model-cards/` for each model: data, features, splits, metrics, limitations, intended use.
- **Pre-compute for the demo:** signals are exported as static JSON; the app never runs Python. The engine runs live in the browser on those signals.
- **LLM usage:** structured output only (JSON schema validated with `zod`), prompts versioned in `app/lib/prompts/`, a small eval set (≥20 cases) for each LLM task, cached responses for demo paths, a deterministic fallback when the API fails. Never let an LLM decide *whether* to alert — the engine decides; the LLM only parses preferences and explains decisions. Spoiler guard = rule check first, LLM check second.

---

## 6. Product rules (encode in the engine)

- **Silence is the default.** Only one alert at a time. Per-match and per-hour budgets. Cool-down after every alert. Hysteresis — no flip-flopping between games. Never repeat an alert for the same moment. Collision window (1–2 s) picks the single best moment.
- **"Stay" rule:** never pull the fan away from the game they are watching if that game's own bid is higher.
- **Respect the phone:** never override silent mode / DND in the simulation; in "meeting" mode only top tier, haptic only.
- **Spoiler rule:** pre-moment alerts describe the situation; alerts about unpredictable moments inside the stream-delay window say "now" — never the outcome.
- **The tap goes to the match**, not to a feed (in the demo: switch channel / open official link).
- **Tiers:** T0 Quiet (no interrupt) · T1 "Nazar rakh" (soft nudge) · T2 "Switch kar" (rich card + one tap) · T3 "JALDI AA" (room dims, phone flares, voice; rare).

---

## 7. Design & UI rules

- Use the **frontend-design** skill when building UI slices.
- Visual direction: **dark, live-broadcast graphics** — condensed display type, high contrast, one accent colour per tier, team colours as ambient light. Not a SaaS dashboard.
- The phone is the hero; the TV is context; the brain is hidden until X-ray.
- One focus at a time per story beat. No clutter.
- Motion with purpose: every animation explains state (heat rising, bid crossing, table rows swapping).
- Performance budget: 60 fps on a mid-range Android; first meaningful paint < 2.5 s on 4G; total JS < 1.5 MB gzipped (3D lazy-loaded); 2D fallback when WebGL is weak.
- Accessibility: `prefers-reduced-motion` honoured, colour is never the only signal (icons/labels per tier), keyboard controls for story playback, captions for any voice line.
- Sound: off until the user opts in (browser autoplay rules); clear mute toggle.
- Copy: sentence case, Hinglish only where it is the product voice (tier names, voice line).

---

## 8. Security & privacy

- LLM routes: per-IP rate limit, max input length, max tokens, no logging of user free text beyond aggregate counts.
- No analytics/trackers unless the human approves.
- Dependencies: pin versions, run `npm audit` / `pip-audit` before deploy.

---

## 9. How to update `STATE.md` (mandatory)

After every slice, and after every on-the-spot change the human requests:
1. Update **Status board** (slice → status, date, tag).
2. Append to **Change log** (date, what changed, why, who requested, files touched).
3. If a decision changed, update **Locked decisions** and note the old value in the change log (never silently overwrite history).
4. Add any computed metric to **Numbers registry** (value, script, commit hash, date).
5. Add new sources to **Sources**.
6. Move answered questions out of **Open questions**; add new ones.
7. Keep **Constants** in sync with config files.

If the human makes a change in conversation, record it in `STATE.md` **before** implementing it, quoting the request.

---

## 10. Definition of done (every slice)

- Acceptance criteria in `PLAN.md` met, with evidence.
- Tests pass, lint/type-check clean, CI green.
- **Genuine end-to-end check run and shown:** exercise the slice's real output with real data or the real running app (no mocks), and include the actual output as evidence.
- No new rule violations (§1).
- `STATE.md` updated.
- Short report to the human: done / evidence / deviations / risks / next.
