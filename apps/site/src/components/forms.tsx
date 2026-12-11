"use client";

import Link from "next/link";
import { useState, type CSSProperties, type FormEvent } from "react";
import { trackEvent } from "@/lib/analytics";
import { CONTACT_EMAIL } from "@/config/site";
import { WithTm } from "./Tm";
import {
  ADVERT_INTERESTS, ADVERT_TIERS, HELP_TOPICS, SUITES, VAT_NOTE,
  type HelpTopic, type SuiteName,
} from "@/config/landing";

// There is no form backend on this static site, so a submitted form opens the visitor's email
// app with the request filled in, addressed to the team. Nothing is stored or sent from here.
function sendByEmail(subject: string, lines: string[]) {
  window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\r\n"))}`;
}
const SENT = `Your email app should open with this request ready to send. If nothing opens, write to ${CONTACT_EMAIL} instead.`;

function Status({ text }: { text: string | null }) {
  return text ? <div className="status-banner visible" role="status">{text}</div> : null;
}

export function SubscribeForm({ initial }: { initial?: SuiteName }) {
  const [status, setStatus] = useState<string | null>(null);
  const suite = SUITES.find((s) => s.name === initial) ?? SUITES[0];

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    trackEvent("lead_submit", { form: "subscribe", suite: suite.name });
    sendByEmail(`Subscription request: ${suite.name}`, [
      `Suite: ${suite.name} (${suite.price}, excl. ${VAT_NOTE})`,
      `Name: ${String(f.get("name") ?? "")}`,
      `Email: ${String(f.get("email") ?? "")}`,
    ]);
    setStatus(SENT);
  };

  return (
    <form onSubmit={submit}>
      <input name="name" className="form-input" type="text" required autoComplete="name" placeholder="Your name" aria-label="Your name" />
      <input name="email" className="form-input" type="email" required autoComplete="email" placeholder="Your email" aria-label="Your email" />
      <label className="consent-row">
        <input type="checkbox" required />
        <span>
          I agree to the <Link href="/terms" className="inline-policy-link">Terms</Link> and{" "}
          <Link href="/privacy" className="inline-policy-link">Privacy Policy</Link>.
        </span>
      </label>
      <button type="submit" className="btn btn-primary w-full">Get {suite.name}</button>
      <Status text={status} />
    </form>
  );
}

// Tier colours, in the same order as the tiers: terracotta, teal, deep blue. "ink" is the shade used for text on white.
const TIER_COLOURS = [
  { accent: "var(--accent-terracotta)", ink: "var(--accent-ink)" },
  { accent: "var(--accent-teal)", ink: "var(--accent-teal)" },
  { accent: "var(--accent-navy)", ink: "var(--accent-navy)" },
];
const tierStyle = (i: number) => {
  const c = TIER_COLOURS[i];
  return c ? ({ "--tier": c.accent, "--tier-ink": c.ink } as CSSProperties) : undefined;
};

