import { cookies } from "next/headers";
import {
  getModule,
  priceWithVat,
  ROLLOUT,
  SUITES,
} from "@beavle/config";
import { isCheckoutEnabled } from "@beavle/auth";
import { getUser } from "@beavle/auth/server";
import { PlansClient } from "./PlansClient";

export default async function PlansPage() {
  const cookieStore = await cookies();
  const { user } = await getUser(cookieStore);
  const checkoutEnabled = isCheckoutEnabled();

  const suites = SUITES.map((suite) => {
    const slug = suite.slug;
    const totalNaira = priceWithVat(suite.priceNaira);
    const vatNaira = totalNaira - suite.priceNaira;
    const moduleNames = suite.modules.map(
      (modSlug) => getModule(modSlug)?.name ?? modSlug,
    );

    return {
      slug,
      name: suite.name,
      blurb: suite.blurb,
      exVatNaira: suite.priceNaira,
      vatNaira,
      totalNaira,
      moduleNames,
    };
  });

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#fbf7ee",
        color: "#13213b",
        padding: "2rem 1rem",
      }}
    >
      <div style={{ maxWidth: "960px", margin: "0 auto" }}>
        <h1 style={{ fontSize: "1.85rem", marginBottom: "0.35rem" }}>
          Beavle Suite Plans
        </h1>
        <p style={{ fontSize: "0.95rem", opacity: 0.8, marginBottom: "1.5rem" }}>
          30-day access per payment (NGN), including 7.5% VAT.
        </p>

        {!checkoutEnabled && (
          <div
            role="status"
            style={{
              background: "#fefce8",
              border: "1px solid rgba(133,77,14,0.3)",
              color: "#854d0e",
              padding: "0.9rem 1rem",
              borderRadius: "10px",
              marginBottom: "1.5rem",
              fontWeight: 600,
            }}
          >
            Payments open on {ROLLOUT}.
          </div>
        )}

        <PlansClient
          suites={suites}
          isSignedIn={Boolean(user)}
          checkoutEnabled={checkoutEnabled}
        />
      </div>
    </main>
  );
}
