// Beavle brand logo: app icon mark + "Beavle" wordmark, linking to the main site.
// Below 768px only the icon mark shows, so the header stays uncluttered (styles in loc8d.css).
export function BrandLogo({ href = "https://www.beavle.com" }: { href?: string }) {
  return (
    <a className="brand-logo" href={href} target="_blank" rel="noopener noreferrer" aria-label="Beavle home">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="brand-logo-mark" src="/logo-mark.png" alt="" width={32} height={32} aria-hidden="true" />
      <span className="brand-logo-word">Beavle</span>
    </a>
  );
}
