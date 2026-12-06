"use client";
import type { Decision } from "@jaldi/engine";
import * as ToggleGroup from "@radix-ui/react-toggle-group";
import * as Tooltip from "@radix-ui/react-tooltip";
import { CircleHelp, Pause, Play, ScanEye, Sparkles, Volume2, VolumeX } from "lucide-react";
import { chOf, momentTime, TIER_LABEL } from "../../lib/alerts";
import type { DemoData } from "../../lib/loader";
import { sting } from "../../lib/sound";
import { phoneClock, useScene, type Speed } from "../../lib/store";

export const fmt = (w: number) => `${String(Math.floor(w / 60)).padStart(2, "0")}:${String(Math.floor(w % 60)).padStart(2, "0")}`;
const KIND: Record<string, string> = { corner_awarded: "the corner", free_kick_danger: "the free kick", penalty_awarded: "the penalty" };

/** "Switch kar · 25 s before the corner": lead to the real moment, from the data, or what kind of alert it was. */
export function markerText(d: Decision, data: DemoData): string {
  const tl = chOf(d.matchId, data.ch1.match_id) === "ch1" ? data.ch1 : data.ch2;
  const mw = momentTime(d, tl);
  const what = KIND[String(d.triggerType)] ?? (d.copyKey.endsWith(".now") ? null : "a big moment");
  const lead = mw !== null && mw > d.t && what ? `${Math.round(mw - d.t)} s before ${what}` : d.copyKey.endsWith(".now") ? "head start on your stream delay" : "nothing came of it";
  return `${TIER_LABEL[d.tier]} · ${lead} · ${tl.home.name} v ${tl.away.name}`;
}

function Timeline({ data, alerts }: { data: DemoData; alerts: Decision[] }) {
  const w = useScene((s) => s.w), endW = useScene((s) => s.endW), seek = useScene((s) => s.seek);
  const goals = [...data.ch1.moments, ...data.ch2.moments].filter((m) => m.type === "goal" || m.type === "own_goal");
  const at = (x: number) => `${(x / endW) * 100}%`;
  return (
    <div id="tour-timeline" className="relative min-w-0 flex-1">
      <div className="relative h-5">
        {goals.map((g, i) => (
          <Tooltip.Root key={`g${i}`}><Tooltip.Trigger asChild>
            <span className="absolute top-0 -translate-x-1/2 cursor-default text-[13px] leading-none" style={{ left: at(g.w) }} aria-label={`Goal ${g.minute}'`}>⚽</span>
          </Tooltip.Trigger><Tooltip.Portal><Tooltip.Content sideOffset={6} className="z-[60] rounded-md bg-ink px-2 py-1 text-xs text-paper">Goal, {g.minute}&prime;</Tooltip.Content></Tooltip.Portal></Tooltip.Root>))}
      </div>
      <input type="range" min={0} max={endW} step={1} value={Math.floor(w)} onChange={(e) => seek(Number(e.target.value))}
        aria-label="Match night timeline" aria-valuetext={`${fmt(w)} into the night`} className="h-2 w-full cursor-pointer accent-[var(--live)]" />
      <div className="relative h-4">
        {alerts.map((d) => (
          <Tooltip.Root key={`${d.momentId}-${d.t}`}><Tooltip.Trigger asChild>
            <button className="absolute top-0.5 h-3 w-3 -translate-x-1/2 rounded-full border-2 border-card" style={{ left: at(d.t), background: `var(--t${d.tier})` }}
              onClick={() => seek(Math.max(0, d.t - 8))} aria-label={markerText(d, data)} />
          </Tooltip.Trigger><Tooltip.Portal><Tooltip.Content sideOffset={6} className="z-[60] max-w-[260px] rounded-md bg-ink px-2 py-1 text-xs text-paper">{markerText(d, data)}</Tooltip.Content></Tooltip.Portal></Tooltip.Root>))}
      </div>
    </div>
  );
}

