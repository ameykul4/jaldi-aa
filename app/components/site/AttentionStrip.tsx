import { readFileSync } from "node:fs";
import { join } from "node:path";

interface Tl { home: { name: string }; away: { name: string }; step_s: number; p1_len_s: number; break_s: number; end_wall_s: number; period: number[]; danger: number[][]; moments: { type: string; team: string; minute: number; w: number }[] }

/**
 * "Where the match is vs where your eyes are" for the real Japan v Spain, read at build time from the exported signals.
 * Top: the model's real goal danger (P(goal in 60 s), both teams, 3-minute smoothing). Dots: the real goals.
 * Bottom: ILLUSTRATIVE fan, a rule not data: eyes drift to the phone whenever the smoothed danger sits in the match's quietest 45%.
 */
function build() {
  const tl = JSON.parse(readFileSync(join(process.cwd(), "public/data/demo/ch1_signals.json"), "utf8")) as Tl;
  const n = tl.danger.length, W = 3 * 60; // 3-minute window, 1 s steps
  const raw = tl.danger.map((d, i) => (tl.period[i] === 0 ? NaN : (d[0] ?? 0) + (d[1] ?? 0)));
  const sm: number[] = [];
  for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let k = Math.max(0, i - W); k <= i; k++) if (!Number.isNaN(raw[k]!)) { s += raw[k]!; c++; } sm.push(c && !Number.isNaN(raw[i]!) ? s / c : NaN); }
  const valid = sm.filter((x) => !Number.isNaN(x)).sort((a, b) => a - b);
  const cut = valid[Math.floor(valid.length * 0.45)]!, max = valid.at(-1)!;
  const STEP = 20, pts: { x: number; y: number; phone: boolean; gap: boolean }[] = [];
  for (let i = 0; i < n; i += STEP) pts.push({ x: i / n, y: Number.isNaN(sm[i]!) ? 0 : sm[i]! / max, phone: !Number.isNaN(sm[i]!) && sm[i]! < cut, gap: Number.isNaN(sm[i]!) });
  const goals = tl.moments.filter((m) => m.type === "goal" || m.type === "own_goal").map((m) => ({ x: m.w / n, label: `${m.minute}′ ${m.team === "home" ? tl.home.name : tl.away.name}`, phone: (sm[Math.floor(m.w)] ?? 0) < cut }));
  return { pts, goals, ht: { a: tl.p1_len_s / n, b: (tl.p1_len_s + tl.break_s) / n }, title: `${tl.home.name} v ${tl.away.name}` };
}

export function AttentionStrip() {
  const { pts, goals, ht, title } = build();
  const VW = 1000, H = 96, top = 18;
  const area = `M0 ${top + H} ` + pts.map((p) => `L${(p.x * VW).toFixed(1)} ${(top + H - p.y * H * 0.92).toFixed(1)}`).join(" ") + ` L${VW} ${top + H} Z`;
  const runs: { a: number; b: number; phone: boolean }[] = [];
  for (const p of pts) { if (p.gap) continue; const r = runs.at(-1); if (r && r.phone === p.phone && p.x - r.b < 0.01) r.b = p.x; else runs.push({ a: p.x, b: p.x, phone: p.phone }); }
  return (
    <figure className="m-0 rounded-[var(--r-card)] border border-hair bg-paper p-4 md:p-6">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-semibold">A real 90 minutes, and where a fan&rsquo;s eyes go</span>
        <span className="text-xs text-ink-2">{title}, World Cup 2022</span>
      </figcaption>
      <div className="-mx-4 mt-3 overflow-x-auto px-4 md:mx-0 md:px-0" tabIndex={0} aria-label="Scroll the chart sideways">
      <svg viewBox={`0 0 ${VW} ${top + H + 46}`} className="block h-auto w-full min-w-[640px]" role="img"
        aria-label={`Goal danger across ${title} from our model, with the three real goals, above an illustrative fan who looks at the phone whenever the game goes quiet.`}>
        <defs><linearGradient id="dz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--live)" stopOpacity=".55" /><stop offset="1" stopColor="var(--live)" stopOpacity=".04" /></linearGradient></defs>
        <rect x={ht.a * VW} y={top} width={(ht.b - ht.a) * VW} height={H} fill="var(--c-wash)" />
        <text x={((ht.a + ht.b) / 2) * VW} y={top + H / 2} textAnchor="middle" fontSize="13" fill="var(--c-ink-2)">HT</text>
        <path d={area} fill="url(#dz)" stroke="var(--live)" strokeWidth="1.5" />
        {goals.map((g, i) => {
          // two goals close together: the earlier label goes to the left of its line so the labels never collide
          const left = goals[i + 1] !== undefined && goals[i + 1]!.x - g.x < 0.12;
          return (
            <g key={g.label}>
              <line x1={g.x * VW} x2={g.x * VW} y1={top - 4} y2={top + H + 30} stroke="var(--c-ink)" strokeDasharray="3 3" />
              <circle cx={g.x * VW} cy={top - 6} r="5" fill="var(--c-ink)" />
              <text x={g.x * VW + (left ? -8 : 8)} y={top - 2} textAnchor={left ? "end" : "start"} fontSize="13" fontWeight="600" fill="var(--c-ink)">{g.label}</text>
            </g>);
        })}
        {runs.map((r, i) => <rect key={i} x={r.a * VW} y={top + H + 12} width={Math.max(2, (r.b - r.a) * VW + 6)} height="14" rx="3" fill={r.phone ? "var(--t1)" : "var(--c-ink)"} opacity={r.phone ? 0.85 : 0.18} />)}
        <text x="0" y={top + H + 44} fontSize="12" fill="var(--c-ink-2)">Eyes on the match</text>
        <text x={VW} y={top + H + 44} textAnchor="end" fontSize="12" fill="var(--t1)">Eyes on reels and chats</text>
      </svg>
      </div>
      <p className="mt-2 text-xs text-ink-2">Top: our model&rsquo;s real goal danger for this match. Bottom: an illustrative fan who drifts to the phone whenever the game goes quiet. Big moments don&rsquo;t wait for you to look up.</p>
    </figure>
  );
}
