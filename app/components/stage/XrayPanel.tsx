"use client";
import { bidParts, DEFAULT_CONFIG, price, watchedBid, type Context, type Decision } from "@jaldi/engine";
import { useState } from "react";
import { X } from "lucide-react";
import { copyFor, TIER_LABEL } from "../../lib/alerts";
import { frameAt, minuteAt } from "../../lib/frames";
import type { DemoData } from "../../lib/loader";
import { useScene } from "../../lib/store";
import { useWhy } from "../../lib/useWhy";

const HELD: Record<string, string> = {
  threshold: "below your price", budget: "alert budget used up", cooldown: "cool-down after the last alert", collision: "a better moment at the same time",
  stay: "you are already on the better game", repeat: "already called for this", dnd: "do not disturb", hysteresis: "no flip-flopping between games", late: "would arrive after your screen shows it",
};
const TRIG: Record<string, string> = {
  peak: "peak pressure", sustained_pressure: "pressure", corner_awarded: "corner", free_kick_danger: "free kick", penalty_awarded: "penalty", goal_now: "big moment now",
  stoppage_close_game: "stoppage time, close game", red_card: "red card", penalty_kick_now: "penalty now",
};

function Gauge({ name, bid, cost }: { name: string; bid: number; cost: number }) {
  const max = Math.max(bid, cost, 0.5) * 1.15, over = bid > cost;
  return (
    <div>
      <div className="flex justify-between text-xs"><span className="font-semibold">{name}</span><span className={over ? "text-[var(--live-text)]" : "text-ink-2"}>{over ? "worth a call" : "stay quiet"}</span></div>
      <div className="relative mt-1 h-2.5 rounded-full bg-wash" role="img" aria-label={`${name}: bid ${bid.toFixed(2)} against price ${cost.toFixed(2)}`}>
        <span className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-300" style={{ width: `${(bid / max) * 100}%`, background: over ? "var(--live)" : "var(--t1)" }} />
        <span className="absolute -top-1 h-[18px] w-0.5 bg-ink" style={{ left: `${(cost / max) * 100}%` }} />
      </div>
      <div className="mt-0.5 flex justify-between text-[11px] text-ink-2"><span>bid {bid.toFixed(2)}</span><span>price {cost.toFixed(2)}</span></div>
    </div>
  );
}

interface Group { key: string; first: Decision; last: Decision; n: number }
/** Collapses runs of the same match + trigger + outcome, newest first: never a wall of identical rows. */
function groupLog(log: Decision[]): Group[] {
  const out: Group[] = [];
  for (const d of [...log].sort((a, b) => b.t - a.t)) {
    const key = `${d.matchId}|${String(d.triggerType)}|${d.tier > 0 && !d.suppressedBy ? `T${d.tier}` : d.suppressedBy ?? "none"}`;
    const g = out.at(-1);
    if (g && g.key === key && !(d.tier > 0 && !d.suppressedBy)) { g.n++; g.first = d; } else out.push({ key, first: d, last: d, n: 1 });
  }
  return out.slice(0, 40);
}

function AlertRow({ d, at }: { d: Decision; at: (d: Decision) => string }) {
  const [open, setOpen] = useState(false);
  const why = useWhy(d, open);
  const c = copyFor(d);
  return (
    <li className="border-t border-hair py-2">
      <button className="flex w-full items-start gap-2 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: `var(--t${d.tier})` }} aria-hidden />
        <span className="flex-1 text-sm"><b>{TIER_LABEL[d.tier]}</b> · {c.situation} · {c.match}<span className="block text-xs text-ink-2">{at(d)} · bid {d.bid.toFixed(2)} vs price {d.price.toFixed(2)}{d.declared ? " (your set-piece opt-in)" : ""} · Why?</span></span>
      </button>
      {open && <p className="mt-1 pl-4 text-xs leading-snug" aria-live="polite">{why.lines.join(" ")}{why.source === "llm" && <span className="text-ink-2"> Written by the language model, rule-checked.</span>}</p>}
    </li>
  );
}

