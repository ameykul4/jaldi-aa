"use client";
import type { Context, Decision, FanProfile } from "@jaldi/engine";
import Link from "next/link";
import { Fragment, useEffect, useMemo, useState } from "react";
import { cricketBall, cricketHeat, loadSandbox, runNight, sbHeat, sbMinute, sbScore, type SandboxData } from "../../lib/sandbox";
import { PROFILE } from "../../lib/profile";
import { useScene } from "../../lib/store";
import { ErrorBoundary } from "../ErrorBoundary";
import { fmt } from "../panels";
import { ProfilePanel } from "../ProfilePanel";
import { Row } from "../Xray";

const MODES: [Context["mode"]["kind"], string][] = [["watching", "Watching a game"], ["busy", "Busy"], ["meeting", "Meeting"], ["asleep", "Asleep"]];
const SOURCES: [Context["source"], string][] = [["ott", "Streaming (slowest)"], ["cable", "Cable"], ["stadium", "In the stadium"]];
const CRICKET_FAN_TEAM = "Gujarat Titans";
const HEAT = ["var(--c-line)", "var(--t1)", "var(--t2)", "var(--t3)"];
const heatLevel = (x: number) => (x > 0.5 ? 3 : x > 0.25 ? 2 : x > 0.08 ? 1 : 0);
const field = "rounded-lg border border-line bg-night px-2 py-1 text-chalk";

function withTeams(p: FanProfile, team: string, cricket: boolean): FanProfile {
  const entities = [{ type: "team" as const, id: team, weight: 1, polarity: 1 as const }, ...(cricket ? [{ type: "team" as const, id: CRICKET_FAN_TEAM, weight: 1, polarity: 1 as const }] : [])];
  return { ...p, entities, linkedStakes: [{ teamId: team, weight: 1 }] };
}

