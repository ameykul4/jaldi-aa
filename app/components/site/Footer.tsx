import { METHODOLOGY, README, REPO } from "../../lib/site";

export function Footer() {
  const a = "underline-offset-2 hover:text-ink hover:underline";
  return (
    <footer className="mt-auto border-t border-hair bg-paper">
      <div className="mx-auto grid max-w-[1280px] gap-6 px-5 py-10 text-sm text-ink-2 md:grid-cols-[1fr_auto]">
        <div className="space-y-1.5">
          <p className="display text-xl text-ink">Jaldi Aa</p>
          <p>Design prototype for the Dream11 FDE assignment. Not a Dream11 product.</p>
          <p>Football data: StatsBomb Open Data (non-commercial, attribution required). Cricket data: Cricsheet (Open Data Commons Attribution).</p>
          <p>No footage hosted. &ldquo;Watch the real moment&rdquo; opens official FIFA links.</p>
        </div>
        <ul className="flex flex-wrap gap-x-5 gap-y-2 md:flex-col md:text-right">
          <li><a className={a} href={REPO} target="_blank" rel="noopener noreferrer">GitHub</a></li>
          <li><a className={a} href={README} target="_blank" rel="noopener noreferrer">README</a></li>
          <li><a className={a} href={METHODOLOGY} target="_blank" rel="noopener noreferrer">Methodology</a></li>
          <li><a className={a} href={`${REPO}/blob/main/ATTRIBUTION.md`} target="_blank" rel="noopener noreferrer">Credits</a></li>
        </ul>
      </div>
    </footer>
  );
}
