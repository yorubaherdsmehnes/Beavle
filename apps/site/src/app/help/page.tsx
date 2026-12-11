import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import { HELP_LABELS, HELP_TOPICS, helpSlug } from "@/config/landing";

export const metadata = pageMeta({
  title: "Help Desk",
  description: "Contact Beavle, get support with a suite or module, or report a bug, data accuracy issue or abuse.",
  path: "/help",
});

export default function HelpPage() {
  return (
    <SubPage theme="skyline" kicker="HELP DESK" title="How can we help?" sub="Choose what fits best. Each one reaches the right person on the team.">
      <div className="intent-grid">
        {HELP_TOPICS.map((t) => {
          const [name, ...rest] = HELP_LABELS[t].split(" — ");
          return (
            <Link key={t} href={`/help/${helpSlug(t)}`} className="intent-card">
              <div>
                <div className="intent-tag">{name}</div>
                <div className="intent-title">{rest.join(" — ")}</div>
              </div>
              <span className="intent-cta" style={{ marginTop: 14 }}>Open form &#8594;</span>
            </Link>
          );
        })}
      </div>
    </SubPage>
  );
}
