import Link from "next/link";
import type { CSSProperties } from "react";
import "./suite.css";
import { notFound } from "next/navigation";
import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import type { MiniHeroTheme } from "@/components/MiniHero";
import { SubscribeForm } from "@/components/forms";
import { ModuleWordmark, type ModuleName } from "@/components/ModuleWordmark";
import { SUITES, moduleSlug, suiteSlug, type SuiteName } from "@/config/landing";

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
  return pageMeta({ title: s.name, description: s.summary, path: `/solutions/${suiteSlug(s.name)}` });
}

// Short, direct copy used only on these pages.
// rgb is the suite colour (the same one as its card on /solutions); ink is the darker shade used for text (lighter on the dark Enterprise pages).
// EazyBuild terracotta, JV Desk teal, PD Viability blue.
const LOOK: Record<SuiteName, { theme: MiniHeroTheme; rgb: string; ink: string; line: string }> = {
  "EazyBuild": { theme: "dusk", rgb: "216, 90, 42", ink: "#B5441C", line: "From drawing to site." },
  "JV Desk": { theme: "bridge", rgb: "79, 195, 176", ink: "#6FD3C2", line: "Build at home with clarity." },
  "PD Viability": { theme: "skyline", rgb: "127, 166, 245", ink: "#9DBBF8", line: "Run every project from one stack." },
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
      back={{ href: "/solutions", label: "All solutions" }}
      dark={suite.set === "Enterprise"}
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
          {suite.set === "Enterprise" ? (
            <>
              <p className="sx-lead">Talk to us about access.</p>
              <Link href="/contact" className="sx-contact">Contact Us</Link>
            </>
          ) : (
            <SubscribeForm key={suite.name} initial={suite.name} />
          )}
        </div>
      </div>
    </SubPage>
  );
}
