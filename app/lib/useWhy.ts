"use client";
import { useEffect, useState } from "react";
import type { Decision } from "@jaldi/engine";
import { whyTemplate } from "./alerts";
import type { WhyIn } from "./whyText";

export const toWhyIn = (d: Decision): WhyIn => ({
  tier: Math.max(1, d.tier), trigger: String(d.triggerType), stake: Math.min(5, d.parts.stake), imminence: d.parts.imminence,
  catchability: d.parts.catchability, bid: Math.min(10, d.bid), price: Math.min(10, d.price), now: d.copyKey.endsWith(".now"),
  declared: !!d.declared, lookUp: !!d.lookUp,
});

/** The "Why?" explanation: the server's reply (LLM or template, spoiler-guarded there), else the local template lines. */
export function useWhy(d: Decision, enabled: boolean): { lines: string[]; source: "llm" | "template" | "local" | "loading" } {
  const [res, setRes] = useState<{ id: string; text: string; source: "llm" | "template" } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const ctl = new AbortController();
    fetch("/api/why", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(toWhyIn(d)), signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: { text: string; source: "llm" | "template" }) => setRes({ id: d.momentId, text: j.text, source: j.source }))
      .catch(() => { /* local fallback below */ });
    return () => ctl.abort();
  }, [d, enabled]);
  if (!enabled) return { lines: [], source: "local" };
  const mine = res && res.id === d.momentId ? res : null;
  return mine ? { lines: [mine.text], source: mine.source } : { lines: whyTemplate(d), source: "local" };
}
