import type { ReactNode } from "react";

export function PageHero({ title, intro, children }: { title: string; intro: string; children?: ReactNode }) {
  return (
    <section className="section pb-10 pt-12 md:pt-20">
      <div className="wrap">
        <h1 className="display h-xl max-w-[18ch]">{title}</h1>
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
        <div className={`swatch ${tone === "navy" ? "swatch-navy" : "swatch-blue"} flex flex-col items-start justify-between gap-8 p-8 md:flex-row md:items-center md:p-14`}>
          <h2 className="display h-lg max-w-[20ch]">{title}</h2>
          <div className="flex flex-wrap gap-3">{children}</div>
        </div>
      </div>
    </section>
  );
}
