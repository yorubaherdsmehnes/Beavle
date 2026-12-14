import Script from "next/script";

// Google Tag Manager container for www.beavle. The ID is public (it ships to every
// browser), so a default is baked in; set NEXT_PUBLIC_GTM_ID to override it, or
// to an empty string to switch GTM off. Loads in production only so local dev
// and preview traffic stays out of your reports.
const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID ?? "GTM-W8T9924L";
const enabled = process.env.NODE_ENV === "production" && GTM_ID !== "";

// Goes at the top of <head>/<body>: initialises the dataLayer and loads the container.
export function GoogleTagManagerScript() {
  if (!enabled) return null;
  return (
    <Script id="gtm" strategy="afterInteractive">
      {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${GTM_ID}');`}
    </Script>
  );
}

// Fallback for visitors with JavaScript disabled. Place right after <body>.
export function GoogleTagManagerNoScript() {
  if (!enabled) return null;
  return (
    <noscript>
      <iframe
        src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
        height="0"
        width="0"
        style={{ display: "none", visibility: "hidden" }}
      />
    </noscript>
  );
}
