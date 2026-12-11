import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import { WithTm } from "@/components/Tm";
import { SuiteCard } from "@/components/SuiteCard";
import { SUITES, VAT_NOTE } from "@/config/landing";

export const metadata = pageMeta({
  title: "Suites",
  description: "Beavle suites for builders, diaspora buyers and development teams. EazyBuild, JV Desk and PD Viability.",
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
      <div className="intent-grid intent-grid-3">
        {SUITES.map((s) => (
          <SuiteCard key={s.name} suite={s}><WithTm text={s.blurb} /></SuiteCard>
        ))}
      </div>
      <p className="tax-note" style={{ marginTop: 12 }}>Billed monthly. Cancel any time before renewal.</p>
    </SubPage>
  );
}
