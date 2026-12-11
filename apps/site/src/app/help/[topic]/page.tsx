import { notFound } from "next/navigation";
import { pageMeta } from "@/lib/seo";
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
      title={`BEAVLE ${topic}`}
      sub={topic === "CONTACT" ? "CONTACT" : HELP_LABELS[topic]}
      back={{ href: "/help", label: "Help desk" }}
    >
      <div className="form-panel">
        <HelpForm initial={topic} />
      </div>
    </SubPage>
  );
}
