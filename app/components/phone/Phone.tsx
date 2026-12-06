"use client";
import type { Decision } from "@jaldi/engine";
import { useEffect, useState } from "react";
import { chOf, copyFor, DISPLAY_S, genericFeed, momentTime, realMomentUrl, TIER_LABEL } from "../../lib/alerts";
import type { DemoData } from "../../lib/loader";
import { useWhy } from "../../lib/useWhy";
import { chime, sting, voice } from "../../lib/sound";
import { useScene, type FanMode } from "../../lib/store";
import { kit } from "../../lib/tvstate";
import { use360 } from "../../lib/use360";
import { Sticker } from "../stickers";
import { Pitch2D } from "../tv/Pitch2D";
import { heatAt } from "../../lib/frames";
import type { StickerKind } from "../../lib/tiers";

const GLYPH: Record<number, StickerKind> = { 1: "eyes", 2: "lightning", 3: "siren" };
const MODES: [FanMode, string][] = [["watching", "Watching"], ["busy", "Busy"], ["meeting", "Meeting"], ["asleep", "Asleep"]];

/** The alert currently on screen, or null. Alerts expire after a per-tier display window. */
export function useActiveAlert(): Decision | null {
  const { w, alerts, dismissed, withJaldi } = useScene();
  if (!withJaldi) return null;
  return alerts.filter((d) => d.tier > 0 && w >= d.t && w - d.t < DISPLAY_S[d.tier]! && !dismissed.includes(d.momentId)).at(-1) ?? null;
}

export function RoomDim() {
  const a = useActiveAlert();
  return <div aria-hidden className="pointer-events-none fixed inset-0 z-10 bg-black transition-opacity duration-[var(--d-slow)]" style={{ opacity: a?.tier === 3 ? 0.72 : 0 }} />;
}

function Ring({ remaining, total }: { remaining: number; total: number }) {
  const r = 18, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, remaining / total));
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" role="img" aria-label={`About ${Math.ceil(remaining)} seconds before it reaches your screen`}>
      <circle cx="24" cy="24" r={r} fill="none" stroke="var(--c-line)" strokeWidth="4" />
      <circle cx="24" cy="24" r={r} fill="none" stroke="var(--t2)" strokeWidth="4" strokeDasharray={c} strokeDashoffset={c * (1 - f)} transform="rotate(-90 24 24)" />
      <text x="24" y="28" textAnchor="middle" fontSize="12" fill="var(--c-chalk)">{Math.ceil(remaining)}</text>
    </svg>
  );
}

