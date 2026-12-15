"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import type { LabourRow, MaterialRow } from "@/lib/engine/boqTypes";
import { fmt, practicalRoundStep } from "@/lib/engine/units";

// The Materials and Labour takeoffs on the Quantities step. The step itself only shows one summary card for each
// (TakeoffCard); tapping a card opens that takeoff on its own (TakeoffView) so the main page stays short.

// Display-only short names so every row stays on one line. The engine's catalogue names are untouched.
const SHORT_NAME: Record<string, string> = {
  M02: "Granite", M04: "Plaster sand", M06: "Hardcore", M07: '9" block', M08: '6" block',
  M16: "Marine board", M17: "Plywood", M18: "MDF board", M19: "Softwood", M20: "Hardwood",
  M21: "Aluminium sheet", M22: "Tile sheet", M23: "Roof truss",
  M24: "Flush door", M25: "Panel door", M26: "Security door",
  M27: "Sliding window", M28: "Louvre window", M29: "Burglary proof", M30: "Metal gate",
  M31: "Floor tiles", M32: "Wall tiles", M34: "POP ceiling", M35: "Ceiling board",
  M36: "Emulsion paint", M38: "Textcoat", M42: "PVC pipes", M43: "Wiring cable", M44: "Sockets & switches",
  M45: "Distribution board", M46: "Nails", M47: "Waterproofing", M48: "Damp membrane",
  L02: "Iron bender", L03: "Carpenter", L04: "Steel erector", L09: "Labourer", L10: "Supervisor",
};
const SHORT_CATEGORY: Record<string, string> = {
  "Cement & Concrete": "Concrete", "Filling & Sub-base": "Filling", "Blocks & Masonry": "Blocks",
  "Formwork & Boards": "Formwork", "Windows & Security": "Windows", "Flooring & Finishes": "Finishes",
  "Plumbing Allowance": "Plumbing", "Electrical Allowance": "Electrical",
};
const SHORT_UNIT: Record<string, string> = { "sqm covered": "sqm", "20L drum": "drum" };
const shortName = (id: string, name: string) => SHORT_NAME[id] ?? name.replace(/\s*\(.*$/, "").replace(/\s+/g, " ").trim();
const shortUnit = (unit: string) => SHORT_UNIT[unit] ?? unit.replace(/\s*\(.*$/, "").trim();

/** Quantity / days field: its own draft while typing, committed (and rounded up to a buyable unit) on blur or Enter. */
function QtyInput({
  id, name, unit, value, step, edited, disabled = false, min, max, onCommit,
}: { id: string; name: string; unit: string; value: number; step: number; edited: boolean; disabled?: boolean; min?: number; max?: number; onCommit: (id: string, value: string) => void }) {
  const [draft, setDraft] = useState(value === 0 ? "" : String(value));
  const [focused, setFocused] = useState(false);
  useEffect(() => { if (!focused) setDraft(value === 0 ? "" : String(value)); }, [value, focused]);

  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? 0, n));
  const bump = (delta: number) => {
    const next = String(clamp((Number(draft) || value || 0) + delta));
    setDraft(next);
    onCommit(id, next);
  };

  return (
    <div className={`est-qty${edited ? " edited" : ""}${disabled ? " is-locked" : ""}`}>
      <button type="button" aria-label={`Decrease ${name}`} disabled={disabled || value <= (min ?? 0)} onClick={() => bump(-step)}>
        <Minus size={16} aria-hidden="true" />
      </button>
      <input
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0"
        value={draft}
        aria-label={`${name}, in ${unit}`}
        readOnly={disabled}
        disabled={disabled}
        onFocus={(e) => { setFocused(true); e.target.select(); }}
        onChange={(e) => { if (/^\d*\.?\d*$/.test(e.target.value)) setDraft(e.target.value); }}
        onBlur={() => {
          setFocused(false);
          if (disabled) return;
          const typed = draft.trim() === "" ? value : clamp(Number(draft));
          setDraft(String(typed));
          onCommit(id, String(typed));
        }}
        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
      />
      <span className="u" aria-hidden="true">{shortUnit(unit)}</span>
      <button type="button" aria-label={`Increase ${name}`} disabled={disabled || (max != null && value >= max)} onClick={() => bump(step)}>
        <Plus size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

function Line({
  id, name, unit, qty, edited, readOnly, min, max, onCommit,
}: { id: string; name: string; unit: string; qty: number; edited: boolean; readOnly?: boolean; min?: number; max?: number; onCommit: (id: string, value: string) => void }) {
  return (
    <li className="est-line">
      <span className="n" title={name}>{shortName(id, name)}</span>
      <QtyInput id={id} name={shortName(id, name)} unit={unit} value={qty} step={practicalRoundStep(unit)} edited={edited} disabled={readOnly} min={min} max={max} onCommit={onCommit} />
    </li>
  );
}

/** One summary card on the Quantities page: what it covers, what it costs, tap to edit. */
export function TakeoffCard({
  title, meta, subtotal, editedCount, onOpen,
}: { title: string; meta: string; subtotal: number; editedCount: number; onOpen: () => void }) {
  return (
    <button type="button" className="est-tcard" onClick={onOpen}>
      <span className="t">
        <span className="n">{title}</span>
        <span className="m">{meta}{editedCount > 0 && ` · ${editedCount} edited`}</span>
      </span>
      <span className="v">{fmt(subtotal)}</span>
      <ChevronRight size={20} aria-hidden="true" className="chev" />
    </button>
  );
}

interface PageLine { id: string; name: string; unit: string; qty: number; edited: boolean; readOnly?: boolean; min?: number; max?: number }

/** A page's rows. Items this building doesn't use (quantity 0, never edited) stay out of sight until asked for. */
function PageLines({ lines, extra, readOnly, hint, onChange }: { lines: PageLine[]; extra?: React.ReactNode; readOnly?: boolean; hint?: string; onChange: (id: string, value: string) => void }) {
  const [all, setAll] = useState(false);
  const used = lines.filter((l) => l.qty > 0 || l.edited);
  const unused = lines.length - used.length;
  return (
    <>
      {hint && <p className="est-hint est-range-note">{hint}</p>}
      <ul className="est-lines">
        {(all ? lines : used).map((l) => <Line key={l.id} {...l} readOnly={readOnly} onCommit={onChange} />)}
        {extra}
      </ul>
      {unused > 0 && (
        <button type="button" className="est-link est-unused" onClick={() => setAll((v) => !v)}>
          {all ? "Hide unused" : `Show ${unused} unused`}
        </button>
      )}
    </>
  );
}

export interface TakeoffPage { title: string; node: React.ReactNode }

/**
 * A takeoff on its own screen, one short page at a time (a category, a group of trades): back link, title and
 * subtotal, then the page with arrows, a progress bar and swipe. The bottom bar's button goes Next, then Done.
 */
export function TakeoffView({
  title, subtotal, total, pages, onBack,
}: { title: string; subtotal: string; total: string; pages: TakeoffPage[]; onBack: () => void }) {
  const [i, setI] = useState(0);
  const touch = useRef<number | null>(null);
  const last = pages.length - 1;
  const go = (n: number) => setI(Math.max(0, Math.min(last, n)));
  const page = pages[i];

  return (
    <>
      <button type="button" className="est-tback" onClick={onBack}>
        <ArrowLeft size={18} aria-hidden="true" /> Back to Quantities
      </button>
      <div className="est-thead">
        <h1>{title}</h1>
        <p className="n">{subtotal}</p>
      </div>

      {pages.length > 1 && (
        <div className="est-prog" aria-hidden="true">
          {pages.map((p, n) => <span key={p.title} className={n === i ? "now" : n < i ? "done" : ""} />)}
        </div>
      )}

      <div
        className="est-page"
        onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (touch.current == null) return;
          const dx = e.changedTouches[0].clientX - touch.current;
          touch.current = null;
          if (Math.abs(dx) > 60) go(i + (dx < 0 ? 1 : -1));
        }}
      >
        <div className="est-page-head">
          <h2 aria-live="polite">{page.title}</h2>
          {pages.length > 1 && (
            <div className="est-pager">
              <button type="button" aria-label="Previous" disabled={i === 0} onClick={() => go(i - 1)}><ChevronLeft size={20} aria-hidden="true" /></button>
              <button type="button" aria-label="Next" disabled={i === last} onClick={() => go(i + 1)}><ChevronRight size={20} aria-hidden="true" /></button>
            </div>
          )}
        </div>
        <div key={page.title} className="est-page-body">{page.node}</div>
      </div>

      <div className="est-sticky">
        <div>
          <p>Running total</p>
          <p className="n">{total}</p>
        </div>
        <button type="button" className="est-btn primary" onClick={() => (i < last ? go(i + 1) : onBack())}>
          {i < last ? "Next" : "Done"}
        </button>
      </div>
    </>
  );
}

