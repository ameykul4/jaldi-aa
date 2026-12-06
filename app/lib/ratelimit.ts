/** Per-IP fixed-window limiter (in memory, per server instance). Good enough to cap a public demo; not a distributed limiter. */
const hits = new Map<string, { n: number; reset: number }>();
export function allow(ip: string, limit = 12, windowMs = 60_000, now = Date.now()): boolean {
  const h = hits.get(ip);
  if (!h || now >= h.reset) { hits.set(ip, { n: 1, reset: now + windowMs }); if (hits.size > 5000) hits.clear(); return true; }
  h.n++;
  return h.n <= limit;
}
export const clientIp = (req: Request): string => req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
