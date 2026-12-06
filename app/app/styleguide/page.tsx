import { Sticker, STICKERS } from "../../components/stickers";
import { STICKER_FOR_MOMENT, TIERS } from "../../lib/tiers";

export const metadata = { title: "Styleguide · Jaldi Aa" };

const SWATCHES = [
  ["night", "--c-night"], ["surface", "--c-surface"], ["raised", "--c-raised"], ["line", "--c-line"], ["chalk", "--c-chalk"], ["dim", "--c-dim"],
  ["T0", "--t0"], ["T1", "--t1"], ["T2", "--t2"], ["T3", "--t3"],
] as const;

function Heat({ level }: { level: 0 | 1 | 2 | 3 }) {
  const names = ["cold", "warm", "hot", "boiling"];
  return (
    <span className="inline-flex items-center gap-2 rounded-[var(--r-chip)] bg-raised px-2 py-1 text-xs" data-heat={level}>
      <span className="flex gap-[2px]" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-3 w-1.5" style={{ background: i < level ? ["", "var(--t1)", "var(--t2)", "var(--t3)"][level] : "var(--c-line)" }} />
        ))}
      </span>
      {names[level]}
    </span>
  );
}

export default function Styleguide() {
  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-10 space-y-14">
      <header>
        <h1 className="display text-6xl">Jaldi Aa styleguide</h1>
        <p className="mt-3 max-w-prose text-dim">
          A living room at night, lit by the TV. The phone is the hero, so tier colour acts as room light, and every tier also carries a shape and a label.
        </p>
      </header>

      <section aria-labelledby="c">
        <h2 id="c" className="display text-3xl mb-4">Colour</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {SWATCHES.map(([n, v]) => (
            <li key={n} className="rounded-[var(--r-card)] border border-line p-2">
              <div className="h-14 rounded-[var(--r-chip)]" style={{ background: `var(${v})` }} />
              <div className="mt-2 text-sm">{n}</div>
              <div className="text-xs text-dim">{v}</div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="t">
        <h2 id="t" className="display text-3xl mb-4">Type</h2>
        <p className="display text-7xl">Jaldi aa</p>
        <p className="display text-4xl text-dim">Japan 2 – 1 Spain</p>
        <p className="mt-3 max-w-prose">Display is Big Shoulders, a condensed signage face used for scorebugs, tiers and numbers. UI text is Hanken Grotesk. Digits are tabular so clocks and scores never jitter.</p>
        <p className="mt-2 tabular-nums text-2xl">00:00 → 51:07 · 0.482 · 1,284</p>
      </section>

      <section aria-labelledby="ti">
        <h2 id="ti" className="display text-3xl mb-4">Tiers</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {TIERS.filter((t) => t.id > 0).map((t) => (
            <article key={t.id} className="tier tier-edge p-4" data-tier={t.id} style={{ boxShadow: "var(--e-glow)" }}>
              <div className="flex items-center gap-3" style={{ color: `var(${t.colorVar})` }}>
                <Sticker kind={t.glyph === "siren" ? "siren" : t.glyph === "arrow" ? "lightning" : "eyes"} size={36} />
                <h3 className="display text-3xl">{t.label}</h3>
              </div>
              <dl className="mt-3 space-y-2 text-sm">
                <div><dt className="text-dim">Look</dt><dd>{t.visual}</dd></div>
                <div><dt className="text-dim">Motion</dt><dd>{t.motion}</dd></div>
                <div><dt className="text-dim">Haptic</dt><dd>{t.haptic.note} [{t.haptic.pattern.join(", ")}] ms</dd></div>
                <div><dt className="text-dim">Sound</dt><dd>{t.sound}</dd></div>
                <div><dt className="text-dim">Copy</dt><dd>{t.copy}</dd></div>
              </dl>
            </article>
          ))}
        </div>
        <div className="mt-4 flex items-center gap-3">
          <span className="text-sm text-dim">Ticker heat</span>
          {([0, 1, 2, 3] as const).map((l) => <Heat key={l} level={l} />)}
        </div>
      </section>

      <section aria-labelledby="s">
        <h2 id="s" className="display text-3xl mb-4">Stickers</h2>
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-7">
          {STICKERS.map((k) => (
            <li key={k} className="rounded-[var(--r-card)] bg-surface p-3 text-center text-t2">
              <Sticker kind={k} size={48} title={k} />
              <div className="mt-1 text-xs text-dim">{k}</div>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-dim">Moment mapping: {Object.entries(STICKER_FOR_MOMENT).map(([m, s]) => `${m} → ${s}`).join(", ")}.</p>
      </section>

      <section aria-labelledby="m">
        <h2 id="m" className="display text-3xl mb-4">Motion</h2>
        <p className="max-w-prose text-sm text-dim">Durations 120 / 240 / 600 ms. Every animation explains state: heat rising, a bid crossing the price, table rows swapping. With reduced motion, all durations drop to zero and state still reads from colour, label and shape.</p>
        <div className="mt-3 flex items-center gap-6">
          <span className="relative inline-block h-10 w-10"><span className="absolute inset-0 rounded-full border-2 border-t2" style={{ animation: "ripple 1.4s var(--ease-out) infinite" }} /></span>
          <span className="inline-block h-3 w-28 rounded bg-t3" style={{ animation: "heat-pulse 1.2s ease-in-out infinite" }} />
        </div>
      </section>
    </main>
  );
}