export function materialPages(
  rows: MaterialRow[], editedIds: ReadonlySet<string>, onChange: (id: string, value: string) => void,
  limits: Record<string, { min: number; max: number }> = {}, rangePct?: number,
): TakeoffPage[] {
  const map = new Map<string, MaterialRow[]>();
  for (const r of rows) {
    const list = map.get(r.category) ?? [];
    list.push(r);
    map.set(r.category, list);
  }
  return [...map.entries()]
    .filter(([, list]) => list.some((r) => r.qty > 0 || editedIds.has(r.id))) // nothing used on this page: skip it
    .map(([cat, list]) => ({
      title: SHORT_CATEGORY[cat] ?? cat,
      node: (
        <PageLines
          readOnly={cat !== EDITABLE_CATEGORY}
          hint={cat === EDITABLE_CATEGORY && rangePct ? `Adjust each amount within ${rangePct}% of the estimate.` : undefined}
          lines={list.map((r) => ({ id: r.id, name: r.name, unit: r.unit, qty: r.qty, edited: editedIds.has(r.id), min: limits[r.id]?.min, max: limits[r.id]?.max }))}
          onChange={onChange}
        />
      ),
    }));
}

// The demo lets people edit the concrete quantities only; every other page is view-only.
const EDITABLE_CATEGORY = "Cement & Concrete";

