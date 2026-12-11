"use client";

import { useRef, type ReactNode } from "react";

const CARDS = ".intent-card, .surface-card, .intel-item, .intel-box, .form-panel";
const TILT = ".intent-card, .surface-card";

// Makes the glass cards react to the pointer. One listener on the wrapper covers every card inside it:
// the soft highlight follows the cursor, and the linked cards lean a few degrees toward it.
export function GlowZone({ children }: { children: ReactNode }) {
  const tilted = useRef<HTMLElement | null>(null);

  const settle = () => {
    const el = tilted.current;
    if (!el) return;
    el.style.removeProperty("--rx");
    el.style.removeProperty("--ry");
    tilted.current = null;
  };

  return (
    <div
      onPointerMove={(e) => {
        const card = (e.target as HTMLElement).closest<HTMLElement>(CARDS);
        if (tilted.current && tilted.current !== card) settle();
        if (!card) return;
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        card.style.setProperty("--card-mx", `${Math.round(px * 100)}%`);
        card.style.setProperty("--card-my", `${Math.round(py * 100)}%`);
        if (e.pointerType === "mouse" && card.matches(TILT) && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          card.style.setProperty("--rx", `${((0.5 - py) * 5).toFixed(2)}deg`);
          card.style.setProperty("--ry", `${((px - 0.5) * 6).toFixed(2)}deg`);
          tilted.current = card;
        }
      }}
      onPointerLeave={settle}
    >
      {children}
    </div>
  );
}
