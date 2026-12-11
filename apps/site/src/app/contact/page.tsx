import { pageMeta } from "@/lib/seo";
import { CONTACT_EMAIL } from "@/config/site";
import { Section } from "@/components/Section";
import { PageHero } from "@/components/PageHero";

export const metadata = pageMeta({
  title: "Contact Beavle",
  description: "Questions, feedback or a problem with a result? Email the Beavle team.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <>
      <PageHero title="Talk to us." intro="Spotted a wrong number, or have a question? We read every message." />
      <Section tint>
        <div className="grid gap-8 md:grid-cols-2">
          <div className="card p-7">
            <h2 className="display h-md">Email</h2>
            <p className="mt-2 text-muted">The best way to reach us.</p>
            <a href={`mailto:${CONTACT_EMAIL}`} className="mt-4 inline-block text-lg font-semibold text-accent-ink underline underline-offset-4">
              {CONTACT_EMAIL}
            </a>
          </div>
          <div className="card p-7">
            <h2 className="display h-md">Feedback</h2>
            <p className="mt-4 text-muted">Tell us the page and what you expected.</p>
          </div>
        </div>
        <p className="mt-8 max-w-xl text-muted">
          About a result? Include the city, district and budget.
        </p>
      </Section>
    </>
  );
}
