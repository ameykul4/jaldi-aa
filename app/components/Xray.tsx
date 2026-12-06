"use client";
import type { Decision } from "@jaldi/engine";
import { useState } from "react";
import { useWhy } from "../lib/useWhy";
import { useScene } from "../lib/store";
import { fmt } from "./panels";

const SUPPRESSED: Record<string, string> = {
  threshold: "not worth interrupting you", budget: "alert budget used up", cooldown: "cool-down after the last alert", collision: "a better moment arrived at the same time",
  stay: "you are already watching the better game", repeat: "already alerted for this moment", dnd: "do not disturb is on", hysteresis: "no flip-flopping between games",
  late: "it would reach your screen before the alert",
};

function Bars({ d }: { d: Decision }) {
  const max = Math.max(d.bid, d.price, 0.01) * 1.15;
  return (
    <div className="mt-1 space-y-1" aria-label={`Bid ${d.bid.toFixed(2)} against price ${d.price.toFixed(2)}`}>
      <div className="flex items-center gap-2 text-[11px]"><span className="w-10 text-dim">bid</span><span className="h-2 rounded-sm" style={{ width: `${(d.bid / max) * 100}%`, background: d.bid > d.price ? `var(--t${Math.max(1, d.tier)})` : "var(--c-dim)" }} /><span>{d.bid.toFixed(2)}</span></div>
      <div className="flex items-center gap-2 text-[11px]"><span className="w-10 text-dim">price</span><span className="h-2 rounded-sm bg-chalk" style={{ width: `${(d.price / max) * 100}%` }} /><span>{d.price.toFixed(2)}</span></div>
      <p className="text-[11px] text-dim">bid = stake {d.parts.stake.toFixed(2)} × imminence {d.parts.imminence.toFixed(2)} × catchable {d.parts.catchability.toFixed(2)}</p>
    </div>
  );
}

export function Row({ d }: { d: Decision }) {
  const [open, setOpen] = useState(false);
  const why = useWhy(d, open && d.tier > 0);
  const label = d.tier > 0 ? `T${d.tier} alert` : d.suppressedBy ? `held back: ${SUPPRESSED[d.suppressedBy] ?? d.suppressedBy}` : "below the price";
  return (
    <li className="border-t border-line py-2 text-sm">
      <button className="flex w-full items-baseline gap-2 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="text-dim tabular-nums">{fmt(d.t)}</span>
        <span className="flex-1">{d.copySlots.home ?? ""} v {d.copySlots.away ?? ""} · {String(d.triggerType).replace(/_/g, " ")}</span>
        <span style={{ color: d.tier ? `var(--t${d.tier}-text)` : "var(--c-dim)" }}>{label}</span>
      </button>
      {open && (<div className="pl-1"><Bars d={d} />
        {d.tier > 0 && <p className="mt-1 text-xs text-chalk" aria-live="polite">{why.source === "loading" ? "…" : why.lines.join(" ")}{why.source === "llm" && <span className="text-dim"> (written by the language model, rule-checked)</span>}</p>}</div>)}
    </li>
  );
}

/** X-ray: the engine's last decisions, including what it chose not to send and why. */
export function Xray() {
  const { log, xray } = useScene();
  if (!xray) return null;
  const rows = [...log].filter((d) => d.bid > 0).slice(-12).reverse();
  return (
    <section aria-label="X-ray: why Jaldi Aa did or did not alert" className="rounded-[var(--r-card)] border border-line bg-surface p-3">
      <h2 className="display text-xl">X-ray</h2>
      <p className="text-xs text-dim">Every moment the engine weighed, newest first. Tap a row for the bid against the price.</p>
      {rows.length === 0 ? <p className="py-3 text-sm text-dim">Nothing weighed yet. Press play.</p> : <ul>{rows.map((d) => <Row key={`${d.momentId}-${d.t}`} d={d} />)}</ul>}
    </section>
  );
}
