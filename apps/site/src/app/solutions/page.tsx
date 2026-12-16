import "./solutions.css";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import { suiteSlug, type SuiteName } from "@/config/landing";

export const metadata = pageMeta({
  title: "Solutions",
  description: "Beavle DIY solutions (EazyBuild Suite, used with tokens) and Enterprise solutions (JV Desk and PD Viability Suites).",
  path: "/solutions",
});

// A suite's name inside a sentence. It reads as normal text, with a faint underline to show it can be tapped.
function Suite({ name }: { name: SuiteName }) {
  return <Link href={`/modules#${suiteSlug(name)}`} className="suite-inline">{name} Suite</Link>;
}

export default function SolutionsPage() {
  return (
    <SubPage theme="dusk" kicker="SOLUTIONS" title="Solutions" sub={<>Pick the solution that fits your role.</>}>
      <details className="solution-set">
        <summary>
          <h2>DIY Solutions</h2>
        </summary>
        <div className="solution-body">
          <p>
            Plan, price and run your build from one place. With the <Suite name="EazyBuild" /> you can draw floor plans, get a
            bill of quantities with material costs based on current price benchmarks, and track milestones, site logs and
            spending against progress.
          </p>
          <p className="solution-access">Buy tokens and use them as you work.</p>
        </div>
      </details>

      <details className="solution-set solution-set-dark">
        <summary>
          <h2>Enterprise Solutions</h2>
        </summary>
        <div className="solution-body">
          <p>
            Decision support for developers, joint-venture partners and investment teams. The <Suite name="JV Desk" /> lets
            you benchmark costs, screen corridors and districts, and stress-test feasibility and risk remotely, before capital
            is committed. For multi-project operators, the <Suite name="PD Viability" /> delivers all six modules, from drafting
            and BOQ to site execution and spatial growth tracking, on one shared set of numbers across your portfolio.
          </p>
          <p className="solution-access">
            <Link href="/contact" className="suite-inline">Talk to our team</Link> to get access.
          </p>
        </div>
      </details>
    </SubPage>
  );
}
