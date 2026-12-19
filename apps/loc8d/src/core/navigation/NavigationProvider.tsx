"use client";

// src/core/navigation/NavigationProvider.tsx
//
// Lightweight cross-tree navigation. AppShell.tsx (Manifest 1, was
// Home.tsx before the routing refactor) owns the actual navigation now, via
// router.push() instead of an `activeSection` state update, this just
// exposes a `navigateToSection(key)` function via context so any component
// nested arbitrarily deep inside one engine (e.g. a compliance-blocked card
// rendered inside PVS Calculator's Reality tab) can jump to another section
// without every intermediate component (PvsEngine, RealityTab, ...) having
// to accept and forward an onNavigate prop it doesn't otherwise care about.
//
// SectionKey lives here (not in AppShell.tsx) because this module is the
// canonical definition of "what sections exist, navigationally", AppShell
// imports it from here, not the other way around.

import { createContext, useContext, type ReactNode } from "react";

// Manifest 03: added simulator/verify-student/marketer-profile/
// student-profile -- four of the nine previously-ad-hoc-linked pages
// that are genuine cross-tree navigation destinations (something a
// component nested arbitrarily deep might reasonably jump to via
// useNavigateToSection(), the same reason "account" is here). The other
// five pages the manifest's four access groups reference (onboarding,
// checkout/return, login, become-a-marketer, the plain /marketer
// dashboard root) are deliberately NOT added here: they're entry/exit
// flows you land on or complete, not destinations something mid-tree
// would navigate a user *to*, and roleAccess.ts's path-prefix list
// already covers "is this pathname allowed for this role" for all nine
// without needing every one of them to also be a SectionKey.
export type SectionKey =
  | "compliance"
  | "operator"
  | "risk"
  | "pps"
  | "ncid"
  | "viability"
  | "pvs"
  | "financial"
  | "funding"
  | "account"
  | "simulator";

type NavigateFn = (key: SectionKey) => void;

const NavigationContext = createContext<NavigateFn | null>(null);

interface NavigationProviderProps {
  onNavigate: NavigateFn;
  children: ReactNode;
}

/**
 * Wrap the app tree once (in AppShell.tsx, around ShellContent's return) with
 * `onNavigate` set to whatever already switches the active section —
 * typically the existing handleSelectSection. Nothing about how sections
 * render changes; this only adds a way to trigger that switch from deeper
 * in the tree.
 */
export function NavigationProvider({ onNavigate, children }: NavigationProviderProps) {
  return (
    <NavigationContext.Provider value={onNavigate}>
      {children}
    </NavigationContext.Provider>
  );
}

/**
 * Returns a function to switch the active section from anywhere in the
 * tree. Throws if called outside a NavigationProvider, this is a
 * programming error (a component rendered outside Home), not a runtime
 * state to design around silently.
 */
export function useNavigateToSection(): NavigateFn {
  const navigate = useContext(NavigationContext);
  if (!navigate) {
    throw new Error("useNavigateToSection must be used within a NavigationProvider");
  }
  return navigate;
}