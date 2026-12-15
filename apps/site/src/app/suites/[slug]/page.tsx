import Link from "next/link";
import type { CSSProperties } from "react";
import "./suite.css";
import { notFound } from "next/navigation";
import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import type { MiniHeroTheme } from "@/components/MiniHero";
import { SubscribeForm } from "@/components/forms";
import { ModuleWordmark, type ModuleName } from "@/components/ModuleWordmark";
import { SUITES, isComingSoon, moduleSlug, suiteSlug, type SuiteName } from "@/config/landing";

export const dynamicParams = false;
export function generateStaticParams() {
  return SUITES.map((s) => ({ slug: suiteSlug(s.name) }));
}

// Lite versions per suite: EazyBuild has iDRAW and SiteOS Lite; JV Desk has WaVES Lite. Everything else is the full module.
const LITE: Partial<Record<SuiteName, string[]>> = { "EazyBuild": ["iDRAW", "SiteOS"], "JV Desk": ["WaVES"] };

const find = (slug: string) => SUITES.find((s) => suiteSlug(s.name) === slug);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const s = find((await params).slug);
  if (!s) return {};
  return pageMeta({ title: s.name, description: isComingSoon(s.price) ? `${s.summary} Contact us for pricing.` : `${s.summary} ${s.price}.`, path: `/suites/${suiteSlug(s.name)}` });
}

// Short, direct copy used only on these pages.
// rgb is the suite colour (the same one as its card on /suites); ink is the darker shade used for text on white.
// EazyBuild terracotta, JV Desk teal, PD Viability deep blue.
const LOOK: Record<SuiteName, { theme: MiniHeroTheme; rgb: string; ink: string; line: string }> = {
  "EazyBuild": { theme: "dusk", rgb: "216, 90, 42", ink: "#B5441C", line: "From drawing to site." },
  "JV Desk": { theme: "bridge", rgb: "17, 110, 99", ink: "#116E63", line: "Build at home with clarity." },
  "PD Viability": { theme: "skyline", rgb: "22, 43, 73", ink: "#162B49", line: "Run every project from one stack." },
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
      accent={{ color: `rgb(${look.rgb})`, ink: look.ink }}
    >
      <div className="sx" style={{ "--c": look.rgb, "--c-ink": look.ink } as CSSProperties}>
        <div className="sx-tiles">
          {suite.modules.map((name) => (
            <Link key={name} href={`/modules/${moduleSlug(name)}`} className="sx-tile" aria-label={`Open ${name}`}>
              <span className="sx-wm">
                <ModuleWordmark name={name as ModuleName} />
                {LITE[suite.name]?.includes(name) ? <sup className="sx-lite" aria-label="Lite">LITE</sup> : null}
              </span>
            </Link>
          ))}
        </div>

        <div className="sx-card">
          {isComingSoon(suite.price) ? (
            <>
              <p className="sx-price"><strong>Contact Us</strong>for access and pricing</p>
              <Link href="/contact" className="sx-contact">Contact Us</Link>
            </>
          ) : (
            <>
              <p className="sx-price"><strong>{suite.price.split(" / ")[0]}</strong>per 2,000 tokens</p>
              <SubscribeForm key={suite.name} initial={suite.name} />
              <p className="sx-note">Billed per 2,000 tokens.</p>
            </>
          )}
        </div>
      </div>
    </SubPage>
  );
}
