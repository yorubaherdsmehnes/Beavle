"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import type { LabourRow, MaterialRow } from "@/lib/engine/boqTypes";
import { fmt, practicalRoundStep } from "@/lib/engine/units";

// The Materials and Labour takeoffs on the Quantities step. The step itself only shows one summary card for each
// (TakeoffCard); tapping a card opens that takeoff on its own (TakeoffView) so the main page stays short.

// Display-only shortening so every row stays on one line. It works on whatever names the API sends: this app keeps no
// list of materials, trades, categories or ids of its own.
const shorten = (text: string) => text.replace(/\s*\(.*$/, "").replace(/\s+/g, " ").trim();
const shortName = (name: string) => shorten(name);
const shortUnit = (unit: string) => shorten(unit).replace(/\s+covered$/i, "").replace(/^\d+\s?[A-Za-z]+\s+(?=[A-Za-z])/, "");
const shortCategory = (cat: string) => cat.split(/\s*(?:&|\band\b)\s*/i)[0]!.trim() || cat;

/** Quantity / days field: its own draft while typing, committed (and rounded up to a buyable unit) on blur or Enter. */
function QtyInput({
  id, name, unit, value, step, edited, onCommit,
}: { id: string; name: string; unit: string; value: number; step: number; edited: boolean; onCommit: (id: string, value: string) => void }) {
  const [draft, setDraft] = useState(value === 0 ? "" : String(value));
  const [focused, setFocused] = useState(false);
  useEffect(() => { if (!focused) setDraft(value === 0 ? "" : String(value)); }, [value, focused]);

  const bump = (delta: number) => {
    const next = String(Math.max(0, (Number(draft) || value || 0) + delta));
    setDraft(next);
    onCommit(id, next);
  };

  return (
    <div className={`est-qty${edited ? " edited" : ""}`}>
      <button type="button" aria-label={`Decrease ${name}`} disabled={value <= 0} onClick={() => bump(-step)}>
        <Minus size={16} aria-hidden="true" />
      </button>
      <input
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0"
        value={draft}
        aria-label={`${name}, in ${unit}`}
        onFocus={(e) => { setFocused(true); e.target.select(); }}
        onChange={(e) => { if (/^\d*\.?\d*$/.test(e.target.value)) setDraft(e.target.value); }}
        onBlur={() => { setFocused(false); onCommit(id, draft); }}
        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
      />
      <span className="u" aria-hidden="true">{shortUnit(unit)}</span>
      <button type="button" aria-label={`Increase ${name}`} onClick={() => bump(step)}>
        <Plus size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

function Line({
  id, name, unit, qty, edited, onCommit,
}: { id: string; name: string; unit: string; qty: number; edited: boolean; onCommit: (id: string, value: string) => void }) {
  return (
    <li className="est-line">
      <span className="n" title={name}>{shortName(name)}</span>
      <QtyInput id={id} name={shortName(name)} unit={unit} value={qty} step={practicalRoundStep(unit)} edited={edited} onCommit={onCommit} />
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

interface PageLine { id: string; name: string; unit: string; qty: number; edited: boolean }

/** A page's rows. Items this building doesn't use (quantity 0, never edited) stay out of sight until asked for. */
function PageLines({ lines, extra, onChange }: { lines: PageLine[]; extra?: React.ReactNode; onChange: (id: string, value: string) => void }) {
  const [all, setAll] = useState(false);
  const used = lines.filter((l) => l.qty > 0 || l.edited);
  const unused = lines.length - used.length;
  return (
    <>
      <ul className="est-lines">
        {(all ? lines : used).map((l) => <Line key={l.id} {...l} onCommit={onChange} />)}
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
      title: shortCategory(cat),
      node: <PageLines lines={list.map((r) => ({ id: r.id, name: r.name, unit: r.unit, qty: r.qty, edited: editedIds.has(r.id) }))} onChange={onChange} />,
    }));
}

const TRADES_PER_PAGE = 5;

// Trades are split into short pages in the order the API lists them. The one line that carries a cost (a flat share of
// the build cost, shown with its own percentage) goes at the end of the last page.
export function labourPages(
  rows: LabourRow[], editedIds: ReadonlySet<string>, onChange: (id: string, value: string) => void,
): TakeoffPage[] {
  const trades = rows.filter((r) => r.cost === undefined);
  const share = rows.find((r) => r.cost !== undefined);
  const chunks: LabourRow[][] = [];
  for (let i = 0; i < trades.length; i += TRADES_PER_PAGE) chunks.push(trades.slice(i, i + TRADES_PER_PAGE));
  if (chunks.length === 0) chunks.push([]);
  return chunks.map((chunk, n) => ({
    title: chunks.length === 1 ? "Trades" : `Trades ${n + 1}`,
    node: (
      <PageLines
        lines={chunk.map((r) => ({ id: r.id, name: r.name, unit: "days", qty: r.days, edited: editedIds.has(r.id) }))}
        onChange={onChange}
        extra={n === chunks.length - 1 && share && (
          <li className="est-line">
            <span className="n">{shortName(share.name)}<small>{share.days}% of build cost</small></span>
            <strong className="est-line-cost">{fmt(share.cost ?? 0)}</strong>
          </li>
        )}
      />
    ),
  }));
}

/** How many lines are actually in play (quantity above zero), for the summary cards. */
export const usedCount = (rows: { qty?: number; days?: number }[]) => rows.filter((r) => (r.qty ?? r.days ?? 0) > 0).length;
