import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import { CareersCard } from "@/components/CareersCard";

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
      <div className="intent-grid intent-grid-single">
        <CareersCard />
      </div>
    </SubPage>
  );
}
