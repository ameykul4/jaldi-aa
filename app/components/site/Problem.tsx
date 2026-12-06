import { ATTENTION_SOURCE, SECOND_SCREEN_SOURCE } from "../../lib/site";
import { AttentionStrip } from "./AttentionStrip";

/* Small original illustrations (inline SVG): a phone on reels beside chat bubbles, cricket on the TV with football on a laptop, a laptop with the match in a tab. */
function Reels() {
  return (
    <svg viewBox="0 0 120 90" className="h-20 w-auto" aria-hidden>
      <rect x="10" y="4" width="44" height="82" rx="9" fill="var(--c-ink)" />
      <rect x="14" y="12" width="36" height="66" rx="4" fill="var(--t1)" opacity=".8" />
      <path d="M28 36l10 6-10 6z" fill="#fff" />
      <rect x="18" y="64" width="20" height="3" rx="1.5" fill="#fff" opacity=".7" /><rect x="18" y="70" width="14" height="3" rx="1.5" fill="#fff" opacity=".45" />
      <path d="M44 60c-2-2-5 0-3 3l3 3 3-3c2-3-1-5-3-3z" fill="var(--live)" />
      <rect x="62" y="10" width="48" height="16" rx="8" fill="var(--c-hair)" /><rect x="68" y="16" width="30" height="4" rx="2" fill="var(--c-ink-2)" opacity=".6" />
      <rect x="70" y="32" width="44" height="16" rx="8" fill="var(--t2)" /><rect x="76" y="38" width="22" height="4" rx="2" fill="var(--c-ink)" opacity=".6" />
      <rect x="62" y="54" width="40" height="16" rx="8" fill="var(--c-hair)" /><circle cx="72" cy="62" r="2" fill="var(--c-ink-2)" /><circle cx="80" cy="62" r="2" fill="var(--c-ink-2)" /><circle cx="88" cy="62" r="2" fill="var(--c-ink-2)" />
    </svg>
  );
}
function TwoGames() {
  return (
    <svg viewBox="0 0 120 90" className="h-20 w-auto" aria-hidden>
      <rect x="4" y="8" width="72" height="46" rx="4" fill="var(--c-ink)" /><rect x="8" y="12" width="64" height="38" rx="2" fill="#2f7d3f" />
      <ellipse cx="40" cy="31" rx="26" ry="15" fill="none" stroke="#fff" strokeOpacity=".5" /><rect x="36" y="22" width="8" height="18" rx="1" fill="#c9a86a" />
      <rect x="26" y="56" width="28" height="4" rx="2" fill="var(--c-hair)" />
      <text x="40" y="72" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--c-ink-2)">CRICKET</text>
      <rect x="66" y="36" width="50" height="32" rx="3" fill="var(--c-ink)" stroke="var(--t2)" strokeWidth="2.5" /><rect x="70" y="40" width="42" height="24" rx="2" fill="#1f6b3a" />
      <circle cx="91" cy="52" r="6" fill="none" stroke="#fff" strokeOpacity=".7" /><line x1="91" y1="40" x2="91" y2="64" stroke="#fff" strokeOpacity=".7" />
      <path d="M60 70h62l-4 5H64z" fill="var(--c-ink-2)" />
      <text x="91" y="87" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--t2-text)">FOOTBALL ?</text>
    </svg>
  );
}
function AtWork() {
  return (
    <svg viewBox="0 0 120 90" className="h-20 w-auto" aria-hidden>
      <rect x="14" y="10" width="92" height="58" rx="5" fill="var(--c-ink)" /><rect x="18" y="14" width="84" height="50" rx="2" fill="#f2f1ee" />
      <rect x="22" y="18" width="34" height="6" rx="2" fill="var(--c-hair)" /><rect x="58" y="18" width="22" height="6" rx="2" fill="var(--live)" opacity=".85" />
      <rect x="22" y="30" width="76" height="3" rx="1.5" fill="var(--c-hair)" /><rect x="22" y="37" width="60" height="3" rx="1.5" fill="var(--c-hair)" /><rect x="22" y="44" width="68" height="3" rx="1.5" fill="var(--c-hair)" />
      <path d="M6 72h108l-6 8H12z" fill="var(--c-ink-2)" />
      <circle cx="94" cy="54" r="6" fill="var(--live)" /><text x="94" y="57" textAnchor="middle" fontSize="8" fontWeight="700" fill="#fff">!</text>
    </svg>
  );
}

