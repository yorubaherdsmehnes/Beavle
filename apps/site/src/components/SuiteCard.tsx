import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { isComingSoon, suiteSlug, type SUITES } from "@/config/landing";

type Suite = (typeof SUITES)[number];

// Each suite has its own colour: EazyBuild terracotta, JV Desk teal, PD Viability deep blue. "ink" is the shade used for
// text and the button, so it keeps enough contrast on white.
const SUITE_COLOURS: Record<Suite["name"], { accent: string; ink: string }> = {
  "EazyBuild": { accent: "var(--accent-terracotta)", ink: "var(--accent-ink)" },
  "JV Desk": { accent: "var(--accent-teal)", ink: "var(--accent-teal)" },
  "PD Viability": { accent: "var(--accent-navy)", ink: "var(--accent-navy)" },
};

// One suite on the suites and news pages. Order of importance: name, what it is, price, then the button.
// The whole card is the link; the button is its visible call to action.
export function SuiteCard({ suite, children }: { suite: Suite; children: ReactNode }) {
  const [amount, period] = suite.price.split(" / ");
  const upcoming = isComingSoon(suite.price);
  const c = SUITE_COLOURS[suite.name];
  const style = { "--suite": c.accent, "--suite-ink": c.ink } as CSSProperties;
  return (
    <Link href={`/suites/${suiteSlug(suite.name)}`} className={`intent-card suite-card${upcoming ? " suite-card-upcoming" : ""}`} style={style}>
      <div>
        <div className="intent-title">{suite.name}</div>
        <p className="intent-desc">{children}</p>
      </div>
      <div className="suite-foot">
        <span className="suite-price">
          {amount}
          {period && <span className="suite-per"> / {period}</span>}
        </span>
        <span className="suite-btn">View suite</span>
      </div>
    </Link>
  );
}
