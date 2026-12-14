"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ModuleEyebrow } from "@/components/ModuleEyebrow";
import { LITE, type LiteCity } from "@/config/lite";
import { evaluate, minBudget, suggestPlot, type Result } from "../lib/engine";

type Cur = "NGN" | "USD";
const toNgn = (c: Cur) => (c === "USD" ? LITE.NGN_PER_USD : 1);
const group = (s: string) => s.replace(/\D/g, "").slice(0, 12).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const num = (s: string) => Number(s.replace(/,/g, ""));
const money = (n: number, c: Cur) => (c === "USD" ? "$" : "₦") + Math.round(n / toNgn(c)).toLocaleString("en-US");
const plotRange = `${LITE.MIN_PLOT} to ${LITE.MAX_PLOT.toLocaleString("en-US")} m²`;

const phrases = (city: string): [string, number][] => [
  ["Reading your inputs…", 0.6], [`Loading district data for ${city}…`, 0.8], ["Checking land-size minimums…", 0.7],
  ["Finding your best-fit plot…", 1.3], ["Costing each build stage…", 1.4], ["Checking your fit…", 0.9],
];

function useCountUp(target: number) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setN(target);
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - t0) / 900));
      setN(target * (1 - (1 - p) ** 3));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return n;
}

function Row({ label, value, cur, tone }: { label: string; value: number; cur: Cur; tone: "land" | "build" | "ok" | "gap" }) {
  const n = useCountUp(value);
  return (
    <div className="line" data-tone={tone}>
      <span><i className="dot" aria-hidden="true" />{label}</span>
      <strong>{money(n, cur)}</strong>
    </div>
  );
}

function Verdict({ r, cur }: { r: Result; cur: Cur }) {
  const score = useCountUp(r.score);
  const notes = [
    r.auto && "Plot picked for your budget.",
    r.clamped && `Lite plots run ${plotRange}.`,
    r.city === "Lagos" && "Market data only, no planning-rule check.",
  ].filter(Boolean).join(" ");

  return (
    <section className="wrap results" aria-live="polite">
      <div className="card summary" data-gap={r.shortfall > 0 ? 1 : 0}>
        <div className="ring" style={{ ["--p" as string]: score }}>
          <b>{Math.round(score)}%</b>
          <small>of build</small>
        </div>
        <div className="summary-text">
          <span className="kicker">Your result</span>
          <h2>{r.verdict}</h2>
          <p><span className="chip">{r.plot} m²</span> <span className="chip">{r.name}, {r.city}</span></p>
          {notes && <p className="dim">{notes}</p>}
        </div>
      </div>

      <div className="card">
        <h3>The numbers</h3>
        <Row tone="land" label="Land" value={r.land} cur={cur} />
        <Row tone="build" label="Build and contingency" value={r.build} cur={cur} />
        <Row tone={r.shortfall ? "gap" : "ok"} label={r.shortfall ? "Still to raise" : "Left over"} value={r.shortfall || r.buffer} cur={cur} />
      </div>

      <div className="card">
        <h3>How far your money builds</h3>
        <ol className="stages">
          {r.stages.map((s, i) => (
            <li key={s.label}>
              <span className="num" aria-hidden="true">{i + 1}</span>
              <div className="stage-body">
                <div className="stage-top"><span>{s.label}</span><b>{money(s.cost, cur)}</b></div>
                <div className="track"><i style={{ width: `${s.progress * 100}%`, animationDelay: `${300 + i * 220}ms` }} /></div>
              </div>
            </li>
          ))}
        </ol>
        <p className="dim">
          Build time about {r.months} months.
          {r.shortfall > 0 && ` Saving ${money(r.shortfall / r.months, cur)} a month closes the gap in that time.`}
        </p>
      </div>

      <a className="cta" href={LITE.FULL_APP_URL} target="_blank" rel="noopener noreferrer">Open the full LOC8d</a>
    </section>
  );
}

