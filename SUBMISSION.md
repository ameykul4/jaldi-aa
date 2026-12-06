# SUBMISSION.md — note, interviews, checklist

## 1. Fan interview guide (human-run, 10 fans, ~5 min each, WhatsApp/voice is fine)

Record answers verbatim in `docs/research/interviews.md`. Never paraphrase into quotes.

**Screen (one line):** Which sports do you follow live? How often (weekly / big matches only)?

1. When did you last miss a moment you really cared about during a live match? What were you doing?
2. Have you ever followed two or more games at the same time? How did you keep track?
3. Which sports alerts do you get today (apps)? Do you read them, ignore them, or have you turned them off?
4. Has a notification or message ever spoiled a moment before you saw it on your screen?
5. If an app pinged you only ~3 times per match — but always before something big *for you* — would you trust it? What would make you turn it off?
6. Would you want it to wake you up at night for a match? For what exactly?

**Template per fan (`docs/research/interviews.md`):**
```
## Fan N — <first name or initials>, <age range>, <city>, follows: <sports/teams>
Q1: "<verbatim>"
...
Takeaway (mine, not a quote):
```

Summarise: counts per answer (e.g. X/10 missed a moment while on phone) → STATE Numbers registry (source: interviews).

## 2. The 200-word note (final draft; numbers are in STATE Numbers registry; no interview figure until interviews exist)

> **What fan problem are you solving?**
> On big nights fans follow several games, a second screen and their own lives, yet alerts come from separate apps, after the moment, at the same volume for everything. Dream11's own research says 80% of its users use a second screen. Fans drown in pings, switch them off and miss what mattered, or get spoiled.
>
> **How does your solution help?**
> Jaldi Aa is a match-day attention companion inside Dream11. Every live game bids for your attention; only moments worth more than your personal price get through, in three tiers, and silence is the default. On 14 held-out World Cup and Euro group-final nights it sent 1.4 alerts a match against 2.6 for an every-event app, with 75% precision against 45%, and none revealed an outcome. It does not catch more moments than that app; it catches them with far less noise.
>
> **Which AI tools did you use?**
> LightGBM goal-danger and in-play result models trained on StatsBomb open data, a seeded Monte Carlo table simulation, a deterministic decision engine, and an LLM used only to parse preferences and explain alerts, with rule-based fallbacks. Built with Claude Code under a rulebook that bans unsourced numbers.

Word count: 182 words in the answers, 199 including the three question lines (script: python re/split; recheck after any edit). If the interviews produce a stat, replace the Dream11 research sentence only if the total stays within 200.

Sources: 80% second screen (Inc42, STATE Sources); the 14-night results (STATE Numbers registry, CR-1 test row).

## 3. Video script (about 2:00, screen recording of the live demo; voice-over by the author)

Record at 1300x900, 16x playback for the long stretches. No match footage on screen: the only real-footage moment is the click that opens the official FIFA YouTube link in a new tab, shown for two seconds at most. Voice-over is about 250 words. Every number below is in STATE Numbers registry.

| Time | On screen | Voice-over |
|---|---|---|
| 0:00-0:10 | Story, Act 0: two games, the Group E table with top-two chances | "Group E, final round of the 2022 World Cup: Japan against Spain and Costa Rica against Germany, kicking off together. Japan's fate depends on both games." |
| 0:10-0:35 | Act 1, "Without Jaldi Aa": generic notifications arrive late, each with the score | "Today's apps tell you after it happened, and they tell you the score before you have seen it. Same buzz for every game. (Delays here are illustrative.)" |
| 0:35-1:10 | Act 2, Jaldi Aa on, busy fan: quiet, then JALDI AA at the Spain goal, then a Switch kar card with the head-start ring, tap switches the TV channel | "Same night, Jaldi Aa on. Silence until something matters to you. Then the top tier: look now, with no result in the alert. A second card gives you a countdown and one tap that goes to the match." |
| 1:10-1:20 | Tap "Watch the real moment": official FIFA YouTube opens at the second | "The tap goes to the match: FIFA's official full game, at the second it happens." |
| 1:20-1:35 | Open the X-ray: bid against price, a held-back moment, a Why line | "The X-ray shows why it spoke, and why it stayed quiet. The engine decides. The language model only explains." |
| 1:35-1:50 | Act 3: results card from backtest.json | "On 14 group-final nights it never saw: 1.4 alerts a match against 2.6, 75% precision against 45%, and none gave away the outcome. It does not catch more than an every-event app. It catches them with far less noise." |
| 1:50-2:00 | Sandbox: switch the fan to someone else, the night recomputes; end card with the demo and repo links | "Be anyone in the sandbox: nine Premier League games and a cricket chase. Jaldi Aa: the right screen, in time, otherwise silent." |

Things not to say: "never misses", "0 moments missed", or any figure not in the registry. Do not show unofficial re-uploads. If the Costa Rica v Germany link is still disabled, do not click it.

## 4. Final checklist
- [ ] Deployed link works in incognito (desktop + phone), no login, no key needed.
- [x] Story plays end to end; fallbacks work with LLM disabled (Playwright e2e runs with the LLM off).
- [ ] Every number in UI/README/note/video is in STATE Numbers registry.
- [ ] Every claim has a source in STATE Sources.
- [ ] Quotes only from interviews.md.
- [x] Attribution for StatsBomb, Cricsheet, fonts, sounds, stickers (README section 15 and ATTRIBUTION.md; footer in the app).
- [ ] No footage hosted; no unofficial uploads linked; no third-party branding.
- [ ] README complete (no TBD left), diagrams render on GitHub.
- [x] Note ≤ 200 words (199 including the question lines; section 2).
- [ ] Upload: (1) PDF/doc with links to app, video, repo; (2) the note. Submit before deadline (STATE open question 1).
