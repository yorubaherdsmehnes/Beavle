import type { ReactNode } from "react";

export function PageHero({ title, intro, children }: { title: string; intro: string; children?: ReactNode }) {
  return (
    <section className="section pb-10 pt-12 md:pt-20">
      <div className="wrap">
        <h1 className="hero-headline max-w-[18ch] text-[var(--ink-primary)]">{title}</h1>
        <p className="lede mt-6">{intro}</p>
        {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
      </div>
    </section>
  );
}

export function CtaBand({ title, children, tone = "blue" }: { title: string; children: ReactNode; tone?: "blue" | "navy" }) {
  return (
    <section className="section">
      <div className="wrap">
        <div
          data-tone={tone}
          className="on-charcoal flex flex-col items-start justify-between gap-8 rounded-[var(--radius-card)] border border-[var(--border-subtle-dark)] bg-[var(--surface-charcoal)] p-8 md:flex-row md:items-center md:p-14"
        >
          <h2 className="section-subhead max-w-[22ch]">{title}</h2>
          <div className="flex flex-wrap gap-3">{children}</div>
        </div>
      </div>
    </section>
  );
}
