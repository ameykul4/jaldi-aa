"use client";
import { motion } from "motion/react";
import { heatAt, liveTable, minuteAt, scoreAt } from "../../lib/frames";
import type { DemoData } from "../../lib/loader";
import { useScene, type ChannelId } from "../../lib/store";

const HEAT = ["Quiet", "Warming", "Hot", "Boiling"];
const HEAT_C = ["var(--c-hair)", "var(--t1)", "var(--t2)", "var(--live)"];

/** TV-guide tabs: the two live channels, each with a heat bar that warms as a moment approaches (engine inputs). */
export function Guide({ data }: { data: DemoData }) {
  const w = useScene((s) => s.w), channel = useScene((s) => s.channel), setChannel = useScene((s) => s.setChannel);
  const chans: [ChannelId, DemoData["ch1"]][] = [["ch1", data.ch1], ["ch2", data.ch2]];
  return (
    <div id="tour-guide" role="tablist" aria-label="Channels" className="grid grid-cols-2 gap-2">
      {chans.map(([id, tl], i) => {
        const [h, a] = scoreAt(tl, w); const heat = heatAt(tl, w);
        return (
          <button key={id} role="tab" aria-selected={channel === id} onClick={() => setChannel(id)}
            className="group rounded-[var(--r-s)] border border-hair bg-card px-3 py-2 text-left transition-colors aria-selected:border-ink">
            <span className="flex items-center justify-between text-xs text-ink-2"><span className="font-semibold text-ink">CH {i + 1}</span><span>{minuteAt(tl, w).label}</span></span>
            <span className="display mt-0.5 block truncate text-[clamp(16px,2vw,22px)]">{tl.home.name} {h}–{a} {tl.away.name}</span>
            <span className="mt-1.5 flex items-center gap-2 text-[11px] text-ink-2">
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-wash" aria-hidden>
                <span className="block h-full rounded-full transition-[width,background] duration-500" style={{ width: `${(heat / 3) * 100}%`, background: HEAT_C[heat] }} />
              </span>
              <span className="w-14 text-right">{HEAT[heat]}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function TableCard({ data }: { data: DemoData }) {
  const w = useScene((s) => s.w);
  const rows = liveTable(data.table, data.ch1, data.ch2, w);
  return (
    <section aria-labelledby="table-title" className="rounded-[var(--r-card)] border border-hair bg-card p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id="table-title" className="font-semibold">Group E, live table</h3>
        <span className="text-xs text-ink-2">Chance of top two</span>
      </div>
      <p className="mt-0.5 text-xs text-ink-2">The AI simulates the rest of the night 10,000 times to know when another game affects your team.</p>
      <ol className="mt-3 text-sm">
        {rows.map((r, i) => (
          <motion.li layout transition={{ type: "spring", stiffness: 380, damping: 32 }} key={r.team}
            className={`grid grid-cols-[18px_1fr_40px_40px_52px] items-center gap-1 border-t border-hair py-1.5 ${r.team === "Japan" ? "font-semibold" : ""}`}>
            <span className="text-ink-2">{i + 1}</span><span className="truncate">{r.team}{i === 1 && <span className="sr-only"> (qualifying line)</span>}</span>
            <span className="text-right">{r.pts} pts</span><span className="text-right text-ink-2">{r.gd > 0 ? `+${r.gd}` : r.gd}</span>
            <span className="text-right">{Math.round(r.pQual * 100)}%</span>
          </motion.li>
        ))}
      </ol>
    </section>
  );
}
