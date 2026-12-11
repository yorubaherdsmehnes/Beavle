import { pageMeta } from "@/lib/seo";
import { TOOLS } from "@/config/site";
import { Section, SectionHead } from "@/components/Section";
import { TrackedLink } from "@/components/TrackedLink";
import { PageHero, CtaBand } from "@/components/PageHero";
import { Faq, type FaqItem } from "@/components/Faq";
import { ModuleWordmark } from "@/components/ModuleWordmark";

export const metadata = pageMeta({
  title: "WaVES: test a build before you commit",
  description:
    "WaVES checks a building idea for planning, numbers, risk and funding. Free, no sign-up.",
  path: "/waves",
});

const FAQS: FaqItem[] = [
  { q: "What does WaVES stand for?", a: "Workflow and Viability Engine Systems." },
  { q: "Do I need to use PLoTS first?", a: "No. Use PLoTS first if you are still choosing a district." },
  { q: "Is WaVES free?", a: "Yes. You can use it without signing in." },
  { q: "Does a pass mean I get planning permission?", a: "No. Only the planning authority can approve a building." },
  { q: "Where do the numbers come from?", a: "From our data on building costs, prices and planning rules." },
];

const STEPS = [
  {
    title: "Compliance",
    question: "Is this plan allowed?",
    body: "Checks the plan against planning rules, such as plot coverage and floors.",
    href: TOOLS.compliance,
  },
  {
    title: "Viability",
    question: "Do the numbers work?",
    body: "Works out what the building costs and what it could earn.",
    href: TOOLS.waves,
  },
  {
    title: "Risk",
    question: "What could go wrong?",
    body: "Scores the main risks so you can deal with them first.",
    href: TOOLS.risk,
  },
  {
    title: "Funding gap",
    question: "How much more money do I need?",
    body: "Shows any shortfall between cost and funds.",
    href: TOOLS.funding,
  },
];

export default function WavesPage() {
  return (
    <>
      <PageHero
        title="Test a build before you commit to it."
        intro="Run a building idea through four checks. Find problems early, while they are cheap to fix."
      >
        <TrackedLink href={TOOLS.waves} location="waves-hero" label="Open WaVES" className="cta-primary no-underline">Open <ModuleWordmark name="WaVES" /></TrackedLink>
      </PageHero>

      <Section tint>
        <SectionHead title="Four checks, in order" />
        <ol className="grid gap-6 md:grid-cols-2">
          {STEPS.map((s, i) => (
            <li key={s.title} className="card flex flex-col p-8">
              <p className="badge-navy inline-block w-fit rounded-full px-3 py-1 text-[var(--text-submark)] font-semibold uppercase tracking-wider">Check {i + 1}</p>
              <h3 className="display h-md mt-3">{s.title}: {s.question}</h3>
              <p className="mt-3 flex-1 text-muted">{s.body}</p>
              <TrackedLink href={s.href} location="waves-steps" label={`Open ${s.title}`} className="mt-5 inline-block font-semibold text-accent-ink underline underline-offset-4">
                Open {s.title}
              </TrackedLink>
            </li>
          ))}
        </ol>
      </Section>

      <Section>
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <SectionHead title="Data" />
            <p className="prose-block text-muted">
              See the data behind each check.
            </p>
            <div className="mt-6">
              <TrackedLink href={TOOLS.ncid} location="waves-data" label="Open the data console" className="btn btn-quiet no-underline">Open the data console</TrackedLink>
            </div>
          </div>
          <div>
            <SectionHead title="Limits" />
            <ul className="prose-block space-y-3 text-muted">
              <li>It is a quick check, not a design or a valuation.</li>
              <li>It cannot give planning permission.</li>
              <li>Results are estimates, and each shows how sure we are.</li>
            </ul>
          </div>
        </div>
      </Section>

      <Section tint>
        <div className="grid gap-10 lg:grid-cols-[0.7fr_1.3fr]">
          <SectionHead title="Questions" />
          <Faq items={FAQS} />
        </div>
      </Section>

      <CtaBand title="Find the problems early." tone="navy">
        <TrackedLink href={TOOLS.waves} location="waves-cta" label="Open WaVES" className="cta-primary no-underline">Open <ModuleWordmark name="WaVES" /></TrackedLink>
      </CtaBand>
    </>
  );
}
