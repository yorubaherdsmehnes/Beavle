import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import { WithTm } from "@/components/Tm";
import { SUITES, ENGINES, ROLLOUT, VAT_NOTE, suiteSlug } from "@/config/landing";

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
      kicker={`LAUNCH BRIEF · ${ROLLOUT.toUpperCase()}`}
      title="Six Modules. Three Suites. Three Engines."
      sub={<>Built by Eazybeavle &amp; Questt Technologies Ltd. (EBQ Tech). Rates exclude {VAT_NOTE}.</>}
    >
      <div className="intent-grid">
        {SUITES.map((s) => (
          <Link key={s.name} href={`/suites/${suiteSlug(s.name)}`} className="intent-card">
            <div>
              <div className="intent-tag">{s.code} // {s.price.toUpperCase()}</div>
              <div className="intent-title">{s.name}</div>
              <p className="intent-desc"><WithTm text={s.modules.join(" + ")} /></p>
            </div>
            <span className="intent-cta">View suite &#8594;</span>
          </Link>
        ))}
        <Link href="/modules#engines" className="intent-card">
          <div>
            <div className="intent-tag">PROPRIETARY ENGINES</div>
            <div className="intent-title">{ENGINES.map((e) => e.name).join(", ")}</div>
            <p className="intent-desc">Decision-support benchmarks that sit behind the modules.</p>
          </div>
          <span className="intent-cta">See engines &#8594;</span>
        </Link>
      </div>
      <p className="tax-note" style={{ marginTop: 12 }}>
        <Link href="/suites" className="underline underline-offset-4">Join Priority Access</Link> for the {ROLLOUT} rollout.
      </p>
    </SubPage>
  );
}
