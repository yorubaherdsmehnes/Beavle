"use client";

import { usePathname } from "next/navigation";

// Marketing-site chrome (header, footer, ambient glow, floating install button) is hidden on /install,
// which is its own app-style screen with its own top bar. Add other app-like paths here if needed.
const STANDALONE = ["/install"];

export function ChromeGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (STANDALONE.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;
  return <>{children}</>;
}