export function XrayPanel({ data }: { data: DemoData }) {
  const s = useScene();
  if (!s.xray) return null;
  const ctx: Context = s.mode === "watching" ? { mode: { kind: "watching", matchId: String((s.channel === "ch1" ? data.ch1 : data.ch2).match_id) }, dnd: false, source: "ott" } : { mode: { kind: s.mode } as Context["mode"], dnd: false, source: "ott" };
  const frames = [frameAt(data.ch1, data.table, s.w), frameAt(data.ch2, data.table, s.w)];
  const state = { alerts: s.alerts.filter((d) => d.t <= s.w).map((d) => ({ t: d.t, matchId: d.matchId, momentId: d.momentId, bid: d.bid, tier: d.tier })), pending: null, pendingSince: 0 };
  const watched = watchedBid(frames, ctx, s.profile, DEFAULT_CONFIG);
  const gauges = frames.map((f) => {
    const own = ctx.mode.kind === "watching" && ctx.mode.matchId === f.matchId;
    return { name: `${f.home.name} v ${f.away.name}`, bid: bidParts(f, "peak", s.profile, ctx, DEFAULT_CONFIG).bid, cost: price(state, s.w, s.profile, ctx, DEFAULT_CONFIG, own ? 0 : watched, f.matchId) + DEFAULT_CONFIG.tierMargins.t1 }; // the line a call must cross: price plus the T1 margin
  });
  const at = (d: Decision) => minuteAt(d.matchId === String(data.ch1.match_id) ? data.ch1 : data.ch2, d.t).label;
  const groups = groupLog([...s.log, ...s.alerts].filter((d) => d.t <= s.w));
  return (
    <section aria-label="X-ray: why Jaldi Aa did or did not call you"
      className="fixed inset-x-0 bottom-0 z-[56] max-h-[75vh] overflow-y-auto rounded-t-[var(--r-l)] border border-hair bg-card p-5 shadow-2xl md:absolute md:inset-x-auto md:bottom-auto md:left-4 md:top-8 md:max-h-[calc(100%-3rem)] md:w-[400px] md:rounded-[var(--r-card)]">
      <div className="flex items-center justify-between"><h3 className="display text-3xl">X-ray</h3>
        <button onClick={() => s.setXray(false)} aria-label="Close X-ray" className="grid h-9 w-9 place-items-center rounded-full hover:bg-wash"><X size={18} /></button></div>
      <p className="text-sm text-ink-2">Each game&rsquo;s bid for your attention right now, against the line it must cross.</p>
      <div className="mt-4 space-y-3">{gauges.map((g) => <Gauge key={g.name} {...g} />)}</div>
      <h4 className="mt-6 font-semibold">Decisions, newest first</h4>
      {groups.length === 0 ? <p className="py-3 text-sm text-ink-2">Nothing weighed yet. Press play.</p> : (
        <ul className="mt-1">
          {groups.map((g) => g.n === 1 && g.last.tier > 0 && !g.last.suppressedBy ? <AlertRow key={`${g.key}-${g.last.t}`} d={g.last} at={at} /> : (
            <li key={`${g.key}-${g.last.t}`} className="flex gap-2 border-t border-hair py-2 text-sm">
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-hair" aria-hidden />
              <span className="flex-1">Held back{g.n > 1 ? ` ×${g.n}` : ""} · {TRIG[String(g.last.triggerType)] ?? String(g.last.triggerType)}, {HELD[g.last.suppressedBy ?? "threshold"]}
                <span className="block text-xs text-ink-2">{g.last.copySlots.home} v {g.last.copySlots.away} · {g.n > 1 && at(g.first) !== at(g.last) ? `${at(g.first)}–${at(g.last)}` : at(g.last)}</span></span>
            </li>))}
        </ul>)}
    </section>
  );
}
