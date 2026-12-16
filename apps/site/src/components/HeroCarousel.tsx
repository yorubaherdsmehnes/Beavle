"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { ArtSkyline } from "./hero/ArtSkyline";
import { ModuleWordmark } from "./ModuleWordmark";

const PARTICLE_RGB = "17, 110, 99"; // teal

const reduceMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const TITLE = "hero-headline font-bold text-[clamp(1.85rem,9.6vw,2.7rem)] leading-[1.06] whitespace-nowrap sm:text-6xl lg:text-7xl tracking-[-0.015em] text-[var(--ink-inverse)] mb-3 sm:mb-4";
const BTN = "cta-primary inline-flex items-center gap-2 whitespace-nowrap min-h-[44px] px-5 sm:px-7 py-3 sm:py-3.5 rounded-full font-medium text-sm sm:text-base transition-colors cursor-pointer";
const BODY = "bh-body text-[15px] sm:text-lg text-[var(--muted-dark)] leading-[1.55] line-clamp-3 mb-6 sm:mb-8";
const ROW = "bh-actions flex flex-wrap items-center gap-3";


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

// The highlight band under the numbers bar: one panel, so there are no slideshow controls.
export function HeroCarousel() {
  const heroRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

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
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < 0) p.y = canvas.height;
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${PARTICLE_RGB}, ${p.a})`;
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
    <section
      id="hero"
      ref={heroRef}
      aria-label="Beavle highlights"
      className="on-charcoal bh-hero relative w-full overflow-hidden select-none"
    >
      <canvas ref={canvasRef} className="absolute inset-0 z-[3] pointer-events-none opacity-65" aria-hidden="true" />

        <Slide active sky="bh-sky-skyline" glow="top-[18%] right-[25%] w-80 h-80 bg-[var(--accent-teal)]/35" art={<ArtSkyline />}>
          <h2 className={TITLE}>The Stack.</h2>
          <p className={`${BODY} max-w-xl`}>
            <ModuleWordmark name="iDRAW" />, <ModuleWordmark name="EstimOS" />, <ModuleWordmark name="LOC8d" />, <br /><ModuleWordmark name="WaVES" />, <ModuleWordmark name="SiteOS" />, and <ModuleWordmark name="OrbitOS" />, <br />from site checks to active construction logs.
          </p>
          <div className={ROW}>
            <Link href="/modules" className={BTN}>See All 6 Modules</Link>
          </div>
        </Slide>
    </section>
  );
}
