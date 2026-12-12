import type { MetadataRoute } from "next";

// Placeholder manifest: real icons and scope are set in Phase 10 (launcher PWA).
export default function manifest(): MetadataRoute.Manifest {
  return { name: "Beavle Demo", short_name: "Beavle Demo", start_url: "/", display: "standalone", background_color: "#faf6ec", theme_color: "#303438", icons: [
    { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ] };
}
