import type { Metadata } from "next";
import type { ReactNode } from "react";
import { APPS } from "@beavle/config";
import "../../../../packages/ui/src/theme.css";

const app = APPS.find((a) => a.slug === "estimos")!;
export const metadata: Metadata = { title: app.name };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
