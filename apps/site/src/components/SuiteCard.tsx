import Link from "next/link";
import type { ReactNode } from "react";
import { suiteSlug, type SUITES } from "@/config/landing";

type Suite = (typeof SUITES)[number];

// One suite on the suites and news pages. Order of importance: title, what it is, price, then the link.
// The price sits in the footer row; the "SUITE 01" code is not shown.
export function SuiteCard({ suite, children }: { suite: Suite; children: ReactNode }) {
  const [amount, period] = suite.price.split(" / ");
  return (
    <Link href={`/suites/${suiteSlug(suite.name)}`} className="intent-card suite-card">
      <div>
        <div className="intent-title">{suite.name}</div>
        <p className="intent-desc">{children}</p>
      </div>
      <div className="suite-foot">
        <span className="suite-price">
          {amount}
          {period && <span className="suite-per"> / {period}</span>}
        </span>
        <span className="suite-link">View suite</span>
      </div>
    </Link>
  );
}
