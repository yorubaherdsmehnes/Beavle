import { notFound } from "next/navigation";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { CONTACT_EMAIL } from "@/config/site";
import { SubPage } from "@/components/SubPage";
import { HelpForm } from "@/components/forms";
import { HELP_LABELS, HELP_TOPICS, helpSlug } from "@/config/landing";

export const dynamicParams = false;
export function generateStaticParams() {
  return HELP_TOPICS.map((t) => ({ topic: helpSlug(t) }));
}

const find = (slug: string) => HELP_TOPICS.find((t) => helpSlug(t) === slug);

export async function generateMetadata({ params }: { params: Promise<{ topic: string }> }) {
  const t = find((await params).topic);
  if (!t) return {};
  return pageMeta({ title: `${t[0] + t.slice(1).toLowerCase()}: Help Desk`, description: HELP_LABELS[t], path: `/help/${helpSlug(t)}` });
}

export default async function HelpTopicPage({ params }: { params: Promise<{ topic: string }> }) {
  const topic = find((await params).topic);
  if (!topic) notFound();

  return (
    <SubPage
      kicker="HELP DESK"
      title={topic}
      back={{ href: "/help", label: "Help desk" }}
    >
      <div className="help-layout">
        <div className="form-panel">
          <HelpForm initial={topic} />
        </div>
        <aside className="help-aside" aria-label="Other ways to reach us">
          <div className="help-aside-card">
            <h2 className="help-aside-title">Prefer email?</h2>
            <p className="help-aside-text">Write to us directly and we will reply from the same address.</p>
            <a href={`mailto:${CONTACT_EMAIL}`} className="help-aside-mail">{CONTACT_EMAIL}</a>
          </div>
          <div className="help-aside-card">
            <h2 className="help-aside-title">Other help desks</h2>
            <ul className="help-aside-list">
              {HELP_TOPICS.filter((t) => t !== topic).map((t) => (
                <li key={t}>
                  <Link href={`/help/${helpSlug(t)}`}>
                    <span>{t}</span>
                    <span className="help-aside-sub">{HELP_LABELS[t].split(" — ")[1]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </SubPage>
  );
}
