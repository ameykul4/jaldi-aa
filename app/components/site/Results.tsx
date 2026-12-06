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

/** CR-4: one closing line instead of cards and a table (the full table stays in the README and pipeline/reports). */
export function Results() {
  const { n, t } = load();
  const e = t.every_event.office, b = t.balanced.office;
  return (
    <section id="results" aria-labelledby="results-title" className="bg-[var(--c-ink)] text-white">
      <div className="mx-auto max-w-[1280px] px-5 py-16 md:py-20">
        <h2 id="results-title" className="sr-only">Results</h2>
        <p className="display max-w-5xl text-[clamp(2.4rem,6vw,5rem)] leading-[0.98]">
          It caught <span style={{ color: "var(--t2)" }}>{p(b.recall_before_screen)}</span> of big moments before the screen did. It spoiled none.
        </p>
        <p className="mt-5 max-w-3xl text-lg text-white/75">
          Today&rsquo;s apps: {p(e.recall_before_screen)} caught, and {p(e.outcome_revealing_share)} of their alerts give the result away. Tested on {n} World Cup and Euro nights the models never saw.{" "}
          <a className="font-medium text-white underline underline-offset-2" href={METHODOLOGY} target="_blank" rel="noopener noreferrer">How we measured it</a>
        </p>
      </div>
    </section>
  );
}
