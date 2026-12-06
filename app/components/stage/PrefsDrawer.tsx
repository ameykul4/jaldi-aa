"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { Mic, X } from "lucide-react";
import { useRef, useState } from "react";
import { MAX_INPUT, parseProfileRules, toFanProfile, type ParsedProfile } from "../../lib/profileParse";
import { useScene } from "../../lib/store";

type Recognition = { lang: string; interimResults: boolean; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; start: () => void; stop: () => void };
type RecCtor = new () => Recognition;
const speechCtor = (): RecCtor | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};
const EXAMPLES = ["I support Japan and follow the group table. Call me for set pieces.", "Germany fan, hate Spain. Max 2 big calls a match.", "Only the biggest moments for Japan, no sound."];
/** Deterministic keyword check for the set-piece opt-in (applied after either parser; the LLM schema has no such field). */
const wantsSetPieces = (t: string) => /set[- ]?pieces?|corners?|free[- ]?kicks?/i.test(t);

export function PrefsDrawer() {
  const open = useScene((s) => s.prefsOpen), setOpen = useScene((s) => s.setPrefsOpen);
  const profile = useScene((s) => s.profile), setProfile = useScene((s) => s.setProfile), note = useScene((s) => s.profileNote), resetLearning = useScene((s) => s.resetLearning);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [src, setSrc] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const rec = useRef<Recognition | null>(null);
  const [canSpeak] = useState(() => speechCtor() !== null);
  const setPieces = profile.prefs.callFor?.setPieces === true;

  const apply = async () => {
    const t = text.trim().slice(0, MAX_INPUT); if (!t) return;
    setBusy(true);
    let parsed: ParsedProfile; let source = "rules";
    try {
      const r = await fetch("/api/profile-parse", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: t }) });
      if (!r.ok) throw new Error(String(r.status));
      const j = (await r.json()) as { source: string; profile: ParsedProfile }; parsed = j.profile; source = j.source;
    } catch { parsed = parseProfileRules(t); }
    const base = { ...profile, ...toFanProfile(parsed) };
    const next = { ...base, prefs: { ...base.prefs, callFor: { setPieces: wantsSetPieces(t) || setPieces } } };
    setProfile(next, t);
    setSrc(source === "llm" ? "Read by the language model" : "Read by rules");
    setBusy(false);
  };
  const listen = () => {
    const C = speechCtor(); if (!C) return;
    if (listening) { rec.current?.stop(); return; }
    const r = new C(); r.lang = "en-IN"; r.interimResults = false;
    r.onresult = (e) => { const t = e.results[0]?.[0]?.transcript; if (t) setText((x) => `${x} ${t}`.trim().slice(0, MAX_INPUT)); };
    r.onend = () => setListening(false); rec.current = r; setListening(true); r.start();
  };
  const follows = profile.entities.filter((e) => e.polarity === 1).map((e) => e.id), against = profile.entities.filter((e) => e.polarity === -1).map((e) => e.id);
  const chips = [
    ...follows.map((f) => `Follows ${f}`), ...against.map((f) => `Against ${f}`),
    ...(profile.linkedStakes.length ? ["Cares about the table"] : []),
    `Max ${profile.budget.perMatch} calls a match`,
    ...(setPieces ? ["Call me for set pieces"] : []),
    ...(!profile.prefs.tiersEnabled.t1 ? ["No nudges"] : []),
    ...(profile.prefs.voice ? [] : ["No voice"]),
  ];

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-ink/30" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-[71] max-h-[88vh] overflow-y-auto rounded-t-[var(--r-l)] bg-card p-6 shadow-2xl md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[440px] md:rounded-none md:rounded-l-[var(--r-l)]"
          style={{ animation: "rise .3s var(--ease-out)" }}>
          <div className="flex items-start justify-between gap-4">
            <Dialog.Title className="display text-4xl">Tell the AI what you care about</Dialog.Title>
            <Dialog.Close aria-label="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-wash"><X size={18} /></Dialog.Close>
          </div>
          <Dialog.Description className="mt-2 text-sm text-ink-2">Say it in your own words. The engine re-decides the whole night instantly.</Dialog.Description>
          <label htmlFor="pref-text" className="sr-only">Your preferences</label>
          <div className="mt-4 rounded-[var(--r-s)] border border-hair focus-within:border-ink">
            <textarea id="pref-text" value={text} maxLength={MAX_INPUT} rows={3} onChange={(e) => setText(e.target.value)} placeholder={EXAMPLES[0]} className="w-full resize-none rounded-[var(--r-s)] bg-transparent p-3 outline-none" />
            <div className="flex items-center gap-2 border-t border-hair px-2 py-2">
              {canSpeak && <button onClick={listen} aria-pressed={listening} className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm hover:bg-wash aria-pressed:bg-live aria-pressed:text-white"><Mic size={16} aria-hidden />{listening ? "Listening…" : "Speak"}</button>}
              <span className="text-xs text-ink-2">{text.length}/{MAX_INPUT}</span>
              <button onClick={apply} disabled={busy || !text.trim()} className="ml-auto rounded-full bg-ink px-4 py-1.5 text-sm font-semibold text-paper disabled:opacity-40">{busy ? "Reading…" : "Apply"}</button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {EXAMPLES.map((e) => <button key={e} onClick={() => setText(e)} className="rounded-full border border-hair px-3 py-1 text-left text-xs text-ink-2 hover:border-ink/40">{e}</button>)}
          </div>
          <h3 className="mt-7 font-semibold">Parsed profile</h3>
          <p className="text-xs text-ink-2">{src ?? "Demo fan"}{note ? `: “${note}”` : ""}</p>
          <ul className="mt-2 flex flex-wrap gap-2" aria-label="Parsed profile">{chips.map((c) => <li key={c} className="rounded-full bg-wash px-3 py-1 text-sm">{c}</li>)}</ul>
          <label className="mt-6 flex items-center justify-between gap-3 rounded-[var(--r-s)] border border-hair p-3">
            <span><span className="block text-sm font-semibold">Call me for set pieces</span><span className="text-xs text-ink-2">Only the top quarter by stakes, still within your budget</span></span>
            <input type="checkbox" className="h-5 w-5 accent-[var(--live)]" checked={setPieces}
              onChange={(e) => setProfile({ ...profile, prefs: { ...profile.prefs, callFor: { setPieces: e.target.checked } } }, note)} />
          </label>
          <div className="mt-4 flex items-center justify-between rounded-[var(--r-s)] bg-wash p-3 text-sm">
            <span>Interruption price <b>×{profile.priceMultiplier.toFixed(2)}</b><span className="block text-xs text-ink-2">Changes when you tap &ldquo;Too much&rdquo; or &ldquo;Call me more&rdquo;</span></span>
            <button onClick={resetLearning} className="rounded-full border border-hair bg-card px-3 py-1 text-xs">Reset</button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
