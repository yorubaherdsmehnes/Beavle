"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Wordmark } from "./Logo";
import Link from "next/link";
import { ArtDusk } from "./hero/ArtDusk";
import { ArtBridge } from "./hero/ArtBridge";
import { ArtSkyline } from "./hero/ArtSkyline";
import { ModuleWordmark } from "./ModuleWordmark";

const SLIDE_MS = 6000;
const COUNT = 3;
const PARTICLE_RGB = ["216, 90, 42", "22, 43, 73", "17, 110, 99"]; // terracotta, navy, teal

const reduceMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const TITLE = "hero-headline font-bold text-[clamp(1.85rem,9.6vw,2.7rem)] leading-[1.06] whitespace-nowrap sm:text-6xl lg:text-7xl tracking-[-0.015em] text-[var(--ink-inverse)] mb-3 sm:mb-4";
const BTN = "cta-primary inline-flex items-center gap-2 whitespace-nowrap min-h-[44px] px-5 sm:px-7 py-3 sm:py-3.5 rounded-full font-medium text-sm sm:text-base transition-colors cursor-pointer";
const BODY = "bh-body text-[15px] sm:text-lg text-[var(--muted-dark)] leading-[1.55] line-clamp-3 mb-6 sm:mb-8";
const ROW = "bh-actions flex flex-wrap items-center gap-3";


function PreviewCard({ className }: { className: string }) {
  return (
    <div className={`bh-preview flex items-center justify-center overflow-hidden rounded-2xl ${className}`}>
      <Wordmark className="h-auto w-[44%] text-[var(--ink-inverse)]" />
    </div>
  );
}

function Slide({ active, sky, glow, art, children }: { active: boolean; sky: string; glow: string; art: ReactNode; children: ReactNode }) {
  return (
    <div className={`bh-slide ${active ? "active" : ""}`} inert={!active} aria-hidden={!active}>
      <div className={`bh-art absolute inset-0 ${sky}`}>
        <div className="absolute inset-0 bh-grid" />
        <div className={`absolute rounded-full blur-3xl ${glow}`} />
        {art}
      </div>
      <div className="bh-shade absolute inset-0" />
      <div className="bh-slide-inner relative z-10 h-[571px] max-w-7xl mx-auto px-5 sm:px-8 flex flex-col justify-start sm:justify-end">
        <div className="bh-copy max-w-2xl">{children}</div>
      </div>
    </div>
  );
}

