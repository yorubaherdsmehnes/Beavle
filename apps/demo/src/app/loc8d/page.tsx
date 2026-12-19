import type { Metadata } from "next";
import HomesEngine from "@/domains/homes/engine/HomesEngine";
import { SiteNav } from "@/components/SiteNav";
import { LITE } from "@/config/lite";
import Providers from "./Providers";

export const metadata: Metadata = { title: "Budget check", description: "See how far your budget builds in Abuja or Lagos." };

// The page body is the same HomesEngine the full LOC8d runs. The demo's limits are enforced by the server route; this strip only says what they are.
export default function Page() {
  return (
    <Providers>
      <SiteNav module="LOC8d" />
      <div className="demo-strip" role="note">
        <strong>{LITE.LABEL}</strong>
        <span>
          Abuja and Lagos, one district each, budgets up to ${LITE.MAX_CAPITAL_USD.toLocaleString("en-US")}.{" "}
          <a href={LITE.FULL_APP_URL} target="_blank" rel="noopener noreferrer">Get the full LOC8d</a>
        </span>
      </div>
      <HomesEngine />
    </Providers>
  );
}
