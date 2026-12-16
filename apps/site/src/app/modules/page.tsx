import "./modules.css";
import Link from "next/link";
import type { CSSProperties } from "react";
import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import { ModuleWordmark, type ModuleName } from "@/components/ModuleWordmark";
import { MODULES, SUITES, moduleSlug, suiteSlug } from "@/config/landing";

export const metadata = pageMeta({
  title: "Suites & Modules",
  description: "Beavle's three suites (EazyBuild, JV Desk and PD Viability) and the six modules inside them: iDRAW, EstimOS, LOC8d, WaVES, SiteOS and OrbitOS.",
  path: "/modules",
});

// Suite colours (bar and hover): EazyBuild terracotta, JV Desk teal, PD Viability blue. The last two are lighter so they read on black.
const COLOR: Record<string, string> = {
  "EazyBuild": "var(--accent-terracotta)",
  "JV Desk": "#4FC3B0",
  "PD Viability": "#7FA6F5",
};

export default function ModulesPage() {
  return (
    <SubPage theme="bridge" kicker="SUITES & MODULES" title="Suites & Modules">
      <div className="ms">
        {/* DIY suite is a white card, Enterprise suites are black. Each has an id so the Solutions page can link straight to it. Only the modules are links. */}
        {SUITES.map((s) => (
          <section key={s.name} id={suiteSlug(s.name)} className={`ms-suite${s.set === "Enterprise" ? " ms-suite-dark" : ""}`} style={{ "--c": COLOR[s.name] } as CSSProperties}>
            <h2 className="ms-suite-name">{s.name}</h2>
            <ul className="ms-list">
              {s.modules.map((name) => (
                <li key={name}>
                  <Link href={`/modules/${moduleSlug(name)}`} className="ms-link" aria-label={`Open ${name}`}>
                    <ModuleWordmark name={name as ModuleName} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}

        {/* All six modules, outlined, in one line */}
        <nav className="ms-all" aria-label="All modules">
          {MODULES.map((m) => (
            <Link key={m.name} href={`/modules/${moduleSlug(m.name)}`} className="ms-block" aria-label={`Open ${m.name}`}>
              <ModuleWordmark name={m.name as ModuleName} />
            </Link>
          ))}
        </nav>
      </div>
    </SubPage>
  );
}
