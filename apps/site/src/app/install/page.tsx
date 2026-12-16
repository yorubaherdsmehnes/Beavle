import Image from "next/image";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { WithTm } from "@/components/Tm";
import { COMPANY, MODULES, ROLLOUT } from "@/config/landing";

export const metadata = pageMeta({
  title: "Install Beavle",
  description: "Install the Beavle modules on your phone or desktop: iDRAW, EstimOS, LOC8d, WaVES, SiteOS and OrbitOS.",
  path: "/install",
});

const STEPS = [
  { os: "iPhone & iPad", how: "Open this page in Safari, tap Share, then Add to Home Screen." },
  { os: "Android", how: "Open this page in Chrome, tap the menu, then Install app." },
  { os: "Desktop", how: "In Chrome or Edge, click the install icon at the right of the address bar." },
];

// A standalone app screen. ChromeGate hides the site header, footer, glow and floating button on this path,
// so this page brings its own top bar and footer line. To turn a module on later, replace its disabled
// button with a real install action and remove "is-off" from its row.
export default function InstallPage() {
  return (
    <div className="inst">
      <header className="inst-bar">
        <div className="inst-bar-in">
          <Link href="/" className="inst-back">Back to site</Link>
        </div>
      </header>

      <div className="inst-main">
        <section className="inst-hero">
          <Image src="/icon.png" alt="" width={88} height={88} className="inst-appicon" priority />
          <div>
            <h1 className="inst-title">Install Beavle</h1>
            <p className="inst-by">EBQ Tech</p>
          </div>
        </section>
        <p className="inst-lede">Put the modules on your home screen or desktop and open them like an app. Installing opens at launch, {ROLLOUT}.</p>
        <button type="button" className="inst-cta" disabled>Install all modules</button>
        <p className="inst-note">Greyed out until the {ROLLOUT} rollout.</p>

        <h2 className="inst-h">Modules</h2>
        <ul className="inst-group">
          {MODULES.map((m) => (
            <li key={m.name} className="inst-row is-off" aria-disabled="true">
              <span className="inst-mono" aria-hidden="true">{m.name.slice(0, 2)}</span>
              <span className="inst-row-text">
                <span className="inst-row-name"><WithTm text={m.name} /></span>
                <span className="inst-row-desc">{m.desc}</span>
                <span className="inst-row-plans">{m.plans}</span>
              </span>
              <button type="button" className="inst-pill" disabled aria-label={`Install ${m.name}, available ${ROLLOUT}`}>Install</button>
            </li>
          ))}
        </ul>

        <h2 className="inst-h">How installing will work</h2>
        <ul className="inst-group inst-steps">
          {STEPS.map((s) => (
            <li key={s.os}>
              <span className="inst-os">{s.os}</span>
              <span>{s.how}</span>
            </li>
          ))}
        </ul>
        <p className="inst-early">Want it first? <Link href="/solutions">Join Priority Access</Link>.</p>
      </div>

      <footer className="inst-foot">
        &copy; {new Date().getFullYear()} {COMPANY} &middot; <Link href="/privacy">Privacy</Link> &middot; <Link href="/terms">Terms</Link>
      </footer>
    </div>
  );
}
