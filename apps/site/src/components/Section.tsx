import type { ReactNode } from "react";

export function Section({
  tint = false,
  id,
  children,
  className = "",
}: {
  tint?: boolean;
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={`section ${tint ? "section-tint" : ""} ${className}`}>
      <div className="wrap">{children}</div>
    </section>
  );
}

export function SectionHead({ title, intro }: { title: string; intro?: string }) {
  return (
    <div className="mb-10 md:mb-16">
      <h2 className="display h-lg max-w-[22ch]">{title}</h2>
      {intro && <p className="lede mt-4">{intro}</p>}
    </div>
  );
}