export function Dock({ data, alerts, onGuide }: { data: DemoData; alerts: Decision[]; onGuide: () => void }) {
  const s = useScene();
  const speeds: Speed[] = [1, 4, 16];
  const seg = "rounded-full px-2 py-1.5 sm:px-3 text-sm font-medium text-ink-2 data-[state=on]:bg-ink data-[state=on]:text-paper";
  const icon = "inline-flex h-9 min-w-9 sm:h-10 sm:min-w-10 items-center justify-center gap-1.5 rounded-full border border-hair bg-card px-3 text-sm font-medium hover:border-ink/40 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-paper";
  return (
    <Tooltip.Provider delayDuration={100}>
      <div id="tour-dock" role="toolbar" aria-label="Demo controls"
        className="sticky bottom-0 z-[52] -mx-5 border-t border-hair bg-paper/95 px-4 py-2.5 backdrop-blur md:static md:mx-0 md:rounded-[var(--r-card)] md:border md:bg-card md:px-4 md:py-3">
        <div className="flex items-center gap-2 sm:gap-3">
          <button id="tour-play" onClick={() => s.setPlaying(!s.playing)} aria-label={s.playing ? "Pause" : "Play"}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-live text-white hover:brightness-110">
            {s.playing ? <Pause size={20} className="fill-white" /> : <Play size={20} className="ml-0.5 fill-white" />}
          </button>
          <ToggleGroup.Root type="single" value={String(s.speed)} onValueChange={(v) => v && s.setSpeed(Number(v) as Speed)} aria-label="Speed" className="flex rounded-full bg-wash p-0.5">
            {speeds.map((k) => <ToggleGroup.Item key={k} value={String(k)} className={seg} aria-label={`${k} times speed`}>{k}×</ToggleGroup.Item>)}
          </ToggleGroup.Root>
          <span className="hidden text-sm tabular-nums text-ink-2 sm:inline" aria-label={`Phone clock ${phoneClock(s.w)}`}>{phoneClock(s.w)}</span>
          <Timeline data={data} alerts={alerts} />
        </div>
        <div className="mt-1.5 flex items-center gap-2 md:mt-2">
          <ToggleGroup.Root id="tour-compare" type="single" value={s.withJaldi ? "with" : "without"} onValueChange={(v) => v && s.setWithJaldi(v === "with")} aria-label="Compare" className="flex rounded-full bg-wash p-0.5">
            <ToggleGroup.Item value="without" className={seg}>Without<span className="hidden sm:inline"> Jaldi Aa</span></ToggleGroup.Item>
            <ToggleGroup.Item value="with" className={seg}>With<span className="hidden sm:inline"> Jaldi Aa</span></ToggleGroup.Item>
          </ToggleGroup.Root>
          <div className="ml-auto flex gap-1 sm:gap-2">
            <button id="tour-xray" className={icon} aria-pressed={s.xray} onClick={() => s.setXray(!s.xray)}><ScanEye size={16} aria-hidden /><span className="sr-only sm:not-sr-only">X-ray</span></button>
            <button id="tour-prefs" className={icon} onClick={() => { document.getElementById("tour-brief")?.scrollIntoView({ behavior: "smooth", block: "center" }); setTimeout(() => document.getElementById("brief-text")?.focus({ preventScroll: true }), 400); }}><Sparkles size={16} aria-hidden /><span className="sr-only sm:not-sr-only">Brief the AI</span></button>
            <button className={icon} aria-pressed={s.sound} onClick={() => { s.setSound(!s.sound); if (!s.sound) sting(); }} aria-label={s.sound ? "Sound on" : "Sound off"}>
              {s.sound ? <Volume2 size={16} aria-hidden /> : <VolumeX size={16} aria-hidden />}</button>
            <button className={icon} onClick={onGuide}><CircleHelp size={16} aria-hidden /><span className="sr-only sm:not-sr-only">Guide</span></button>
          </div>
        </div>
      </div>
    </Tooltip.Provider>
  );
}
