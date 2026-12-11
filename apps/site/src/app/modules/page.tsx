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
      variant="feature"
      kicker="MODULES & ENGINES"
      title="Modules & Engines"
      sub={
        <>
          Six modules, one for each stage of the job, backed by three engines that run on our servers.
          <span className="mh-note">Open a module to see a preview.</span>
        </>
      }
      actions={
        <>
          <a href="#modules" className="mh-btn mh-btn-primary">{MODULES.length} Modules</a>
          <a href="#engines" className="mh-btn mh-btn-dark">{ENGINES.length} Engines</a>
        </>
      }
    >
      <div id="modules" className="cards-grid-3 mod-grid">
        {MODULES.map((m) => {
          const slug = moduleSlug(m.name);
          const live = LIVE_DEMOS[slug];
          // The DEMO chip is the card's one real link. Its ::after stretches over the whole card, so a click anywhere
          // on the card opens the demo (or the preview page when the module has no live demo yet).
          const chip =
            "action-chip focus-visible:outline-none after:absolute after:inset-0 after:rounded-[var(--radius-card)] active:transform-none! after:content-[''] focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-[color:var(--accent)]";
          return (
            <article key={m.name} className="surface-card relative cursor-pointer">
              <div>
                <h2 className="card-title" style={{ display: "inline" }}><WithTm text={m.name} /></h2>
                {live ? (
                  <a href={live} className={chip} style={{ float: "right" }} aria-label={`${m.name} demo`}>DEMO</a>
                ) : (
                  <Link href={`/modules/${slug}`} className={chip} style={{ float: "right" }} aria-label={`${m.name} demo`}>DEMO</Link>
                )}
                <p className="card-desc">{m.desc}</p>
              </div>
              <span className="tax-note">{m.plans}</span>
            </article>
          );
        })}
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
        <div className="intel-grid engine-grid" style={{ marginTop: 16 }}>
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
