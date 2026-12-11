import Link from "next/link";
import type { CSSProperties } from "react";
import "./suite.css";
import { notFound } from "next/navigation";
import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import type { MiniHeroTheme } from "@/components/MiniHero";
import { SubscribeForm } from "@/components/forms";
import { ModuleWordmark, type ModuleName } from "@/components/ModuleWordmark";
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
// rgb is the suite colour (the same one as its card on /suites); ink is the darker shade used for text on white.
// EazyBuild terracotta, JV Desk teal, PD Viability deep blue.
const LOOK: Record<SuiteName, { theme: MiniHeroTheme; rgb: string; ink: string; line: string }> = {
  "EazyBuild": { theme: "dusk", rgb: "216, 90, 42", ink: "#B5441C", line: "From drawing to site." },
  "JV Desk": { theme: "bridge", rgb: "17, 110, 99", ink: "#116E63", line: "Build at home with clarity." },
  "PD Viability": { theme: "skyline", rgb: "22, 43, 73", ink: "#162B49", line: "Run every project from one stack." },
};

// One short line under each module name.
const TILE: Record<string, string> = {
  iDRAW: "Draw plans",
  EstimOS: "Price materials",
  LOC8d: "Pick the area",
  WaVES: "Test the risk",
  SiteOS: "Track the site",
  OrbitOS: "Watch growth",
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
          {suite.modules.map((name, i) => (
            <Link key={name} href={`/modules/${moduleSlug(name)}`} className="sx-tile" style={{ "--i": i } as CSSProperties}>
              <b><ModuleWordmark name={name as ModuleName} /></b>
              <small>{TILE[name]}</small>
            </Link>
          ))}
        </div>

        <div className="sx-card">
          <p className="sx-price"><strong>{suite.price.replace(" / month", "")}</strong>a month + {VAT_NOTE}</p>
          <SubscribeForm key={suite.name} initial={suite.name} />
          <p className="sx-note">Cancel any time before renewal.</p>
        </div>
      </div>
    </SubPage>
  );
}
