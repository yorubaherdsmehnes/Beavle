import type { Metadata } from "next";
import HomesEngine from "@/domains/homes/engine/HomesEngine";
import { AppHeader } from "@/components/AppHeader";
import Providers from "./Providers";

export const metadata: Metadata = { title: "Budget check" };

export default function Page() {
  return (
    <Providers>
      <AppHeader />
      <HomesEngine />
    </Providers>
  );
}
