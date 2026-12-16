import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "./hero.css";
import "./desktop.css";
import "./dark.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ChromeGate } from "@/components/ChromeGate";
import { InstallAppButton } from "@/components/InstallAppButton";
import { AnalyticsScripts } from "@/core/analytics/AnalyticsScripts";
import { AnalyticsClient } from "@/core/analytics/AnalyticsClient";
import { GoogleTagManagerNoScript, GoogleTagManagerScript } from "./GoogleTagManager";
import { SITE, SITE_URL } from "@/config/site";

const inter = localFont({
  src: [
    { path: "./fonts/inter-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/inter-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/inter-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/inter-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "./fonts/inter-latin-800-normal.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE.name}: ${SITE.tagline}`, template: `%s | ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  appleWebApp: { capable: true, title: SITE.name, statusBarStyle: "black-translucent" },
  icons: { icon: [{ url: "/favicon.ico" }, { url: "/icon.png", type: "image/png" }], apple: "/apple-icon.png" },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    other: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
      ? { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION }
      : undefined,
  },
};

export const viewport: Viewport = {
  themeColor: "#111413",
};

// Runs before the first paint: sets html[data-nav] from the scroll position and keeps it current from then on (scroll,
// back/forward cache restores), without waiting for React to hydrate. See Header.tsx and the .site-header rules in hero.css.
const NAV_STATE_SCRIPT = `(function(){var d=document.documentElement;function s(){d.dataset.nav=window.scrollY>20?"scrolled":"top"}s();addEventListener("scroll",s,{passive:true});addEventListener("pageshow",s)})()`;

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": `${SITE_URL}/#org`, name: SITE.name, url: SITE_URL, areaServed: "NG" },
    { "@type": "WebSite", "@id": `${SITE_URL}/#site`, url: SITE_URL, name: SITE.name, publisher: { "@id": `${SITE_URL}/#org` } },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable} data-scroll-behavior="smooth" suppressHydrationWarning>
      <body className="page-shell isolate bg-bg text-ink">
        <GoogleTagManagerNoScript />
        <GoogleTagManagerScript />
        <script dangerouslySetInnerHTML={{ __html: NAV_STATE_SCRIPT }} />
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-white">
          Skip to content
        </a>
        <ChromeGate><div className="contents on-charcoal"><Header /></div></ChromeGate>
        <main id="main">{children}</main>
        <ChromeGate><div className="on-charcoal"><Footer /></div></ChromeGate>
        <ChromeGate><InstallAppButton /></ChromeGate>
        <AnalyticsScripts />
        <AnalyticsClient />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </body>
    </html>
  );
}
