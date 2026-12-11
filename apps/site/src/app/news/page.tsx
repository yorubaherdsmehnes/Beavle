import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import { WithTm } from "@/components/Tm";
import { ModuleWordmark } from "@/components/ModuleWordmark";
import { SuiteCard } from "@/components/SuiteCard";
import { SUITES, ENGINES, ROLLOUT, VAT_NOTE } from "@/config/landing";

export const metadata = pageMeta({
  title: "News: Launch Brief",
  description: `Beavle launch brief for ${ROLLOUT}: six modules, three suites and three engines from Eazybeavle & Questt Technologies Ltd. (EBQ Tech).`,
  path: "/news",
});

// The news page carries the Launch Brief from the landing page preview (the NEWS drawer item).
export default function NewsPage() {
  return (
    <SubPage
      theme="skyline"
      variant="feature"
      kicker={`LAUNCH BRIEF · ${ROLLOUT.toUpperCase()}`}
      title={
        <span className="mh-stack">
          <span>Six Modules.</span>
          <span>Three Suites.</span>
          <span>Three Engines.</span>
        </span>
      }
      sub={
        <>
          Built by Eazybeavle &amp; Questt Technologies Ltd. (EBQ Tech).
          <span className="mh-note">Rates exclude {VAT_NOTE}.</span>
        </>
      }
    >
      <div className="intent-grid">
        {SUITES.map((s) => (
          <SuiteCard key={s.name} suite={s}><WithTm text={s.modules.join(" + ")} /></SuiteCard>
        ))}
        <Link href="/modules#engines" className="intent-card">
          <div>
            <div className="intent-tag">PROPRIETARY ENGINES</div>
            <div className="intent-title">
              {ENGINES.map((e, i) => (
                <span key={e.name}>{i > 0 && ", "}<ModuleWordmark name={e.name} /></span>
              ))}
            </div>
            <p className="intent-desc">Decision-support benchmarks that sit behind the modules.</p>
          </div>
          <span className="intent-cta">See engines</span>
        </Link>
      </div>
      <p className="tax-note" style={{ marginTop: 12 }}>
        <Link href="/suites" className="underline underline-offset-4">Join Priority Access</Link> for the {ROLLOUT} rollout.
      </p>
    </SubPage>
  );
}
