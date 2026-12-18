import type { Metadata } from "next";
import HomesEngine from "@/domains/homes/engine/HomesEngine";
import { SiteNav } from "@/components/SiteNav";
import Providers from "./Providers";

export const metadata: Metadata = { title: "Budget check", description: "See how far your budget builds in Abuja or Lagos." };

export default function Page() {
  return (
    <Providers>
      <SiteNav module="LOC8d" />
      <HomesEngine />
    </Providers>
  );
}
