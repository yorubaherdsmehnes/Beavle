import type { Metadata } from "next";
import type { ReactNode } from "react";
import { GoogleTagManagerNoScript, GoogleTagManagerScript } from "./GoogleTagManager";
import { APPS } from "@beavle/config";
import "../../../../packages/ui/src/theme.css";

const app = APPS.find((a) => a.slug === "account")!;
export const metadata: Metadata = { title: app.name };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <GoogleTagManagerNoScript />
        <GoogleTagManagerScript />
        {children}
      </body>
    </html>
  );
}