// Trades split into two short pages (by what they build) instead of one ten-row list.
const LABOUR_PAGES: [string, string[]][] = [
  ["Structure", ["L01", "L02", "L03", "L04", "L09"]],
  ["Services", ["L05", "L06", "L07", "L08"]],
];

export function labourPages(
  rows: LabourRow[], editedIds: ReadonlySet<string>, onChange: (id: string, value: string) => void,
): TakeoffPage[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const sup = byId.get("L10");
  return LABOUR_PAGES.map(([title, ids], n) => ({
    title,
    node: (
      <PageLines
        readOnly
        lines={ids.map((id) => byId.get(id)).filter((r): r is LabourRow => !!r).map((r) => ({ id: r.id, name: r.name, unit: "days", qty: r.days, edited: editedIds.has(r.id) }))}
        onChange={onChange}
        extra={n === LABOUR_PAGES.length - 1 && sup && (
          <li className="est-line">
            <span className="n">{shortName(sup.id, sup.name)}<small>5% of build cost</small></span>
            <strong className="est-line-cost">{fmt(sup.cost ?? 0)}</strong>
          </li>
        )}
      />
    ),
  }));
}

/** How many lines are actually in play (quantity above zero), for the summary cards. */
export const usedCount = (rows: { qty?: number; days?: number }[]) => rows.filter((r) => (r.qty ?? r.days ?? 0) > 0).length;
