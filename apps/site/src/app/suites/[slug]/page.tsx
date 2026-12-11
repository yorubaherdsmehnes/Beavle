import Link from "next/link";
import type { CSSProperties } from "react";
import "./suite.css";
import { notFound } from "next/navigation";
import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import type { MiniHeroTheme } from "@/components/MiniHero";
import { SubscribeForm } from "@/components/forms";
import { WithTm } from "@/components/Tm";
import { SUITES, VAT_NOTE, moduleSlug, suiteSlug, type SuiteName } from "@/config/landing";

export const dynamicParams = false;
export function generateStaticParams() {
  return SUITES.map((s) => ({ slug: suiteSlug(s.name) }));
}

const find = (slug: string) => SUITES.find((s) => suiteSlug(s.name) === slug);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const s = find((await params).slug);
  if (!s) return {};
  return pageMeta({ title: s.name, description: `${s.summary} ${s.price}, excluding ${VAT_NOTE}.`, path: `/suites/${suiteSlug(s.name)}` });
}

// Short, direct copy used only on these pages.
const LOOK: Record<SuiteName, { theme: MiniHeroTheme; rgb: string; line: string }> = {
  "EazyBuild Suite": { theme: "dusk", rgb: "224, 112, 40", line: "From drawing to site." },
  "Diaspora Suite": { theme: "bridge", rgb: "47, 111, 237", line: "Build at home with clarity." },
  "Developers Suite": { theme: "skyline", rgb: "18, 150, 104", line: "Run every project from one stack." },
};

const TILE: Record<string, { text: string; icon: string }> = {
  iDRAW: { text: "Draw plans", icon: "M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3" },
  EstimOS: { text: "Price materials", icon: "M6 3h12v18H6zM9 7h6M9 12h1M14 12h1M9 16h1M14 16h1" },
  LOC8d: { text: "Pick the area", icon: "M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11zM12 8v4M10 10h4" },
  WaVES: { text: "Test the risk", icon: "M3 9c3-4 6 4 9 0s6 4 9 0M3 16c3-4 6 4 9 0s6 4 9 0" },
  SiteOS: { text: "Track the site", icon: "M4 17h16M6 17v-3a6 6 0 0112 0v3M10 8V5h4v3" },
  OrbitOS: { text: "Watch growth", icon: "M4 19l6-6 4 3 6-8M15 8h5v5" },
};

export default async function SuitePage({ params }: { params: Promise<{ slug: string }> }) {
  const suite = find((await params).slug);
  if (!suite) notFound();
  const look = LOOK[suite.name];

  return (
    <SubPage
      theme={look.theme}
      kicker={suite.name}
      title={look.line}
      back={{ href: "/suites", label: "All suites" }}
    >
      <div className="sx" style={{ "--c": look.rgb } as CSSProperties}>
        <div className="sx-tiles">
          {suite.modules.map((name, i) => (
            <Link key={name} href={`/modules/${moduleSlug(name)}`} className="sx-tile" style={{ "--i": i } as CSSProperties}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={TILE[name].icon} />
              </svg>
              <b><WithTm text={name} /></b>
              <small>{TILE[name].text}</small>
            </Link>
          ))}
        </div>

        <div className="sx-card">
          <nav className="sx-tabs" aria-label="Choose a suite">
            {SUITES.map((s) => (
              <Link key={s.name} href={`/suites/${suiteSlug(s.name)}`} scroll={false} aria-current={s.name === suite.name ? "page" : undefined}>
                {s.name.replace(" Suite", "")}
              </Link>
            ))}
          </nav>
          <p className="sx-price"><strong>{suite.price.replace(" / month", "")}</strong>a month + {VAT_NOTE}</p>
          <SubscribeForm key={suite.name} initial={suite.name} />
          <p className="sx-note">Cancel any time before renewal.</p>
        </div>
      </div>
    </SubPage>
  );
}
