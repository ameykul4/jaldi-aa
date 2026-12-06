"use client";
import type { Decision } from "@jaldi/engine";
import { heatAt, liveTable, minuteAt, scoreAt } from "../lib/frames";
import type { DemoData } from "../lib/loader";
import { useScene, type ChannelId, type Speed } from "../lib/store";

const HEAT_COLOR = ["var(--c-line)", "var(--t1)", "var(--t2)", "var(--t3)"];
const HEAT_NAME = ["quiet", "warm", "hot", "boiling"];
export const fmt = (w: number) => `${String(Math.floor(w / 60)).padStart(2, "0")}:${String(Math.floor(w % 60)).padStart(2, "0")}`;

export function Ticker({ data }: { data: DemoData }) {
  const { w, channel, setChannel } = useScene();
  const chans: [ChannelId, DemoData["ch1"]][] = [["ch1", data.ch1], ["ch2", data.ch2]];
  return (
    <ul className="flex gap-2" aria-label="Channels">
      {chans.map(([id, tl], i) => {
        const [h, a] = scoreAt(tl, w); const heat = heatAt(tl, w); const m = minuteAt(tl, w);
        return (
          <li key={id} className="flex-1">
            <button onClick={() => setChannel(id)} aria-pressed={channel === id}
              className="w-full rounded-[var(--r-chip)] border border-line bg-surface px-3 py-2 text-left aria-pressed:border-chalk">
              <span className="text-xs text-dim">CH{i + 1} · {m.label}</span>
              <span className="display block text-2xl">{tl.home.name} {h}–{a} {tl.away.name}</span>
              <span className="mt-1 flex items-center gap-2 text-xs" data-heat={heat}>
                <span className="flex gap-[2px]" aria-hidden>{[0, 1, 2].map((k) => <span key={k} className="h-3 w-1.5" style={{ background: k < heat ? HEAT_COLOR[heat] : "var(--c-line)" }} />)}</span>
                {HEAT_NAME[heat]}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function TableView({ data }: { data: DemoData }) {
  const w = useScene((s) => s.w);
  const rows = liveTable(data.table, data.ch1, data.ch2, w);
  return (
    <table className="w-full text-sm" aria-label="Group E live table">
      <thead className="text-dim"><tr><th className="text-left font-normal">Group E</th><th>Pts</th><th>GD</th><th>Top 2</th></tr></thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r.team} className="border-t border-line" style={{ opacity: i < 2 ? 1 : 0.7 }}>
            <td className="py-1">{i + 1}. {r.team}</td><td className="text-center">{r.pts}</td>
            <td className="text-center">{r.gd > 0 ? `+${r.gd}` : r.gd}</td><td className="text-center">{Math.round(r.pQual * 100)}%</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Controls() {
  const s = useScene();
  const speeds: Speed[] = [1, 4, 16, 60];
  const btn = "rounded-[var(--r-chip)] border border-line px-3 py-1 text-sm aria-pressed:bg-chalk aria-pressed:text-night";
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Playback">
      <button className={btn} aria-pressed={s.playing} onClick={() => s.setPlaying(!s.playing)}>{s.playing ? "Pause" : "Play"}</button>
      {speeds.map((k) => <button key={k} className={btn} aria-pressed={s.speed === k} onClick={() => s.setSpeed(k)}>{k}×</button>)}
      <span className="mx-2 h-5 w-px bg-line" />
      <button className={btn} aria-pressed={!s.withJaldi} onClick={() => s.setWithJaldi(false)}>Without Jaldi Aa</button>
      <button className={btn} aria-pressed={s.withJaldi} onClick={() => s.setWithJaldi(true)}>With Jaldi Aa</button>
      <button className={btn} aria-pressed={s.xray} onClick={() => s.setXray(!s.xray)}>X-ray</button>
    </div>
  );
}

const TIER_COLOR = ["var(--t0)", "var(--t1)", "var(--t2)", "var(--t3)"];
export function Timeline({ data, alerts }: { data: DemoData; alerts: Decision[] }) {
  const { w, endW, seek } = useScene();
  const goals = [...data.ch1.moments, ...data.ch2.moments].filter((m) => m.type === "goal" || m.type === "own_goal");
  const pct = (x: number) => `${(x / endW) * 100}%`;
  return (
    <div className="relative pt-3">
      <input type="range" min={0} max={endW} step={1} value={Math.floor(w)} onChange={(e) => seek(Number(e.target.value))}
        aria-label="Match night timeline" aria-valuetext={`${fmt(w)} elapsed`} className="w-full accent-[var(--c-chalk)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-3" aria-hidden>
        {goals.map((g, i) => <span key={`g${i}`} className="absolute top-1 h-2 w-0.5 bg-chalk" style={{ left: pct(g.w) }} />)}
        {alerts.map((a) => <span key={a.momentId} className="absolute top-0 h-3 w-1 rounded-sm" style={{ left: pct(a.t), background: TIER_COLOR[a.tier] }} />)}
      </div>
      <div className="mt-1 flex justify-between text-xs text-dim"><span>{fmt(w)}</span><span>white ticks: goals · coloured: alerts</span><span>{fmt(endW)}</span></div>
    </div>
  );
}
