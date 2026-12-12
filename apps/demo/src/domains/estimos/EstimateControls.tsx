"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Info, Lock, Minus, Plus } from "lucide-react";

// The small controls EstimOS Lite borrows from EstimOS: info tip, Building Size stepper,
// State / Finish tier toggle and the Procurement Buffer slider.

export function InfoTip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: Event) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDoc); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <span className="est-tip" ref={ref}>
      <button type="button" className="est-tip-btn" aria-label="More information" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen((o) => !o)}>
        <Info size={14} aria-hidden="true" />
      </button>
      {open && <span id={id} role="note" className="est-tip-pop">{text}</span>}
    </span>
  );
}

export function FieldLabel({ children, info }: { children: React.ReactNode; info?: string }) {
  return (
    <div className="est-label">
      <span>{children}</span>
      {info && <InfoTip text={info} />}
    </div>
  );
}

export function SizeControl({
  baseSqm, value, onChange, onReset,
}: { baseSqm: number; value: number; onChange: (n: number) => void; onReset: () => void }) {
  const STEP = 5;
  const FLOOR = 1; // keeps every quantity derived from the footprint sane
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);
  useEffect(() => { if (!focused) setDraft(String(value)); }, [value, focused]);

  const commit = (raw: string) => {
    const n = Number(raw);
    const next = Number.isFinite(n) && raw.trim() !== "" ? Math.max(FLOOR, Math.round(n)) : value;
    setDraft(String(next));
    onChange(next);
  };

  return (
    <div>
      <div className="est-label-row">
        <FieldLabel info="Scales the footprint and everything derived from it (perimeter, partition walls, window and external-works area, and every material and labour quantity). Room and fixture counts stay as designed.">
          Building size
        </FieldLabel>
        {value !== baseSqm && (
          <button type="button" className="est-link" onClick={onReset}>Reset to {baseSqm} sqm</button>
        )}
      </div>
      <div className="est-stepper">
        <button type="button" aria-label="Decrease building size" disabled={value <= FLOOR} onClick={() => onChange(Math.max(FLOOR, value - STEP))}>
          <Minus size={18} aria-hidden="true" />
        </button>
        <label className="est-stepper-val">
          <input
            type="text"
            inputMode="numeric"
            value={draft}
            aria-label="Building size in square metres"
            onFocus={(e) => { setFocused(true); e.target.select(); }}
            onChange={(e) => { if (/^\d*$/.test(e.target.value)) setDraft(e.target.value); }}
            onBlur={() => { setFocused(false); commit(draft); }}
            onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
          />
          <span aria-hidden="true">sqm</span>
        </label>
        <button type="button" aria-label="Increase building size" onClick={() => onChange(value + STEP)}>
          <Plus size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function Segmented({
  label, info, options, value, onChange, note,
}: {
  label: string; info?: string; options: readonly string[]; value: string; onChange: (v: string) => void; note?: React.ReactNode;
}) {
  return (
    <div>
      <FieldLabel info={info}>{label}</FieldLabel>
      <div className="est-seg" role="group" aria-label={label}>
        {options.map((opt) => (
          <button key={opt} type="button" aria-pressed={opt === value} onClick={() => onChange(opt)}>{opt}</button>
        ))}
      </div>
      {note && <p className="est-note">{note}</p>}
    </div>
  );
}

export function BufferSlider({
  value, onChange, max = 15,
}: { value: number; onChange: (n: number) => void; max?: number }) {
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);
  useEffect(() => { if (!focused) setDraft(String(value)); }, [value, focused]);

  const commit = (raw: string) => {
    const n = Number(raw);
    const next = Number.isFinite(n) && raw.trim() !== "" ? Math.min(max, Math.max(0, n)) : value;
    setDraft(String(next));
    onChange(next);
  };

  return (
    <div>
      <div className="est-label-row">
        <FieldLabel info="Compensates for underweight or under-volume deliveries (e.g. a '50kg' cement bag that actually weighs about 44kg). Applies to cement, sand, granite, laterite and hardcore only. Separate from wastage, which covers cutting and spillage loss on site.">
          Procurement buffer
        </FieldLabel>
        <span className="est-hint">Covers short deliveries</span>
      </div>
      <div className="est-slider">
        <input
          type="range"
          min={0}
          max={max}
          step={1}
          value={value}
          aria-label="Procurement buffer"
          onChange={(e) => onChange(Number(e.target.value))}
          style={{ ["--pct" as string]: `${(value / max) * 100}%` }}
        />
        <span className="est-slider-val">
          <input
            type="text"
            inputMode="decimal"
            value={draft}
            aria-label="Procurement buffer, exact percentage"
            onFocus={(e) => { setFocused(true); e.target.select(); }}
            onChange={(e) => { if (/^\d*\.?\d*$/.test(e.target.value)) setDraft(e.target.value); }}
            onBlur={() => { setFocused(false); commit(draft); }}
            onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
          />
          <span aria-hidden="true">%</span>
        </span>
      </div>
    </div>
  );
}

export function EnthusiastBadge() {
  return (
    <span className="est-badge">
      <Lock size={12} aria-hidden="true" /> Enthusiast
    </span>
  );
}
