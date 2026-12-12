import Link from "next/link";
import { notFound } from "next/navigation";
import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import { WithTm } from "@/components/Tm";
import { ModuleWordmark, type ModuleName } from "@/components/ModuleWordmark";
import { MODULES, moduleSlug, suiteSlug } from "@/config/landing";
import { LIVE_DEMOS } from "@/config/site";

export const dynamicParams = false;
export function generateStaticParams() {
  return MODULES.map((m) => ({ slug: moduleSlug(m.name) }));
}

const find = (slug: string) => MODULES.find((m) => moduleSlug(m.name) === slug);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const m = find((await params).slug);
  if (!m) return {};
  return pageMeta({ title: `${m.name}: ${m.desc}`, description: m.demo.detail, path: `/modules/${moduleSlug(m.name)}` });
}

export default async function ModulePage({ params }: { params: Promise<{ slug: string }> }) {
  const mod = find((await params).slug);
  if (!mod) notFound();
  const demo = LIVE_DEMOS[moduleSlug(mod.name)];

  return (
    <SubPage
      kicker={mod.code}
      title={
        <>
          <span className="mh-mark"><ModuleWordmark name={mod.name as ModuleName} /></span>
          <span className="mh-mark-sub">Workflow Preview</span>
        </>
      }
      sub={mod.desc}
      back={{ href: "/modules", label: "All modules" }}
    >
      <div className="intel-box mp-card">
        <h2 className="mp-title">{mod.demo.badge}</h2>
        <p className="mp-detail"><WithTm text={mod.demo.detail} /></p>

        <div className="mp-plans">
          <div className="mp-label">Available in</div>
          <ul className="mp-chips">
            {mod.plans.split(/,\s*|\s*&\s*/).map((plan) => (
              <li key={plan}><Link href={`/suites/${suiteSlug(plan)}`} className="mp-chip">{plan}</Link></li>
            ))}
          </ul>
        </div>

        <div className="mp-actions">
          {demo ? <a href={demo} className="mp-btn mp-btn-primary">Try the live demo</a> : null}
          <div className="mp-actions-row">
            <Link href="/suites" className={demo ? "mp-btn mp-btn-secondary" : "mp-btn mp-btn-primary"}>View Suite Access</Link>
            <Link href="/modules" className={demo ? "mp-btn mp-btn-tertiary" : "mp-btn mp-btn-secondary"}>All Modules</Link>
          </div>
        </div>

        <div className="disclaimer-banner">
          <strong>Architecture Note</strong> Proprietary backend engines (<ModuleWordmark name="NCID" />, <ModuleWordmark name="DCID" />, <ModuleWordmark name="BMED" />) power analytical benchmarks behind the scenes without exposing raw internal datasets. Outputs are for decision support only.
        </div>
      </div>
    </SubPage>
  );
}
