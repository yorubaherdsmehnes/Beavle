import localFont from "next/font/local";

// Self-hosted, so the build needs no internet. Inter files live beside the LOC8d page.
export const inter = localFont({
  src: [
    { path: "./loc8d/fonts/inter-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./loc8d/fonts/inter-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./loc8d/fonts/inter-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./loc8d/fonts/inter-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "./loc8d/fonts/inter-latin-800-normal.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-inter",
  display: "swap",
});

export const plexMono = localFont({
  src: [{ path: "./fonts/IBMPlexMono-Regular.ttf", weight: "400", style: "normal" }],
  variable: "--font-ibm-plex-mono",
  display: "swap",
});
