import { readFileSync } from "node:fs";
import { join } from "node:path";
import { METHODOLOGY } from "../../lib/site";

interface G { alerts_per_match: number; precision: number; recall_before_screen: number; outcome_revealing_share: number }
/** Every number here is read at build time from the registered backtest output (STATE › Numbers registry, test set). */
function load() {
  const b = JSON.parse(readFileSync(join(process.cwd(), "public/data/backtest.json"), "utf8")) as { n_nights: number; groups: Record<string, G> };
  return { n: b.n_nights, j: b.groups["jaldi|office"]!, e: b.groups["every_event|office"]! };
}
const p = (x: number) => `${Math.round(x * 100)}%`;

export function Results() {
  const { n, j, e } = load();
  const cards = [
    { big: j.alerts_per_match.toFixed(1), vs: e.alerts_per_match.toFixed(1), label: "alerts per match", note: "versus an app that pings every event" },
    { big: p(j.outcome_revealing_share), vs: p(e.outcome_revealing_share), label: "alerts that spoil the result", note: "every-event alerts usually carry the score" },
    { big: p(j.recall_before_screen), vs: p(e.recall_before_screen), label: "big moments caught before your screen", note: "the same catch rate with about half the alerts" },
    { big: p(j.precision), vs: p(e.precision), label: "of alerts were about a real big moment", note: "precision, versus every-event" },
  ];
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
        <p className="mt-6 text-sm text-ink-2">We do not claim every moment is caught: the catch rate is level with the every-event app, not above it. <a className="font-medium text-ink underline underline-offset-2" href={METHODOLOGY} target="_blank" rel="noopener noreferrer">Read the methodology</a></p>
      </div>
    </section>
  );
}
