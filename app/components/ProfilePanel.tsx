"use client";
import type { FanProfile } from "@jaldi/engine";
import { useRef, useState } from "react";
import { MAX_INPUT, parseProfileRules, toFanProfile, type ParsedProfile } from "../lib/profileParse";
import { useScene } from "../lib/store";

type Recognition = { lang: string; interimResults: boolean; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; start: () => void; stop: () => void };
type RecCtor = new () => Recognition;
const speechCtor = (): RecCtor | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

export const summarise = (p: ParsedProfile): string => {
  const follow = p.entities.filter((e) => e.polarity === 1).map((e) => e.name), rival = p.entities.filter((e) => e.polarity === -1).map((e) => e.name);
  const tiers = ["t1", "t2", "t3"].filter((k) => p.tiers[k as "t1"]).map((k) => k.toUpperCase()).join(" ");
  return [follow.length ? `follows ${follow.join(", ")}` : "no team named", rival.length ? `against ${rival.join(", ")}` : "", p.linked_stakes.length ? `cares about the table for ${p.linked_stakes.join(", ")}` : "", `tiers ${tiers || "none"}`, `up to ${p.per_match} per match`, p.voice ? "voice on" : "voice off"].filter(Boolean).join(" · ");
};

/** Merges a parsed preference into the live profile, keeping stream delays and what the fan has taught it. */
export const mergeProfile = (cur: FanProfile, p: ParsedProfile): FanProfile => ({ ...cur, ...toFanProfile(p) });

const EXAMPLES = ["I support Japan and care about the group table. Only the big moments, max 2 a match.", "Germany fan, hate Spain. No voice please.", "Wake me up only for Costa Rica or Japan goals."];

export function ProfilePanel({ known, onSummary }: { known?: readonly string[]; onSummary?: (s: string) => void }) {
  const { profile, profileNote, setProfile } = useScene();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [listening, setListening] = useState(false);
  const rec = useRef<Recognition | null>(null);
  const [canSpeak] = useState(() => speechCtor() !== null);

  const apply = async () => {
    const t = text.trim().slice(0, MAX_INPUT);
    if (!t) return;
    setBusy(true); setMsg("");
    let parsed: ParsedProfile; let source = "rules";
    try {
      if (known) throw new Error("local");
      const r = await fetch("/api/profile-parse", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: t }) });
      if (!r.ok) throw new Error(String(r.status));
      const j = (await r.json()) as { source: string; profile: ParsedProfile };
      parsed = j.profile; source = j.source;
    } catch { parsed = parseProfileRules(t, known); }
    const sum = summarise(parsed);
    setProfile(mergeProfile(profile, parsed), `${sum} (${source === "llm" ? "read by the language model" : "read by rules"})`);
    onSummary?.(sum);
    setMsg(parsed.entities.length ? "" : "No team recognised, so nothing will feel personal. Try naming a team.");
    setBusy(false);
  };
  const listen = () => {
    const C = speechCtor(); if (!C) return;
    if (listening) { rec.current?.stop(); return; }
    const r = new C(); r.lang = "en-IN"; r.interimResults = false;
    r.onresult = (e) => { const t = e.results[0]?.[0]?.transcript; if (t) setText((x) => `${x} ${t}`.trim().slice(0, MAX_INPUT)); };
    r.onend = () => setListening(false);
    rec.current = r; setListening(true); r.start();
  };
  return (
    <section aria-label="Tell Jaldi Aa what you care about" className="rounded-[var(--r-card)] bg-surface p-3 text-sm">
      <h2 className="display text-xl">Your preferences</h2>
      <label className="mt-1 block text-xs text-dim" htmlFor="pref-text">Say it in your own words{canSpeak ? ", or tap the mic" : ""}</label>
      <textarea id="pref-text" value={text} maxLength={MAX_INPUT} rows={3} onChange={(e) => setText(e.target.value)} placeholder={EXAMPLES[0]}
        className="mt-1 w-full rounded-lg border border-line bg-night p-2 text-chalk" />
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <button className="rounded-[var(--r-chip)] bg-chalk px-3 py-1 font-bold text-night disabled:opacity-50" disabled={busy || !text.trim()} onClick={apply}>{busy ? "Reading…" : "Apply"}</button>
        {canSpeak && <button className="rounded-[var(--r-chip)] border border-line px-3 py-1" aria-pressed={listening} onClick={listen}>{listening ? "Listening… tap to stop" : "Speak"}</button>}
        <span className="text-[11px] text-dim">{text.length}/{MAX_INPUT}</span>
      </div>
      <div className="mt-1 flex flex-wrap gap-1">{EXAMPLES.map((e) => <button key={e} className="rounded-[var(--r-chip)] border border-line px-2 py-0.5 text-left text-[11px] text-dim" onClick={() => setText(e)}>{e.slice(0, 34)}…</button>)}</div>
      <p className="mt-2 text-xs text-chalk" aria-live="polite">{msg || profileNote}</p>
      <p className="text-[11px] text-dim">Interruption price ×{profile.priceMultiplier.toFixed(2)} (changes when you tap “Too much” or “Call me more” on an alert).</p>
    </section>
  );
}
