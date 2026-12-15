"use client";

// LOC8d demo: the restored HOMES engine reads React Query (entitlement and
// export-rating hooks). With no sign-in, those queries simply stay idle.
import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

export default function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient());
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
