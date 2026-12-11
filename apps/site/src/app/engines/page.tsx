import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import { ModuleWordmark } from "@/components/ModuleWordmark";
import { ENGINES, NON_RELIANCE } from "@/config/landing";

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
      <div className="intel-grid" style={{ marginTop: 0 }}>
        {ENGINES.map((e) => (
          <div key={e.name} className="intel-item">
            <h2 className="engine-mark"><ModuleWordmark name={e.name} /></h2>
            <p>{e.desc}</p>
          </div>
        ))}
      </div>
      <div className="disclaimer-banner">
        <strong>Decision-Support &amp; Non-Reliance Notice:</strong> {NON_RELIANCE}
      </div>
    </SubPage>
  );
}