function Body({ data }: { data: SandboxData }) {
  const { profile, setProfile, giveFeedback, feedbackLog, resetLearning } = useScene();
  const teams = data.table.teams;
  const [mode, setMode] = useState<Context["mode"]["kind"]>("busy");
  const [source, setSource] = useState<Context["source"]>("ott");
  const [dnd, setDnd] = useState(false);
  const [cricketOn, setCricketOn] = useState(true);
  const [watchedId, setWatchedId] = useState(String(data.games[0]!.match_id));
  const [w, setW] = useState(5400);
  const followed = profile.entities.find((e) => teams.includes(e.id))?.id ?? "";
  const followsCricket = profile.entities.some((e) => e.id === CRICKET_FAN_TEAM);
  const end = 6600;

  // first visit: pick a sandbox fan (the demo fan follows Japan, who are not in this league)
  useEffect(() => { if (!followed) setProfile(withTeams(PROFILE, "Arsenal", true), "Sandbox fan: follows Arsenal and Gujarat Titans"); }, [followed, setProfile]);

  const ready = followed !== "";
  const result = useMemo(() => (ready ? runNight(data, { profile, mode, watchedId, source, dnd, cricketOn }) : null), [data, profile, mode, watchedId, source, dnd, cricketOn, ready]);
  const baseline = useMemo(() => (ready && profile.priceMultiplier !== 1 ? runNight(data, { profile: { ...profile, priceMultiplier: 1 }, mode, watchedId, source, dnd, cricketOn }) : null), [data, profile, mode, watchedId, source, dnd, cricketOn, ready]);
  if (!result) return <p role="status" className="p-6 text-dim">Setting up the sandbox fan…</p>;

  const shown = result.alerts.filter((a) => a.t <= w);
  const weighed = result.log.filter((d) => d.t <= w && d.bid > 0).slice(-8).reverse();
  const perTier = [1, 2, 3].map((k) => result.alerts.filter((a) => a.tier === k).length);
  const held = result.log.filter((d) => d.tier === 0 && d.suppressedBy && d.suppressedBy !== "threshold").length;
  const cb = cricketBall(data.cricket, w);
  const setTeam = (t: string) => setProfile(withTeams(profile, t, followsCricket), `Sandbox fan: follows ${t}`);
  const tiers = profile.prefs.tiersEnabled;

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-5 p-4 lg:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        <header>
          <h1 className="display text-3xl">Sandbox: a whole final day</h1>
          <p className="text-sm text-dim">Premier League, {data.date}: nine games at once (real event data, 2015/16), plus a cricket chase. Everything recomputes live as you change who you are. Table stakes here are illustrative bands, not data.</p>
        </header>
        <ul className="grid gap-2 sm:grid-cols-2 md:grid-cols-3" aria-label="Games">
          {data.games.map((g) => {
            const [h, a] = sbScore(g, w), heat = heatLevel(sbHeat(g, w)), mine = [g.home.name, g.away.name].includes(followed);
            return (
              <li key={g.match_id}>
                <button onClick={() => setWatchedId(String(g.match_id))} aria-pressed={mode === "watching" && watchedId === String(g.match_id)} className="w-full rounded-[var(--r-chip)] border border-line bg-surface px-3 py-2 text-left aria-pressed:border-chalk">
                  <span className="text-xs text-dim">{sbMinute(g, w)}{mine ? " · yours" : ""}</span>
                  <span className="block text-sm">{g.home.name} <b>{h}–{a}</b> {g.away.name}</span>
                  <span className="mt-1 flex gap-[2px]" aria-label={`heat ${["quiet", "warm", "hot", "boiling"][heat]}`}>{[0, 1, 2].map((k) => <i key={k} className="h-2 w-1.5" style={{ background: k < heat ? HEAT[heat] : "var(--c-line)" }} />)}</span>
                </button>
              </li>);
          })}
          {cricketOn && (
            <li className="rounded-[var(--r-chip)] border border-dashed border-line bg-surface px-3 py-2" aria-label="Cricket channel">
              <span className="text-xs text-dim">Cricket · chase {cb ? `over ${cb.over}` : "not started"}</span>
              <span className="block text-sm">{data.cricket.teams[1]} {cb ? `${cb.total}/${cb.wickets}` : "–"}<span className="text-dim"> target {data.cricket.target}</span></span>
              <span className="mt-1 flex gap-[2px]">{[0, 1, 2].map((k) => <i key={k} className="h-2 w-1.5" style={{ background: k < heatLevel(cricketHeat(data.cricket, w)) ? HEAT[heatLevel(cricketHeat(data.cricket, w))] : "var(--c-line)" }} />)}</span>
            </li>)}
        </ul>
        <div>
          <input type="range" min={0} max={end} value={w} onChange={(e) => setW(Number(e.target.value))} aria-label="Time of the day" aria-valuetext={`${fmt(w)} in`} className="w-full accent-[var(--c-chalk)]" />
          <div className="flex justify-between text-xs text-dim"><span>{fmt(w)}</span><span>cricket ball times are synthetic; its last overs are placed to overlap the football</span><span>{fmt(end)}</span></div>
        </div>
        <section aria-label="Alerts so far" className="rounded-[var(--r-card)] border border-line bg-surface p-3">
          <h2 className="display text-xl">Alerts so far: {shown.length} <span className="text-sm text-dim">of {result.alerts.length} tonight (T1 {perTier[0]} · T2 {perTier[1]} · T3 {perTier[2]}) · {held} held back by the guardrails</span></h2>
          {baseline && <p className="text-xs text-chalk" aria-live="polite">At your learned price ×{profile.priceMultiplier.toFixed(2)}: {result.alerts.length} alerts. Before you taught it: {baseline.alerts.length}.</p>}
          {shown.length === 0 && <p className="py-2 text-sm text-dim">Silence is the default. Nothing has earned an interruption yet.</p>}
          <ul>{[...shown].reverse().map((a: Decision) => (
            <Fragment key={`${a.momentId}-${a.t}`}><Row d={a} />
              <li className="flex list-none gap-1 pb-2 pl-1 text-[11px]">{feedbackLog.some((f) => f.momentId === a.momentId) ? <span className="text-dim">Noted.</span> : (<>
                <button className="rounded-[var(--r-chip)] border border-line px-2 py-0.5" onClick={() => giveFeedback(a.momentId, "not_worth_it")}>Too much</button>
                <button className="rounded-[var(--r-chip)] border border-line px-2 py-0.5" onClick={() => giveFeedback(a.momentId, "should_have_called")}>Call me more</button>
                <button className="rounded-[var(--r-chip)] border border-line px-2 py-0.5" onClick={() => giveFeedback(a.momentId, "worth_it")}>Worth it</button></>)}</li>
            </Fragment>))}</ul>
        </section>
        <section aria-label="X-ray: what the engine weighed" className="rounded-[var(--r-card)] border border-line bg-surface p-3">
          <h2 className="display text-xl">X-ray</h2><p className="text-xs text-dim">The last moments it weighed before this time, including the ones it let go.</p>
          <ul>{weighed.map((d) => <Row key={`${d.momentId}-${d.t}`} d={d} />)}</ul>
        </section>
      </div>
      <aside className="space-y-4" aria-label="Who you are">
        <section className="space-y-2 rounded-[var(--r-card)] bg-surface p-3 text-sm">
          <h2 className="display text-xl">Who you are tonight</h2>
          <label className="block text-xs text-dim">Team you follow
            <select className={`${field} mt-1 block w-full`} value={followed} onChange={(e) => setTeam(e.target.value)}>{teams.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={followsCricket} onChange={(e) => setProfile(withTeams(profile, followed, e.target.checked), `Sandbox fan: follows ${followed}${e.target.checked ? " and Gujarat Titans" : ""}`)} /> Also follow {CRICKET_FAN_TEAM} (cricket)</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={cricketOn} onChange={(e) => setCricketOn(e.target.checked)} /> Show the cricket channel</label>
          <fieldset><legend className="text-xs text-dim">Right now you are</legend>
            <div className="mt-1 flex flex-wrap gap-1">{MODES.map(([m, l]) => <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)} className="rounded-[var(--r-chip)] border border-line px-2 py-1 text-xs aria-pressed:bg-chalk aria-pressed:text-night">{l}</button>)}</div>
            {mode === "watching" && <p className="mt-1 text-xs text-dim">Tap a game on the left to say which one you are watching.</p>}</fieldset>
          <label className="block text-xs text-dim">How you watch
            <select className={`${field} mt-1 block w-full`} value={source} onChange={(e) => setSource(e.target.value as Context["source"])}>{SOURCES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={dnd} onChange={(e) => setDnd(e.target.checked)} /> Do not disturb</label>
          <fieldset><legend className="text-xs text-dim">Tiers you allow</legend>
            <div className="mt-1 flex gap-3">{(["t1", "t2", "t3"] as const).map((k) => <label key={k} className="flex items-center gap-1"><input type="checkbox" checked={tiers[k]} onChange={(e) => setProfile({ ...profile, prefs: { ...profile.prefs, tiersEnabled: { ...tiers, [k]: e.target.checked } } }, "Tiers changed")} />{k.toUpperCase()}</label>)}</div></fieldset>
          <label className="block text-xs text-dim">Alerts per match: {profile.budget.perMatch}
            <input type="range" min={1} max={6} value={profile.budget.perMatch} onChange={(e) => setProfile({ ...profile, budget: { perMatch: Number(e.target.value), perHour: Number(e.target.value) * 2 } }, "Budget changed")} className="block w-full accent-[var(--c-chalk)]" /></label>
          <p className="text-xs text-dim">Price for interruptions ×{profile.priceMultiplier.toFixed(2)} {profile.priceMultiplier !== 1 && <button className="underline" onClick={resetLearning}>Reset what it learned</button>}</p>
        </section>
        <ProfilePanel known={teams} />
      </aside>
    </div>
  );
}

export function Sandbox() {
  const [data, setData] = useState<SandboxData | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { loadSandbox().then(setData).catch((e: Error) => setErr(e.message)); }, []);
  return (
    <>
      <nav className="mx-auto max-w-6xl px-4 pt-3 text-sm"><Link className="underline" href="/">← Back to the match night</Link></nav>
      <ErrorBoundary label="Sandbox">
        {err ? <p role="alert" className="p-6 text-t3">Could not load the sandbox: {err}</p> : data ? <Body data={data} /> : <p role="status" className="p-6 text-dim">Loading the final day…</p>}
      </ErrorBoundary>
    </>
  );
}