export function AdvertsForm() {
  const [status, setStatus] = useState<string | null>(null);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const interests = f.getAll("advTier").map(String);
    trackEvent("lead_submit", { form: "adverts", interests: interests.length });
    sendByEmail("Sponsorship rate card request", [
      `Interests: ${interests.join("; ") || "none selected"}`,
      `Organisation: ${String(f.get("org") ?? "")}`,
      `Email: ${String(f.get("email") ?? "")}`,
    ]);
    setStatus(SENT);
  };

  return (
    <>
      <div className="ad-tiers">
        {ADVERT_TIERS.map((t, i) => {
          const [amount, period] = t.price.split(" / ");
          return (
            <article key={t.name} className="ad-tier" style={tierStyle(i)}>
              <h2 className="ad-tier-name">{t.name}</h2>
              <p className="ad-tier-desc"><WithTm text={t.desc} /></p>
              <p className="ad-tier-price">{amount}<span> / {period}</span></p>
            </article>
          );
        })}
      </div>
      <p className="ad-note">Subject to availability and a Sponsorship Agreement.</p>

      <form onSubmit={submit} className="ad-form">
        <h2 className="ad-form-title">Request the rate card</h2>

        <fieldset className="ad-fieldset">
          <legend className="ad-legend">Interested in</legend>
          <div className="ad-opts">
            {ADVERT_INTERESTS.map((o, i) => (
              <label key={o.value} className="ad-opt" style={tierStyle(i)}>
                <input type="checkbox" name="advTier" value={o.value} defaultChecked={o.checked} />
                <span className="ad-opt-mark" aria-hidden="true" />
                <span className="ad-opt-text">{o.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="ad-fields">
          <div className="form-group">
            <label className="form-label" htmlFor="advOrg">Organisation</label>
            <input id="advOrg" name="org" className="form-input" type="text" required autoComplete="organization" placeholder="Company name" />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="advEmail">Email</label>
            <input id="advEmail" name="email" className="form-input" type="email" required autoComplete="email" placeholder="name@company.com" />
          </div>
        </div>

        <label className="consent-row">
          <input type="checkbox" required />
          <span>I agree to the <Link href="/terms" className="inline-policy-link">Terms</Link> and <Link href="/privacy" className="inline-policy-link">Privacy Policy</Link>.</span>
        </label>
        <button type="submit" className="btn btn-primary w-full">Request rate card</button>
        <Status text={status} />
      </form>
    </>
  );
}

export function HelpForm({ initial }: { initial?: HelpTopic }) {
  const [status, setStatus] = useState<string | null>(null);
  const [topic, setTopic] = useState<HelpTopic>(initial ?? "SUPPORT");

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    trackEvent("lead_submit", { form: "help", topic });
    sendByEmail(`${topic}: Beavle`, [`Category: ${topic}`, `From: ${String(f.get("email") ?? "")}`, "", String(f.get("message") ?? "")]);
    setStatus(SENT);
  };

  return (
    <form onSubmit={submit}>
      <h2 className="form-panel-title">Send us a message</h2>
      <div className="form-group">
        <label className="form-label" htmlFor="helpTopic">Category</label>
        <select id="helpTopic" className="form-select" value={topic} onChange={(e) => setTopic(e.target.value as HelpTopic)}>
          {HELP_TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>
      <div className="form-group">
        <label className="form-label" htmlFor="helpEmail">Email</label>
        <input id="helpEmail" name="email" className="form-input" type="email" required autoComplete="email" placeholder="you@domain.com" />
      </div>
      <div className="form-group">
        <label className="form-label" htmlFor="helpMsg">Details</label>
        <textarea id="helpMsg" name="message" className="form-textarea" rows={4} required placeholder="Describe how our team can help..." />
      </div>
      <label className="consent-row">
        <input type="checkbox" required />
        <span>
          I consent to Beavle processing this inquiry under the{" "}
          <Link href="/privacy" className="inline-policy-link">Privacy Policy</Link> (NDPA 2023).
        </span>
      </label>
      <button type="submit" className="btn btn-primary w-full">Send {topic} Message</button>
      <Status text={status} />
    </form>
  );
}

// Careers: the "Introduce yourself" form. Like the others it opens the visitor's email app with the details filled in.
export function CareersForm() {
  const [status, setStatus] = useState<string | null>(null);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name") ?? "");
    trackEvent("lead_submit", { form: "careers" });
    sendByEmail(`Careers at Beavle: ${name}`, [
      `Name: ${name}`,
      `Email: ${String(f.get("email") ?? "")}`,
      "",
      String(f.get("message") ?? ""),
    ]);
    setStatus(`Your email app should open with your message. If not, write to ${CONTACT_EMAIL}.`);
  };

  return (
    <form onSubmit={submit}>
      <div className="form-group">
        <label className="form-label" htmlFor="careerName">Name</label>
        <input id="careerName" name="name" className="form-input" type="text" required autoComplete="name" />
      </div>
      <div className="form-group">
        <label className="form-label" htmlFor="careerEmail">Email</label>
        <input id="careerEmail" name="email" className="form-input" type="email" required autoComplete="email" />
      </div>
      <div className="form-group">
        <label className="form-label" htmlFor="careerMsg">What would you like to work on?</label>
        <textarea id="careerMsg" name="message" className="form-textarea" rows={3} required />
      </div>
      <label className="consent-row">
        <input type="checkbox" required />
        <span>I agree to the <Link href="/privacy" className="inline-policy-link">Privacy Policy</Link>.</span>
      </label>
      <button type="submit" className="btn btn-primary w-full">Send</button>
      <Status text={status} />
    </form>
  );
}
