"use client";
import type { Decision } from "@jaldi/engine";
import { useEffect, useState } from "react";
import { BatteryFull, Eye, Repeat2, Signal, Siren, Wifi, CalendarClock, BriefcaseBusiness, Moon } from "lucide-react";
import { chOf, copyFor, DISPLAY_S, genericFeed, momentTime, realMomentUrl } from "../../lib/alerts";
import type { DemoData } from "../../lib/loader";
import { useWhy } from "../../lib/useWhy";
import { chime, voice } from "../../lib/sound";
import { phoneClock, useScene, type PersonaId } from "../../lib/store";
import { kit } from "../../lib/tvstate";
import { use360 } from "../../lib/use360";
import { Pitch2D } from "../tv/Pitch2D";

const TIER_ICON = { 1: Eye, 2: Repeat2, 3: Siren } as const;

/** The alert on screen now, or null: the newest one still inside its display window, not dismissed. */
export function useActiveAlert(): Decision | null {
  const w = useScene((s) => s.w), alerts = useScene((s) => s.alerts), dismissed = useScene((s) => s.dismissed), withJaldi = useScene((s) => s.withJaldi);
  if (!withJaldi) return null;
  return alerts.filter((d) => d.tier > 0 && w >= d.t && w - d.t < DISPLAY_S[d.tier]! && !dismissed.includes(d.momentId)).at(-1) ?? null;
}

/** T3 dims the whole page around the phone. */
export function RoomDim() {
  const a = useActiveAlert();
  return <div aria-hidden className="pointer-events-none fixed inset-0 z-40 bg-[#0b0b0d] transition-opacity duration-700" style={{ opacity: a?.tier === 3 ? 0.66 : 0 }} />;
}

// Fictional squad chat (UI filler, not interview quotes). Times are wall seconds on the night; no scores are mentioned.
const CHAT: { w: number; who: string; me?: boolean; text: string }[] = [
  { w: 0, who: "Aarav", text: "Kick-off! Both games on 🍿" }, { w: 240, who: "Meera", text: "Nervy start" }, { w: 700, who: "Kabir", text: "noooo" },
  { w: 1500, who: "You", me: true, text: "Still time" }, { w: 2900, who: "Aarav", text: "Half-time snacks?" }, { w: 4000, who: "Meera", text: "WHAT A TURNAROUND" },
  { w: 4500, who: "Kabir", text: "Anyone watching the other game?" }, { w: 5200, who: "You", me: true, text: "Holding on 😬" }, { w: 6100, who: "Meera", text: "Ten more minutes" },
];

function HomeScreen({ persona, w }: { persona: PersonaId; w: number }) {
  if (persona === "asleep") return (
    <div className="flex h-full flex-col items-center pt-16 text-center">
      <Moon aria-hidden size={18} className="text-scr-dim" />
      <p className="mt-2 text-6xl font-light tracking-tight">{phoneClock(w)}</p>
      <p className="mt-2 text-xs text-scr-dim">Sleep focus · only JALDI AA for Japan wakes you</p>
    </div>);
  if (persona === "meeting") return (
    <div className="space-y-2 px-3 pt-14 text-sm">
      <p className="flex items-center gap-1.5 text-xs text-scr-dim"><CalendarClock aria-hidden size={14} /> Calendar</p>
      <div className="rounded-xl bg-scr-raised p-3"><p className="font-semibold">Quarterly review</p><p className="text-xs text-scr-dim">Now · 90 min · Room 4B</p></div>
      <p className="text-xs text-scr-dim">In a meeting: haptic only, and only the top tier gets through.</p>
    </div>);
  if (persona === "busy") return (
    <div className="space-y-2 px-3 pt-14 text-sm">
      <p className="flex items-center gap-1.5 text-xs text-scr-dim"><BriefcaseBusiness aria-hidden size={14} /> Work</p>
      {["Priya: can you check slide 4?", "Deploy review at 10", "Rahul: numbers look good"].map((m) => <p key={m} className="rounded-xl bg-scr-raised px-3 py-2">{m}</p>)}
    </div>);
  const shown = CHAT.filter((m) => m.w <= w).slice(-5);
  return (
    <div className="flex h-full flex-col px-3 pb-9 pt-14 text-[13px]">
      <p className="border-b border-scr-line pb-2 text-center text-xs text-scr-dim"><b className="text-scr-ink">Match night squad</b> · 4 people</p>
      <ul className="mt-auto space-y-1.5" aria-label="Group chat">
        {shown.map((m) => (
          <li key={m.w} className={`max-w-[82%] rounded-2xl px-3 py-1.5 ${m.me ? "ml-auto bg-t1 text-white" : "bg-scr-raised"}`}>
            {!m.me && <span className="block text-[10px] font-semibold text-scr-dim">{m.who}</span>}{m.text}
            <span className="ml-2 text-[9px] opacity-60">{phoneClock(m.w)}</span>
          </li>))}
      </ul>
    </div>);
}

