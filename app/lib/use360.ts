"use client";
import { useEffect, useState } from "react";
import { fetchValidated } from "./loader";
import { threeSixtySchema, type ThreeSixty } from "./schemas";
import type { ChannelId } from "./store";

type D = Record<ChannelId, ThreeSixty>;
let cache: Promise<D> | null = null;
const load = () => (cache ??= Promise.all([fetchValidated("demo/ch1_360.json", threeSixtySchema), fetchValidated("demo/ch2_360.json", threeSixtySchema)]).then(([ch1, ch2]) => ({ ch1, ch2 })));

export function use360(): { data: D | null; error: string | null } {
  const [s, set] = useState<{ data: D | null; error: string | null }>({ data: null, error: null });
  useEffect(() => { let on = true; load().then((data) => on && set({ data, error: null })).catch((e: Error) => { cache = null; if (on) set({ data: null, error: e.message }); }); return () => { on = false; }; }, []);
  return s;
}
