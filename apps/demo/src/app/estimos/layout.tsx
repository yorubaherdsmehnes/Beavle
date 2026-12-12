import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./estimos.css";

export const metadata: Metadata = {
  title: "EstimOS Lite",
  description: "Pick a building template, set its size, state and finish, and get a materials and labour estimate. A scaled-down EstimOS.",
  robots: { index: false, follow: false },
};

export default function EstimosLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
