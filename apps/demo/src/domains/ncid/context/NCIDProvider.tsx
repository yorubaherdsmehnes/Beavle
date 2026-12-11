"use client";

import { createContext, useContext } from "react";

interface NCIDContextValue {
  ready: boolean;
}

const NCIDContext = createContext<NCIDContextValue>({ ready: true });

export function NCIDProvider({ children }: { children: React.ReactNode }) {
  return <NCIDContext.Provider value={{ ready: true }}>{children}</NCIDContext.Provider>;
}

export function useNCID() {
  return useContext(NCIDContext);
}
