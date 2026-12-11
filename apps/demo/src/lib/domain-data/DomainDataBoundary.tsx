// Server component. Wrap a route group's layout with it: loads the API data (cached, last-good fallback) and hydrates the
// app's reference tables, or shows the retry screen when nothing has ever loaded.
import { loadDomainData } from "./server";
import { DomainDataProvider } from "./DomainDataProvider";
import { DomainDataUnavailable } from "./DomainDataUnavailable";

export async function DomainDataBoundary({ children }: { children: React.ReactNode }) {
  const r = await loadDomainData();
  if (!r.ok) return <DomainDataUnavailable code={r.code} detail={process.env.NODE_ENV === "production" ? undefined : r.detail} />;
  return <DomainDataProvider data={r.data}>{children}</DomainDataProvider>;
}
