import { DemoSection } from "../components/stage/DemoSection";
import { Hero } from "../components/site/Hero";
import { HowItWorks } from "../components/site/HowItWorks";
import { Nav } from "../components/site/Nav";
import { Problem } from "../components/site/Problem";
import { Results } from "../components/site/Results";
import { SandboxCta } from "../components/site/SandboxCta";

export default function Home() {
  return (
    <>
      <Nav />
      <main className="flex-1">
        <Hero />
        <Problem />
        <HowItWorks />
        <DemoSection />
        <Results />
        <SandboxCta />
      </main>
    </>
  );
}
