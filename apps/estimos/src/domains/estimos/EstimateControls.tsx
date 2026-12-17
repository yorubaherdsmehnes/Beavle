"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, Info, Minus, Plus } from "lucide-react";

// The small controls EstimOS uses: info tip, Building Size stepper,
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
  baseSqm, value, onChange, onReset, min, max,
}: { baseSqm: number; value: number; onChange: (n: number) => void; onReset: () => void; /** The plan's size range from the catalogue, when it has one. */ min?: number | null; max?: number | null }) {
  const STEP = 5;
  const FLOOR = min ?? 1; // keeps every quantity derived from the footprint sane
  const CEIL = max ?? Number.POSITIVE_INFINITY;
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);
  useEffect(() => { if (!focused) setDraft(String(value)); }, [value, focused]);

  const commit = (raw: string) => {
    const n = Number(raw);
    const next = Number.isFinite(n) && raw.trim() !== "" ? Math.min(CEIL, Math.max(FLOOR, Math.round(n))) : value;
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
        <button type="button" aria-label="Increase building size" disabled={value >= CEIL} onClick={() => onChange(Math.min(CEIL, value + STEP))}>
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

/**
 * The one slider look used across EstimOS: a full-width bar that fills from the left up to a white handle, with the
 * end labels set inside the bar in small mono caps and the current value centred in the serif face. Every slider
 * is a native range input underneath (invisible, but it owns keyboard, touch and screen-reader behaviour); the fill,
 * handle and tick marks are drawn separately so they can glide between stops instead of jumping.
 */
function BarSlider({
  ariaLabel, min = 0, max, value, valueText, onChange, low, high, tickEvery = 1, children,
}: {
  ariaLabel: string; min?: number; max: number; value: number; valueText?: string; onChange: (n: number) => void;
  low: string; high: string; tickEvery?: number; children?: ReactNode;
}) {
  const [dragging, setDragging] = useState(false);
  const stops = max - min;
  const stopDragging = () => setDragging(false);
  return (
    <div
      className={`est-bar${dragging ? " is-dragging" : ""}`}
      style={{ ["--p" as string]: (value - min) / stops }}
    >
      <span className="est-bar-fill" aria-hidden="true" />
      {stops / tickEvery <= 16 && Array.from({ length: stops + 1 }, (_, i) => i % tickEvery === 0 && (
        <span key={i} className="est-bar-tick" aria-hidden="true" style={{ ["--t" as string]: i / stops }} />
      ))}
      <span className="est-bar-handle" aria-hidden="true" />
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        aria-label={ariaLabel}
        aria-valuetext={valueText}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerDown={() => setDragging(true)}
        onPointerUp={stopDragging}
        onPointerCancel={stopDragging}
        onBlur={stopDragging}
      />
      <span className="est-bar-end" aria-hidden="true">{low}</span>
      {children}
      <span className="est-bar-end" aria-hidden="true">{high}</span>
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
      <div className="est-buffer-head">
        <div>
          <FieldLabel info="Compensates for underweight or under-volume deliveries (e.g. a '50kg' cement bag that actually weighs about 44kg). Applies to cement, sand, granite, laterite and hardcore only. Separate from wastage, which covers cutting and spillage loss on site.">
            Procurement buffer
          </FieldLabel>
          <p className="est-hint">Covers short deliveries</p>
        </div>
        {/* The value sits beside the label, not on the bar, so the handle never covers it. Typeable; Up / Down nudge by 1. */}
        <span className="est-val-box">
          <input
            type="text"
            inputMode="decimal"
            value={draft}
            aria-label="Procurement buffer, exact percentage"
            title="Tap to type an exact value"
            onFocus={(e) => { setFocused(true); e.target.select(); }}
            onChange={(e) => { if (/^\d*\.?\d*$/.test(e.target.value)) setDraft(e.target.value); }}
            onBlur={() => { setFocused(false); commit(draft); }}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                e.preventDefault();
                const next = Math.min(max, Math.max(0, Math.round(value) + (e.key === "ArrowUp" ? 1 : -1)));
                setDraft(String(next));
                onChange(next);
              }
            }}
          />
          <span aria-hidden="true">%</span>
        </span>
      </div>
      <BarSlider ariaLabel="Procurement buffer" max={max} value={value} valueText={`${value}%`} onChange={onChange} low="None" high={`${max}%`} tickEvery={5} />
    </div>
  );
}

