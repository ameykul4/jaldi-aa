import { MessageCircle, MonitorPlay, Laptop } from "lucide-react";
import { SECOND_SCREEN_SOURCE } from "../../lib/site";

const CARDS = [
  { icon: MessageCircle, title: "Texting in the watch-along", line: "Eyes on the group chat. Looks up to cheers. The goal already happened." },
  { icon: MonitorPlay, title: "Two games at once", line: "The table is decided in both. Never sure when to flip channel." },
  { icon: Laptop, title: "Multitasking, still hooked", line: "Working through the match. Wants the big moments, not every throw-in." },
];

export function Problem() {
  return (
    <section aria-labelledby="problem-title" className="border-t border-hair bg-card">
      <div className="mx-auto max-w-[1280px] px-5 py-20">
        <div className="grid items-end gap-6 md:grid-cols-[auto_1fr]">
          <p className="display text-[clamp(5rem,14vw,10rem)] leading-none text-live-text" style={{ color: "var(--live-text)" }}>80%</p>
          <div className="pb-3">
            <h2 id="problem-title" className="text-2xl font-semibold leading-tight md:text-3xl">of Dream11 users are on a second screen during live matches.</h2>
            <p className="mt-2 text-sm text-ink-2">Dream11 internal research, quoted by <a className="underline underline-offset-2 hover:text-ink" href={SECOND_SCREEN_SOURCE} target="_blank" rel="noopener noreferrer">Inc42, March 2026</a>.</p>
          </div>
        </div>
        <ul className="mt-12 grid gap-4 md:grid-cols-3">
          {CARDS.map(({ icon: Icon, title, line }) => (
            <li key={title} className="rounded-[var(--r-card)] border border-hair bg-paper p-6">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-card text-ink"><Icon aria-hidden size={22} /></span>
              <h3 className="mt-5 text-lg font-semibold">{title}</h3>
              <p className="mt-1 text-ink-2">{line}</p>
            </li>
          ))}
        </ul>
        <p className="mt-10 max-w-3xl text-xl font-medium md:text-2xl">Today&rsquo;s alerts arrive after the moment, all equally loud, and often spoil it.</p>
      </div>
    </section>
  );
}