function Ring({ remaining, total, label }: { remaining: number; total: number; label: string }) {
  const r = 17, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, remaining / total));
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" role="img" aria-label={label} className="shrink-0">
      <circle cx="22" cy="22" r={r} fill="none" stroke="#ffffff22" strokeWidth="4" />
      <circle cx="22" cy="22" r={r} fill="none" stroke="var(--t2)" strokeWidth="4" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - f)} transform="rotate(-90 22 22)" />
      <text x="22" y="26" textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">{Math.max(0, Math.ceil(remaining))}s</text>
    </svg>
  );
}

function Alert({ d, data }: { d: Decision; data: DemoData }) {
  const w = useScene((s) => s.w), setChannel = useScene((s) => s.setChannel), dismiss = useScene((s) => s.dismiss);
  const giveFeedback = useScene((s) => s.giveFeedback), feedbackLog = useScene((s) => s.feedbackLog), mult = useScene((s) => s.profile.priceMultiplier);
  const { data: d360 } = use360();
  const [why, setWhy] = useState(false);
  const copy = copyFor(d), target = chOf(d.matchId, data.ch1.match_id), tl = target === "ch1" ? data.ch1 : data.ch2;
  const mw = momentTime(d, tl);
  const url = mw === null ? null : realMomentUrl(target, tl, data.video, mw);
  const kick = d.triggerType === "corner_awarded" || d.triggerType === "free_kick_danger" || d.triggerType === "penalty_awarded" ? mw : null;
  const whyRes = useWhy(d, why);
  const given = feedbackLog.find((f) => f.momentId === d.momentId);
  const Icon = TIER_ICON[d.tier as 1 | 2 | 3];
  const chip = "rounded-full px-3 py-1.5 text-xs font-semibold";
  const tierBg = `var(--t${d.tier})`, tierInk = `var(--t${d.tier}-ink)`;

  const feedback = (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]" role="group" aria-label="Was this worth it?">
      {given ? <span className="text-scr-dim">Got it. Your interruption price is now ×{mult.toFixed(2)}.</span> : (<>
        <span className="text-scr-dim">Worth it?</span>
        {([["worth_it", "Yes"], ["not_worth_it", "Too much"], ["should_have_called", "Call me more"]] as const).map(([k, l]) => (
          <button key={k} className="rounded-full border border-scr-line px-2 py-0.5 hover:bg-scr-raised" onClick={() => giveFeedback(d.momentId, k)}>{l}</button>))}</>)}
    </div>);
  const whyBlock = why && <p className="mt-2 text-xs leading-snug text-scr-ink/90" aria-live="polite">{whyRes.lines.join(" ")}</p>;
  const header = (
    <div className="flex items-center gap-1.5 text-[11px] text-ink-2">
      <span className="grid h-4 w-4 place-items-center rounded-[5px] bg-live text-[9px] text-white" aria-hidden>⚡</span><span className="font-semibold text-ink">Jaldi Aa</span><span className="ml-auto">now</span>
    </div>);

  if (d.tier === 3) return (
    <div role="alert" className="absolute inset-0 z-20 flex flex-col justify-between bg-[radial-gradient(circle_at_50%_30%,#ff4a1f_0%,#a51d03_55%,#3a0a02_100%)] px-4 pb-6 pt-14 text-white" style={{ animation: "rise .35s var(--ease-out)" }}>
      <div className="text-center">
        <Siren aria-hidden size={56} className="mx-auto" style={{ animation: "heat-pulse .7s infinite" }} />
        <p className="display mt-3 text-[56px] leading-none"><span className="sr-only">Top tier. </span>JALDI AA</p>
        <p className="mt-2 font-semibold">{copy.match}</p>
        <p className="text-sm text-white/85">{copy.line}</p>
        <p className="mt-3 inline-block rounded-full bg-black/35 px-3 py-1 text-xs" aria-live="polite">Caption: &ldquo;Jaldi aa!&rdquo;</p>
      </div>
      <div className="space-y-2">
        <button className="w-full rounded-full bg-white py-3 font-bold text-[#a51d03]" onClick={() => { setChannel(target); dismiss(d.momentId); }}>Take me there · CH {target === "ch1" ? 1 : 2}</button>
        <div className="flex justify-center gap-2 text-xs">
          <button className="rounded-full border border-white/40 px-3 py-1" onClick={() => setWhy(!why)} aria-expanded={why}>Why?</button>
          <button className="rounded-full border border-white/40 px-3 py-1" onClick={() => dismiss(d.momentId)}>Dismiss</button>
        </div>
        {whyBlock}{feedback}
      </div>
    </div>);

  return (
    <div role="alert" className="absolute inset-x-2 top-11 z-20 rounded-[20px] bg-[#f6f4f0] p-3 text-ink shadow-2xl" style={{ animation: "drop .4s var(--ease-out)" }}>
      {header}
      <div className="mt-1.5 flex items-start gap-2.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px]" style={{ background: tierBg, color: tierInk }}><Icon aria-hidden size={20} /></span>
        <div className="min-w-0 flex-1">
          <p className="display text-[22px] leading-none" style={{ color: `var(--t${d.tier}-text)` }}><span className="sr-only">Tier {d.tier}. </span>{copy.title}</p>
          <p className="mt-0.5 text-[13px] font-semibold leading-tight">{copy.situation} · {copy.match}</p>
          <p className="text-xs text-ink-2">{copy.line}</p>
        </div>
      </div>
      {d.tier === 2 && (
        <div className="mt-2.5 rounded-[14px] bg-scr p-2 text-scr-ink">
          <div className="flex items-center gap-2">
            <div className="w-[52%] overflow-hidden rounded-md border border-scr-line">{d360 ? <div className="aspect-[3/2]"><Pitch2D data={d360[target]} home={kit(tl.home.name)} away={kit(tl.away.name)} small /></div> : <div className="aspect-[3/2]" />}</div>
            <div className="flex flex-1 flex-col items-center text-center text-[10px] text-scr-dim">
              {kick !== null && kick > w ? <><Ring remaining={kick - w} total={Math.max(20, kick - d.t)} label={`Kick in about ${Math.ceil(kick - w)} seconds`} /><span className="mt-0.5">kick in</span></> : <span className="text-xs text-scr-ink">Live now</span>}
            </div>
          </div>
          <button className="mt-2 w-full rounded-full bg-t2 py-2 text-sm font-bold text-ink" onClick={() => { setChannel(target); dismiss(d.momentId); }}>Switch to CH {target === "ch1" ? 1 : 2}</button>
        </div>)}
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button className={`${chip} bg-wash`} onClick={() => setWhy(!why)} aria-expanded={why}>Why?</button>
        {d.tier > 1 && mw !== null && url && <a className={`${chip} bg-wash`} href={url} target="_blank" rel="noopener noreferrer">Watch the real moment</a>}
        <button className={`${chip} text-ink-2`} onClick={() => dismiss(d.momentId)}>Dismiss</button>
      </div>
      {why && <p className="mt-2 text-xs leading-snug text-ink" aria-live="polite">{whyRes.lines.join(" ")}</p>}
      <div className="[&_*]:!text-ink-2 [&_button]:!border-hair">{feedback}</div>
    </div>);
}

