import type { ReactNode } from "react";

export function Legal({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <section className="section pt-12 md:pt-20">
      <div className="wrap">
        <h1 className="display h-xl">{title}</h1>
        <p className="mt-3 text-muted">Last updated {updated}</p>
        <div className="mt-10 max-w-[40rem] space-y-4 [&_h2]:display [&_h2]:mt-10 [&_h2]:text-[1.5rem] [&_h2]:leading-tight [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:space-y-2 [&_a]:text-accent-ink [&_a]:underline [&_a]:underline-offset-4">
          {children}
        </div>
      </div>
    </section>
  );
}
