"use client";
import { useEffect, useRef, useState } from "react";
import { loadDemo, type DemoData } from "../../lib/loader";
import { useScene } from "../../lib/store";
import { BriefPanel } from "./BriefPanel";
import { ErrorBoundary } from "../ErrorBoundary";
import { TIER_CHIPS } from "../site/HowItWorks";
import { Dock } from "./Dock";
import { Guide, TableCard } from "./Guide";
import { PhoneDevice, RoomDim } from "./PhoneDevice";
import { PrefsDrawer } from "./PrefsDrawer";
import { StoryBar, STEPS } from "./StoryBar";
import { runTour, tourSeen } from "./tour";
import { TvSet } from "./TvSet";
import { useClock, useStageEngine } from "./useStageEngine";
import { XrayPanel } from "./XrayPanel";

function Coach({ show, text }: { show: boolean; text: string }) {
  if (!show) return null;
  return <p className="pointer-events-none absolute -top-3 left-1/2 z-[55] -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-full bg-live px-3 py-1 text-xs font-semibold text-white shadow-lg" style={{ animation: "rise .3s var(--ease-out)" }}>{text} <span aria-hidden>▾</span></p>;
}

function Legend() {
  return (
    <section aria-labelledby="legend-title" className="rounded-[var(--r-card)] border border-hair bg-card p-4">
      <h3 id="legend-title" className="font-semibold">How loud it gets</h3>
      <ul className="mt-2 space-y-2 text-sm">
        {TIER_CHIPS.map(({ tier, icon: Icon, name, line, bg, ink }) => (
          <li key={tier} className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-[10px]" style={{ background: bg, color: ink }}><Icon size={16} aria-hidden /></span>
            <span><b className="display text-lg leading-none">{name}</b> <span className="text-ink-2">· {line}</span></span></li>))}
        <li className="flex items-center gap-3 text-ink-2"><span className="grid h-8 w-8 place-items-center rounded-[10px] bg-wash text-xs">—</span>Quiet · the default, most of the night</li>
      </ul>
    </section>
  );
}

export default function Stage() {
  const [data, setData] = useState<DemoData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const setEnd = useScene((s) => s.setEnd);
  const withJaldi = useScene((s) => s.withJaldi), alerts = useScene((s) => s.alerts), story = useScene((s) => s.story);
  useEffect(() => { loadDemo().then((d) => { setData(d); setEnd(Math.floor(Math.max(d.ch1.end_wall_s, d.ch2.end_wall_s))); }).catch((e: Error) => setError(e.message)); }, [setEnd]);
  useStageEngine(data); useClock();
  // test hook: lets the e2e/screenshot scripts drive the real store (no data or decisions are injected through it)
  useEffect(() => { (window as unknown as { __jaldi?: typeof useScene }).__jaldi = useScene; }, []);
  // CR-4: every new browser session that reaches the demo: the guide starts by itself once the TV is actually on screen; if the visitor came for the story, it plays after
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tv = root.current?.querySelector("#tour-tv");
    if (!data || tourSeen() || !tv) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const go = () => { t = setTimeout(() => void runTour(() => { if (location.hash.includes("story")) window.dispatchEvent(new Event("jaldi:story")); }), 500); };
    // came through a demo link ("Demo", "Watch the demo"): guide first, right away (then the story, if that was the link)
    if (location.hash.startsWith("#demo")) { go(); return () => { if (t) clearTimeout(t); }; }
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { io.disconnect(); go(); } }, { threshold: 0.3 }); // the TV, not the whole stage
    io.observe(tv);
    return () => { io.disconnect(); if (t) clearTimeout(t); };
  }, [data]);

  if (error) return <div role="alert" className="rounded-[var(--r-card)] border border-hair bg-card p-6 text-[var(--live-text)]">Could not load the match night: {error}</div>;
  if (!data) return <div role="status" className="grid aspect-[16/7] place-items-center rounded-[var(--r-card)] border border-hair bg-card text-ink-2">Loading the match night…</div>;
  const shown = withJaldi ? alerts.filter((d) => d.tier > 0) : [];
  const step = story === null ? null : STEPS[story]!;
  const coach = step ? (step.kind === "night" || step.kind === "results" ? "tv" : "phone") : null;
  return (
    <div ref={root} className="space-y-4">
      <RoomDim />
      <StoryBar data={data} />
      <div className="relative grid items-end gap-x-10 gap-y-8 md:grid-cols-[minmax(0,1fr)_minmax(200px,260px)] lg:grid-cols-[minmax(0,65fr)_minmax(0,25fr)]">
        <ErrorBoundary label="TV">
          <div className="relative min-w-0">
            <p className={`label mb-2 ${coach === "tv" ? "invisible" : ""}`}>Your TV — the match you&rsquo;re watching</p>
            <div className="relative"><Coach show={coach === "tv"} text="Look at the TV" /><TvSet data={data} /></div>
            <div className="mt-3"><Guide data={data} /></div>
          </div>
        </ErrorBoundary>
        <ErrorBoundary label="Phone">
          <div className="relative min-w-0 self-end">
            <p className={`label mb-2 text-center ${coach === "phone" ? "invisible" : ""}`}>Your phone — where Jaldi Aa reaches you</p>
            <div className="relative"><Coach show={coach === "phone"} text="Watch the phone" /><PhoneDevice data={data} /></div>
          </div>
        </ErrorBoundary>
        <XrayPanel data={data} />
      </div>
      <Dock data={data} alerts={shown} onGuide={() => void runTour()} />
      <BriefPanel data={data} />
      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,65fr)_minmax(0,35fr)]">
        <TableCard data={data} />
        <Legend />
      </div>
      <PrefsDrawer />
    </div>
  );
}
