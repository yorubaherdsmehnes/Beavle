import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { GoogleTagManagerNoScript, GoogleTagManagerScript } from "./GoogleTagManager";
import { inter, plexMono } from "./fonts";
import "./theme.css";
import "./chrome.css";

export const metadata: Metadata = {
  title: { default: "Beavle Demo: Try iDRAW, EstimOS, LOC8d & SiteOS", template: "%s | Beavle Demo" },
  description: "Try scaled-down versions of Beavle's modules: LOC8d, EstimOS, iDRAW and SiteOS.",
  applicationName: "Beavle Demo",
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
      <body>
        <GoogleTagManagerNoScript />
        <GoogleTagManagerScript />
        {children}
      </body>
    </html>
  );
}
