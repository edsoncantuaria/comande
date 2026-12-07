import { LandingDemo } from "../features/landing/LandingDemo";
import { LandingHero } from "../features/landing/LandingHero";
import { LandingNav } from "../features/landing/LandingNav";
import { LandingPlansFaq } from "../features/landing/LandingPlansFaq";
import { LandingSections } from "../features/landing/LandingSections";
import { useReveal } from "../lib/motion";

export function LandingPage() {
  useReveal("[data-reveal]");

  return (
    <div className="min-h-dvh bg-[var(--bg-tile)]">
      <LandingNav />
      <main id="conteudo">
        <LandingHero />
        <LandingDemo />
        <LandingSections />
        <LandingPlansFaq />
      </main>
    </div>
  );
}
