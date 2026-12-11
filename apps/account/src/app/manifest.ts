import type { MetadataRoute } from "next";
import { APPS } from "@beavle/config";

// PLACEHOLDER manifest: real icons, colours and scope are set in later phases (Phase 10 for the launcher PWA).
export default function manifest(): MetadataRoute.Manifest {
  const app = APPS.find((a) => a.slug === "account")!;
  return { name: app.name, short_name: app.name, start_url: "/", display: "standalone", background_color: "#ffffff", theme_color: "#000000", icons: [] };
}
