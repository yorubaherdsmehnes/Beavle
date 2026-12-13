import { CountUp } from "./CountUp";
import { HOME_STATS } from "@/config/site";

// Numbers bar under the home hero. It sits below the fold on phones and laptops. Figures live in config/site.ts (HOME_STATS).
export function StatsBar() {
  return (
    <section className="sb" aria-label="Beavle in numbers">
      <dl className="wrap sb-grid">
        {HOME_STATS.map((s) => (
          <div key={s.label} className="sb-item">
            <dt className="sb-label">{s.label}</dt>
            <dd className="sb-num"><CountUp value={s.value} /></dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
