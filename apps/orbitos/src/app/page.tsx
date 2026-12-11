import { APPS } from "@beavle/config";
import { AppHome } from "@beavle/ui";

export default function Home() {
  return <AppHome app={APPS.find((a) => a.slug === "orbitos")!} />;
}
