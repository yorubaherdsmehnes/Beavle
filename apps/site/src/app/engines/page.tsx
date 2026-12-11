import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import { EngineCards } from "@/components/EngineCards";
import { NON_RELIANCE } from "@/config/landing";

export const metadata = pageMeta({
  title: "Backend Engines",
  description: "NCID, DCID and BMED run on Beavle's servers. You see the results, not the raw data.",
  path: "/engines",
});

export default function EnginesPage() {
  return (
    <SubPage
      kicker="BACKEND ENGINES"
      title="Internal engines"
      sub="These run on our servers. You see the results, not the raw data."
    >
      <EngineCards marginTop={0} />
      <div className="disclaimer-banner">
        <strong>Decision-Support &amp; Non-Reliance Notice</strong> {NON_RELIANCE}
      </div>
    </SubPage>
  );
}
