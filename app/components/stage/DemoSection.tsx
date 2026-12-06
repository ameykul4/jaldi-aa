"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

// The stage (engine worker, tracking data, canvas) only loads when the visitor gets near it, so the landing page paints fast.
const Stage = dynamic(() => import("./Stage"), { ssr: false, loading: () => <Placeholder /> });
function Placeholder() { return <div role="status" className="grid aspect-[16/7] place-items-center rounded-[var(--r-card)] border border-hair bg-card text-ink-2">Loading the match night…</div>; }

export function DemoSection() {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setNear(true); io.disconnect(); } }, { rootMargin: "600px 0px" });
    if (ref.current) io.observe(ref.current);
    const onHash = () => { if (location.hash.startsWith("#demo")) setNear(true); };
    window.addEventListener("hashchange", onHash);
    return () => { io.disconnect(); window.removeEventListener("hashchange", onHash); };
  }, []);
  return (
    <section id="demo" aria-labelledby="demo-title" className="border-t border-hair">
      <span id="demo-story" className="block" aria-hidden />
      <div ref={ref} className="mx-auto max-w-[1280px] px-5 py-16">
        <h2 id="demo-title" className="display text-5xl md:text-6xl">Live it: World Cup 2022, Group E final night</h2>
        <p className="mt-3 max-w-2xl text-lg text-ink-2">Japan v Spain and Costa Rica v Germany kick off together. You support Japan.</p>
        <div className="mt-8">{near ? <Stage /> : <Placeholder />}</div>
      </div>
    </section>
  );
}