export function PhoneDevice({ data }: { data: DemoData }) {
  const w = useScene((s) => s.w), persona = useScene((s) => s.persona), withJaldi = useScene((s) => s.withJaldi), sound = useScene((s) => s.sound);
  const active = useActiveAlert();
  const tier = active?.tier ?? 0;
  const buzz = active?.momentId ?? "none"; // re-keying replays the shake and ripples once per alert
  useEffect(() => {
    if (!active) return;
    if (sound) { if (active.tier === 3) { chime(3); voice("Jaldi aa!"); } else chime(active.tier as 1 | 2); }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per alert
  }, [active?.momentId]);
  const generic = withJaldi ? [] : genericFeed([data.ch1, data.ch2], w);
  const glow = tier ? `var(--t${tier})` : "transparent";
  return (
    <figure id="tour-phone" className="relative z-50 m-0 mx-auto w-full max-w-[300px]">
      {tier > 0 && <span key={`r1-${buzz}`} aria-hidden className="pointer-events-none absolute inset-0 rounded-[var(--r-phone)] border-2" style={{ borderColor: glow, animation: "ripple 1.3s var(--ease-out) 2" }} />}
      <div key={`b-${buzz}`} className="relative rounded-[var(--r-phone)] bg-[#15171b] p-[9px] shadow-[var(--e-object)]"
        style={{ animation: tier ? "shake .5s 1" : undefined, boxShadow: tier === 3 ? "0 0 0 2px var(--live), 0 0 80px 10px color-mix(in srgb, var(--live) 55%, transparent), var(--e-object)" : undefined }}>
        <span aria-hidden className="absolute -left-[3px] top-[18%] h-10 w-[3px] rounded-l bg-[#2a2c31]" />
        <span aria-hidden className="absolute -left-[3px] top-[30%] h-14 w-[3px] rounded-l bg-[#2a2c31]" />
        <span aria-hidden className="absolute -right-[3px] top-[24%] h-16 w-[3px] rounded-r bg-[#2a2c31]" />
        <div className="screen relative aspect-[9/19.2] overflow-hidden rounded-[36px] bg-scr text-scr-ink" aria-label="Phone screen">
          <div className="absolute inset-x-0 top-0 z-30 flex h-10 items-center justify-between px-6 text-[12px] font-semibold">
            <span>{phoneClock(w)}</span><span className="flex items-center gap-1" aria-hidden><Signal size={13} /><Wifi size={13} /><BatteryFull size={15} /></span>
          </div>
          <div aria-hidden className="absolute left-1/2 top-2 z-30 h-[26px] -translate-x-1/2 rounded-full bg-black transition-all duration-300" style={{ width: tier ? "40%" : "30%", boxShadow: tier ? `0 0 0 1.5px ${glow}` : undefined }} />
          <HomeScreen persona={persona} w={w} />
          {active && <Alert key={active.momentId} d={active} data={data} />}
          {generic.length > 0 && (
            <ul className="absolute inset-x-2 top-11 z-20 space-y-1.5" aria-label="Notifications from today's apps">
              {generic.map((g) => (
                <li key={g.key} className="rounded-[16px] bg-[#f6f4f0]/95 px-3 py-2 text-ink shadow-lg" style={{ animation: "drop .35s var(--ease-out)" }}>
                  <span className="flex text-[10px] text-ink-2"><b className="text-ink">{g.app}</b><span className="ml-auto">{phoneClock(g.w)}</span></span>
                  <span className="text-xs">{g.text}</span>
                </li>))}
            </ul>)}
          {withJaldi && !active && persona !== "asleep" && <p className="absolute inset-x-0 bottom-3 z-10 text-center text-[11px] text-scr-dim">Jaldi Aa is quiet: nothing worth your attention</p>}
          <span aria-hidden className="absolute bottom-1.5 left-1/2 z-30 h-1 w-24 -translate-x-1/2 rounded-full bg-white/70" />
        </div>
      </div>
    </figure>
  );
}
