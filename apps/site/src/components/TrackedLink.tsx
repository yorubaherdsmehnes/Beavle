"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { trackEvent } from "@/lib/analytics";

// A link that reports a `cta_click` event, then behaves like a normal link.
// External links (the tools) open in the same tab so Back returns here.
export function TrackedLink({
  href,
  location,
  label,
  className,
  children,
}: {
  href: string;
  location: string;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const external = /^https?:\/\//.test(href);
  const onClick = () => trackEvent("cta_click", { location, label, destination: href });
  return external ? (
    <a href={href} className={className} onClick={onClick}>
      {children}
    </a>
  ) : (
    <Link href={href} className={className} onClick={onClick}>
      {children}
    </Link>
  );
}
