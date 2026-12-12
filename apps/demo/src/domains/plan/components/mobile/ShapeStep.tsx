"use client";
import { Check, Sparkles } from "lucide-react";
import { ShapeArt } from "./IsoArt";

export default function ShapeStep({ onSelect }: { onSelect: () => void }) {
  return (
    <div className="mf-shape">
      <div
        className="mf-shape-hero"
        role="button"
        tabIndex={0}
        aria-label="Box shape, tap to create plan"
        onClick={() => {
          navigator.vibrate?.(6);
          onSelect();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect();
          }
        }}
        style={{ cursor: "pointer" }}
      >
        <div className="mf-shape-stage">
          <i className="tick tl" />
          <i className="tick tr" />
          <i className="tick bl" />
          <i className="tick br" />
          <ShapeArt k="R" />
        </div>
        <div className="mf-shape-copy">
          <div className="mf-shape-head">
            <h2>Box shape</h2>
            <span className="mf-fit-badge mf-fit-best">
              <Sparkles size={11} strokeWidth={2.6} aria-hidden />
              Best fit
            </span>
          </div>
          <p>Efficient and the lowest cost for a family starter.</p>
        </div>
      </div>

      <div className="mf-shape-pick" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }} role="radiogroup" aria-label="Shape">
        <button
          type="button"
          role="radio"
          aria-checked={true}
          className="on"
          onClick={() => {
            navigator.vibrate?.(6);
            onSelect();
          }}
        >
          <ShapeArt k="R" size="thumb" />
          <span>Box</span>
          <em className="mf-fit-best">Best</em>
          <i><Check size={12} strokeWidth={3} aria-hidden /></i>
        </button>
        {[["L", "Good"], ["T", "Good"], ["U", "Possible"]].map(([k, fit]) => (
          <button key={k} type="button" role="radio" aria-checked={false} disabled title="Not available in iDRAW Lite" className="locked">
            <ShapeArt k={k} size="thumb" />
            <span>{k}</span>
            <em>{fit}</em>
          </button>
        ))}
      </div>
    </div>
  );
}
