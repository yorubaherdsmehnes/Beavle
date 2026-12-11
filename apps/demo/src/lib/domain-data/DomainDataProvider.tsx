"use client";
// Hydrates the reference-data holders from the server-fetched data BEFORE any child renders (so first render and SSR both
// see real data). Writing during render is safe: same immutable snapshot every time, idempotent.
import { hydrateDomainData } from "./hydrate";
import type { DomainData } from "./types";

export function DomainDataProvider({ data, children }: { data: DomainData; children: React.ReactNode }) {
  hydrateDomainData(data);
  return <>{children}</>;
}
