import { Suspense } from "react";
import { ConfirmClient } from "./ConfirmClient";

export const metadata = {
  title: "Signing you in",
  // The page URL carries a credential in its fragment: never leak it via Referer or search.
  referrer: "no-referrer",
  robots: { index: false, follow: false },
} as const;

export default function ConfirmPage() {
  return (
    <Suspense fallback={null}>
      <ConfirmClient />
    </Suspense>
  );
}
