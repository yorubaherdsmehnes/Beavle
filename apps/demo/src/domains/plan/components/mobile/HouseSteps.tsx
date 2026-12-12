"use client";
import HouseArt from "./HouseArt";

export type Beds = 1 | 2 | 3;
export type Kind = "bungalow";

type Opt = { art: 1 | 2 | 3 | "duplex"; name: string; tags: string[]; on?: boolean; rec?: boolean };

/* One option per step is open in iDRAW Lite. The rest show greyed out so people see what the full app offers. */
function Options({ label, opts, onSelect }: { label: string; opts: Opt[]; onSelect: () => void }) {
  return (
    <div className="mf-opts">
      <div className="mf-opts-group" role="radiogroup" aria-label={label}>
        {opts.map((o) => (
          <button
            key={o.name}
            type="button"
            role="radio"
            aria-checked={!!o.on}
            disabled={!o.on}
            title={o.on ? undefined : "Not available in iDRAW Lite"}
            className={`mf-opt ${o.on ? "on" : "locked"}`}
            onClick={() => {
              navigator.vibrate?.(6);
              onSelect();
            }}
          >
            <span className="mf-opt-art"><HouseArt beds={o.art} /></span>
            <span className="mf-opt-hd">
              <b>{o.name}</b>
              <span className="mf-opt-tags">
                {o.tags.map((t, k) => <i key={t} className={o.rec && k === 0 ? "rec" : undefined}>{t}</i>)}
              </span>
            </span>
            <i className="mf-opt-ck" aria-hidden />
          </button>
        ))}
      </div>
    </div>
  );
}

export function KindStep({ onSelect }: { onSelect: () => void }) {
  return <Options label="Home type" onSelect={onSelect} opts={[
    { art: 3, name: "Bungalow", tags: ["One floor", "Lower cost"], on: true },
    { art: "duplex", name: "Duplex", tags: ["Two floors", "Family home"] },
  ]} />;
}

export function HouseTypeStep({ onSelect }: { onSelect: () => void }) {
  return <Options label="Bedrooms" onSelect={onSelect} opts={[
    { art: 1, name: "1 bedroom", tags: ["Lowest cost", "Compact"] },
    { art: 2, name: "2 bedroom", tags: ["Most popular", "Balanced"], on: true, rec: true },
    { art: 3, name: "3 bedroom", tags: ["Family home", "Roomy"] },
  ]} />;
}
