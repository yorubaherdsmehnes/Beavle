import Link from "next/link";
import { notFound } from "next/navigation";
import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import { WithTm } from "@/components/Tm";
import { ModuleWordmark, type ModuleName } from "@/components/ModuleWordmark";
import { MODULES, moduleSlug } from "@/config/landing";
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
      <div className="intel-box" style={{ marginTop: 0, maxWidth: 720 }}>
        <div className="section-label">{mod.demo.badge.toUpperCase()}</div>
        <p className="card-desc"><WithTm text={mod.demo.detail} /></p>
        <p className="tax-note">Available in: {mod.plans}</p>
        <div className="disclaimer-banner">
          <strong>Architecture Note</strong> Proprietary backend engines (<ModuleWordmark name="NCID" />, <ModuleWordmark name="DCID" />, <ModuleWordmark name="BMED" />) power analytical benchmarks behind the scenes without exposing raw internal datasets. Outputs are for decision support only.
        </div>
        <div className="flex flex-wrap gap-2.5" style={{ marginTop: 16 }}>
          {LIVE_DEMOS[moduleSlug(mod.name)] ? (
            <a href={LIVE_DEMOS[moduleSlug(mod.name)]} className="btn btn-primary no-underline">Try the live demo</a>
          ) : null}
          <Link href="/suites" className={LIVE_DEMOS[moduleSlug(mod.name)] ? "btn btn-quiet no-underline" : "btn btn-primary no-underline"}>View Suite Access</Link>
          <Link href="/modules" className="btn btn-quiet no-underline">All Modules</Link>
        </div>
      </div>
    </SubPage>
  );
}
