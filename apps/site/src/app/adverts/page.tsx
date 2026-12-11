import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import { AdvertsForm } from "@/components/forms";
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
      variant="feature"
      kicker="RATES & SPONSORSHIPS"
      title="Advertising & Partner Rates"
      sub={<>Placements sit inside the workflows.<span className="mh-note">Rates exclude {VAT_NOTE}.</span></>}
    >
      <AdvertsForm />
    </SubPage>
  );
}
