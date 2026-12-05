# STATE.md — Source of Truth

> This file is the human's proof of truth. It records every locked decision, every on-the-spot change, current status, computed numbers and sources.
> **Rule:** if this file and any other doc disagree, this file wins. Never delete history — supersede it in the change log.
> Last updated: 2026-12-05 (Slice 0 complete)

---

## 1. Status board

| Slice | Name | Status | Date done | Tag |
|---|---|---|---|---|
| 0 | Repo bootstrap & guardrails | ✅ done (local green; CI pending first push) | 2026-12-05 | slice-0 |
| 1 | Data acquisition & audit | ⬜ | | |
| 2 | Canonical schema, normalisation & adapters | ⬜ | | |
| 3 | Features & labels | ⬜ | | |
| 4 | Models | ⬜ | | |
| 5 | Signals, triggers & table simulation | ⬜ | | |
| 6 | Decision engine | ⬜ | | |
| 7 | Backtest & evaluation | ⬜ | | |
| 8 | Design system & visual direction | ⬜ | | |
| 9 | App shell & scene | ⬜ | | |
| 10 | 3D data-broadcast TV | ⬜ | | |
| 11 | Phone & alerts | ⬜ | | |
| 12 | LLM services | ⬜ | | |
| 13 | Story mode (Acts 0–3) | ⬜ | | |
| 14 | Sandbox & secondary features | ⬜ | | |
| 15 | Quality: tests, perf, a11y | ⬜ | | |
| 16 | Deploy | ⬜ | | |
| 17 | README, diagrams, video, note, submission | ⬜ | | |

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
  - CH2: **Costa Rica 2–4 Germany** — match_id **TBD (Slice 1)**.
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
| Collision window | 1.5 s | engine config |
| Budget | TBD (Slice 6) | per match / per hour |
| Tier thresholds | TBD (Slice 6/7) | calibrated on validation, not test |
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
| 2026-12-05 | Task runner = **Makefile** (`just` not installed; PLAN allows either) | Tooling reality | Claude | Makefile |
| 2026-12-06 | New process rule: after every slice, run a **genuine end-to-end verification** (real data/real run, not only unit tests) and show the output. Quoted: "after evrey single slice a test case is run a genuine one to see things are working fine". | Human | Human | STATE, CLAUDE.md §10 |

*(Every future on-the-spot change goes here first, quoting the request.)*

---

## 5. Numbers registry (computed only)

| Metric | Value | Script | Commit | Date |
|---|---|---|---|---|
| StatsBomb competition-seasons | 80 | manual audit 2026-12-04 (to be re-run by Slice 1 script) | — | 2026-12-04 |
| StatsBomb matches (all / men's) | 3,961 / 2,651 | same | — | 2026-12-04 |
| JPN–ESP events | 4,450 | same | — | 2026-12-04 |
| PL 2015/16 final day simultaneous matches | 9 | same | — | 2026-12-04 |
| *(all model/backtest metrics)* | TBD | | | |

---

## 6. Sources (for README / note / claims)

- Dream11 pivot to second-screen after Online Gaming Act 2025 — https://www.outlookbusiness.com/start-up/news/dream11-pivots-to-second-screen-sports-entertainment-after-real-money-gaming-ban
- Dream11 as companion to broadcasters, creator watch-alongs — https://www.analyticsinsight.net/news/dream11-reveals-second-screen-sports-platform-as-it-exits-real-money-gaming
- Dream11 internal research: 80% use a second screen — https://inc42.com/?p=553398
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
- FIFA+ Japan v Spain highlights — https://www.plus.fifa.com/en/content/b410c3ac-7de7-456c-91a4-38d37bd2a2a4

---

## 7. Open questions

1. ~~Deadline~~ → provisional: 2026-12-06 EOD; **exact time still unknown**. → Human.
2. ~~LLM provider~~ → Groq (answered). Model name to pick in Slice 12.
3. ~~GitHub~~ → ameykul4 (repo being created). Vercel → deferred to Slice 16.
4. Costa Rica v Germany StatsBomb `match_id` and FIFA+ highlights URL. → Slice 1.
5. Whether StatsBomb open data contains explicit VAR/review events (do not assume). → Slice 1 audit.
6. Which IPL match for the cricket lite channel (Cricsheet). → Slice 1 (suggest a close last-over finish).
7. Group E tie-breaker order (points, goal difference, goals scored, then head-to-head etc.) — **verify against FIFA World Cup 2022 regulations** before implementing. → Slice 5.
8. Fan interviews (10) — human to run; results into `docs/research/interviews.md`.

---

## 8. Known issues / risks

| Risk | Mitigation |
|---|---|
| Open-data fields differ from assumptions | Slice 1 audit report before any modelling |
| Scope vs deadline | Cut order in PLAN.md; never cut problem act, silence, decision log, backtest, working link |
| 3D performance on low-end devices | Lazy-load 3D, 2D fallback, perf budget |
| LLM outage during review | Cached responses + preset fallback |
| Footage rights | Deep links only, official sources only |
