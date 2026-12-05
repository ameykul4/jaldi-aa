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

## 2. The 200-word note (template — fill only with registered numbers/quotes)

> **What fan problem are you solving?**
> On big nights fans follow several games, a second screen and their own lives — but alerts come from separate apps, after the moment, at the same volume for everything. [interview stat]. So fans either mute everything or miss what they care about.
>
> **How does your solution help?**
> Jaldi Aa is a match-day attention companion inside Dream11. Every live game "bids" for your attention; only moments worth more than your price get through — before they happen, ranked across all games, including games that move your team in the table, and timed inside your stream's delay so nothing is spoiled. Three tiers — Nazar rakh, Switch kar, JALDI AA — and silence by default. Backtested on [N] real matches: [headline numbers vs baseline].
>
> **Which AI tools did you use?**
> Trained models (LightGBM goal-danger and in-play result models on StatsBomb open data), Monte Carlo table simulation, an LLM for preference parsing and "why this alert" explanations, and Claude Code to build it slice by slice.

Word-count check must be ≤ 200 before submitting.

## 3. Video plan (≈2 min)
1. 0:00–0:10 cold open.
2. 0:10–0:40 Act 1 — the problem (Without).
3. 0:40–1:25 Act 2 — Jaldi Aa (switch, table leverage, JALDI AA payoff).
4. 1:25–1:40 X-ray: why it decided.
5. 1:40–1:55 Act 3 results + backtest.
6. 1:55–2:00 links.
No re-uploaded match footage; at most a brief click showing the official YouTube link opening.

## 4. Final checklist
- [ ] Deployed link works in incognito (desktop + phone), no login, no key needed.
- [ ] Story plays end to end; fallbacks work with LLM disabled.
- [ ] Every number in UI/README/note/video is in STATE Numbers registry.
- [ ] Every claim has a source in STATE Sources.
- [ ] Quotes only from interviews.md.
- [ ] Attribution for StatsBomb, Cricsheet, fonts, sounds, stickers.
- [ ] No footage hosted; no unofficial uploads linked; no third-party branding.
- [ ] README complete (no TBD left), diagrams render on GitHub.
- [ ] Note ≤ 200 words.
- [ ] Upload: (1) PDF/doc with links to app, video, repo; (2) the note. Submit before deadline (STATE open question 1).
