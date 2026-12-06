# Jaldi Aa ⚡ your match-day attention agent

> **Never miss the moment that matters to *you*.**
> An autonomous AI agent, designed as a feature inside Dream11. It watches every live game you care about, predicts what is *about to* matter for you, and pulls you back to the right screen just in time. The rest of the time it stays silent.

**▶ Live demo:** https://jaldi-aa.vercel.app · **🎬 2-min walkthrough:** TBD (recorded by the author) · Built for the Dream11 FDE Internship assignment.

Every number here is computed by code in this repo and listed, with the script that produced it, in [STATE.md › Numbers registry](STATE.md). Every claim about the world has a source in [STATE.md › Sources](STATE.md).

---

## Contents
1. [😩 The problem: sport is losing the fight for attention](#-the-problem-sport-is-losing-the-fight-for-attention)
2. [⚡ The solution: an attention agent](#-the-solution-an-attention-agent)
3. [🧠 How the agent thinks](#-how-the-agent-thinks)
4. [🧑‍🤝‍🧑 Human in the loop](#-human-in-the-loop)
5. [🤖 The AI stack](#-the-ai-stack)
6. [📊 Does it work?](#-does-it-work)
7. [🎮 Try the demo](#-try-the-demo)
8. [🏗️ System design: from demo to Dream11 scale](#️-system-design-from-demo-to-dream11-scale)
9. [🛡️ Guardrails and golden scenarios](#️-guardrails-and-golden-scenarios)
10. [⚠️ Honest notes](#️-honest-notes)
11. [🛠️ How I built it, and how to run it](#️-how-i-built-it-and-how-to-run-it)
12. [🙏 Credits and licences](#-credits-and-licences)

---

## 😩 The problem: sport is losing the fight for attention

**Ninety minutes is long when a feed of reels is one thumb away.** Fans haven't stopped caring about the game. But a football match has long quiet spells, and in those spells the phone wins: reels, shorts, the group chat. The moment they care about doesn't wait for them to look up.

- 📱 **58% of 18–34s** use a phone or tablet while watching live sport, and **about 1 in 2 young fans** (47% of 18–24s, 51% of 25–34s) say highlights are replacing live games for them ([Bango survey of 2,500 US adults, June 2026](https://www.stocktitan.net/news/BGOPF/51-of-gen-z-say-highlights-are-replacing-live-games-for-them-ilvedpygk1xf.html)).
- 📲 **80% of Dream11 users** are on a second screen during live matches ([Dream11 research, quoted by Inc42](https://inc42.com/?p=553398)).

The live site draws this as a picture. It shows the real goal danger across Japan v Spain, minute by minute, from our model, next to where a fan's eyes go in the lulls. (The eyes track is illustrative.)

Three fans we design for:

- 🎞️ **The reel scroller.** The match is on and it's 0–0 in the 60th minute, so he opens reels. Then the crowd roars. By the time he looks up it's 1–0, and he gets the replay, not the moment. In football **one goal can decide the whole night**, and a replay doesn't feel the same.
- 📺 **The multi-game fan.** Two games decide one table, like the World Cup Group E finale in this demo, or a Champions League night where **all 18 games kick off at once** ([SI](https://www.si.com/onsi/soccer/chelsea/news/why-napoli-vs-chelsea-will-kick-off-at-same-time-as-every-other-champions-league-game-revealed-01kfy4wed6rs)). A free kick in the *other* game could knock his team out, and he has no idea he should switch.
- 💼 **The fan at work.** He's working, studying or commuting with the match in the background, and fans do check their phones at work for updates ([Adgully](https://www.adgully.com/62-of-indian-cricket-fans-plan-to-skip-work-during-the-world-cup-60845.html)). He wants to stay hooked without staring at a scorecard for 90 minutes.

**Today's alerts don't bring them back. They make it worse:**

| Root cause | What the fan feels |
|---|---|
| ⏰ After the moment | A "GOAL!" ping tells you what you missed, never what's coming. |
| 📣 Equally loud | A corner in a game you don't care about buzzes like your team's last-minute penalty. |
| 🙈 Spoilers | Data feeds run ahead of streams, and streams can lag up to ~30 s ([benjojo](https://blog.benjojo.co.uk/post/beating-the-broadcast-delay-world-cup)), so the ping lands *before* your screen shows the goal. |
| 🧩 Per app, per game | Nobody compares across games or knows the table. |
| 🙉 Context-blind | The same ping whether you're watching, in a meeting or asleep. |

So fans either mute everything and miss what they love, or drown in noise. Notification fatigue is real: one report puts opt-outs at 40% for 3–6 alerts a week ([The Tech Outlook](https://www.thetechoutlook.com/?p=225793)).

> **The question:** how do you bring a fan's attention back to the game at the right moment, across every game they care about, without ever spamming or spoiling it?

## ⚡ The solution: an attention agent

**Jaldi Aa** ("come quick!", what every Indian fan yells from the TV room) is an **autonomous attention agent**. You brief it once, in your own words. From then on it:

1. **Perceives** every live game for you, event by event.
2. **Predicts** what is about to matter: a penalty awarded, a dangerous free kick late in a tight game, a corner when one goal changes your team's qualification, a goal in the other match that moves *your* table.
3. **Decides** whether it's worth your attention *right now*, based on how much you care, what you're doing (watching, busy, in a meeting, asleep), and whether you can still catch it.
4. **Acts** by calling you in the right way, and only when it's worth it.
5. **Learns** from your feedback, live.

| Tier | Name | When | What you feel |
|---|---|---|---|
| 👀 T1 | **Nazar rakh** (keep an eye) | Something's building in your game | Soft nudge |
| 🔁 T2 | **Switch kar** (switch) | The *other* game needs you | Rich card, head-start countdown to the kick, one tap switches channel |
| 🚨 T3 | **JALDI AA** | The moment you'd never forgive missing | Room dims, phone flares, "Jaldi aa!" voice with a caption, at most once a night |

**Silence is the default.** One alert at a time, budgets per match and per hour, cool-downs, no repeats, never a spoiler.

## 🧠 How the agent thinks

Jaldi Aa runs a continuous **perceive → predict → decide → act → learn** loop, every second, for every game you follow:

```mermaid
flowchart LR
    A["👁️ PERCEIVE<br/>live event stream<br/>(passes, shots, fouls, cards, set pieces)"] --> B["🔮 PREDICT<br/>goal danger, win probability,<br/>table Monte Carlo"]
    B --> C["⚖️ DECIDE<br/>attention market:<br/>bid vs your price + guardrails"]
    C --> D["📲 ACT<br/>T1 / T2 / T3<br/>spoiler-safe, delay-aware"]
    D --> E["🔁 LEARN<br/>Worth it? Too much?<br/>Call me more?"]
    E --> C
```

**The core idea is an attention market.** Every live game *bids* for your attention, every second:

```
Bid   = Personal leverage × Imminence × Catchability
Alert only if   Bid > Your price
```

- **Personal leverage:** how much this moment could swing the result *for the teams you care about*, including **table leverage** (a game you don't support that moves your team's chance of going through).
- **Imminence:** how likely something big is in the next 60–120 s, from a calibrated goal-danger model plus set-piece triggers.
- **Catchability:** whether you can still reach the screen in time, given your stream delay.
- **Your price:** goes up when you're busy, already watching something bigger, or were called recently. It moves with your feedback.

**🏁 Your stream delay is your head start.** Data feeds run ahead of video, so even an *unpredictable* goal can trigger a spoiler-free "look now" alert that reaches you **before your stream shows it**. If it would arrive too late, the agent stays quiet.

![Decision flow](docs/architecture/2_decision.svg)

## 🧑‍🤝‍🧑 Human in the loop

The agent acts on its own, but the fan steers it at every step:

- 🗣️ **Brief your agent.** Type or say "Japan fan, can't stand Germany, call me for set pieces, keep me hooked". An LLM turns that into a structured profile (validated JSON). If the model is unavailable, a rules parser does it. The demo shows the parsed profile and **re-plans the whole night** on the spot ("13 calls planned tonight, 7 in Japan v Spain, 6 in Costa Rica v Germany").
- 🎚️ **Choose how often it calls you.** *Big moments only*, *Balanced* or *Keep me hooked*. Each preset is calibrated on validation data (see results).
- 👍 **Feedback as reward.** Every alert has *Worth it / Too much / Call me more*. Each tap is a reward signal that updates your personal price **online**: "Too much" raises it by 15%, "Call me more" lowers it by 15%, bounded between 0.5× and 2×. The next decision already uses it. This is a bounded online update from human feedback, not a trained reinforcement-learning policy. That's deliberate: it is predictable, explainable and safe to ship.
- 🔍 **X-ray: explainable decisions.** Open the agent's brain to see every game's bid against your price, every moment it held back and why, and a one-line "Why?" for each alert.
- 🔒 **The LLM never decides whether to alert.** The deterministic engine decides. The LLM only understands you and explains the agent, and every explanation passes a spoiler guard (rule check first, model check second).

## 🤖 The AI stack

| Layer | What | Details |
|---|---|---|
| **Goal-danger model** | P(team scores in the next 60 s / 120 s) | LightGBM on 62 live-available time-series features (momentum windows, box entries, xG build-up, counter-attack speed, set-piece state). Recalibrated on held-out tournaments. |
| **In-play result model** | P(win / draw / loss) every second | LightGBM multiclass with isotonic calibration |
| **Table simulator** | P(qualify) for every team, live | Seeded Monte Carlo, 10,000 simulations, with points, goal difference, goals scored and head-to-head tie-breaks |
| **Set-piece intelligence** | Which set pieces deserve your attention | Award-to-kick lead times measured on real data (median: corner 25.6 s, free kick 41.1 s, penalty 69.2 s), times a stakes score fitted on training data only |
| **Decision engine (the agent's policy)** | The attention market | Pure, deterministic TypeScript with 83 tests and 100% branch coverage on the guardrails, running live in a Web Worker |
| **LLM layer** | Understands *you* and explains itself | Groq-hosted model with structured output, zod-validated, versioned prompts, eval sets, cached demo paths and a deterministic fallback |
| **Learning loop** | Adapts to each fan | Human feedback updates the per-fan price online, bounded |

**Trained on real data.** StatsBomb open event data: **2,294** men's club matches for training, **199** tournament matches for calibration and tuning (WC 2018, Euro 2020, AFCON 2023, Copa América 2024), and **115** held-out matches (WC 2022, Euro 2024) for testing. About **8.6M** events in total.

**Live-parity rule.** The models only use fields a commercial *live* feed provides. 62 features are registered as live-available, and the training code refuses the 5 that aren't. So the same models would run unchanged on a real live match. StatsBomb 360 freeze-frames feed only the 3D TV, never a model.

**Danger model on the test set** (60 s horizon): log-loss 0.06254 vs 0.06620 for the base rate, ROC-AUC 0.706, PR-AUC 0.0594 vs 0.0122 for the base rate. It is a usable but modest signal, so the agent leans on set pieces, table swings and the stream-delay head start too. Model cards: [docs/model-cards/](docs/model-cards/).

## 📊 Does it work?

Backtested on **14 held-out simultaneous group-final nights** (WC 2022 and Euro 2024), each replayed for four followed teams, office-worker persona. The baseline is an "every-event" app that pings on every goal, card and corner. Each call setting was calibrated on the validation nights and then evaluated on test once.

| | Every-event app | **Big moments only** | **Balanced** | **Keep me hooked** |
|---|---|---|---|---|
| Alerts per match | 2.61 | **1.41** | **4.79** | **6.68** |
| Precision (alert was a big moment) | 0.445 | **0.747** | 0.439 | 0.230 |
| Big moments caught before they reach your screen | 0.421 | 0.414 | **0.757** | 0.503 |
| Alerts that spoil the result | 0.808 | **0** | **0** | **0** |

**The honest reading:**
- **Balanced catches 76% of big moments before they hit your screen, against 42% for an every-event app, with zero spoilers.** The every-event app spoils 81% of the time.
- **Big moments only** is the quiet setting. About 3 in 4 of its alerts are big moments (precision 0.747, 95% CI 0.667–0.814, about 15× random alerts at the same volume), but it catches no more than the every-event app (0.414, CI 0.359–0.481).
- **Keep me hooked** gives about 6–7 calls a match, which is what a casual fan asked for. Past Balanced, extra calls start crowding out the big ones (recall falls from 0.757 to 0.503), so Balanced is the setting that catches the most.
- **Recall *in advance* is low.** Most big moments are unpredictable, so most reach you as a "look now" head-start alert rather than a heads-up.

Big moments were defined before any tuning: a goal, a penalty, a red card, a high-stakes set piece, a big chance (xG ≥ 0.3) in a followed team's match, or a goal elsewhere that moves a followed team's chance of qualifying by 0.10 or more. Full methodology, confidence intervals and failure cases: [pipeline/reports/07_backtest.md](pipeline/reports/07_backtest.md) and [pipeline/reports/07_appetite.json](pipeline/reports/07_appetite.json).

## 🎮 Try the demo

**The night:** FIFA World Cup 2022, Group E finale. **Japan v Spain** and **Costa Rica v Germany**, played at the same time. The table flipped again and again, and Germany went out. Real event data, replayed live, with the agent deciding in your browser.

1. **The guide runs on your first visit.** It walks you through the TV, the phone, the brief, the timeline and X-ray, then hands over to the story.
2. **Play the story** (about 3 minutes). It shows the night *without* Jaldi Aa (late pings, spoilers), then fast-forwards *with* it, narrating live what the agent sends and holds back, and stops on five real calls the engine made: two look-up nudges in your own game, two set pieces in the other game called before the kick, and a "JALDI AA, the other game, now" head start.
3. **Brief your agent.** Type how you watch, pick a call setting, and watch the night re-plan.
4. **Flip on X-ray** to see each game's bid against your price, and *why* the agent stayed quiet or called you.
5. **Play in the sandbox** (`/sandbox`): a whole Premier League final day (nine real games at once) plus a cross-sport IPL chase.

📺 The TV is reconstructed in 3D from real StatsBomb 360 tracking snapshots. **"Watch the real moment"** opens FIFA's official full match on YouTube at the exact second. Nothing is embedded or re-hosted.

![User journey](docs/architecture/1_journey.svg)

## 🏗️ System design: from demo to Dream11 scale

```mermaid
flowchart TB
    subgraph Ingest["Ingestion"]
        F["Commercial live data feed"] --> N["Normaliser<br/>canonical events + corrections (VAR, deletions)"]
    end
    subgraph Stream["Real-time intelligence (per match)"]
        N --> S["Match state service"]
        S --> M["Model inference (in-process)"]
        M --> T["Table simulator (per competition)"]
    end
    subgraph Fanout["Per-fan agent decisions"]
        T --> G["Game-level gate<br/>(most events stop here)"]
        G --> I["Inverted index<br/>team/player → interested fans"]
        I --> D["Decision engine per fan<br/>budgets & cool-downs in Redis"]
        D --> X["Collision window<br/>one alert per fan"]
    end
    subgraph Deliver["Delivery"]
        X --> W["In-app (WebSocket)"]
        X --> P["Push (FCM / APNs)<br/>time-sensitive for T3"]
    end
    P --> U["📱 Fan"]
    W --> U
    U -- "human feedback" --> D
```

- ⚡ **Latency.** Models and decisions take milliseconds. The real constraint is feed plus push delivery, which takes seconds. Success means **the alert lands before the moment reaches the fan's screen**.
- 📈 **Scale.** Scoring millions of fans on every event doesn't work. A game-level gate drops most events, and an inverted index scores only the fans who care about that team or player.
- 🔁 **Reliability.** Idempotent alerts (never repeated), corrections-aware (a VAR-cancelled goal rolls back), and under load T1 nudges are shed first while T3 is protected.
- 🔌 **Pluggable sources.** A `SourceAdapter` interface. The demo uses a `ReplayAdapter` that streams real historical matches at real timing; production swaps in the live feed ([Hudl](https://www.hudl.com/blog/introducing-live-football-data-by-hudl), [Sportradar](https://developer.sportradar.com/soccer/reference/soccer-push-statistics), [deletions](https://docs.sportradar.com/live-data/introduction/change-log)). **Nothing downstream changes.**
- 🚦 **Safe rollout, FDE-style.** Shadow mode on a live match (decide but don't send, compare with today's notifications), then internal dogfood, then a 1% A/B, behind a feature flag with a kill switch. It never touches fantasy or payments.
- 📏 **Metrics.** Worth-it rate from the three taps, recall in time, alerts per user per match, opt-out rate, time to screen.

More diagrams: [demo architecture](docs/architecture/3_demo_architecture.svg), [ML pipeline](docs/architecture/4_ml_pipeline.svg), [production](docs/architecture/5_production.svg).

## 🛡️ Guardrails and golden scenarios

Guardrails run in a fixed order: do not disturb, stay with the game you're watching, tier off, asleep, meeting, repeat, flip-flop, cool-down, per-match and per-hour budgets, too late. On Balanced and Keep me hooked, a stronger call (a higher tier, or a "now" moment) may follow a weaker one, and the last two budget slots are kept for strong calls.

| # | Situation | What the agent does |
|---|---|---|
| S1 | Watching a game | A moment in your own game is never a switch alert (at most a soft look-up nudge) |
| S2 | Busy, your team gets a penalty | Top tier |
| S3 | Watching one game, a bigger moment elsewhere | Switch alert; a smaller one stays quiet |
| S4 | Two games, the low-stakes one on screen | Switch when your team's game heats up |
| S5 | Cross-sport: a cricket moment on a followed player | Delivered as open-only |
| S6 | Another game moves your team's qualification | Table-leverage alert |
| S7 | Asleep | Only the wake list, at the top tier |
| S8 | In a meeting | Top tier only, haptic only; do not disturb blocks everything |
| S9 | Two moments in the collision window | One alert, the stronger one |
| S10 | You ignored one | The same moment never repeats; feedback moves your price |
| S11 | Nothing is happening | Silence |

Each scenario is a passing test in `packages/engine/tests`.

## ⚠️ Honest notes

- Historical data is replayed as live. A real-time feed replaces one adapter.
- The learning loop is a bounded online update from human feedback, not a trained reinforcement-learning policy.
- The 3D TV is a reconstruction from 360 snapshots, for presentation only (the models never see it).
- Open data has no "corner awarded" event, so the award time is estimated from the event before the kick (live feeds provide it exactly). The corner lead time is less certain than the free-kick and penalty ones.
- The notification delays in the "without Jaldi Aa" view (20, 30, 40 s) and the 20 s stream delay are illustrative, inside the sourced range. The "eyes" track in the attention picture is illustrative too.
- The held-out test set has been evaluated four times in total: Slice 7, two CR-1 runs, and one run of the three call settings. Every tuning choice used validation nights only. This is disclosed in [STATE.md](STATE.md).
- The demo night has no high-stakes set pieces (the closest scored 0.0116 against a cutoff of 0.01247). Set pieces in the demo are called because the demo fan opted in to them.
- Cricket uses rule-based signals with synthetic ball timings (Cricsheet has no per-ball timestamps). The sandbox's table stakes are illustrative bands.
- Rule and template fallbacks are evaluated: preference parsing 20/22 cases, the spoiler rule guard missed 0 of 22 outcome-revealing cases, and every "Why?" template is spoiler-safe (18/18). Details: [app/evals](app/evals).
- Fan interviews are not in yet. Nothing here quotes a fan.

## 🛠️ How I built it, and how to run it

Built end to end with AI-assisted development (Claude Code), one slice at a time, with two files keeping it honest. **[CLAUDE.md](CLAUDE.md)** is the rulebook: no fabricated numbers, facts or quotes; live-parity features only; no leakage; splits by match; footage only via official links; secrets server-side only. **[STATE.md](STATE.md)** is the source of truth: locked decisions, change log, numbers registry and sources. I decided the product, the tier language, what counts as a big moment before any tuning, and every change request; the AI wrote and tested the code and showed real-data evidence at the end of each slice.

```bash
make setup      # python + node deps
make data       # download and normalise StatsBomb data (cached)
make features
make train      # models
make signals    # signals, table simulation
make backtest
make export     # JSON for the app
make dev        # http://localhost:3000
make test
```

Set `GROQ_API_KEY` in `app/.env.local` (git-ignored, server-side only). It's optional: without it the rule and template fallbacks run. **Deploy (Vercel):** root directory `app`, include source files outside the root (the engine workspace), and `GROQ_API_KEY` as a server-side env var.

**Stack:** Python · LightGBM · scikit-learn · TypeScript · Next.js · React Three Fiber · Web Workers · Groq LLM · zod · Playwright · Vercel

## 🙏 Credits and licences

- Football data: [StatsBomb Open Data](https://github.com/statsbomb/open-data) (non-commercial use, attributed).
- Cricket data: [Cricsheet](https://cricsheet.org/) (Open Data Commons Attribution).
- No match footage is hosted; links go to official FIFA sources.
- Fonts, sounds, stickers: [ATTRIBUTION.md](ATTRIBUTION.md).
- Dream11 is referenced as the host product context only. No Dream11 logo or branding is used.
