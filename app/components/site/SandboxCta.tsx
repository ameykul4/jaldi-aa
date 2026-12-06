import Link from "next/link";

export function SandboxCta() {
  return (
    <section aria-labelledby="sandbox-title" className="border-t border-hair">
      <div className="mx-auto max-w-[1280px] px-5 py-16">
        <div className="grid items-center gap-8 rounded-[var(--r-l)] bg-ink p-8 text-paper md:grid-cols-[1fr_auto] md:p-12">
          <div>
            <h2 id="sandbox-title" className="display text-5xl md:text-6xl">Make it yours</h2>
            <p className="mt-3 max-w-2xl text-lg text-[#d9d8dc]">Nine Premier League games and an IPL chase. Change your team and your mode, and watch the AI re-decide.</p>
          </div>
          <Link href="/sandbox" className="justify-self-start rounded-full bg-live px-6 py-3 font-semibold text-white hover:brightness-110">Open sandbox</Link>
        </div>
      </div>
    </section>
  );
}
