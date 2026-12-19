import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { inter, plexMono } from "./fonts";
import "./theme.css";
import "./chrome.css";
import "./loc8d.css";

export const metadata: Metadata = {
  title: { default: "LOC8d: budget and district viability", template: "%s | LOC8d" },
  description: "Check districts against your budget: land cost, build budget, funding timeline, comparison and portfolio, with PDF reports.",
  applicationName: "LOC8d",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#faf6ec",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${plexMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
