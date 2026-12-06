"use client";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { genericCount } from "../../lib/alerts";
import { liveTable } from "../../lib/frames";
import { fetchValidated, type DemoData } from "../../lib/loader";
import { backtestSchema, type Backtest } from "../../lib/schemas";
import { useScene } from "../../lib/store";
import { liveHas, spotlightCaption, SPOTLIGHTS, type PersonaFile, type PersonaRow } from "../../lib/story";
import { liveLine } from "../../lib/narrate";
import { tourSeen } from "./tour";
import { minuteAt } from "../../lib/frames";
import { appetiteSchema, type AppetiteFile } from "../../lib/schemas";

type Step = { kind: "night" | "without" | "spot" | "results"; id?: string };
export const STEPS: Step[] = [{ kind: "night" }, { kind: "without" }, ...SPOTLIGHTS.map((id) => ({ kind: "spot" as const, id })), { kind: "results" }];
const pct = (x: number) => `${Math.round(x * 100)}%`;

/** Cinema-subtitle narration under the stage. Each step sets the real engine inputs; spotlights auto-pause on real decisions. */
export function StoryBar({ data }: { data: DemoData }) {
  const step = useScene((s) => s.story), w = useScene((s) => s.w), alerts = useScene((s) => s.alerts), log = useScene((s) => s.log);
  const [rows, setRows] = useState<PersonaRow[]>([]);
  const [bt, setBt] = useState<Backtest | null>(null);
  const [ap, setAp] = useState<AppetiteFile | null>(null);
  useEffect(() => {
    fetch("/data/demo/persona_decisions.json").then((r) => r.json()).then((j: PersonaFile) => setRows(j.watching_ch1.emitted)).catch(() => setRows([]));
    fetchValidated("backtest.json", backtestSchema).then(setBt).catch(() => setBt(null));
    fetchValidated("appetite.json", appetiteSchema).then(setAp).catch(() => setAp(null));
  }, []);

  const go = (n: number) => {
    const st = useScene.getState();
    if (n < 0) return;
    if (n >= STEPS.length) { st.setStory(null); return; }
    const s = STEPS[n]!;
    if (n === 0 || st.story === null) st.resetDemo();
    st.setStory(n); st.setPlaying(false); st.setPauseAt(null); st.setXray(false);
    if (s.kind !== "results") { st.setPersona("watching"); st.resetWatch("ch1"); }
    if (s.kind === "night") { st.setWithJaldi(true); st.seek(0); }
    if (s.kind === "without") { st.setWithJaldi(false); st.seek(0); st.setSpeed(16); st.setPauseAt(4100); st.setPlaying(true); }
    if (s.kind === "spot") {
      const r = rows.find((x) => x.id === s.id); if (!r) return;
      // fast-forward the two minutes before the call at 16x with live commentary from the engine, then stop on the call
      st.setWithJaldi(true); st.seek(Math.max(0, r.t - 120)); st.setSpeed(16); st.setPauseAt(r.t + 1); st.setPlaying(true);
    }
    if (s.kind === "results") { st.setWithJaldi(true); }
  };
  useEffect(() => {
    if (step === null) return;
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement; if (t.tagName === "INPUT" || t.tagName === "TEXTAREA") return;
      if (e.key === "ArrowRight") go(step + 1); if (e.key === "ArrowLeft") go(step - 1); if (e.key === "Escape") useScene.getState().setStory(null);
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  });
  // start from the hero/nav buttons (#demo-story)
  useEffect(() => {
    // a first-time visitor sees the guide first (Stage fires "jaldi:story" when it closes); a returning one goes straight in
    const begin = () => { if (rows.length) { go(0); document.getElementById("demo")?.scrollIntoView({ behavior: "smooth" }); } };
    const start = () => { if (location.hash === "#demo-story" && tourSeen()) begin(); };
    start(); window.addEventListener("hashchange", start); window.addEventListener("jaldi:story", begin);
    return () => { window.removeEventListener("hashchange", start); window.removeEventListener("jaldi:story", begin); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- go reads the store directly
  }, [rows]);

  const kickoff = useMemo(() => liveTable(data.table, data.ch1, data.ch2, 0).find((r) => r.team === "Japan")!.pQual, [data]);
  if (step === null) return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--r-card)] bg-ink px-5 py-4 text-paper">
      <p className="text-sm md:text-base">New here? Let the story walk you through the night in 90 seconds.</p>
      <button onClick={() => go(0)} disabled={!rows.length} className="rounded-full bg-live px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Play the story</button>
    </div>);

  const s = STEPS[step]!;
  let title = "", body = "", target: "tv" | "phone" = "phone";
  if (s.kind === "night") { title = "The night"; target = "tv"; body = `Group E, final round. Both games kick off together and both decide the table. Japan start with a ${pct(kickoff)} chance of the top two.`; }
  if (s.kind === "without") {
    const real = [...data.ch1.moments, ...data.ch2.moments].filter((m) => (m.type === "goal" || m.type === "own_goal") && m.w <= w).length;
    const n = genericCount([data.ch1, data.ch2], w);
    title = "Without Jaldi Aa"; body = `Goals so far: ${real}. Buzzes: ${n}. Every one arrived after the goal, and every one told you the score.`;
  }
  if (s.kind === "spot") {
    const r = rows.find((x) => x.id === s.id);
    const here = r && w >= r.t && liveHas(alerts, r.id);
    if (r && here) ({ title, body } = spotlightCaption(r, data));
    else if (r) {
      const tl = r.matchId === String(data.ch1.match_id) ? data.ch1 : data.ch2;
      title = `Fast-forward to ${minuteAt(tl, r.t).label}`; body = liveLine(w, alerts, log, data).text;
    } else { title = "Loading the night"; body = "Reading the engine's decisions…"; }
  }
  if (s.kind === "results") {
    const e = bt?.groups["every_event|office"], h = ap?.test.hooked.office, b = ap?.test.balanced.office;
    title = "Does it work?"; target = "tv";
    body = e && h && b ? `On ${bt!.n_nights} nights the models never saw, an every-event app caught ${pct(e.recall_before_screen)} of big moments before the screen and ${pct(e.outcome_revealing_share)} of its pings told the score. Jaldi Aa on “Keep me hooked” (${h.alerts_per_match.toFixed(1)} calls a match) caught ${pct(h.recall_before_screen)}, on “Balanced” ${pct(b.recall_before_screen)}, with ${pct(h.outcome_revealing_share)} spoilers.` : "Results are loading.";
  }
  return (
    <div role="region" aria-label="Story" className="rounded-[var(--r-card)] bg-ink px-5 py-4 text-paper" data-coach={target}>
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1" aria-live="polite">
          <p className="display text-2xl text-[#ffb59f]">{title}</p>
          <p className="mt-1 max-w-[62ch] text-[15px] leading-snug text-[#ecebef]">{body}</p>
        </div>
        <button onClick={() => useScene.getState().setStory(null)} className="flex items-center gap-1 rounded-full px-2 py-1 text-xs text-[#bdbcc2] hover:text-white"><X size={14} aria-hidden />Skip</button>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button onClick={() => go(step - 1)} disabled={step === 0} aria-label="Back" className="grid h-9 w-9 place-items-center rounded-full border border-[#45444a] disabled:opacity-30"><ChevronLeft size={18} /></button>
        <ol className="flex gap-1.5" aria-label="Story progress">{STEPS.map((_, i) => <li key={i} aria-current={i === step ? "step" : undefined} className={`h-1.5 rounded-full transition-all ${i === step ? "w-6 bg-live" : i < step ? "w-1.5 bg-white/70" : "w-1.5 bg-white/25"}`}><span className="sr-only">Step {i + 1}</span></li>)}</ol>
        <button onClick={() => go(step + 1)} className="ml-auto flex items-center gap-1 rounded-full bg-live px-4 py-2 text-sm font-semibold text-white">{step === STEPS.length - 1 ? "Explore on your own" : "Next"}<ChevronRight size={16} aria-hidden /></button>
      </div>
    </div>
  );
}
