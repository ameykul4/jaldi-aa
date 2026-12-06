import { Eye, Radar, Scale, BellRing, GraduationCap, Repeat2, Siren } from "lucide-react";

const STEPS = [
  { icon: Eye, name: "Perceive", line: "Streams every live event from every game you follow." },
  { icon: Radar, name: "Predict", line: "Trained models forecast danger; 10,000 simulations price what it means for your table." },
  { icon: Scale, name: "Decide", line: "Every game bids for your attention. Only bids above your price get through." },
  { icon: BellRing, name: "Act", line: "One spoiler-free call, at the right loudness, before it reaches your screen." },
  { icon: GraduationCap, name: "Learn", line: "Human in the loop: “Too much” or “Call me more” re-prices you, live." },
];

export const TIER_CHIPS = [
  { tier: 1, icon: Eye, name: "Nazar rakh", line: "Keep an eye out", bg: "var(--t1)", ink: "#fff" },
  { tier: 2, icon: Repeat2, name: "Switch kar", line: "Flip to this game", bg: "var(--t2)", ink: "var(--c-ink)" },
  { tier: 3, icon: Siren, name: "JALDI AA", line: "Drop everything, rare", bg: "var(--live)", ink: "#fff" },
] as const;

export function HowItWorks() {
  return (
    <section id="how" aria-labelledby="how-title" className="border-t border-hair">
      <div className="mx-auto max-w-[1280px] px-5 py-20">
        <h2 id="how-title" className="display text-5xl md:text-6xl">How it works</h2>
        <p className="mt-3 max-w-xl text-lg text-ink-2">An autonomous agent loop that runs every second for every game you care about, and stays silent by default.</p>
        <ol className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map(({ icon: Icon, name, line }, i) => (
            <li key={name} className="relative rounded-[var(--r-card)] border border-hair p-5" style={{ animation: `loop-step 7.5s step-end ${i * 1.5}s infinite` }}>
              <div className="flex items-center justify-between"><Icon aria-hidden size={24} /><span className="text-sm opacity-60">{i + 1}</span></div>
              <h3 className="display mt-6 text-3xl">{name}</h3>
              <p className="mt-1 text-sm">{line}</p>
            </li>
          ))}
        </ol>
        <h3 className="mt-16 text-xl font-semibold">Three ways to reach you, one at a time</h3>
        <ul className="mt-5 flex flex-wrap gap-4">
          {TIER_CHIPS.map(({ tier, icon: Icon, name, line, bg, ink }) => (
            <li key={tier} className="flex min-w-[260px] flex-1 items-center gap-3 rounded-[20px] border border-hair bg-card p-3 pr-5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px]" style={{ background: bg, color: ink }}><Icon aria-hidden size={22} /></span>
              <span><span className="display block text-2xl leading-none">{name}</span><span className="text-sm text-ink-2">{line}</span></span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
