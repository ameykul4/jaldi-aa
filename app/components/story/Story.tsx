"use client";
import { useEffect, useMemo, useState } from "react";
import { genericCount } from "../../lib/alerts";
import { fetchValidated, type DemoData } from "../../lib/loader";
import { backtestSchema, storyTextsSchema, type Backtest } from "../../lib/schemas";
import { useScene } from "../../lib/store";
import { act3Lines, FLAVOUR_FALLBACK, pct } from "../../lib/storyText";
import { liveTable } from "../../lib/frames";

const ACTS = [
  { id: "act0", title: "The night" },
  { id: "act1", title: "Without Jaldi Aa" },
  { id: "act2", title: "With Jaldi Aa" },
  { id: "act3", title: "Does it work?" },
] as const;

export function Story({ data }: { data: DemoData }) {
  const s = useScene();
  const [act, setAct] = useState(0);
  const [open, setOpen] = useState(true);
  const [bt, setBt] = useState<Backtest | null>(null);
  const [flav, setFlav] = useState<Record<string, string>>(FLAVOUR_FALLBACK);
  const [src, setSrc] = useState("template");

  useEffect(() => {
    fetchValidated("backtest.json", backtestSchema).then(setBt).catch(() => setBt(null));
    fetchValidated("story_texts.json", storyTextsSchema).then((t) => { setFlav({ ...FLAVOUR_FALLBACK, ...t.flavour }); setSrc(t.source); }).catch(() => undefined);
  }, []);

  const go = (n: number) => {
    const a = Math.max(0, Math.min(ACTS.length - 1, n));
    setAct(a);
    const st = useScene.getState();
    st.setPlaying(false);
    if (a === 0) { st.setWithJaldi(true); st.setMode("busy"); st.seek(0); st.setChannel("ch1"); }
    if (a === 1) { st.setWithJaldi(false); st.setMode("busy"); st.seek(0); st.setSpeed(60); st.setPlaying(true); }
    if (a === 2) { st.setWithJaldi(true); st.setMode("busy"); st.seek(0); st.setSpeed(60); st.setPlaying(true); }
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.target as HTMLElement).tagName === "INPUT") return; if (e.key === "ArrowRight") go(act + 1); if (e.key === "ArrowLeft") go(act - 1); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  });

  const table = useMemo(() => liveTable(data.table, data.ch1, data.ch2, 0), [data]);
  const generic = genericCount([data.ch1, data.ch2], s.w);
  const real = [...data.ch1.moments, ...data.ch2.moments].filter((m) => m.type === "goal" || m.type === "own_goal" || m.type === "red_card").length;
  const alerts = s.alerts.filter((d) => d.tier > 0);
  const tierN = [1, 2, 3].map((t) => alerts.filter((d) => d.tier === t).length);
  const spoil = alerts.filter((d) => !d.copyKey.endsWith(".now") && /goal|score|win|red/i.test(d.copyKey)).length;

  if (!open) return <button className="rounded-[var(--r-chip)] border border-line px-3 py-1 text-sm" onClick={() => setOpen(true)}>Open story</button>;
  const id = ACTS[act]!.id;
  return (
    <section aria-label="Story" className="rounded-[var(--r-card)] border border-line bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <ol className="flex gap-1" aria-label="Acts">
          {ACTS.map((a, i) => <li key={a.id}><button onClick={() => go(i)} aria-current={act === i ? "step" : undefined} className="rounded-[var(--r-chip)] border border-line px-2 py-1 text-xs aria-[current=step]:bg-chalk aria-[current=step]:text-night">{a.title}</button></li>)}
        </ol>
        <button onClick={() => setOpen(false)} className="text-xs text-dim">Skip story</button>
      </div>
      <h2 className="display mt-3 text-3xl">{ACTS[act]!.title}</h2>
      <p className="mt-1 max-w-prose text-sm text-dim">{flav[id]} {src !== "template" && <span className="sr-only">(written by an LLM, cached)</span>}</p>
      <div className="mt-3 text-sm" aria-live="polite">
        {act === 0 && (
          <div><p>Group E, final round: Japan v Spain and Costa Rica v Germany, kicking off together. Chances of finishing top two before kick-off:</p>
            <ul className="mt-2 flex flex-wrap gap-3">{[...table].sort((a, b) => a.team.localeCompare(b.team)).map((r) => <li key={r.team} className="rounded-[var(--r-chip)] bg-raised px-2 py-1">{r.team} <b>{pct(r.pQual)}</b></li>)}</ul>
            <p className="mt-2 text-xs text-dim">From a 10,000-run simulation of the two games, seeded. Your fan follows Japan.</p></div>)}
        {act === 1 && (
          <div><p>Same night, apps as they are today (generic Score, Streaming and Football apps). Real goals and red cards so far across both games: <b>{[...data.ch1.moments, ...data.ch2.moments].filter((m) => (m.type === "goal" || m.type === "own_goal" || m.type === "red_card") && m.w <= s.w).length}</b> of {real}. Phone buzzes so far: <b>{generic}</b>, every one after the moment and every one revealing the score.</p>
            <p className="mt-1 text-xs text-dim">The 20/30/40 s notification delays are illustrative, not measurements of real apps.</p></div>)}
        {act === 2 && (
          <div><p>Same night, Jaldi Aa on, fan busy with work. Alerts so far: <b>{alerts.length}</b> (Nazar rakh {tierN[0]}, Switch kar {tierN[1]}, JALDI AA {tierN[2]}). Alerts that reveal an outcome: <b>{spoil}</b>. Open the X-ray to see why each one fired.</p>
            <div className="mt-2 flex gap-2"><button className="rounded-[var(--r-chip)] border border-line px-2 py-1 text-xs" onClick={() => { const st = useScene.getState(); st.setXray(!st.xray); }}>X-ray</button></div></div>)}
        {act === 3 && (bt ? <ul className="list-disc space-y-1 pl-5">{act3Lines(bt).map((l) => <li key={l}>{l}</li>)}</ul> : <p className="text-dim">Results are loading.</p>)}
      </div>
      <div className="mt-3 flex gap-2">
        <button className="rounded-[var(--r-chip)] border border-line px-3 py-1 text-sm disabled:opacity-40" disabled={act === 0} onClick={() => go(act - 1)}>Back</button>
        <button className="rounded-[var(--r-chip)] bg-chalk px-3 py-1 text-sm text-night disabled:opacity-40" disabled={act === ACTS.length - 1} onClick={() => go(act + 1)}>Next</button>
      </div>
    </section>
  );
}
