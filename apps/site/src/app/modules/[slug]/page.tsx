import Link from "next/link";
import { notFound } from "next/navigation";
import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import { WithTm } from "@/components/Tm";
import { ModuleWordmark, type ModuleName } from "@/components/ModuleWordmark";
import { MODULES, moduleSlug, suiteSlug } from "@/config/landing";
import { DEMO_VIDEOS, LIVE_DEMOS } from "@/config/site";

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
  const video = DEMO_VIDEOS[moduleSlug(mod.name)];

  return (
    <SubPage
      kicker={mod.code}
      title={<span className="mh-mark"><ModuleWordmark name={mod.name as ModuleName} /></span>}
      sub={mod.desc}
      back={{ href: "/modules", label: "All modules" }}
    >
      <div className={video ? "intel-box mp-card has-video" : "intel-box mp-card"}>
        <div className="mp-body">
          <div className="mp-label mp-eyebrow">About this module</div>
          <h2 className="mp-title">{mod.demo.badge.replace(/\s+Module$/, "")}</h2>
          <p className="mp-detail"><WithTm text={mod.demo.detail} /></p>

          <div className="mp-plans">
            <div className="mp-label">Available in</div>
            <ul className="mp-chips">
              {mod.plans.split(/,\s*|\s*&\s*/).map((plan) => (
                <li key={plan}><Link href={`/solutions/${suiteSlug(plan)}`} className="mp-chip">{plan}</Link></li>
              ))}
            </ul>
          </div>

          <div className="mp-actions">
            {demo ? <a href={demo} className="mp-btn mp-btn-primary">Try the live demo</a> : null}
            <Link href="/solutions" className={demo ? "mp-btn mp-btn-secondary" : "mp-btn mp-btn-primary"}>View Solutions</Link>
          </div>
        </div>

        {video ? (
          <div className="mp-video">
            {/* eslint-disable-next-line @next/next/no-img-element -- animated WebP: next/image would flatten it to a still frame */}
            <img src={video.src} alt={video.alt} width={video.width} height={video.height} loading="lazy" decoding="async" />
          </div>
        ) : null}
      </div>

      <aside className="disclaimer-banner mp-note">
        <strong>Architecture Note</strong> <ModuleWordmark name="NCID" />, <ModuleWordmark name="DCID" /> and <ModuleWordmark name="BMED" /> run on our servers and produce the benchmarks. Outputs are for decision support only.
      </aside>
    </SubPage>
  );
}
