import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { AppetiteFile } from "../../lib/schemas";
import { METHODOLOGY } from "../../lib/site";

/** Every number here is read at build time from the registered test-set outputs (STATE › Numbers registry): backtest.json + appetite.json. */
function load() {
  const a = JSON.parse(readFileSync(join(process.cwd(), "public/data/appetite.json"), "utf8")) as AppetiteFile;
  return { n: a.n_nights, t: a.test };
}
const p = (x: number) => `${Math.round(x * 100)}%`;

export function Results() {
  const { n, t } = load();
  const e = t.every_event.office, b = t.balanced.office, h = t.hooked.office, g = t.big.office;
  const cards = [
    { big: p(b.recall_before_screen), vs: p(e.recall_before_screen), label: "of big moments reach you before your screen does", note: "“Balanced”, versus an app that pings every event" },
    { big: p(b.outcome_revealing_share), vs: p(e.outcome_revealing_share), label: "of alerts spoil the result", note: "every-event pings usually carry the score" },
    { big: h.alerts_per_match.toFixed(1), vs: e.alerts_per_match.toFixed(1), label: "calls a match on “Keep me hooked”", note: `and still ${p(h.recall_before_screen)} caught before the screen` },
    { big: p(g.precision), vs: p(e.precision), label: "of calls were about a real big moment", note: `“Big moments only”: ${g.alerts_per_match.toFixed(1)} calls a match` },
  ];
  const rows: [string, typeof e][] = [["Big moments only", g], ["Balanced", b], ["Keep me hooked", h], ["Every-event app (today)", e]];
  return (
    <section id="results" aria-labelledby="results-title" className="border-t border-hair bg-card">
      <div className="mx-auto max-w-[1280px] px-5 py-20">
        <h2 id="results-title" className="display text-5xl md:text-6xl">Results</h2>
        <p className="mt-3 max-w-2xl text-lg text-ink-2">Tested on {n} group-final nights from World Cup 2022 and Euro 2024 that the models never saw. A fan at work, following one team.</p>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((c) => (
            <li key={c.label} className="rounded-[var(--r-card)] border border-hair bg-paper p-6">
              <p className="flex items-baseline gap-2"><span className="display text-6xl">{c.big}</span><span className="text-sm text-ink-2">vs {c.vs}</span></p>
              <p className="mt-3 font-semibold leading-snug">{c.label}</p>
              <p className="mt-1 text-sm text-ink-2">{c.note}</p>
            </li>
          ))}
        </ul>
        <div className="mt-8 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm tabular-nums">
            <caption className="mb-2 text-left font-semibold">You choose how often it calls. Each setting was tuned on other tournaments, then tested once here.</caption>
            <thead className="text-ink-2"><tr className="border-b border-hair"><th className="py-2 font-medium">Setting</th><th className="font-medium">Calls a match</th><th className="font-medium">Caught before your screen</th><th className="font-medium">Calls about a real big moment</th><th className="font-medium">Spoilers</th></tr></thead>
            <tbody>{rows.map(([name, r]) => (
              <tr key={name} className="border-b border-hair last:border-0"><th className="py-2 font-semibold">{name}</th><td>{r.alerts_per_match.toFixed(1)}</td><td>{p(r.recall_before_screen)}</td><td>{p(r.precision)}</td><td>{p(r.outcome_revealing_share)}</td></tr>))}</tbody>
          </table>
        </div>
        <p className="mt-6 text-sm text-ink-2">More calls are not free: past “Balanced”, extra calls start crowding out the ones that matter. That is why it is your choice. <a className="font-medium text-ink underline underline-offset-2" href={METHODOLOGY} target="_blank" rel="noopener noreferrer">Read the methodology</a></p>
      </div>
    </section>
  );
}
