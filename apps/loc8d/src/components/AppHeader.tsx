import { ModuleWordmark } from "./Wordmark";
import { BeavleWordmark } from "./BeavleWordmark";

// The one top bar. Sticky, ivory, 69px (loc8d.css sizes the page below it from that height).
// Desktop: Beavle wordmark on the left; product pill and beavle.com link on the right.
// Below 768px: "Beavle | product" on the left, nothing on the right (styles in loc8d.css).
export function AppHeader() {
  return (
    <header className="app-header">
      <div className="app-header-inner">
        <a className="app-header-brand" href="https://www.beavle.com" target="_blank" rel="noopener noreferrer" aria-label="Beavle home">
          <BeavleWordmark />
        </a>
        <span className="app-header-divider" aria-hidden="true" />
        <span className="app-header-product"><ModuleWordmark name="LOC8d" /></span>
        <div className="app-header-actions">
          <span className="app-header-pill"><ModuleWordmark name="LOC8d" /></span>
          <a className="app-header-link" href="https://www.beavle.com" target="_blank" rel="noopener noreferrer">
            beavle.com
            <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 9l6-6M4 3h5v5" /></svg>
          </a>
        </div>
      </div>
    </header>
  );
}
