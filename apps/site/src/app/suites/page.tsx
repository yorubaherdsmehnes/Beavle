import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import { WithTm } from "@/components/Tm";
import { SUITES, VAT_NOTE, suiteSlug } from "@/config/landing";

export const metadata = pageMeta({
  title: "Suites",
  description: "Beavle suites for builders, diaspora buyers and development teams. EazyBuild, Diaspora and Developers.",
  path: "/suites",
});

export default function SuitesPage() {
  return (
    <SubPage
      theme="dusk"
      kicker="SUITES & WORKFLOWS"
      title="Suites"
      sub={<>Pick the suite that fits your role. Rates exclude {VAT_NOTE}.</>}
    >
      <div className="intent-grid">
        {SUITES.map((s) => (
          <Link key={s.name} href={`/suites/${suiteSlug(s.name)}`} className="intent-card">
            <div>
              <div className="intent-tag">{s.code} // {s.price.toUpperCase()}</div>
              <div className="intent-title">{s.name}</div>
              <p className="intent-desc"><WithTm text={s.blurb} /></p>
            </div>
            <span className="intent-cta">View suite &#8594;</span>
          </Link>
        ))}
      </div>
      <p className="tax-note" style={{ marginTop: 12 }}>Billed monthly. Cancel any time before renewal.</p>
    </SubPage>
  );
}
