import type { Metadata } from "next";
import { DomainDataBoundary } from "@/lib/domain-data/DomainDataBoundary";
import HomesEngine from "@/domains/homes/engine/HomesEngine";
import { SiteNav } from "@/components/SiteNav";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Budget check", description: "See how far your budget builds in Abuja or Lagos." };

export default function Page() {
  return (
    <>
      <SiteNav module="LOC8d" />
      <DomainDataBoundary><HomesEngine /></DomainDataBoundary>
    </>
  );
}
