import { pageMeta } from "@/lib/seo";
import { Legal } from "@/components/Legal";
import { GOVERNANCE_TEXTS } from "@/config/landing";

export const metadata = pageMeta({
  title: "Data Security",
  description: GOVERNANCE_TEXTS["Data Security"],
  path: "/data-security",
});

export default function Page() {
  return (
    <Legal title="Data Security" updated="8 December 2026">
      <p>{GOVERNANCE_TEXTS["Data Security"]}</p>
    </Legal>
  );
}
