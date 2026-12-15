"use client";

// src/hooks/useUserHooks.ts
//
// Item 8, Risk Engine Role Select + UX Overhaul.
//
// Replaces Item 5's localStorage-only scaffolding with the account-backed
// store the brief actually calls for ("persist... at the account or
// session-storage level such that a page refresh or new login session
// does not reset it"). The exported shape, `{ role, setRole, clearRole }`,
// plus a new `loading` field, is otherwise unchanged, so every existing
// caller (canAccessEngine.ts's consumers via useAccessUser(), RiskEngine.tsx)
// needed zero changes for this swap.
//
// Signed-in: source of truth is profiles.role (see migration
// 2026071900000_profiles_add_role.sql), read/written directly by the
// client under profiles' existing RLS (own-row select/insert/update).
//
// Signed-out: there's no account row to write to yet, so this falls back
// to sessionStorage, the literal "session-storage level" half of the
// brief's wording. If the user picked a role before signing in and then
// signs in in the same tab, that sessionStorage role is migrated into
// profiles once (only if profiles.role is still null, never overwrites
// an existing persisted choice) and the sessionStorage copy is cleared.
//
// Manifest 2, Part A: the *read* path no longer queries profiles.role at
// all. `role` now comes straight off the JWT's app_metadata.role claim
// (written by custom_access_token_hook, see
// supabase/migrations/20260721000000_custom_access_token_hook.sql), via
// AuthProvider/useUser(). The *write* path is unchanged: choosing a role
// is still an upsert into profiles.role, RLS-gated to your own row —
// that's still the real source of truth the hook itself reads from. The
// one addition on write is a supabase.auth.refreshSession() call
// afterward, so the new role shows up in the JWT (and therefore in
// context) immediately instead of waiting for the token's natural
// refresh (up to an hour later).

import { useCallback, useEffect, useRef, useState } from "react";
import { getBrowserSupabaseClient } from "@/lib/supabase/client";
import { useUser } from "./useUser";
import type { UserRole } from "@/core/access/canAccessEngine";

const SESSION_STORAGE_KEY = "wave.userRole";

function isRole(value: unknown): value is Exclude<UserRole, null> {
  return value === "realtor" || value === "developer" || value === "other";
}

function readSessionRole(): UserRole {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    return isRole(raw) ? raw : null;
  } catch {
    return null;
  }
}

function writeSessionRole(role: UserRole) {
  if (typeof window === "undefined") return;
  try {
    if (role === null) {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, role);
    }
  } catch {
    // Private-browsing / storage-disabled, role still works for this
    // tab's lifetime via state even if it can't persist.
  }
}

interface UseUserRoleResult {
  role: UserRole;
  /** True until we know whether a signed-in user's profiles.role has loaded. */
  loading: boolean;
  /** Sets and persists the role (e.g. from RoleSelectField). */
  setRole: (role: UserRole) => void;
  /** Clears the persisted role, wired to Item 8's Reset control. */
  clearRole: () => void;
}

