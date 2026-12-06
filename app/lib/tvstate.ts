import type { ThreeSixty } from "./schemas";

export const PITCH = { w: 120, h: 80 };
export interface Pl { x: number; y: number; home: boolean; keeper: boolean; actor: boolean; a: number }
export interface Ball { x: number; y: number; z: number }
export interface TvSample {
  ball: Ball; trail: Ball[]; players: Pl[];
  shot: { x0: number; y0: number; x1: number; y1: number; p: number; goal: boolean } | null;
  lastType: number; lastHome: boolean; idle: boolean;
}

const MAX_SPEED = 9; // m/s cap when interpolating between snapshots
const smooth = (t: number) => t * t * (3 - 2 * t);
const lastLE = (a: { w: number }[] | number[][], w: number, get: (x: never) => number): number => {
  let lo = 0, hi = a.length - 1, r = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (get(a[m] as never) <= w) { r = m; lo = m + 1; } else hi = m - 1; }
  return r;
};

export function ballAt(d: ThreeSixty, w: number): { b: Ball; i: number; p: number } {
  const i = lastLE(d.ball, w, (m: number[]) => m[0]!);
  if (i < 0) { const f = d.ball[0]; return { b: { x: f?.[3] ?? 60, y: f?.[4] ?? 40, z: 0 }, i, p: 0 }; }
  const [t0, type, , x0, y0, x1, y1] = d.ball[i]!;
  const gap = (d.ball[i + 1]?.[0] ?? t0 + 99) - t0;
  const dur = Math.max(0.3, Math.min(gap, type === 2 ? 1.2 : type === 1 ? 4 : 2.5));
  const p = Math.min(1, (w - t0) / dur);
  const z = type === 2 ? Math.sin(Math.PI * p) * 1.6 : type === 0 ? Math.sin(Math.PI * p) * 0.8 : 0;
  return { b: { x: x0! + (x1! - x0!) * p, y: y0! + (y1! - y0!) * p, z }, i, p };
}

const matchCache = new WeakMap<ThreeSixty, Map<number, number[]>>();
function matching(d: ThreeSixty, i: number): number[] {
  let c = matchCache.get(d); if (!c) { c = new Map(); matchCache.set(d, c); }
  const hit = c.get(i); if (hit) return hit;
  const a = d.frames[i]!.players, b = d.frames[i + 1]?.players ?? [];
  const used = new Set<number>(); const out: number[] = [];
  a.forEach((p) => {
    let best = -1, bd = 25;
    b.forEach((q, j) => { if (used.has(j) || q[2] !== p[2]) return; const dd = Math.hypot(q[0] - p[0], q[1] - p[1]); if (dd < bd) { bd = dd; best = j; } });
    if (best >= 0) used.add(best);
    out.push(best);
  });
  c.set(i, out); return out;
}

export function playersAt(d: ThreeSixty, w: number): Pl[] {
  const i = lastLE(d.frames, w, (f: { w: number }) => f.w);
  if (i < 0) return [];
  const prev = d.frames[i]!, next = d.frames[i + 1];
  const dt = w - prev.w;
  if (!next || next.w - prev.w > 20 || dt > 20) return dt > 20 ? [] : prev.players.map(([x, y, h, f]) => ({ x, y, home: h === 1, keeper: f === 1, actor: f === 2, a: 1 }));
  const f = smooth(Math.min(1, dt / (next.w - prev.w)));
  const m = matching(d, i);
  const out: Pl[] = prev.players.map(([x, y, h, fl], k) => {
    const j = m[k]!;
    if (j < 0) return { x, y, home: h === 1, keeper: fl === 1, actor: fl === 2, a: 1 - f };
    const q = next.players[j]!;
    let nx = x + (q[0] - x) * f, ny = y + (q[1] - y) * f;
    const cap = MAX_SPEED * Math.max(dt, 0), dd = Math.hypot(nx - x, ny - y);
    if (dd > cap && dd > 0) { nx = x + ((nx - x) * cap) / dd; ny = y + ((ny - y) * cap) / dd; }
    return { x: nx, y: ny, home: h === 1, keeper: fl === 1, actor: false, a: 1 };
  });
  const taken = new Set(m.filter((j) => j >= 0));
  next.players.forEach(([x, y, h, fl], j) => { if (!taken.has(j)) out.push({ x, y, home: h === 1, keeper: fl === 1, actor: false, a: f }); });
  return out;
}

export function sample(d: ThreeSixty, w: number): TvSample {
  const { b, i, p } = ballAt(d, w);
  const trail: Ball[] = [];
  for (let k = 1; k <= 8; k++) trail.push(ballAt(d, w - k * 0.3).b);
  const m = i >= 0 ? d.ball[i]! : null;
  const shot = m && m[1] === 2 && w - m[0] < 3 ? { x0: m[3], y0: m[4], x1: m[5], y1: m[6], p, goal: m[7] === 1 } : null;
  return { ball: b, trail, players: playersAt(d, w), shot, lastType: m?.[1] ?? 0, lastHome: m?.[2] === 1, idle: !m || w - m[0] > 8 };
}

export const KITS: Record<string, [string, string]> = {
  "Japan": ["#2c5be0", "#e5322d"], "Spain": ["#e5322d", "#2c5be0"],
  "Costa Rica": ["#d6232b", "#e9eef5"], "Germany": ["#e9eef5", "#d6232b"],
};
export const kit = (team: string) => KITS[team]?.[0] ?? "#888";
