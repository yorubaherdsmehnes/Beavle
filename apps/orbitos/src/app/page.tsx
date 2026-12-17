import { APPS } from "@beavle/config";
import { AppHome } from "@beavle/ui";
import { requireModule } from "@beavle/access/server";

// Signed out -> account login. Signed in without orbitos in an active subscription -> account plans.
export default async function Home() {
  const { user } = await requireModule("orbitos");
  return (
    <>
      <AppHome app={APPS.find((a) => a.slug === "orbitos")!} />
      <p style={{ fontFamily: "system-ui, sans-serif", padding: "0 3rem" }}>Signed in as <code>{user.email ?? user.id}</code></p>
    </>
  );
}