/** Slider snapped to named stops (e.g. Calm / Moderate / Volatile). The current stop's name is centred in the bar. */
export function StopSlider({
  label, info, stops, value, onChange, lowLabel, highLabel,
}: {
  label: string; info?: string; stops: readonly string[]; value: number; onChange: (i: number) => void;
  lowLabel?: string; highLabel?: string;
}) {
  return (
    <div>
      <div className="est-label-row">
        <FieldLabel info={info}>{label}</FieldLabel>
      </div>
      <BarSlider
        ariaLabel={label}
        max={stops.length - 1}
        value={value}
        valueText={stops[value]}
        onChange={onChange}
        low={lowLabel ?? stops[0]}
        high={highLabel ?? stops[stops.length - 1]}
      >
        <span className="est-bar-mid" aria-live="polite">{stops[value]}</span>
      </BarSlider>
    </div>
  );
}

export interface SelectOption { value: string; label?: string; /** Quiet text on the right of the row, e.g. a subtotal. */ meta?: string }

/**
 * Styled dropdown (the browser's own <select> list can't be styled). Button + listbox popover, closes on outside
 * click, Escape or pick; Arrow keys / Home / End move, Enter or Space picks.
 */
export function Select({
  label, info, options, value, onChange,
}: { label: string; info?: string; options: readonly (string | SelectOption)[]; value: string; onChange: (v: string) => void }) {
  const opts: SelectOption[] = options.map((o) => (typeof o === "string" ? { value: o } : o));
  const selIdx = Math.max(0, opts.findIndex((o) => o.value === value));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(selIdx);
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();

  const show = () => { setActive(selIdx); setOpen(true); };
  const close = (refocus = true) => { setOpen(false); if (refocus) btn.current?.focus(); };
  const pick = (i: number) => { onChange(opts[i].value); close(); };

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: Event) => { if (root.current && !root.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", onDoc);
    return () => document.removeEventListener("pointerdown", onDoc);
  }, [open]);

  // Keep the highlighted row in view (long lists) and give the list keyboard focus on open.
  useEffect(() => {
    if (!open) return;
    list.current?.focus({ preventScroll: true });
    list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); close(); }
    else if (e.key === "Tab") setOpen(false);
    else if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(opts.length - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(opts.length - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(active); }
  };

  const current = opts[selIdx];
  return (
    <div>
      <FieldLabel info={info}>{label}</FieldLabel>
      <div className="est-dd" ref={root}>
        <button
          ref={btn}
          type="button"
          className="est-dd-btn"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          aria-label={`${label}: ${current?.label ?? current?.value}`}
          onClick={() => (open ? close(false) : show())}
          onKeyDown={(e) => { if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); show(); } }}
        >
          <span className="v">{current?.label ?? current?.value}</span>
          <ChevronDown size={18} aria-hidden="true" className="chev" />
        </button>
        {open && (
          <ul ref={list} id={id} role="listbox" tabIndex={-1} aria-label={label} className="est-dd-list" aria-activedescendant={`${id}-${active}`} onKeyDown={onKey}>
            {opts.map((o, i) => (
              <li
                key={o.value}
                id={`${id}-${i}`}
                role="option"
                aria-selected={o.value === value}
                className={`est-dd-opt${i === active ? " active" : ""}`}
                onPointerEnter={() => setActive(i)}
                onClick={() => pick(i)}
              >
                <span className="l">{o.label ?? o.value}</span>
                {o.meta && <span className="m">{o.meta}</span>}
                {o.value === value && <Check size={18} aria-hidden="true" className="ck" />}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
