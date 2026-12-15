import type { Metadata } from "next";
import { DomainDataBoundary } from "@/lib/domain-data/DomainDataBoundary";
import HomesEngine from "@/domains/homes/engine/HomesEngine";
import { SiteNav } from "@/components/SiteNav";
import { NCIDProvider } from "@/domains/ncid/context/NCIDProvider";
import Providers from "./Providers";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Budget check", description: "See how far your budget builds in Abuja or Lagos." };

export default function Page() {
  return (
    <Providers>
      <SiteNav module="LOC8d" />
      <DomainDataBoundary>
        <NCIDProvider><HomesEngine /></NCIDProvider>
      </DomainDataBoundary>
    </Providers>
  );
}
