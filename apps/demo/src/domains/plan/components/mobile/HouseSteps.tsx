"use client";
import HouseArt from "./HouseArt";

export type Beds = 1 | 2 | 3;
export type Kind = "bungalow";

export function KindStep({ onSelect }: { onSelect: () => void }) {
  return (
    <div className="mf-opts">
      <div className="mf-opts-group" role="radiogroup" aria-label="Home type">
        <button
          type="button"
          role="radio"
          aria-checked={true}
          className="mf-opt on"
          onClick={() => {
            navigator.vibrate?.(6);
            onSelect();
          }}
        >
          <span className="mf-opt-art"><HouseArt beds={3} /></span>
          <span className="mf-opt-hd">
            <b>Bungalow</b>
            <span className="mf-opt-tags">
              <i>One floor</i>
              <i>Lower cost</i>
            </span>
          </span>
          <i className="mf-opt-ck" aria-hidden />
        </button>
      </div>
    </div>
  );
}

export function HouseTypeStep({ onSelect }: { onSelect: () => void }) {
  return (
    <div className="mf-opts">
      <div className="mf-opts-group" role="radiogroup" aria-label="Bedrooms">
        <button
          type="button"
          role="radio"
          aria-checked={true}
          className="mf-opt on"
          onClick={() => {
            navigator.vibrate?.(6);
            onSelect();
          }}
        >
          <span className="mf-opt-art"><HouseArt beds={2} /></span>
          <span className="mf-opt-hd">
            <b>2 bedroom</b>
            <span className="mf-opt-tags">
              <i className="rec">Most popular</i>
              <i>Balanced</i>
            </span>
          </span>
          <i className="mf-opt-ck" aria-hidden />
        </button>
      </div>
    </div>
  );
}