export function useUserRole(): UseUserRoleResult {
  const { user, loading: userLoading, role: claimRole } = useUser();
  const [role, setRoleState] = useState<UserRole>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  // Guards the one-time sessionStorage -> profiles migration so it only
  // ever attempts once per sign-in, not on every re-render.
  const migratedRef = useRef(false);
  // Tracks a role write that's in flight (upsert + refreshSession) so the
  // sync effect below doesn't clobber the optimistic pick with a stale
  // `claimRole` before the JWT has actually caught up. Wrapped in an
  // object (rather than storing UserRole directly) so "no pending write"
  // (null ref) is distinguishable from "pending write clears the role"
  // (ref holds { value: null }).
  const pendingWriteRef = useRef<{ value: UserRole } | null>(null);

  useEffect(() => {
    if (userLoading) return;

    if (!user) {
      // Manifest 05: this syncs to the external auth session flipping to
      // signed-out (not state derivable during render), the documented
      // exception to react-hooks/set-state-in-effect. The two setState
      // calls are batched into one commit by React 18 automatically, so
      // left as separate calls rather than merged into one state object,
      // which would've meant touching the role/pendingWrite/migrated
      // invariants this hook depends on.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRoleState(readSessionRole());
      setProfileLoaded(true);
      migratedRef.current = false;
      pendingWriteRef.current = null;
      return;
    }

    let isMounted = true;

    // A role write is still in flight for this user. `onAuthStateChange`
    // fires a brand-new `user` object on every session event (including
    // the refreshSession() this same write triggers), which re-runs this
    // effect even though nothing meaningful may have changed yet. Only
    // accept `claimRole` once it actually reflects the pending write —
    // otherwise keep showing the optimistic value instead of snapping the
    // UI back to "no role" while the JWT/hook is still catching up.
    if (pendingWriteRef.current !== null) {
      if (claimRole === pendingWriteRef.current.value) {
        pendingWriteRef.current = null;
      } else {
        setProfileLoaded(true);
        return () => {
          isMounted = false;
        };
      }
    }

    // Signed in: role comes straight from the JWT claim in the common
    // case (no profiles.role query needed). But claimRole === null is
    // ambiguous, it means either "no role chosen yet" OR "a role IS
    // set in profiles.role, but this session's JWT was issued before it
    // was written, or the custom_access_token_hook was never enabled in
    // Supabase Dashboard → Authentication → Hooks, so the claim never
    // makes it onto the token at all." Silently trusting null here is
    // exactly what made role selection look non-persistent, someone
    // picks a role, it's genuinely saved to profiles.role, but every
    // subsequent load reads a stale/hook-less claim and shows the picker
    // again. Falling back to a direct read closes that gap regardless of
    // whether the hook is enabled.
    if (claimRole === null && !migratedRef.current) {
      const sessionRole = readSessionRole();
      if (sessionRole !== null) {
        migratedRef.current = true;
        const supabase = getBrowserSupabaseClient();
        supabase
          .from("profiles")
          .upsert({ id: user.id, role: sessionRole }, { onConflict: "id" })
          .then(async ({ error: upsertError }) => {
            if (!isMounted) return;
            if (upsertError) {
              console.error(
                "useUserRole: failed to migrate session role:",
                upsertError.message,
              );
              setRoleState(null);
              setProfileLoaded(true);
              return;
            }
            writeSessionRole(null);
            // Picked up by AuthProvider's onAuthStateChange too, but set
            // local state immediately so this hook doesn't wait a render
            // cycle behind that refresh.
            setRoleState(sessionRole);
            setProfileLoaded(true);
            const { error: refreshError } =
              await supabase.auth.refreshSession();
            if (refreshError) {
              console.error(
                "useUserRole: refreshSession() after migration failed:",
                refreshError.message,
              );
            }
          });
        return () => {
          isMounted = false;
        };
      }

      // No sessionStorage role to migrate either, before concluding
      // "no role chosen," check profiles.role directly. own-row select
      // is already covered by profiles' existing RLS, so this is safe
      // to call unconditionally for the signed-in user.
      const supabase = getBrowserSupabaseClient();
      supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle()
        .then(({ data, error: selectError }) => {
          if (!isMounted) return;
          if (selectError) {
            console.error(
              "useUserRole: fallback profiles.role read failed:",
              selectError.message,
            );
            setRoleState(null);
            setProfileLoaded(true);
            return;
          }
          setRoleState(isRole(data?.role) ? data.role : null);
          setProfileLoaded(true);
        });
      return () => {
        isMounted = false;
      };
    }

    setRoleState(isRole(claimRole) ? claimRole : null);
    setProfileLoaded(true);

    return () => {
      isMounted = false;
    };
    // Keyed on user?.id, not `user` itself, onAuthStateChange (e.g. the
    // refreshSession() call in setRole below) hands back a brand-new user
    // object on every session event even when it's the same signed-in
    // user, which would otherwise re-run this effect far more often than
    // anything actually changed.
  }, [user?.id, userLoading, claimRole]);

  const setRole = useCallback(
    (next: UserRole) => {
      setRoleState(next);

      if (!user) {
        writeSessionRole(next);
        return;
      }

      // Marks this write as in flight so the sync effect above holds the
      // optimistic value instead of reverting to whatever `claimRole`
      // says until the JWT has actually caught up with it.
      pendingWriteRef.current = { value: next };

      const supabase = getBrowserSupabaseClient();
      // upsert, not update, a user may not have a profiles row yet (it's
      // otherwise created lazily from the account page), and a plain
      // update would silently affect zero rows in that case, losing the
      // pick with no error.
      supabase
        .from("profiles")
        .upsert({ id: user.id, role: next }, { onConflict: "id" })
        .then(async ({ error }) => {
          if (error) {
            console.error("useUserRole: failed to persist role:", error.message);
            // The write never went through, so there's nothing for the
            // sync effect to wait on, clear the pending flag rather than
            // leaving it stuck holding an optimistic value that the
            // backend never actually recorded.
            pendingWriteRef.current = null;
            return;
          }
          // Role is read-only derived data on the JWT, without this,
          // the new role wouldn't show up in context (and anywhere else
          // that reads it) until the token's next natural refresh, up
          // to an hour later.
          const { error: refreshError } = await supabase.auth.refreshSession();
          if (refreshError) {
            console.error(
              "useUserRole: refreshSession() after role change failed:",
              refreshError.message,
            );
          }
        });
    },
    [user],
  );

  const clearRole = useCallback(() => setRole(null), [setRole]);

  return {
    role,
    loading: userLoading || !profileLoaded,
    setRole,
    clearRole,
  };
}

