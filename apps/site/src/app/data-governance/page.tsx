import { pageMeta } from "@/lib/seo";
import { Legal } from "@/components/Legal";
import { GOVERNANCE_TEXTS } from "@/config/landing";

export const metadata = pageMeta({
  title: "Data Governance",
  description: GOVERNANCE_TEXTS["Data Governance"],
  path: "/data-governance",
});

export default function Page() {
  return (
    <Legal title="Data Governance" updated="8 December 2026">
      <p>{GOVERNANCE_TEXTS["Data Governance"]}</p>
    </Legal>
  );
}
