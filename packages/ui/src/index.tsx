import type { AppDef } from "@beavle/config";
import { localHost, prodHost } from "@beavle/config";

/** Skeleton home page body shared by every app. Real UI arrives per app in later phases. */
export function AppHome({ app }: { app: AppDef }) {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "3rem" }}>
      <h1>{app.name}</h1>
      <p>Skeleton app: <code>{app.slug}</code></p>
      <p>Production host: <code>{prodHost(app.slug)}</code> · Local host: <code>{localHost(app.slug)}</code></p>
    </main>
  );
}
