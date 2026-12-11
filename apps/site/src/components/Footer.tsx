import Link from "next/link";
import { Logo } from "./Logo";
import { ModuleWordmark } from "./ModuleWordmark";
import { CONTACT_EMAIL } from "@/config/site";
import { COMPANY, HELP_TOPICS, SUITES, helpSlug, suiteSlug } from "@/config/landing";

const LINK = "footer-link-btn";
const HELP_LINK_LABELS: Record<(typeof HELP_TOPICS)[number], string> = {
  CONTACT: "Contact",
  SUPPORT: "Support",
  REPORT: "Report an issue",
};

export function Footer() {
  return (
    <footer data-site-footer className="footer">
      <div className="wrap">
        <div className="footer-top">
          <div className="footer-brand">
            <Logo className="h-5 w-[107px]" />
          </div>

          <div className="footer-grid">
            <div>
              <div className="footer-col-title">Suites, Ads &amp; Sponsorship</div>
              <ul className="footer-list">
                {SUITES.map((s) => (
                  <li key={s.name}>
                    <Link className={LINK} href={`/suites/${suiteSlug(s.name)}`}>{s.name}</Link>
                  </li>
                ))}
                <li><Link className={LINK} href="/modules">Modules &amp; Engines</Link></li>
                <li><Link className={LINK} href="/adverts">Ads &amp; Sponsorship</Link></li>
                <li><Link className={LINK} href="/news">News</Link></li>
                <li><Link className={LINK} href="/careers">Careers</Link></li>
              </ul>
            </div>

            <div>
              <div className="footer-col-title">Help &amp; Engines</div>
              <ul className="footer-list">
                {HELP_TOPICS.map((t) => (
                  <li key={t}><Link className={LINK} href={`/help/${helpSlug(t)}`}>{HELP_LINK_LABELS[t]}</Link></li>
                ))}
                <li><Link className={LINK} href="/modules#engines"><ModuleWordmark name="NCID" />, <ModuleWordmark name="DCID" /> &amp; <ModuleWordmark name="BMED" /> engines</Link></li>
                <li><a className={LINK} href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></li>
              </ul>
            </div>

            <div>
              <div className="footer-col-title">Legal</div>
              <ul className="footer-list">
                <li><Link className={LINK} href="/privacy">Privacy Policy</Link></li>
                <li><Link className={LINK} href="/terms">Terms of Use</Link></li>
                <li><Link className={LINK} href="/cookies">Cookie Policy</Link></li>
                <li><Link className={LINK} href="/data-security">Data Security</Link></li>
                <li><Link className={LINK} href="/data-governance">Data Governance</Link></li>
              </ul>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          {/* Always one line. The wording grows with the screen; the full text is in the Terms of Use. */}
          <p>
            <span>&copy; {new Date().getFullYear()} {COMPANY}.</span>{" "}
            <span className="fb-md">Estimates only, not advice.</span>
            <span className="fb-lg">
              All rights reserved. Product names are its trademarks. Estimates are for planning only, not financial, legal, tax or valuation advice.
            </span>
          </p>
        </div>
      </div>
    </footer>
  );
}
