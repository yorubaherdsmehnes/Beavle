import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./idraw.css";

export const metadata: Metadata = {
  title: "iDRAW Lite",
  description: "Design a 2-bedroom bungalow in a few taps and download a 3-page PDF plan.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#b0533a" };

export default function IdrawLayout({ children }: { children: ReactNode }) {
  return <div className="idl"><div className="lite-shell">{children}</div></div>;
}
