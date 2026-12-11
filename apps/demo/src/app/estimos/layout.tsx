import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./estimos.css";

export const metadata: Metadata = {
  title: "EstimOS Lite",
  description: "2-bedroom bungalow · Abuja · Affordable finish. A scaled-down EstimOS estimate.",
  robots: { index: false, follow: false },
};

export default function EstimosLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
