import { pageMeta } from "@/lib/seo";
import { TOOLS } from "@/config/site";
import { Section, SectionHead } from "@/components/Section";
import { TrackedLink } from "@/components/TrackedLink";
import { PageHero, CtaBand } from "@/components/PageHero";
import { Faq, type FaqItem } from "@/components/Faq";

export const metadata = pageMeta({
  title: "PLoTS: find the best district for your money",
  description:
    "PLoTS ranks districts in Abuja, Lagos and Port Harcourt for your budget. Free, no sign-up.",
  path: "/plots",
});

const FAQS: FaqItem[] = [
  { q: "Does PLoTS tell me what to buy?", a: "No. It ranks districts for the numbers you enter. You make the decision." },
  { q: "Is PLoTS free?", a: "Yes. You can use it without signing in." },
  { q: "Which cities does it cover?", a: "Abuja, Lagos and Port Harcourt." },
  { q: "Can I enter money in dollars or pounds?", a: "Yes. It converts to naira and shows the rate used." },
  { q: "Can I keep a copy of my results?", a: "Yes. Download a PDF or copy a short summary." },
  { q: "Does PLoTS list properties for sale?", a: "No. It helps you decide where to look." },
];

export default function PlotsPage() {
  return (
    <>
      <PageHero
        title="Find the best district for your money."
        intro="Tell PLoTS your budget and city. It ranks the districts and shows how to split your money."
      >
        <TrackedLink href={TOOLS.homes} location="homes-hero" label="Open PLoTS" className="btn btn-primary no-underline">Open PLoTS</TrackedLink>
      </PageHero>

      <Section tint>
        <SectionHead title="What you tell it" intro="Change any of this later." />
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
          {[
            ["Your city", "Abuja, Lagos or Port Harcourt."],
            ["Your budget", "In naira or another currency."],
            ["Your comfort with risk", "Careful, balanced or bold."],
            ["Land size and building type", "Optional."],
          ].map(([t, b]) => (
            <div key={t}>
              <h3 className="display h-md">{t}</h3>
              <p className="mt-2 text-muted">{b}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section>
        <SectionHead title="What you get back" />
        <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
          {[
            ["A ranked list of districts", "The best fits for your budget, and why. Districts with little data rank lower."],
            ["A way to split your money", "Careful spreads it across four or five districts. Bold puts most in one."],
            ["Land you can afford", "Plot sizes and areas that fit your budget."],
            ["A funding picture", "How money goes in and out over the build, with a cushion for surprises."],
            ["Side-by-side comparison", "Put two districts side by side."],
            ["Reports you can share", "Download a PDF or copy a short summary."],
          ].map(([t, b]) => (
            <div key={t}>
              <h3 className="display h-md">{t}</h3>
              <p className="mt-2 text-muted">{b}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section tint>
        <div className="grid gap-10 lg:grid-cols-[1fr_1fr]">
          <div>
            <SectionHead title="Different goals" />
            <p className="prose-block text-muted">
              Pick the goal that matters most to you.
            </p>
          </div>
          <dl className="card divide-y divide-line self-start">
            {[
              ["Best value", "The most for your money."],
              ["Fastest payback", "Money back soonest."],
              ["Peace of mind", "The steadiest choices."],
              ["Upside", "More room to grow, more risk."],
              ["Defensive", "Protects what you have first."],
              ["Balanced", "A mix of all of these."],
            ].map(([k, v]) => (
              <div key={k} className="grid gap-1 p-5 sm:grid-cols-[10rem_1fr] sm:gap-4">
                <dt className="font-semibold">{k}</dt>
                <dd className="text-muted">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Section>

      <Section>
        <SectionHead title="Limits" />
        <ul className="prose-block space-y-3 text-muted">
          <li>It cannot promise a return. Results are estimates.</li>
          <li>It cannot check a plot. You still need a surveyor, a lawyer and a title check.</li>
          <li>Planning rules are verified for a few districts only. Elsewhere, results are marked less certain.</li>
        </ul>
      </Section>

      <Section tint>
        <div className="grid gap-10 lg:grid-cols-[0.7fr_1.3fr]">
          <SectionHead title="Questions" />
          <Faq items={FAQS} />
        </div>
      </Section>

      <CtaBand title="Try it with your numbers.">
        <TrackedLink href={TOOLS.homes} location="homes-cta" label="Open PLoTS" className="btn btn-primary no-underline">Open PLoTS</TrackedLink>
      </CtaBand>
    </>
  );
}
