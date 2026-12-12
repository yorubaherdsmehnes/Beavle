import Link from "next/link";
import { BeavleMark, ModuleBadge } from "./Wordmark";
import { DEMOS, SITE_URL } from "@/config/demos";

// The footer for the router page: the demos, the full modules, and links back to beavle.com, plus the legal line.
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-brand"><BeavleMark /></div>
        <div className="site-footer-cols">
          <div>
            <p className="site-footer-title">Demos</p>
            <ul>
              {DEMOS.map((d) => (
                <li key={d.slug}><Link href={d.href}><ModuleBadge name={d.wordmark} /></Link></li>
              ))}
            </ul>
          </div>
          <div>
            <p className="site-footer-title">Beavle</p>
            <ul>
              <li><a href={SITE_URL}>beavle.com</a></li>
              <li><a href={`${SITE_URL}/privacy`}>Privacy</a></li>
              <li><a href={`${SITE_URL}/terms`}>Terms of use</a></li>
            </ul>
          </div>
        </div>
        <p className="site-footer-note">Demos are for illustration. Figures are early estimates, not quotations or advice.</p>
      </div>
    </footer>
  );
}