export function HeroCarousel() {
  const heroRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const indexRef = useRef(0);
  const touchX = useRef(0);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [cycle, setCycle] = useState(0);
  const [hidden, setHidden] = useState(false);
  const running = playing && !hidden;

  const go = useCallback((i: number) => {
    setIndex(((i % COUNT) + COUNT) % COUNT);
    setCycle((c) => c + 1);
  }, []);

  useEffect(() => { indexRef.current = index; }, [index]);

  useEffect(() => { if (reduceMotion()) setPlaying(false); }, []);

  // The progress bar is the clock: when its fill animation ends, move on. Pausing the bar pauses the slide,
  // and resuming carries on from the same point, so the bar and the slide can never drift apart.
  const advance = useCallback(() => go(indexRef.current + 1), [go]);

  // Hold the slide while the tab is hidden so the loop does not run ahead unseen.
  useEffect(() => {
    const onVis = () => setHidden(document.hidden);
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const hero = heroRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !hero || !ctx || reduceMotion()) return;

    type P = { x: number; y: number; r: number; vx: number; vy: number; a: number };
    let particles: P[] = [];
    let raf = 0;
    const setup = () => {
      canvas.width = hero.clientWidth;
      canvas.height = hero.clientHeight;
      const count = Math.min(36, Math.floor(canvas.width / 35));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 1.8 + 0.6,
        vx: (Math.random() - 0.5) * 0.25,
        vy: -Math.random() * 0.3 - 0.08,
        a: Math.random() * 0.5 + 0.15,
      }));
    };
    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const rgb = PARTICLE_RGB[indexRef.current] ?? PARTICLE_RGB[0];
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < 0) p.y = canvas.height;
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${p.a})`;
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    setup();
    tick();
    window.addEventListener("resize", setup);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", setup);
    };
  }, []);

  return (
    <>
      <section
        id="hero"
        ref={heroRef}
        aria-roledescription="carousel"
        aria-label="Beavle highlights"
        className="on-charcoal bh-hero relative w-full overflow-hidden select-none"
        style={{ marginTop: -68 }}
        onTouchStart={(e) => { touchX.current = e.changedTouches[0].clientX; }}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 48) go(dx < 0 ? index + 1 : index - 1);
        }}
      >
        <canvas ref={canvasRef} className="absolute inset-0 z-[3] pointer-events-none opacity-65" aria-hidden="true" />

        <Slide active={index === 0} sky="bh-sky-dusk" glow="top-[22%] right-[12%] w-64 h-64 sm:w-96 sm:h-96 bg-[var(--accent-terracotta)]/30" art={<ArtDusk />}>
          <h1 className={TITLE}>Data Backed <br /> Clarity</h1>
          <p className={`${BODY} max-w-lg`}>
            Six connected tools across three enterprise suites for builders, diaspora buyers, and property developers in Nigeria.
          </p>
          <div className={ROW}>
            <Link href="/modules/waves" className={BTN}>
              Run Viability Audit
            </Link>
          </div>
        </Slide>

        <Slide active={index === 1} sky="bh-sky-bridge" glow="top-[25%] left-[20%] w-72 h-72 sm:w-[28rem] sm:h-[28rem] bg-[var(--accent-navy)]/45" art={<ArtBridge />}>
          <h2 className={TITLE}>Viability Test </h2>
          <p className={`${BODY} max-w-xl`}>
            <ModuleWordmark name="iDRAW" />, <ModuleWordmark name="EstimOS" />, <ModuleWordmark name="LOC8d" />, <br /><ModuleWordmark name="WaVES" />, <ModuleWordmark name="SiteOS" />, and <ModuleWordmark name="OrbitOS" />, <br />from site checks to active construction logs.
          </p>
          <div className={ROW}>
            <Link href="/modules" className={BTN}>See All 6 Modules</Link>
          </div>
        </Slide>

        <Slide active={index === 2} sky="bh-sky-skyline" glow="top-[18%] right-[25%] w-80 h-80 bg-[var(--accent-teal)]/35" art={<ArtSkyline />}>
          <h2 className={TITLE.replace("sm:text-6xl lg:text-7xl", "sm:text-5xl lg:text-6xl")}>The Stack.</h2>
          <p className={`${BODY} max-w-xl`}>
            BOQ costing, development control benchmarks, material rates, and site progress tracking across Nigerian cities.
          </p>
          <div className={ROW}>
            <Link href="/suites" className={BTN}>
              Join Priority Access
            </Link>
          </div>
        </Slide>

        <div className="bh-controls z-20 px-5 sm:px-8">
          <div className="max-w-7xl mx-auto flex items-center justify-between sm:justify-start gap-5">
            <div className="bh-pill flex items-center gap-4 bg-[var(--surface-charcoal)]/90 border border-[var(--border-subtle-dark)] px-4 py-2 rounded-full">
              <button
                type="button"
                aria-label={playing ? "Pause slideshow" : "Play slideshow"}
                onClick={() => setPlaying((v) => !v)}
                className="bh-pause w-9 h-9 rounded-full bg-[var(--ink-inverse)]/15 hover:bg-[var(--ink-inverse)]/25 flex items-center justify-center text-[var(--ink-inverse)] transition-colors cursor-pointer"
              >
                {playing ? (
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1" /><rect x="14" y="4" width="4" height="16" rx="1" /></svg>
                ) : (
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
                )}
              </button>
              <div className="flex items-center gap-2.5" role="group" aria-label="Hero slides">
                {[0, 1, 2].map((i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Slide ${i + 1}`}
                    aria-current={i === index}
                    className={`bh-dot ${i === index ? "active" : ""} ${i === index && !running ? "paused" : ""}`}
                    onClick={() => go(i)}
                  >
                    <span
                      key={i === index ? cycle : "idle"}
                      className="bh-fill"
                      style={{ animationDuration: `${SLIDE_MS}ms` }}
                      onAnimationEnd={i === index ? advance : undefined}
                    />
                  </button>
                ))}
              </div>
            </div>
            <a href="#explore" className="hidden sm:inline-flex items-center gap-2 bh-mono text-xs uppercase tracking-widest text-[var(--muted-dark)] hover:text-[var(--ink-inverse)] transition-colors ml-auto">
              <span>Scroll Down</span>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 5v14m0 0l-6-6m6 6l6-6" /></svg>
            </a>
          </div>
        </div>

        {/* Phones: fills the band under the pagination. Desktop: sits to the right of the copy, top-aligned with it */}
        <div className="bh-preview-slot z-10">
          <PreviewCard className="h-full w-full" />
        </div>
      </section>

      {/* Small tablets only: preview sits below the full-height hero */}
      <section className="wrap hidden sm:block md:hidden sm:pt-24 sm:pb-24">
        <PreviewCard className="relative mx-auto aspect-[4/3] w-full max-w-[22rem]" />
      </section>
    </>
  );
}
