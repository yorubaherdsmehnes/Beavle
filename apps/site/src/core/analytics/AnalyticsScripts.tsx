import Script from "next/script";

const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID;
const UET_ID = process.env.NEXT_PUBLIC_BING_UET_ID;

// GA4 is no longer loaded here: Google Tag Manager (see app/GoogleTagManager.tsx)
// owns it. Events still reach GTM through window.dataLayer.
// Each tag renders only when its ID is set. lazyOnload keeps them off the
// critical path.
export function AnalyticsScripts() {
  return (
    <>
      {CLARITY_ID && (
        <Script id="ms-clarity" strategy="lazyOnload">
          {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${CLARITY_ID}");`}
        </Script>
      )}
      {UET_ID && (
        <Script id="bing-uet" strategy="lazyOnload">
          {`(function(w,d,t,r,u){var f,n,i;w[u]=w[u]||[];f=function(){var o={ti:"${UET_ID}",enableAutoSpaTracking:true};o.q=w[u];w[u]=new UET(o);w[u].push("pageLoad");};n=d.createElement(t);n.src=r;n.async=1;n.onload=n.onreadystatechange=function(){var s=this.readyState;s&&s!=="loaded"&&s!=="complete"||(f(),n.onload=n.onreadystatechange=null);};i=d.getElementsByTagName(t)[0];i.parentNode.insertBefore(n,i);})(window,document,"script","//bat.bing.com/bat.js","uetq");`}
        </Script>
      )}
    </>
  );
}