export default function HomesEngine() {
  const [city, setCity] = useState<LiteCity>("Abuja");
  const [cur, setCur] = useState<Cur>("NGN");
  const [amount, setAmount] = useState("");
  const [plot, setPlot] = useState("");
  const [phase, setPhase] = useState<"idle" | "status" | "skeleton" | "done">("idle");
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [ranKey, setRanKey] = useState("");
  const [error, setError] = useState("");
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const capital = num(amount) * toNgn(cur);
  const maxNgn = LITE.MAX_CAPITAL_USD * LITE.NGN_PER_USD;
  const over = capital > maxNgn;
  const floor = minBudget(city);
  const under = capital > 0 && floor !== null && capital < floor;
  const plotN = plot ? num(plot) : null;
  const plotBad = plotN !== null && (plotN < LITE.MIN_PLOT || plotN > LITE.MAX_PLOT);
  const key = [city, Math.round(capital / 10000), plot].join("|");
  const tip = suggestPlot(city, capital);
  const busy = phase === "status" || phase === "skeleton";
  const blocked = !capital || over || under || plotBad;
  const bestFitAvailable = !!tip?.ok && num(plot) !== tip.plot;

  const run = () => {
    if (blocked || busy) return;
    const next = evaluate(city, capital, plot ? num(plot) : null);
    setError(next ? "" : "This district isn’t available right now. Try again shortly.");
    if (!next) return;
    timers.current.forEach(clearTimeout);
    const base = result ? 260 : 600;
    let t = 0;
    timers.current = phrases(city).map(([, w], i) => {
      const id = window.setTimeout(() => { setPhase("status"); setStep(i); }, t);
      t += base * w;
      return id;
    });
    timers.current.push(
      window.setTimeout(() => setPhase("skeleton"), t),
      window.setTimeout(() => { setResult(next); setRanKey(key); setPhase("done"); }, t + 900),
    );
  };

  const switchCurrency = (c: Cur) => {
    if (c !== cur && amount) setAmount(group(String(Math.round(capital / toNgn(c)))));
    setCur(c);
  };

  // One message at a time, in priority order.
  let message: ReactNode = null;
  if (over) {
    message = <p className="warn">Lite is capped at $100,000. <a href={LITE.FULL_APP_URL}>Use the full LOC8d</a> for bigger budgets.</p>;
  } else if (under && floor !== null) {
    message = <p className="warn" role="status">{city} needs at least {money(floor, cur)} for the smallest plot.</p>;
  } else if (plotBad) {
    message = <p className="warn" role="status">Plot size must be {plotRange}.</p>;
  } else if (bestFitAvailable) {
    message = (
      <button type="button" className="link" onClick={() => setPlot(group(String(tip!.plot)))}>
        Use {tip!.plot} m², the best fit for this budget
      </button>
    );
  } else if (!capital) {
    message = <p className="dim">Plots run {plotRange}. Leave plot size blank to auto-pick.</p>;
  }

  return (
    <div className="shell">
      <header className="hero">
        <div className="wrap hero-inner">
          <div className="hero-copy">
            <ModuleEyebrow />
            <span className="kicker">Free budget check</span>
            <h1>Budget check</h1>
            <p>See how far your budget builds.</p>
            <ul className="hero-chips" aria-label="What you get">
              <li>Land cost</li><li>Build stages</li><li>Funding timeline</li>
            </ul>
          </div>
        </div>
      </header>

      <div className="wrap form-wrap">
      <form className="form card form-card" onSubmit={(e) => { e.preventDefault(); run(); }}>
        <div className="field">
          <span className="lbl"><b>1</b>City</span>
          <div className="seg" role="group" aria-label="City" data-on={city === "Lagos" ? 1 : 0}>
            {(Object.keys(LITE.DISTRICTS) as LiteCity[]).map((c) => (
              <button type="button" key={c} aria-pressed={c === city} onClick={() => setCity(c)}>{c}</button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="lbl"><b>2</b>Your budget</span>
          <div className="money" data-invalid={over || under ? 1 : 0}>
            <select aria-label="Currency" value={cur} onChange={(e) => switchCurrency(e.target.value as Cur)}>
              <option>NGN</option><option>USD</option>
            </select>
            <input
              aria-label="Your budget"
              aria-invalid={over || under}
              inputMode="numeric"
              placeholder="e.g. 85,000,000"
              value={amount}
              onChange={(e) => setAmount(group(e.target.value))}
            />
          </div>
        </div>

        <div className="field">
          <span className="lbl"><b>3</b>Plot size <em>optional</em></span>
          <input
            className="plain"
            aria-label="Plot size in square metres"
            aria-invalid={plotBad}
            inputMode="numeric"
            placeholder="m², or leave blank to auto-pick"
            value={plot}
            onChange={(e) => setPlot(group(e.target.value))}
          />
        </div>

        <div className="hint">{message}</div>

        <button className="cta" disabled={blocked || busy}>Check my budget</button>

        {error && <p className="warn" role="status">{error}</p>}
        {phase === "done" && key !== ranKey && <p className="dim">Inputs changed. Check again to update.</p>}
      </form>
      </div>

      {phase === "status" && (
        <div className="overlay" role="status">
          <div className="bars">{[0, 1, 2, 3, 4].map((i) => <i key={i} style={{ animationDelay: `${i * 110}ms` }} />)}</div>
          <p key={step}>{phrases(city)[step][0]}</p>
          <div className="pips">{phrases(city).map(([t], i) => <i key={t} className={i <= step ? "on" : ""} />)}</div>
        </div>
      )}
      {phase === "skeleton" && (
        <div className="wrap results">{[120, 200].map((h, i) => <div key={h} className="skel" style={{ height: h, animationDelay: `${i * 150}ms` }} />)}</div>
      )}
      {phase === "done" && result && <Verdict key={ranKey} r={result} cur={cur} />}
    </div>
  );
}
