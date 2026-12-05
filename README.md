<!--
README SKELETON — filled in progressively; completed in Slice 17.
Rules: every number comes from STATE.md › Numbers registry; every claim has a source in STATE.md › Sources;
every quote comes from docs/research/interviews.md. Replace every TBD before submission.
-->

# Jaldi Aa — never miss the moment that matters to *you*

> A match-day attention companion, designed as a feature inside Dream11.
> It watches every game you care about, predicts what is **about to** matter for you, and gets you to the right screen in time — otherwise it stays silent.

**▶ Live demo:** TBD · **🎬 2-min video:** TBD · Built for the Dream11 FDE Internship assignment.

<!-- Hero GIF: Act 2 payoff — ticker heats, JALDI AA fires, channel switches, moment plays. -->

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
12. [Limitations & honesty notes](#12-limitations--honesty-notes)
13. [How I built it with AI](#13-how-i-built-it-with-ai)
14. [Run it locally](#14-run-it-locally)
15. [Credits & licences](#15-credits--licences)

---

## 1. The problem

**On a big night, a fan's attention is split three ways:**
- **Across games** — e.g. UCL league-phase Matchday 8 plays all 18 matches at once (source).
- **Across screens** — the match on TV, the watch-along and group chat on the phone (Dream11's own research: 80% use a second screen — source).
- **Between the match and life** — work, study, commute, sleep (fans check scores at work — sources).

**Today's alerts fail them because they are:**

| Root cause | What the fan feels |
|---|---|
| After the moment | "I got the ping, then watched a replay — the tension was gone." |
| Same for everyone | A wicket in a game I don't care about buzzes like my team's last over. |
| Per app, per game | Nobody compares across games. |
| Context-blind | Same ping whether I'm watching another game, in a meeting, or asleep. |
| All look the same | I can't tell what matters without looking — so I ignore them all. |
| Delay-blind | They spoil the moment or arrive too late to see it live. |

**Problem statement.** Fans juggle several live games, a second screen and their own lives — but nothing manages their attention across all of it. Today's alerts come from separate apps, after the moment, at the same volume for everything. So fans either drown in pings they don't care about, or miss the moments they do.

**How might we** get a fan to the right screen at the right moment — across every game they care about — without ever spamming them?

## 2. What fans told us
<!-- From docs/research/interviews.md only. -->
- Interviews: TBD fans · Key stat: TBD
- Quotes: TBD

## 3. The idea: an attention market
*Your attention has a price. Every live game bids for it, every second. Only moments worth more than your price get through.*

Five original ideas:
1. **Foresight, not hindsight** — bid on what's about to happen.
2. **Personal leverage** — how critical this moment is *for you*, across every game and sport, on one scale.
3. **Table leverage** — a game you don't support can matter because it moves *your* team.
4. **Your stream delay is your head start** — data runs ahead of streams, so even an unpredictable moment can reach you, spoiler-free, before your screen shows it.
5. **A signal you recognise without looking** — three tiers, a "Jaldi aa!" voice for the rare top tier, silence as the default.

| Tier | Name | Experience |
|---|---|---|
| T1 | Nazar rakh (keep an eye) | soft nudge, eyes sticker |
| T2 | Switch kar (switch) | rich card, live preview, head-start countdown, one tap |
| T3 | JALDI AA | room dims, phone flares, voice — rare |

## 4. User journey
<!-- Mermaid journey diagram + the 11 scenarios table (S1–S11) with what Jaldi Aa does in each. -->
TBD

## 5. How it works
<!-- Decision flow diagram. Bid = PersonalLeverage × Imminence × Catchability; interrupt if Bid > Price. Guardrails list. -->
TBD

## 6. The AI
<!-- Models table: M-Danger, M-Result, Monte Carlo table, LLM profile parser, LLM "Why?", spoiler guard, learning loop.
Data: StatsBomb open data (counts from registry). Live-parity rule. Splits: train on club seasons, test on WC 2022 + Euro 2024.
Metrics with calibration plots; baselines. Link model cards. -->
TBD

## 7. Does it work? Results
<!-- Backtest table: Jaldi Aa vs "every event" app vs close-game rule — alerts/match, precision, recall-in-time, lead time, spoiler rate. All from registry. Failure cases. -->
TBD

## 8. Try the demo
<!-- 3 steps: watch the story (3 min) → flip X-ray → play in the sandbox. Mention "Watch the real moment" opens FIFA's official full match on YouTube at the synced second. -->
TBD

## 9. Architecture
<!-- Diagram (a): demo architecture — offline Python pipeline → JSON → Next.js app (Web Worker engine, R3F TV, LLM routes). Diagram (c): data/ML pipeline with SourceAdapter (ReplayAdapter today, LiveFeedAdapter in production). -->
TBD

## 10. From demo to production at Dream11
<!-- Diagram (b). Existing live feed → event stream → game-state service (models in-process) → table service → fan-out (game-level gate → inverted index team/player→users → per-user scoring with atomic budgets → collision window) → delivery (in-app WebSocket / push, time-sensitive for T3).
Latency: compute in ms; feed + push in seconds; success = alert before the moment reaches the fan's screen (sources).
Reliability: idempotency keys, overload shedding (drop T1 first), pre-computed audiences.
Rollout: shadow mode on a live match → internal → 1% A/B; feature flag + kill switch; own notification category; never touches fantasy/payments.
Metrics: worth-it rate, recall-in-time, alerts/user/match, opt-out rate, time-to-screen. -->
TBD

## 11. Design decisions
<!-- Why a living room, not a dashboard. Phone as hero. Ticker as the attention market. X-ray hides the brain. Tier language in Hinglish. Footage rights: deep links only. -->
TBD

## 12. Limitations & honesty notes
- Historical data replayed as live; real-time providers would replace the replay adapter.
- 3D TV is reconstructed from StatsBomb 360 snapshots (presentation only; models never use 360).
- Costa Rica v Germany has no official full match on YouTube; we link to official FIFA+ highlights.
- Cricket channel and 9-game sandbox are lite (rule-based / reuse of pipeline).
- TBD (anything discovered during build).

## 13. How I built it with AI
<!-- Slice-by-slice with Claude Code; CLAUDE.md rulebook; STATE.md source of truth; what AI did vs what I decided. -->
TBD

## 14. Run it locally
```bash
just setup      # install python + node deps
just data       # download & normalise data (cached)
just train      # features + models
just signals    # signals, table sim, exports
just backtest
just dev        # run the app
```

## 15. Credits & licences
- Football data: **StatsBomb Open Data** (used under the StatsBomb open data user agreement, non-commercial, with attribution).
- Cricket data: **Cricsheet** (Open Data Commons Attribution).
- Match footage: not included. Links open official FIFA sources.
- Fonts, sounds, stickers: see `ATTRIBUTION.md`.
