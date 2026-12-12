import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SiteNav } from "@/components/SiteNav";
import "./idraw.css";

export const metadata: Metadata = {
  title: "iDRAW Lite",
  description: "Design a 2-bedroom bungalow in a few taps and download a 4-page PDF plan.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#b0533a" };

export default function IdrawLayout({ children }: { children: ReactNode }) {
  return (
    <div className="idl">
      <div className="lite-shell">
        <SiteNav module="iDRAW" />
        <div className="idl-body">{children}</div>
      </div>
    </div>
  );
}