function AlertLayer({ d, data }: { d: Decision; data: DemoData }) {
  const { w, setChannel, dismiss, giveFeedback, feedbackLog } = useScene();
  const { data: d360 } = use360();
  const [why, setWhy] = useState(false);
  const copy = copyFor(d), target = chOf(d.matchId, data.ch1.match_id), tl = target === "ch1" ? data.ch1 : data.ch2;
  const mw = momentTime(d, tl); // the real moment, never the alert time; null if it never happened
  const url = mw === null ? null : realMomentUrl(target, tl, data.video, mw);
  const delay = useScene.getState().profile.streamDelayS.ott, remaining = delay - (w - d.t);
  const whyRes = useWhy(d, why);
  const given = feedbackLog.find((f) => f.momentId === d.momentId);
  const go = () => { setChannel(target); dismiss(d.momentId); };
  const tierName = `T${d.tier}`;
  const frame = d.tier === 3 ? "absolute inset-2 z-20 flex flex-col justify-between pt-12" : d.tier === 2 ? "absolute inset-x-2 top-12 z-20" : "absolute inset-x-3 top-11 z-20";
  const btn = "rounded-[var(--r-chip)] px-3 py-2 text-sm font-bold";
  return (
    <div className={`tier tier-edge ${frame} p-3`} data-tier={d.tier} role="alert" style={{ animation: "rise var(--d-med) var(--ease-out)", background: d.tier === 3 ? "color-mix(in srgb, var(--t3) 28%, var(--c-night))" : undefined, boxShadow: "var(--e-glow)" }}>
      <div className="flex items-start gap-3" style={{ color: `var(--t${d.tier})` }}>
        <span className="relative"><Sticker kind={GLYPH[d.tier]!} size={d.tier === 3 ? 56 : 36} />
          {d.tier > 1 && <i className="absolute inset-0 rounded-full border-2" style={{ borderColor: "currentColor", animation: "ripple 1.4s var(--ease-out) infinite" }} aria-hidden />}</span>
        <div className="min-w-0 flex-1">
          <p className={`display whitespace-nowrap ${d.tier === 3 ? "text-5xl" : "text-xl"}`}><span className="sr-only">{tierName}. </span>{copy.title}</p>
          <p className="text-sm text-chalk">{copy.match}</p>
        </div>
        {d.tier === 2 && <Ring remaining={remaining} total={delay} />}
      </div>
      <p className="mt-2 text-sm text-chalk">{copy.line}</p>
      {d.tier === 2 && d360 && (
        <div className="mt-2 flex items-center gap-2">
          <div className="w-24 overflow-hidden rounded-[var(--r-chip)] border border-line"><Pitch2D data={d360[target]} home={kit(tl.home.name)} away={kit(tl.away.name)} small /></div>
          <span className="text-xs text-dim">heat: {["quiet", "warm", "hot", "boiling"][heatAt(tl, w)]}<br />~{Math.max(0, Math.ceil(remaining))}s before it reaches your screen</span>
        </div>)}
      {d.tier === 3 && <p className="mt-1 text-center text-xs text-dim" aria-live="polite">Caption: “Jaldi aa!”</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {d.tier > 1 && <button className={btn} style={{ background: `var(--t${d.tier})`, color: `var(--t${d.tier}-ink)` }} onClick={go}>{d.tier === 3 ? "Take me there" : `Switch to CH${target === "ch1" ? 1 : 2}`}</button>}
        {d.tier > 1 && mw !== null && (url
          ? <a className={`${btn} border border-line`} href={url} target="_blank" rel="noopener noreferrer">Watch the real moment</a>
          : <span className={`${btn} border border-line text-dim`} aria-disabled title="Official highlights link pending verification">Official highlights: link pending</span>)}
        <button className={`${btn} border border-line`} onClick={() => setWhy(!why)} aria-expanded={why}>Why?</button>
        <button className={`${btn} text-dim`} onClick={() => dismiss(d.momentId)}>Dismiss</button>
      </div>
      {why && <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-chalk" aria-live="polite">{whyRes.lines.map((l) => <li key={l}>{l}</li>)}</ul>}
      <div className="mt-2 flex flex-wrap items-center gap-1 text-[11px]" role="group" aria-label="Was this worth it?">
        {given ? <span className="text-dim">Thanks. Your price for interruptions is now ×{useScene.getState().profile.priceMultiplier.toFixed(2)}.</span> : (<>
          <span className="text-dim">Worth it?</span>
          <button className="rounded-[var(--r-chip)] border border-line px-2 py-0.5" onClick={() => giveFeedback(d.momentId, "worth_it")}>Yes</button>
          <button className="rounded-[var(--r-chip)] border border-line px-2 py-0.5" onClick={() => giveFeedback(d.momentId, "not_worth_it")}>Too much</button>
          <button className="rounded-[var(--r-chip)] border border-line px-2 py-0.5" onClick={() => giveFeedback(d.momentId, "should_have_called")}>Call me more</button></>)}
      </div>
    </div>
  );
}

function Screen({ mode }: { mode: FanMode }) {
  if (mode === "asleep") return <div className="grid h-full place-items-center text-center"><div><p className="display text-6xl">03:12</p><p className="text-sm text-dim">Lock screen</p></div></div>;
  if (mode === "watching") return (
    <div className="space-y-2 p-3 pt-12 text-sm"><p className="text-dim">Squad chat</p>
      {["Aarav: is Japan pressing high?", "Meera: they need a goal", "Kabir: switch to the other game?"].map((m) => <p key={m} className="w-fit rounded-xl bg-raised px-3 py-1.5">{m}</p>)}</div>);
  return (
    <div className="space-y-2 p-3 pt-12 text-sm"><p className="text-dim">{mode === "meeting" ? "In a meeting · haptic only, top tier" : "Work app"}</p>
      {["Q3 review deck", "Reply to vendor", "Standup notes"].map((m) => <p key={m} className="rounded-lg border border-line px-3 py-2">{m}</p>)}</div>);
}

export function Phone({ data }: { data: DemoData }) {
  const { w, mode, setMode, withJaldi, sound, setSound } = useScene();
  const active = useActiveAlert();
  const id = active?.momentId;
  useEffect(() => {
    if (!active || !sound) return;
    if (active.tier === 3) { chime(3); voice("Jaldi aa!"); } else chime(active.tier as 1 | 2);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire once per alert id
  }, [id, sound]);
  const generic = withJaldi ? [] : genericFeed([data.ch1, data.ch2], w);
  const tier = active?.tier ?? 0;
  return (
    <div className="space-y-3">
      <div className="relative z-20 mx-auto h-[540px] w-[270px] overflow-hidden rounded-[var(--r-phone)] border-2 bg-night" aria-label="Phone"
        style={{ borderColor: tier ? `var(--t${tier})` : "var(--c-line)", boxShadow: tier === 3 ? "0 0 60px var(--t3)" : tier ? "var(--e-glow)" : "var(--e-1)", ["--glow" as string]: tier ? `var(--t${tier})` : "var(--c-line)" }}>
        {/* status pill: alerts grow from here */}
        <div className="absolute left-1/2 top-2 z-30 h-6 -translate-x-1/2 rounded-full bg-black transition-all duration-[var(--d-med)]" style={{ width: tier ? 150 : 84, boxShadow: tier ? `0 0 0 2px var(--t${tier})` : undefined, animation: tier && mode === "meeting" ? "heat-pulse 0.4s 2" : undefined }}>
          {tier > 0 && <span className="display block text-center text-sm leading-6" style={{ color: `var(--t${tier})` }}>{TIER_LABEL[tier]}</span>}
        </div>
        <Screen mode={mode} />
        {active && <AlertLayer key={active.momentId} d={active} data={data} />}
        {generic.length > 0 && (
          <ul className="absolute inset-x-2 top-12 space-y-1" aria-label="Notifications without Jaldi Aa">
            <li className="px-1 text-[10px] text-dim">Illustrative delays: 20 s, 30 s, 40 s after the event</li>
            {generic.map((g) => <li key={g.key} className="rounded-xl bg-[#2b2f36] px-3 py-2 text-xs text-[#c9ced6]"><b>{g.app}</b><br />{g.text}</li>)}
          </ul>)}
        {withJaldi && !active && mode !== "asleep" && <p className="absolute inset-x-0 bottom-4 text-center text-xs text-dim">Quiet. Nothing worth your attention.</p>}
      </div>
      <div className="mx-auto flex w-[270px] flex-wrap items-center gap-1" role="group" aria-label="Fan mode">
        {MODES.map(([m, l]) => <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)} className="rounded-[var(--r-chip)] border border-line px-2 py-1 text-xs aria-pressed:bg-chalk aria-pressed:text-night">{l}</button>)}
        <button aria-pressed={sound} onClick={() => { setSound(!sound); if (!sound) sting(); }} className="ml-auto rounded-[var(--r-chip)] border border-line px-2 py-1 text-xs aria-pressed:bg-chalk aria-pressed:text-night">{sound ? "Sound on" : "Sound off"}</button>
      </div>
    </div>
  );
}
