import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import { MiniHero } from "@/components/MiniHero";
import { WithTm } from "@/components/Tm";
import { ENGINES, MODULES, NON_RELIANCE, moduleSlug } from "@/config/landing";
import { LIVE_DEMOS } from "@/config/site";

export const metadata = pageMeta({
  title: "Modules & Engines",
  description: "Six Beavle modules (iDRAW, EstimOS, LOC8d, WaVES, SiteOS, OrbitOS) and the NCID, DCID and BMED engines that run behind them on Beavle's servers.",
  path: "/modules",
});

export default function ModulesPage() {
  return (
    <SubPage
      theme="bridge"
      kicker="MODULES & ENGINES"
      title="Modules & Engines"
      sub="Six modules, one for each stage of the job, backed by three engines that run on our servers. Open a module to see a preview."
      actions={
        <>
<div style={{width: "100vw"}}>
          <a href="#modules" className="mh-chip">{MODULES.length} Modules</a> 
</div>
<div>
          <a href="#engines" className="mh-chip">{ENGINES.length} Engines</a>
</div>
        </>
      }
    >
      <div id="modules" className="cards-grid-3">
        {MODULES.map((m) => (
          <article key={m.name} className="surface-card">
            <div>
              <h2 className="card-title" style={{ display: "inline" }}><WithTm text={m.name} /></h2>
{LIVE_DEMOS[moduleSlug(m.name)] ? (
                <a href={LIVE_DEMOS[moduleSlug(m.name)]} className="action-chip" style={{ float: "right" }}>DEMO</a>
              ) : (
                <Link href={`/modules/${moduleSlug(m.name)}`} className="action-chip" style={{ float: "right" }}>DEMO</Link>
              )}
              <p className="card-desc">{m.desc}</p>
            </div>
            <span className="tax-note">{m.plans}</span>
          </article>
        ))}
      </div>

      <div style={{ marginTop: 56 }}>
        <MiniHero
          id="engines"
          size="section"
          theme="skyline"
          kicker="BACKEND ENGINES"
          title="Internal engines"
          sub="These run on our servers. You see the results, not the raw data."
        />
        <div className="intel-grid" style={{ marginTop: 16 }}>
          {ENGINES.map((e) => (
            <div key={e.name} className="intel-item">
              <h2 style={{ fontSize: "0.95rem", fontWeight: 700, marginBottom: 6 }}>{e.name}</h2>
              <p>{e.desc}</p>
            </div>
          ))}
        </div>
        <div className="disclaimer-banner">
          <strong>Decision-Support &amp; Non-Reliance Notice:</strong> {NON_RELIANCE}
        </div>
      </div>
    </SubPage>
  );
}