// ---------------------------------------------------------------------
// useOnboardingStatus (onboarding v2, 20260828000000_onboarding_v2.sql)
// ---------------------------------------------------------------------
//
// Replaces the old useOnboarding (account_type/plan_tier, the
// marketer-era flow) entirely -- that hook and the columns it wrote are
// left in the DB for the unrelated marketer-invite/letter-signing code
// that still reads account_type, but nothing about /onboarding uses
// them anymore.
//
// The new /onboarding is one skippable step ("start your first
// project") shown once per account, gated on a single timestamp:
// profiles.onboarded_at. This hook exposes that gate plus a
// `complete()` call that both writes the intake row (if the person
// filled anything in) and stamps onboarded_at in one go -- skip and
// submit both end up calling this, just with empty fields on skip, so
// there's one write path instead of two.
//
// Same "no JWT claim, no sessionStorage fallback" shape as the old
// hook and for the same reasons: onboarded_at isn't an access-gating
// claim, and /onboarding is only ever reached signed-in.
interface UseOnboardingStatusResult {
  /** Null while loading. True once profiles.onboarded_at is set. */
  hasOnboarded: boolean | null;
  loading: boolean;
  error: string | null;
  /** Marks onboarding complete and (if provided) saves what they
   *  entered on the project-starter step. Pass no args to skip. */
  complete: (intake?: { projectName?: string; location?: string; tier?: string }) => Promise<boolean>;
}

export function useOnboardingStatus(): UseOnboardingStatusResult {
  const { user, loading: userLoading } = useUser();
  const [hasOnboarded, setHasOnboarded] = useState<boolean | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (userLoading) return;

    if (!user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setHasOnboarded(null);
      setProfileLoaded(true);
      return;
    }

    let isMounted = true;
    const supabase = getBrowserSupabaseClient();

    supabase
      .from("profiles")
      .select("onboarded_at")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data, error: selectError }) => {
        if (!isMounted) return;
        if (selectError) {
          console.error("useOnboardingStatus: failed to read onboarded_at:", selectError.message);
          setError(selectError.message);
          setProfileLoaded(true);
          return;
        }
        setHasOnboarded(Boolean(data?.onboarded_at));
        setProfileLoaded(true);
      });

    return () => {
      isMounted = false;
    };
  }, [user?.id, userLoading]);

  const complete = useCallback(
    async (intake?: { projectName?: string; location?: string; tier?: string }): Promise<boolean> => {
      if (!user) return false;
      setError(null);
      const supabase = getBrowserSupabaseClient();

      // Both writes are best-effort independent of each other: a
      // failure saving the intake row shouldn't strand someone on the
      // onboarding screen forever (the project name is a nice-to-have
      // for personalizing the destination engine's empty state, not
      // something worth blocking on), but a failure stamping
      // onboarded_at should be surfaced, since that's what actually
      // lets them leave the flow.
      if (intake?.projectName || intake?.location) {
        const { error: intakeError } = await supabase.from("onboarding_intake").upsert(
          {
            user_id: user.id,
            project_name: intake.projectName || null,
            location: intake.location || null,
            tier_at_onboarding: intake.tier || null,
          },
          { onConflict: "user_id" },
        );
        if (intakeError) {
          console.error("useOnboardingStatus: failed to save intake:", intakeError.message);
        }
      }

      const { error: upsertError } = await supabase
        .from("profiles")
        .upsert({ id: user.id, onboarded_at: new Date().toISOString() }, { onConflict: "id" });

      if (upsertError) {
        console.error("useOnboardingStatus: failed to stamp onboarded_at:", upsertError.message);
        setError(upsertError.message);
        return false;
      }
      setHasOnboarded(true);
      return true;
    },
    [user],
  );

  return {
    hasOnboarded,
    loading: userLoading || !profileLoaded,
    error,
    complete,
  };
}