const CARDS = [
  { art: Reels, title: "Reels, chats, watch-alongs", line: "Ten quiet minutes, so it’s reels, the group chat or a watch-along stream. Then the roar from the TV: the goal already happened, and a replay never feels the same." },
  { art: TwoGames, title: "Two sports, one night", line: "An IPL chase on the TV, a Champions League night on the laptop, and the other group game deciding your table. Something big starts in one, and nobody tells you where to look." },
  { art: AtWork, title: "At work, still hooked", line: "The match is in a tab behind a spreadsheet. Wants the moments that matter, not a buzz for every throw-in." },
];

export function Problem() {
  return (
    <section aria-labelledby="problem-title" className="border-t border-hair bg-card">
      <div className="mx-auto max-w-[1280px] px-5 py-20">
        <h2 id="problem-title" className="display max-w-4xl text-[clamp(2.6rem,6vw,4.6rem)]">Sport is losing the fight for attention.</h2>
        <p className="mt-4 max-w-2xl text-lg text-ink-2">Ninety minutes is long when a feed of reels is one thumb away. Fans haven&rsquo;t stopped caring; they look away in the quiet spells, and the moment they care about doesn&rsquo;t wait.</p>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          <div>
            <p className="display text-[clamp(4rem,9vw,6.5rem)] leading-none" style={{ color: "var(--live-text)" }}>80%</p>
            <p className="mt-2 font-semibold leading-snug">of Dream11 users are on a second screen during live matches.</p>
            <p className="mt-1 text-sm text-ink-2">Dream11 research, quoted by <a className="underline underline-offset-2 hover:text-ink" href={SECOND_SCREEN_SOURCE} target="_blank" rel="noopener noreferrer">Inc42, March 2026</a>.</p>
          </div>
          <div>
            <p className="display text-[clamp(4rem,9vw,6.5rem)] leading-none">58%</p>
            <p className="mt-2 font-semibold leading-snug">of 18–34s use a phone or tablet while watching live sport.</p>
            <p className="mt-1 text-sm text-ink-2">US survey of 2,500 adults, <a className="underline underline-offset-2 hover:text-ink" href={ATTENTION_SOURCE} target="_blank" rel="noopener noreferrer">Bango, June 2026</a>.</p>
          </div>
          <div>
            <p className="display text-[clamp(4rem,9vw,6.5rem)] leading-none">~1 in 2</p>
            <p className="mt-2 font-semibold leading-snug">young fans say highlights are replacing live games for them.</p>
            <p className="mt-1 text-sm text-ink-2">47% of 18–24s, 51% of 25–34s, same <a className="underline underline-offset-2 hover:text-ink" href={ATTENTION_SOURCE} target="_blank" rel="noopener noreferrer">Bango survey</a>.</p>
          </div>
        </div>
        <div className="mt-10"><AttentionStrip /></div>
        <ul className="mt-10 grid gap-4 md:grid-cols-3">
          {CARDS.map(({ art: Art, title, line }) => (
            <li key={title} className="rounded-[var(--r-card)] border border-hair bg-paper p-6">
              <Art />
              <h3 className="mt-4 text-lg font-semibold">{title}</h3>
              <p className="mt-1 text-ink-2">{line}</p>
            </li>
          ))}
        </ul>
        <div className="mt-12 max-w-4xl">
          <p className="text-xl font-medium text-ink-2 md:text-2xl">Today&rsquo;s alerts arrive after the moment, all equally loud, and often spoil it.</p>
          <p className="display mt-3 text-[clamp(2rem,4.5vw,3.4rem)] leading-[1.02]">Jaldi Aa calls you back before it happens.</p>
          <p className="mt-3 text-lg text-ink-2">&ldquo;Jaldi aa!&rdquo; means &ldquo;come quick!&rdquo;, what every Indian fan yells from the TV room when the game is about to turn. Now your phone yells it for you.</p>
        </div>
      </div>
    </section>
  );
}
