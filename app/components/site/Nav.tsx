import Link from "next/link";
import { Zap } from "lucide-react";
import { README, REPO } from "../../lib/site";

const LINKS: [string, string][] = [["How it works", "/#how"], ["Demo", "/#demo"], ["Results", "/#results"], ["Sandbox", "/sandbox"]];

export function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b border-hair bg-paper/90 backdrop-blur">
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-[1280px] items-center gap-6 px-5">
        <Link href="/" className="display flex items-center gap-1 text-2xl">Jaldi Aa <Zap aria-hidden size={18} className="fill-live text-live" /></Link>
        <ul className="hidden items-center gap-5 text-sm text-ink-2 md:flex">
          {LINKS.map(([l, h]) => <li key={l}><Link href={h} className="hover:text-ink">{l}</Link></li>)}
          <li><a href={REPO} className="hover:text-ink" target="_blank" rel="noopener noreferrer">GitHub</a></li>
          <li><a href={README} className="hover:text-ink" target="_blank" rel="noopener noreferrer">README</a></li>
        </ul>
        <Link href="/#demo" data-story-start className="ml-auto rounded-full bg-live px-4 py-2 text-sm font-semibold text-white hover:brightness-110">Watch the demo</Link>
      </nav>
    </header>
  );
}
