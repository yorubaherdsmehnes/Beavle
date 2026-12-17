import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { inter, plexMono } from "./fonts";
import "./theme.css";
import "./chrome.css";
import "./estimos.css";

export const metadata: Metadata = {
  title: "EstimOS",
  description: "Pick a building, set its size, state and finish, and get a materials and labour estimate.",
  applicationName: "EstimOS",
  robots: { index: false, follow: false },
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
