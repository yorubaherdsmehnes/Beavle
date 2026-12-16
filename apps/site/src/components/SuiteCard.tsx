import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { suiteSlug, type SUITES } from "@/config/landing";

type Suite = (typeof SUITES)[number];

// Each solution has its own colour: EazyBuild terracotta, JV Desk teal, PD Viability blue. "ink" is the shade used for
// text and the button. Enterprise cards are dark, so their shades are lighter.
const SUITE_COLOURS: Record<Suite["name"], { accent: string; ink: string }> = {
  "EazyBuild": { accent: "var(--accent-terracotta)", ink: "var(--accent-ink)" },
  "JV Desk": { accent: "#4FC3B0", ink: "#6FD3C2" },
  "PD Viability": { accent: "#7FA6F5", ink: "#9DBBF8" },
};

// One suite on the solutions and news pages. Order of importance: name, what it is, then the button.
// The whole card is the link; the button is its visible call to action.
export function SuiteCard({ suite, children }: { suite: Suite; children: ReactNode }) {
  const c = SUITE_COLOURS[suite.name];
  const dark = suite.set === "Enterprise";
  const style = { "--suite": c.accent, "--suite-ink": c.ink } as CSSProperties;
  return (
    <Link href={`/solutions/${suiteSlug(suite.name)}`} className={`intent-card suite-card${dark ? " suite-card-dark" : ""}`} style={style}>
      <div>
        <div className="intent-title">{suite.name}</div>
        <p className="intent-desc">{children}</p>
      </div>
      <div className="suite-foot">
        <span className="suite-btn">View suite</span>
      </div>
    </Link>
  );
}
