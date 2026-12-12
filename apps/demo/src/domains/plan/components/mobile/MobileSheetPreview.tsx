"use client";
import { useCallback, useRef, useState } from "react";
import type { PreviewSheet } from "@/domains/plan/export/preview";
import LockedSheet from "./LockedSheet";

const LOCKED = 10; // on screen only, never in the PDF

export default function MobileSheetPreview({ sheets }: { sheets: PreviewSheet[] }) {
  const [i, setI] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const real = sheets.length;
  const n = real + LOCKED;
  const nums = Array.from({ length: LOCKED }, (_, k) => real + k + 1);

  const onScroll = useCallback(() => {
    const el = track.current;
    if (el && el.clientWidth) setI(Math.max(0, Math.min(n - 1, Math.round(el.scrollLeft / el.clientWidth))));
  }, [n]);
  const go = (k: number) => track.current?.scrollTo({ left: k * track.current.clientWidth, behavior: "smooth" });

  return (
    <div className="ms">
      <div className="ms-head">
        <b>{sheets[i]?.title ?? `Sheet ${Math.min(i, n - 1) + 1} · Full drawing set`}</b>
        {<span aria-live="polite">{i + 1} / {n}</span>}
      </div>
      <div className="ms-track" ref={track} onScroll={onScroll} role="group" aria-label="Drawing sheets, swipe sideways">
        {sheets.map((s) => (
          <figure key={s.title} className="ms-slide">
            <div className="ms-sheet" style={{ aspectRatio: `${s.w} / ${s.h}` }}>
              <img src={s.src} alt={s.title} draggable={false} decoding="async" />
            </div>
            <figcaption className="ms-cap">{s.title}</figcaption>
          </figure>
        ))}
        {nums.map((no) => (
          <figure key={no} className="ms-slide">
            <LockedSheet n={no} total={n} />
            <figcaption className="ms-cap">Sheet {no} · Full set</figcaption>
          </figure>
        ))}
      </div>
      <div className="ms-foot">
        {n > 1 && (
          <div className="ms-dots" role="tablist" aria-label="Sheets">
            {sheets.map((s, k) => (
              <button
                key={s.title}
                type="button"
                role="tab"
                aria-selected={k === i}
                aria-label={s.title}
                className={k === i ? "on" : ""}
                onClick={() => go(k)}
              />
            ))}
            {nums.map((no) => (
              <button key={no} type="button" role="tab" aria-selected={no - 1 === i} aria-label={`Sheet ${no}, full set`} className={no - 1 === i ? "on" : ""} onClick={() => go(no - 1)} />
            ))}
          </div>
        )}
        <p>Your PDF includes {real} sheets. {LOCKED} more come with the full set.</p>
      </div>
    </div>
  );
}
