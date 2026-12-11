import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import { AdvertsForm } from "@/components/forms";
import { ModuleWordmark } from "@/components/ModuleWordmark";
import { VAT_NOTE } from "@/config/landing";

export const metadata = pageMeta({
  title: "Advertising & Partner Rates",
  description: "Beavle sponsorship tiers: workflow banner, intelligence sponsor and ecosystem partner.",
  path: "/adverts",
});

export default function AdvertsPage() {
  return (
    <SubPage
      theme="dusk"
      kicker="RATES & SPONSORSHIPS"
      title="Advertising & Partner Rates"
      sub={<>All placements appear inside user-facing workflows, generated dossiers, or rollout touchpoints, keeping <ModuleWordmark name="NCID" />, <ModuleWordmark name="DCID" />, and <ModuleWordmark name="BMED" /> strictly proprietary behind the scenes. Rates exclude {VAT_NOTE}.</>}
    >
      <AdvertsForm />
    </SubPage>
  );
}
