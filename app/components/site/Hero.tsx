import Link from "next/link";
import { Play } from "lucide-react";
import { HeroLoop } from "./HeroLoop";

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="mx-auto grid max-w-[1280px] items-center gap-10 px-5 pb-16 pt-10 [overflow-x:clip] md:pt-16 lg:grid-cols-[1.05fr_1fr]">
      <div>
        <h1 id="hero-title" className="display text-[clamp(3rem,7.4vw,6.4rem)]">Never miss the moment that matters to you.</h1>
        <p className="mt-5 max-w-[34rem] text-lg leading-snug text-ink-2">
          An AI agent that watches every game you care about and calls you back to the screen just before something big happens.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/#demo-story" className="inline-flex items-center gap-2 rounded-full bg-live px-5 py-3 font-semibold text-white hover:brightness-110">
            <Play aria-hidden size={18} className="fill-white" /> Watch the 90-sec demo
          </Link>
          <Link href="/#how" className="inline-flex items-center rounded-full border border-ink/15 bg-card px-5 py-3 font-semibold hover:border-ink/40">How it works</Link>
        </div>
        <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-2" aria-label="What it is built on">
          {["Real World Cup 2022 data", "Trained ML models", "Live decision engine"].map((b) => (
            <li key={b} className="flex items-center gap-2"><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-live" />{b}</li>
          ))}
        </ul>
      </div>
      <HeroLoop />
    </section>
  );
}
