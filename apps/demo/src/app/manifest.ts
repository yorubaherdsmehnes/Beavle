import type { MetadataRoute } from "next";

// Placeholder manifest: real icons and scope are set in Phase 10 (launcher PWA).
export default function manifest(): MetadataRoute.Manifest {
  return { name: "Beavle Demo", short_name: "Beavle Demo", start_url: "/", display: "standalone", background_color: "#faf6ec", theme_color: "#303438", icons: [] };
}
