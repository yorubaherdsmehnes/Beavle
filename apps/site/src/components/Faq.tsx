export type FaqItem = { q: string; a: string };

// Native <details> so it works without JavaScript and is keyboard friendly.
export function Faq({ items }: { items: FaqItem[] }) {
  return (
    <div className="divide-y divide-line border-y border-line">
      {items.map((it) => (
        <details key={it.q} className="group py-1">
          <summary className="flex items-center justify-between gap-6 py-4 text-[1.08rem] font-semibold">
            <span>{it.q}</span>
            <svg className="chev h-5 w-5 shrink-0 text-accent-ink" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </summary>
          <p className="max-w-[40rem] pb-5 text-muted">{it.a}</p>
        </details>
      ))}
    </div>
  );
}
