import { ModuleWordmark } from "./ModuleWordmark";
import { ENGINES } from "@/config/landing";

// The three engine cards, shared by /modules#engines and /engines. Same layout as the module cards (name, then what it
// does) but with no link or button: the engines are internal, so there is nothing to open.
export function EngineCards({ marginTop = 16 }: { marginTop?: number }) {
  return (
    <div className="cards-grid-3 engine-grid" style={{ marginTop }}>
      {ENGINES.map((e) => (
        <article key={e.name} className="surface-card engine-card">
          <h2 className="engine-name"><ModuleWordmark name={e.name} /></h2>
          <p className="engine-desc">{e.desc}</p>
        </article>
      ))}
    </div>
  );
}
