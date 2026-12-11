import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import { CONTACT_EMAIL } from "@/config/site";

export const metadata = pageMeta({
  title: "Careers",
  description: "Join the team building Beavle at Eazybeavle & Questt Technologies Ltd. (EBQ Tech).",
  path: "/careers",
});

// The landing page preview has a CAREERS drawer item (tagged "JOIN TEAM") but no careers copy,
// so this page is a simple placeholder with a contact route. Replace the copy and add roles here.
export default function CareersPage() {
  return (
    <SubPage
      theme="bridge"
      kicker="JOIN THE TEAM"
      title="Careers at Beavle"
      sub={<>Beavle is built by Eazybeavle &amp; Questt Technologies Ltd. (EBQ Tech).</>}
    >
      <div className="intent-grid">
        <a
          href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Careers at Beavle")}`}
          className="intent-card"
        >
          <div>
            <div className="intent-tag">OPEN APPLICATIONS</div>
            <div className="intent-title">Introduce yourself</div>
            <p className="intent-desc">No roles are listed yet. Tell us what you would like to work on and send your details.</p>
          </div>
          <span className="intent-cta">{CONTACT_EMAIL} &#8594;</span>
        </a>
      </div>
    </SubPage>
  );
}
