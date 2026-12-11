import type { Metadata } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import "./loc8d.css";

// Self-hosted Inter (same files as the main site), exposed as --font-inter for loc8d.css.
const inter = localFont({
  src: [
    { path: "./fonts/inter-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/inter-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/inter-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/inter-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "./fonts/inter-latin-800-normal.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "LOC8d Lite: budget check", template: "%s | LOC8d" },
  description: "LOC8d Lite: check a district against your budget, land cost, build budget, and funding timeline.",
  applicationName: "LOC8d",
  robots: { index: false, follow: false },
};

export default function Loc8dLayout({ children }: { children: ReactNode }) {
  return <div className={inter.variable}>{children}</div>;
}
