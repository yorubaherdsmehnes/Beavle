import Link from "next/link";
import { DEMOS, SITE_URL } from "@/config/demos";
import "./home.css";

export default function DemosRouter() {
  return (
    <div className="dh">
      <header className="dh-bar">
        <a className="dh-brand" href={SITE_URL}>Beavle</a>
        <a className="dh-back" href={SITE_URL}>Back to beavle.com</a>
      </header>

      <main className="dh-wrap">
        <section className="dh-hero">
          <p className="dh-kicker">FREE DEMOS</p>
          <h1>Try Beavle before you build.</h1>
          <p className="dh-lede">Scaled-down versions of three modules. No sign-up. Pick one to start.</p>
        </section>

        <nav className="dh-grid" aria-label="Demos">
          {DEMOS.map((d) => (
            <article key={d.slug} className="dh-card" data-demo={d.slug}>
              <p className="dh-code">{d.code}</p>
              <h2>{d.name}</h2>
              <p className="dh-blurb">{d.blurb}</p>
              <ul>{d.does.map((t) => <li key={t}>{t}</li>)}</ul>
              <Link className="dh-open" href={d.href}>Open {d.name}</Link>
              <a className="dh-full" href={d.fullAppUrl} target="_blank" rel="noopener noreferrer">Get the full module</a>
            </article>
          ))}
        </nav>

        <p className="dh-note">Demos are for illustration. Figures are early estimates, not quotations or advice.</p>
      </main>
    </div>
  );
}
