import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./loc8d.css";
import "./demo.css";

export const metadata: Metadata = {
  title: { default: "LOC8d Demo: budget check", template: "%s | LOC8d" },
  description: "LOC8d Demo: check a district against your budget, land cost, build budget, and funding timeline.",
  applicationName: "LOC8d",
  robots: { index: false, follow: false },
};

export default function Loc8dLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
