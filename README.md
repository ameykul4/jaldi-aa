# Jaldi Aa: never miss the moment that matters to *you*

> A match-day attention companion, designed as a feature inside Dream11.
> It watches every game you care about, predicts what is **about to** matter for you, and gets you to the right screen in time. The rest of the time it stays silent.

**Live demo:** TBD (added after the Vercel deploy) · **2-min video:** TBD (recorded by the author) · Built for the Dream11 FDE Internship assignment.

Every number in this README is computed by code in this repo and listed, with the script that produced it, in [STATE.md › Numbers registry](STATE.md). Every claim about the world has a source in [STATE.md › Sources](STATE.md).

---

## Contents
1. [The problem](#1-the-problem)
2. [What fans told us](#2-what-fans-told-us)
3. [The idea: an attention market](#3-the-idea-an-attention-market)
4. [User journey](#4-user-journey)
5. [How it works](#5-how-it-works)
6. [The AI](#6-the-ai)
7. [Does it work? Results](#7-does-it-work-results)
8. [Try the demo](#8-try-the-demo)
9. [Architecture](#9-architecture)
10. [From demo to production at Dream11](#10-from-demo-to-production-at-dream11)
11. [Design decisions](#11-design-decisions)
12. [Limitations and honesty notes](#12-limitations-and-honesty-notes)
13. [How I built it with AI](#13-how-i-built-it-with-ai)
14. [Run it locally](#14-run-it-locally)
15. [Credits and licences](#15-credits-and-licences)

---

## 1. The problem

On a big night a fan's attention is split three ways:

- **Across games.** UCL league-phase Matchday 8 played all 18 matches at once, and qualification changed minute by minute ([SI](https://www.si.com/onsi/soccer/chelsea/news/why-napoli-vs-chelsea-will-kick-off-at-same-time-as-every-other-champions-league-game-revealed-01kfy4wed6rs), [Sofascore](https://www.sofascore.com/nl/news/ucl-round-8-review)).
- **Across screens.** The match is on the TV while the watch-along and the group chat are on the phone. Dream11's own research reports that 80% of its users use a second screen ([Inc42](https://inc42.com/?p=553398)).
- **Between the match and life.** Fans check their phones for updates at work ([Adgully](https://www.adgully.com/62-of-indian-cricket-fans-plan-to-skip-work-during-the-world-cup-60845.html)).

Today's alerts fail them for six reasons:

| Root cause | What the fan feels |
|---|---|
| After the moment | The ping arrives, then they watch a replay. The tension is gone. |
| Same for everyone | A wicket in a game they don't care about buzzes like their own team's last over. |
| Per app, per game | Nobody compares across games. |
| Context-blind | The same ping whether they are watching another game, in a meeting, or asleep. |
| All look the same | They can't tell what matters without looking, so they ignore all of it. |
| Delay-blind | The alert spoils the moment, or arrives too late to see it live. |

**Problem statement.** Fans juggle several live games, a second screen and their own lives, but nothing manages their attention across all of it. Alerts come from separate apps, after the moment, at the same volume for everything. So fans either drown in pings or switch them off and miss what mattered.

**How might we** get a fan to the right screen at the right moment, across every game they care about, without ever spamming them?

## 2. What fans told us

Interviews: **TBD**. The author runs these and enters answers verbatim in [docs/research/interviews.md](docs/research/interviews.md). Nothing in this section is written until they exist, because quotes and counts only come from that file.

What is already sourced, from public reporting rather than interviews: notification fatigue is real (one report puts opt-out at 40% for 3 to 6 alerts a week, [source](https://www.thetechoutlook.com/?p=225793)), and spoiler-avoidance apps exist as prior art ([HideScore](https://apps.apple.com/app/hidescore/id6766885311)).

## 3. The idea: an attention market

*Your attention has a price. Every live game bids for it, every second. Only moments worth more than your price get through.*

Five ideas:

1. **Foresight, not hindsight.** Bid on what is about to happen, not what just did.
2. **Personal leverage.** How much a moment matters *for you*, across games and sports, on one scale.
3. **Table leverage.** A game you don't support can matter because it moves *your* team's qualification.
4. **Your stream delay is your head start.** Data feeds run ahead of streams (a feed leads TV by at least 4 s, HLS can be up to 30 s late, [source](https://blog.benjojo.co.uk/post/beating-the-broadcast-delay-world-cup)), so even an unpredictable moment can reach you, spoiler-free, before your screen shows it.
5. **A signal you recognise without looking.** Three tiers, a "Jaldi aa!" voice for the rare top tier, and silence as the default.

| Tier | Name | Experience |
|---|---|---|
| T0 | Quiet | Nothing. The default. |
| T1 | Nazar rakh (keep an eye) | Soft nudge, eyes sticker |
| T2 | Switch kar (switch) | Rich card, live preview, head-start countdown, one tap |
| T3 | JALDI AA | Room dims, phone flares, voice. Rare: at most one a night. |

## 4. User journey

![User journey](docs/architecture/1_journey.svg)

The engine's eleven golden scenarios, each a passing test in `packages/engine/tests` with 100% branch coverage on the guardrails:

| # | Situation | What Jaldi Aa does |
|---|---|---|
| S1 | Watching a game and texting | A moment in the game you are watching is never an alert |
| S2 | Busy, your team gets a penalty | Top tier |
| S3 | Watching one game, bigger moment elsewhere | Switch alert; a smaller one stays quiet |
| S4 | Two games of the same sport, low-stakes one watched | Switch when your team's game heats up |
| S5 | Cross-sport: a cricket moment on a followed player | Delivered as open-only |
| S6 | Another game moves your team's qualification | Table-leverage alert |
| S7 | Asleep | Only the wake list, at the top tier |
| S8 | In a meeting | Top tier only, haptic only; do not disturb blocks everything |
| S9 | Two moments in the collision window | One alert, the stronger one |
| S10 | You ignored one | The same moment never repeats; feedback moves your price |
| S11 | Nothing is happening | Silence for ten minutes |

## 5. How it works

![Decision flow](docs/architecture/2_decision.svg)

**Bid = Personal leverage × Imminence × Catchability. Interrupt if bid > price.**

- *Imminence* comes from a calibrated goal-danger model. *Catchability* is how much of the moment is still ahead of your screen, given your stream delay.
- *Price* depends on what you are doing (watching, busy, in a meeting, asleep), on whether you are already watching something better, on how recently you were interrupted, and on what you have taught it with taps.
- *Set pieces* are first-class moments: a penalty, a dangerous free kick or a corner is announced before it is taken, with a stakes score fitted on training data only.
- *Head-start "now" alerts* cover the unpredictable: a goal alert says "look now", never the outcome, and is suppressed if it would arrive after your screen already shows it.
- **Guardrails** run in a fixed order: do not disturb, stay with the game you are watching, tier off, asleep, meeting, repeat, flip-flop, cool-down, per-match and per-hour budgets, too late.
- The engine is pure TypeScript. No DOM, no network, no clock reads: time is an input. It runs in a Web Worker in the browser.

## 6. The AI

| Component | What it is | Where it runs |
|---|---|---|
| M-Danger | LightGBM, P(goal in the next 60 s / 120 s) per team, calibrated | Offline, exported as signals |
| M-Result | Win/draw/loss model for the in-play state | Offline |
| Set-piece stakes | P(goal within 15 s of the kick) by type and zone, times the swing in win value | Offline, fitted on train only |
| Table simulation | Seeded Monte Carlo of the group (10,000 runs) | Offline |
| Decision engine | Bid against price, guardrails, tiers | Browser, deterministic |
| Preference parser | Free text or speech to a fan profile, zod-validated, rule-based fallback | Server route |
| "Why?" explainer | One plain sentence per alert, rule-checked then model-checked for spoilers, template fallback | Server route |
| Learning loop | Worth it / Too much / Call me more nudges the price, bounded | Browser |

**The LLM never decides whether to alert.** The engine decides. The LLM only parses what you say and explains what the engine did.

**Data.** StatsBomb Open Data: 80 competition-seasons and 3,961 matches in the registry; 2,294 men's club matches trained on (8,160,174 events downloaded for the training split). Only features a commercial live feed provides are allowed: 62 are registered as live-available and 5 non-live candidates are refused by the training code. StatsBomb 360 freeze-frames are used only for the 3D TV, never by a model.

**Splits.** Train on men's club seasons, validate by match with grouped folds, calibrate on a separate tournament set (WC 2018, Euro 2020, AFCON 2023, Copa América 2024: 199 matches), and hold out FIFA World Cup 2022 and UEFA Euro 2024 (115 matches) as the test set. The test set was evaluated three times in total; this is disclosed in [STATE.md](STATE.md) and in `pipeline/reports/07_backtest.md`.

**Danger model on the test set** (60 s horizon): log-loss 0.06254 against 0.06620 for the base rate, ROC-AUC 0.706, PR-AUC 0.0594 against 0.0122 for the base rate. After recalibrating on the tournament set the Brier score moved from 0.011944 to 0.011613; ranking did not improve (PR-AUC 0.0603 to 0.0534). The model is a usable but modest signal. Model cards: [docs/model-cards/](docs/model-cards/).

## 7. Does it work? Results

Held-out test: 14 simultaneous group-final nights (WC 2022 and Euro 2024), each replayed for four followed teams, office-worker persona, config frozen before the test. 95% confidence intervals resample nights (seed 42).

| | Jaldi Aa | Every-event app | Random alerts, same count |
|---|---|---|---|
| Alerts per match | 1.41 | 2.61 | 1.41 |
| Precision | 0.747 (0.667 to 0.814) | 0.445 | 0.050 |
| Caught before it reached the screen | 0.414 (0.359 to 0.481) | 0.421 | 0.028 |
| Alerts that reveal the outcome | 0 | 0.808 | 0 |

How to read this honestly:

- **Jaldi Aa is far more precise and far quieter.** About 15 times the precision of random alerts at the same volume, with roughly half the alerts of an every-event app and none of them spoiling the result.
- **It does not catch more big moments than an every-event app.** Recall before the screen is 0.414 against 0.421 and the intervals overlap. The every-event baseline is deliberately generous (it notifies at the event time with zero app lag). The gain is quiet and precision, not coverage.
- **Recall *in advance* is low** (about 0.02 on the multi-game persona). Most big moments are unpredictable, so most reach you as a "now" alert, not a heads-up.
- With the multi-game persona, precision is 0.963 and recall before the screen is 0.379. The night-owl persona, who is already watching their own match, gets 0 alerts by the stay rule. That row is empty, not good.
- Big moments were defined before any tuning: a goal, a penalty, a red card, a high-stakes set piece, a big chance (xG at least 0.3) in a followed team's match, or a goal elsewhere that moves a followed team's chance of qualifying by 0.10 or more.

Full tables, calibration grid and failure cases: [pipeline/reports/07_backtest.md](pipeline/reports/07_backtest.md).

## 8. Try the demo

1. **Watch the story (about 3 minutes).** Open the app and step through Acts 0 to 3 with the arrow keys: the setup, today's apps (no Jaldi Aa), Jaldi Aa on the same night, and the measured results.
2. **Open the X-ray.** It shows every moment the engine weighed, the bid against the price, and why it stayed quiet when it did.
3. **Play in the sandbox** (`/sandbox`). A whole Premier League final day (nine real games at once) plus a cricket chase. Change who you are (team, busy or asleep, streaming or stadium, do not disturb, tiers, budget, or type it in your own words) and watch the night recompute live. Tap "Too much" on an alert and see the price move.

"Watch the real moment" opens FIFA's official full match on YouTube at the second the moment happens. Nothing is embedded or re-hosted. The Costa Rica v Germany link stays disabled until the official FIFA+ page is verified.

## 9. Architecture

**Demo architecture.** The Python pipeline runs offline. The app never runs Python: it reads static JSON, and the engine runs live in the browser.

![Demo architecture](docs/architecture/3_demo_architecture.svg)

**Data and ML pipeline.** Sources plug in through a `SourceAdapter` protocol. The demo uses a `ReplayAdapter` over historical events; a `LiveFeedAdapter` stub marks where a real provider plugs in. The pipeline handles event corrections (for example a VAR overturn).

![ML pipeline](docs/architecture/4_ml_pipeline.svg)

## 10. From demo to production at Dream11

![Production architecture](docs/architecture/5_production.svg)

- **Feed.** Commercial live football feeds provide the signals the models use: event type, x/y location, timing, team, player, xG, cards, set pieces and substitutions ([Hudl](https://www.hudl.com/blog/introducing-live-football-data-by-hudl), [Sportradar](https://developer.sportradar.com/soccer/reference/soccer-push-statistics)). Feeds also send deletions of earlier events, which the pipeline already handles ([Sportradar change log](https://docs.sportradar.com/live-data/introduction/change-log)).
- **Latency.** The compute is milliseconds. Feed and push delivery are seconds. Success is defined as the alert landing before the moment reaches the fan's screen.
- **Fan-out.** A game-level gate first (is anything hot?), then an inverted index from team and player to fans, then per-fan scoring with atomic budgets, then a collision window so one fan gets one best moment.
- **Reliability.** Idempotency keys per moment, overload shedding that drops T1 first, pre-computed audiences.
- **Rollout.** Shadow mode on a live match, then internal, then a 1% A/B. A feature flag and a kill switch. Its own notification category. It never touches fantasy or payments.
- **Metrics to watch.** Worth-it rate from the three taps, recall in time, alerts per user per match, opt-out rate, time to screen.

## 11. Design decisions

- **A living room, not a dashboard.** The visual direction is dark live-broadcast graphics: condensed display type, high contrast, one accent colour per tier, team colours as ambient light.
- **The phone is the hero; the TV is context; the brain is hidden until X-ray.**
- **The ticker is the attention market.** Two games, a heat meter each, and the pull of one on the other.
- **Colour is never the only signal.** Each tier has its own icon and label. `prefers-reduced-motion` is honoured. Sound is off until you opt in, and the voice line always has a caption.
- **Hinglish only where it is the product voice:** the tier names and the voice line.
- **Footage rights.** Real footage appears only as an outbound deep link to official sources. The 3D TV is reconstructed from StatsBomb 360 tracking snapshots, not from video.
- **No brand impersonation.** "Today's apps" in the demo are generic: Score app, Streaming app, Football app.

## 12. Limitations and honesty notes

- Historical data is replayed as live. A real provider would replace the replay adapter.
- The 3D TV is reconstructed from 360 snapshots (presentation only).
- **Notification delays of 20, 30 and 40 s in the "without Jaldi Aa" view are illustrative**, not measurements of real apps. The head-start ring uses a 20 s streaming delay, also illustrative, inside the sourced range.
- **Corner awards are approximated** in the event data, so the corner lead-time (median 25.6 s) is less certain than the free-kick (41.1 s) and penalty (69.2 s) figures.
- **Table swing for the tournament calibration set simplifies the top-2 rule.**
- **The demo night has no high-stakes set pieces** (27 set pieces; the closest scored 0.0116 against a cutoff of 0.01247). The set-piece path is covered by tests and by the backtest, not by a demo moment.
- Caught-before-screen is not better than an every-event app (see section 7). We do not claim every moment is caught.
- The sandbox's table stakes are illustrative bands, not data. Cricket ball times are synthetic (Cricsheet has no per-ball timestamps) and the chase is placed on the night's clock so its last overs overlap the football; cricket uses rule-based signals, not a trained model.
- The language-model path of the preference parser and "Why?" has not yet been run against a live key. The rule and template paths are evaluated: preference parsing 20 of 22 cases, the spoiler rule guard missed 0 of 22 outcome-revealing cases with 3 conservative false alarms, and every "Why?" template is spoiler-safe (18 of 18). Details in [app/evals](app/evals).
- Frame rate was measured on a laptop (59 to 60 fps). A mid-range Android measurement is still to do. Lighthouse on the production build with mobile emulation and simulated 4G: performance 91, accessibility 100, best-practices 100, SEO 100; largest contentful paint 2.8 s, which is above the 2.5 s budget.
- Fan interviews are not yet in. Section 2 will be written from them.

## 13. How I built it with AI

I built this with Claude Code, one slice at a time, with two files keeping it honest:

- **[CLAUDE.md](CLAUDE.md)** is the rulebook: no fabricated numbers, facts or quotes; live-parity features only; no leakage and splits by match; the test set never used for tuning; footage via official links only; secrets server-side only.
- **[STATE.md](STATE.md)** is the source of truth: locked decisions, a change log, a numbers registry (each number with the script that made it) and sources. A slice is not done until it is updated.

What the AI did: wrote the pipeline, engine, app and tests; ran the real-data checks and showed the output at the end of every slice. What I decided: the product idea, the tier language, what counts as a big moment before any tuning, what to cut, and every change request recorded in STATE.md. The model is for parsing and explaining only; the decision to alert is a deterministic, tested engine.

## 14. Run it locally

```bash
make setup      # install python + node deps
make data       # download and normalise data (cached, about 5 GB raw)
make features
make train      # features + models
make signals    # signals, table sim
make backtest
make export     # JSON for the app
make dev        # run the app (http://localhost:3000)
make test
```

**Deploy (Vercel).** Import the repo, set the Root Directory to `app`, enable "Include source files outside of the Root Directory" (the app uses the `packages/engine` workspace), and add `GROQ_API_KEY` as a server-side environment variable. Nothing else is needed; the LLM paths fall back to rules and templates if it is missing.

The app needs no key. To enable the language-model paths, put `GROQ_API_KEY=...` in `app/.env.local` (git-ignored; server-side only). Without it the rule and template fallbacks answer, and the end-to-end tests run that way.

## 15. Credits and licences

- Football data: **StatsBomb Open Data** (used under the StatsBomb open data user agreement, non-commercial, with attribution).
- Cricket data: **Cricsheet** (Open Data Commons Attribution).
- Match footage: not included. Links open official FIFA sources.
- Fonts, sounds, stickers: see [ATTRIBUTION.md](ATTRIBUTION.md).
- Dream11 is referenced as the host product context only. No Dream11 logo or branding is used.
