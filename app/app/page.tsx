import Link from "next/link";
import { Scene } from "../components/Scene";

export default function Home() {
  return (
    <main className="flex-1">
      <h1 className="sr-only">Jaldi Aa match night</h1>
      <Scene />
      <p className="mx-auto max-w-6xl px-4 pb-6 text-sm text-dim">Want to be someone else? <Link className="underline" href="/sandbox">Open the sandbox</Link>: a whole Premier League final day and a cricket chase, tuned to you.</p>
    </main>
  );
}
