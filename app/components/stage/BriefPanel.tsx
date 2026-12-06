"use client";
import { Mic, SlidersHorizontal, Sparkles } from "lucide-react";
import { useRef, useState } from "react";
import { APPETITES, EXAMPLES, profileChips, readBrief } from "../../lib/brief";
import type { DemoData } from "../../lib/loader";
import { MAX_INPUT } from "../../lib/profileParse";
import { PERSONAS, useScene } from "../../lib/store";

type Recognition = { lang: string; interimResults: boolean; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; start: () => void; stop: () => void };
type RecCtor = new () => Recognition;
const speechCtor = (): RecCtor | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

/**
 * CR-3 "Brief your agent": the human-in-the-loop control, up front. Free text → profile (LLM, rule fallback), what you are doing
 * right now (the engine's context) and how often to be called (alert appetite). The worker re-plans the night on every change;
 * the plan line counts the engine's real calls for the whole night.
 */
export function BriefPanel({ data }: { data: DemoData }) {
  const profile = useScene((s) => s.profile), setProfile = useScene((s) => s.setProfile), note = useScene((s) => s.profileNote);
  const persona = useScene((s) => s.persona), setPersona = useScene((s) => s.setPersona), setAppetite = useScene((s) => s.setAppetite);
  const plan = useScene((s) => s.plan), setPrefsOpen = useScene((s) => s.setPrefsOpen);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [src, setSrc] = useState<string | null>(null);
  const [before, setBefore] = useState<number | null>(null);
  const [listening, setListening] = useState(false);
  const rec = useRef<Recognition | null>(null);
  const [canSpeak] = useState(() => speechCtor() !== null);

  // the engine's whole-night plan for this profile and mode (computed in the worker on every change)
  const total = plan?.total ?? null;
  const n1 = plan?.byMatch[String(data.ch1.match_id)] ?? 0, n2 = plan?.byMatch[String(data.ch2.match_id)] ?? 0;
  const mark = () => setBefore(total);
  const apply = async (t = text) => {
    if (!t.trim()) return;
    setBusy(true); mark();
    const r = await readBrief(t, profile);
    setProfile(r.profile, t.trim()); setSrc(r.source === "llm" ? "Read by the language model" : "Read by rules"); setBusy(false);
  };
  const listen = () => {
    const C = speechCtor(); if (!C) return;
    if (listening) { rec.current?.stop(); return; }
    const r = new C(); r.lang = "en-IN"; r.interimResults = false;
    r.onresult = (e) => { const t = e.results[0]?.[0]?.transcript; if (t) setText((x) => `${x} ${t}`.trim().slice(0, MAX_INPUT)); };
    r.onend = () => setListening(false); rec.current = r; setListening(true); r.start();
  };
  const appetite = profile.prefs.appetite ?? "big";
  const chip = "rounded-full border border-hair bg-card px-3 py-1.5 text-sm hover:border-ink/40 aria-checked:border-ink aria-checked:bg-ink aria-checked:text-paper";

  return (
    <section id="tour-brief" aria-labelledby="brief-title" className="relative overflow-hidden rounded-[var(--r-card)] border border-ink/15 bg-card p-4 shadow-[0_1px_0_rgba(14,14,16,.04)] md:p-5">
      <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,var(--t1),var(--t2),var(--live))]" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-ink text-paper"><Sparkles size={16} aria-hidden /></span>
            <h3 id="brief-title" className="display text-3xl leading-none">Brief your agent</h3>
          </div>
          <p className="mt-1.5 text-sm text-ink-2">Say what you care about in your own words. It re-plans the whole night instantly.</p>
          <form className="mt-3 flex items-stretch gap-2" onSubmit={(e) => { e.preventDefault(); void apply(); }}>
            <label htmlFor="brief-text" className="sr-only">Your preferences</label>
            <input id="brief-text" value={text} maxLength={MAX_INPUT} onChange={(e) => setText(e.target.value)} placeholder={EXAMPLES[0]!.text}
              className="min-w-0 flex-1 rounded-full border border-hair bg-paper px-4 py-2.5 text-[15px] outline-none focus:border-ink" />
            {canSpeak && <button type="button" onClick={listen} aria-pressed={listening} aria-label={listening ? "Stop listening" : "Speak your brief"} className="grid w-11 shrink-0 place-items-center rounded-full border border-hair hover:border-ink/40 aria-pressed:border-live aria-pressed:bg-live aria-pressed:text-white"><Mic size={18} aria-hidden /></button>}
            <button type="submit" disabled={busy || !text.trim()} className="shrink-0 rounded-full bg-live px-4 font-semibold text-white disabled:opacity-40">{busy ? "Reading…" : "Brief it"}</button>
          </form>
          <div className="mt-2 hidden flex-wrap gap-1.5 sm:flex">
            <span className="self-center text-xs text-ink-2">Try:</span>
            {EXAMPLES.map((e) => <button key={e.label} onClick={() => { setText(e.text); void apply(e.text); }} className="rounded-full bg-wash px-2.5 py-1 text-xs hover:bg-hair">{e.label}</button>)}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <ul className="contents" aria-label="Parsed profile">{profileChips(profile).map((c) => <li key={c} className="rounded-full border border-t1/30 bg-[color-mix(in_srgb,var(--t1)_8%,white)] px-2.5 py-1 text-xs text-[var(--t1)]">{c}</li>)}</ul>
            <span className="text-xs text-ink-2">{src ?? "Demo fan"}{note && src ? `: “${note.slice(0, 60)}${note.length > 60 ? "…" : ""}”` : ""}</span>
          </div>
        </div>
        <div className="min-w-0 space-y-3 lg:border-l lg:border-hair lg:pl-5">
          <div role="radiogroup" aria-label="You are" className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 w-full text-sm font-semibold sm:w-auto">Right now you are</span>
            {PERSONAS.map((p) => (
              <button key={p.id} role="radio" aria-checked={persona === p.id} onClick={() => { mark(); setPersona(p.id); }} className={chip}>
                <span className="hidden sm:inline">{p.label}</span><span className="sm:hidden">{p.short}</span></button>))}
          </div>
          <div role="radiogroup" aria-label="How often should it call you" className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 w-full text-sm font-semibold sm:w-auto">Call me</span>
            {APPETITES.map((a) => (
              <button key={a.id} role="radio" aria-checked={appetite === a.id} onClick={() => { mark(); setAppetite(a.id); }} className={chip} title={a.line}>{a.label}</button>))}
          </div>
          <p className="flex flex-wrap items-baseline gap-x-2 rounded-[var(--r-s)] bg-wash px-3 py-2 text-sm" aria-live="polite">
            <b className="display text-2xl leading-none">{total ?? "…"}</b><span>calls planned tonight</span>
            <span className="text-ink-2">{n1} in {data.ch1.home.name} v {data.ch1.away.name} · {n2} in {data.ch2.home.name} v {data.ch2.away.name}</span>
            {before !== null && total !== null && before !== total && <span className="rounded-full bg-ink px-2 py-0.5 text-xs text-paper">was {before}</span>}
            <button onClick={() => setPrefsOpen(true)} className="ml-auto inline-flex items-center gap-1 text-xs font-medium underline underline-offset-2"><SlidersHorizontal size={12} aria-hidden />Fine-tune</button>
          </p>
        </div>
      </div>
    </section>
  );
}
