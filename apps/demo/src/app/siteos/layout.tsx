import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteNav } from "@/components/SiteNav";
import "./siteos.css";

export const metadata: Metadata = {
  title: "SiteOS Demo",
  description: "Review site photos, approve or send back payment requests, and certify finished stages. A scaled-down SiteOS.",
  robots: { index: false, follow: false },
};

// Everything under /siteos sits inside .siteos, which is what siteos.css scopes its Tailwind utilities and reset to.
export default function SiteosLayout({ children }: { children: ReactNode }) {
  return (
    <div className="siteos">
      <SiteNav module="SiteOS" />
      {children}
    </div>
  );
}
