import { reportError } from "@/lib/errors/client";
import { getBrowserSupabaseClient } from "@/lib/supabase/client";
import type { EngineKey, SavedSessionRow, SavedSessionSummary } from "./types";
import type { RunHistoryEntry } from "@/domains/reports/runHistoryLog";


export async function fetchEngineState(
  userId: string,
  engineKey: EngineKey,
): Promise<Record<string, unknown> | null> {
  const supabase = getBrowserSupabaseClient();
  const { data, error } = await supabase
    .from("engine_current_state")
    .select("payload")
    .eq("user_id", userId)
    .eq("engine_key", engineKey)
    .maybeSingle();
 
  if (error) {
    reportError(error, "engine-session:load persisted state for");
    return null;
  }
 
  return (data?.payload as Record<string, unknown> | undefined) ?? null;
}
 
export async function writeEngineState(
  userId: string,
  engineKey: EngineKey,
  payload: Record<string, unknown>,
): Promise<void> {
  const supabase = getBrowserSupabaseClient();
  const { error } = await supabase.from("engine_current_state").upsert(
    {
      user_id: userId,
      engine_key: engineKey,
      payload,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,engine_key" },
  );
 
  if (error) {
    reportError(error, "engine-session:persist state for");
  }
}
 
export async function deleteEngineState(
  userId: string,
  engineKey: EngineKey,
): Promise<void> {
  const supabase = getBrowserSupabaseClient();
  const { error } = await supabase
    .from("engine_current_state")
    .delete()
    .eq("user_id", userId)
    .eq("engine_key", engineKey);
 
  if (error) {
    reportError(error, "engine-session:clear persisted state for");
  }
}

// ─── Item 30, Named Save & Reload Sessions ─────────────────────────────
//
// Separate table (engine_saved_sessions), separate helpers, these never
// touch engine_current_state. A "save" here is a point-in-time copy of
// whatever fetchEngineState()/writeEngineState() above are currently
// holding for that engine, taken explicitly rather than on every
// keystroke.

const SAVED_SESSIONS_TABLE = "engine_saved_sessions";
const SAVED_SESSIONS_SUMMARY_COLUMNS = "id, engine_key, label, created_at, updated_at";

/**
 * Lists saved sessions, newest first. Pass `engineKey` for the per-engine
 * "Load a saved session" dropdown; omit it for the cross-engine Account
 * view. Never selects `payload`, callers only need it once, on load, via
 * fetchSavedSession() below.
 */
export async function listSavedSessions(
  userId: string,
  engineKey?: EngineKey,
): Promise<SavedSessionSummary[]> {
  const supabase = getBrowserSupabaseClient();
  let query = supabase
    .from(SAVED_SESSIONS_TABLE)
    .select(SAVED_SESSIONS_SUMMARY_COLUMNS)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (engineKey) {
    query = query.eq("engine_key", engineKey);
  }

  const { data, error } = await query;

  if (error) {
    reportError(error, "engine-session:list saved sessions");
    return [];
  }

  return (data as SavedSessionSummary[] | null) ?? [];
}

/** Fetches one saved session's full payload, for applying on load. RLS
 *  already scopes this to the caller's own rows, no userId param needed. */
export async function fetchSavedSession(id: string): Promise<SavedSessionRow | null> {
  const supabase = getBrowserSupabaseClient();
  const { data, error } = await supabase
    .from(SAVED_SESSIONS_TABLE)
    .select(`${SAVED_SESSIONS_SUMMARY_COLUMNS}, payload`)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    reportError(error, "engine-session:load saved session");
    return null;
  }

  return (data as SavedSessionRow | null) ?? null;
}

/** Creates a new named snapshot. Always an insert, never an upsert, two
 *  saves with the same label are two distinct rows, same as reloading the
 *  same file under a new name twice in a desktop app. */
export async function createSavedSession(
  userId: string,
  engineKey: EngineKey,
  label: string,
  payload: Record<string, unknown>,
): Promise<SavedSessionSummary | null> {
  const supabase = getBrowserSupabaseClient();
  const { data, error } = await supabase
    .from(SAVED_SESSIONS_TABLE)
    .insert({ user_id: userId, engine_key: engineKey, label: label.trim(), payload })
    .select(SAVED_SESSIONS_SUMMARY_COLUMNS)
    .single();

  if (error) {
    reportError(error, "engine-session:save session for");
    return null;
  }

  return data as SavedSessionSummary;
}

/** Account-view-only: renaming never touches payload, so it's a distinct,
 *  narrower helper rather than a general "update saved session", nothing
 *  in the app has a reason to overwrite a snapshot's payload after the
 *  fact. */
export async function renameSavedSession(id: string, label: string): Promise<boolean> {
  const trimmed = label.trim();
  if (!trimmed) return false;

  const supabase = getBrowserSupabaseClient();
  const { error } = await supabase
    .from(SAVED_SESSIONS_TABLE)
    .update({ label: trimmed, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    reportError(error, "engine-session:rename saved session");
    return false;
  }

  return true;
}

export async function deleteSavedSession(id: string): Promise<boolean> {
  const supabase = getBrowserSupabaseClient();
  const { error } = await supabase.from(SAVED_SESSIONS_TABLE).delete().eq("id", id);

  if (error) {
    reportError(error, "engine-session:delete saved session");
    return false;
  }

  return true;
}

// ─── Report Export Logging ─────────────────────────────────────────────
//
// Separate again from both tables above: a write-once audit row per PDF
// export, created by EngineActionsMenu.handleConfirmExport right after a
// PDF is successfully generated. Never read back into the app to restore
// state -- unlike engine_current_state/engine_saved_sessions, this is a
// one-way log, not something the UI loads from later.

const REPORT_EXPORTS_TABLE = "engine_report_exports";

/** Which section(s) a given export's payload can contain -- mirrors the
 *  `ExportKind` union in buildExportFileName.ts, duplicated here rather
 *  than imported so this lib stays free of any domain-specific import. */
export type ReportExportKind =
  | "viability"
  | "risk"
  | "compliance"
  | "funding"
  | "operator"
  | "pps"
  | "pvs"
  | "financial"
  | "combined"
  | "homes";

export interface ReportExportPayload {
  compliance?: unknown;
  viability?: unknown;
  risk?: unknown;
  funding?: unknown;
  operator?: unknown;
  pps?: unknown;
  pvs?: unknown;
}

/**
 * Logs a completed PDF export. Fire-and-forget from the caller's
 * perspective (EngineActionsMenu already has its downloaded file by the
 * time this resolves) -- errors are logged, not surfaced to the user,
 * since a failed log write shouldn't block or roll back an export the
 * user already received.
 */
export async function logReportExport(
  userId: string,
  kind: ReportExportKind,
  fileName: string,
  payload: ReportExportPayload,
): Promise<boolean> {
  const supabase = getBrowserSupabaseClient();
  const { error } = await supabase
    .from(REPORT_EXPORTS_TABLE)
    .insert({ user_id: userId, kind, file_name: fileName, payload });

  if (error) {
    reportError(error, "engine-session:log report export");
    return false;
  }

  return true;
}

// ─── Run History Persistence ────────────────────────────────────────────
//
// Durable counterpart to runHistoryLog.ts's in-memory LOG_ENGINE_RUN
// dispatch (which only ever reaches StoreProvider's reducer +
// localStorage, see StoreProvider.tsx's RUN_HISTORY_STORAGE_KEY comment).
// Called from each engine's save handler right alongside
// `dispatch(logEngineRun(...))`, same fire-and-forget pattern as
// logReportExport above: the local save/UI already happened by the time
// this resolves, a DB write failure shouldn't roll any of that back, just
// get logged.

export async function persistEngineRun(
  userId: string,
  entry: RunHistoryEntry,
): Promise<boolean> {
  const supabase = getBrowserSupabaseClient();
  const { error } = await supabase.from("engine_run_history").insert({
    user_id: userId,
    run_id: entry.runId,
    project_id: entry.projectId,
    engine: entry.engine,
    saved_at: new Date(entry.savedAt).toISOString(),
    payload: entry,
  });

  if (error) {
    reportError(error, "engine-session:persist run history for");
    return false;
  }

  return true;
}

// ─── Data Export Logging ─────────────────────────────────────────────────
//
// Audit log for the three raw-data export buttons (Export data .xlsx /
// .csv, Export portfolio Power BI), these previously wrote nothing to
// Supabase at all, unlike the PDF export path's logReportExport above.
// Separate table (engine_data_exports) rather than reusing
// engine_report_exports: that table's payload is "the exact PDF
// snapshot," this one is just "which format, which file, how many rows" —
// the underlying data itself already lives in engine_run_history / the
// live report snapshots, no need to duplicate it here.

export type DataExportFormat = "xlsx" | "csv" | "powerbi_zip";

export async function logDataExport(
  userId: string,
  format: DataExportFormat,
  fileName: string,
  rowCount?: number,
): Promise<boolean> {
  const supabase = getBrowserSupabaseClient();
  const { error } = await supabase
    .from("engine_data_exports")
    .insert({ user_id: userId, format, file_name: fileName, row_count: rowCount ?? null });

  if (error) {
    reportError(error, "engine-session:log data export");
    return false;
  }

  return true;
}

// ─── Export Feedback Ratings ─────────────────────────────────────────────
//
// Star rating + optional short message from ExportRatingModal.tsx, gated
// by exportFeedbackGate.ts, only ever called for signed-in users (ghosts
// have no user_id to attach a row to, see useExportRatingPrompt.ts --
// they're routed to sign-up instead). Separate table (export_feedback_
// ratings) from `feedback` (the floating widget's free-text messages):
// this one is structured, narrower in scope (specifically about one
// export just taken), and system-prompted rather than user-initiated.
// Fire-and-forget, same posture as logReportExport/logDataExport above.

export type ExportFeedbackEngine =
  | "viability"
  | "risk"
  | "compliance"
  | "funding"
  | "operator"
  | "pps"
  | "pvs"
  | "financial"
  | "combined"
  | "data"
  | "homes";

export async function logExportRating(
  userId: string,
  engine: ExportFeedbackEngine,
  rating: number,
  message: string,
  category: string | null,
): Promise<boolean> {
  const supabase = getBrowserSupabaseClient();
  const { error } = await supabase.from("export_feedback_ratings").insert({
    user_id: userId,
    engine,
    rating,
    message: message.length > 0 ? message : null,
    category,
  });

  if (error) {
    reportError(error, "engine-session:log export rating");
    return false;
  }

  return true;
}

// ─── App Rating (profile page card) ────────────────────────────────────────
//
// One overall rating per user for the app as a whole, submitted from
// AppRatingCard.tsx on the account profile page. Separate from
// export_feedback_ratings (per-export, append-only, system-prompted) --
// this is a single editable row per user, so resubmitting updates it in
// place rather than adding a new row.

export interface AppRatingRow {
  rating: number;
  message: string | null;
  updated_at: string;
}

export async function getOwnAppRating(userId: string): Promise<AppRatingRow | null> {
  const supabase = getBrowserSupabaseClient();
  const { data, error } = await supabase
    .from("app_ratings")
    .select("rating, message, updated_at")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    reportError(error, "engine-session:load app rating");
    return null;
  }

  return data;
}

export async function upsertAppRating(userId: string, rating: number, message: string): Promise<boolean> {
  const supabase = getBrowserSupabaseClient();
  const { error } = await supabase.from("app_ratings").upsert(
    {
      user_id: userId,
      rating,
      message: message.length > 0 ? message : null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );

  if (error) {
    reportError(error, "engine-session:save app rating");
    return false;
  }

  return true;
}

// ─── HOMES Share Logging ───────────────────────────────────────────────────
//
// The Housing Opportunities and Market Evaluation Systems (src/app/homes) sits outside
// src/app/(app) on purpose (see src/app/homes/page.tsx's header comment)
// and so never went through EngineActionsMenu.tsx's logReportExport() /
// logDataExport() calls the six real engines use. This is HOMES's own
// audit log for its "Share summary" button (HomesEngine
// .tsx's shareSummary -> homesShare.ts's shareText), separate table
// (homes_shares, see 20260821000000_homes_shares.sql) since it's a plain-text
// share, not a PDF/data-file download, and stores the exact brief that
// was shared. Fire-and-forget, same posture as logReportExport/
// logDataExport above: the share sheet/clipboard action already
// completed by the time this resolves.

export async function logHomesShare(
  userId: string,
  districtName: string,
  city: string | null,
  scenario: string | null,
  shareText: string,
): Promise<boolean> {
  const supabase = getBrowserSupabaseClient();
  const { error } = await supabase.from("homes_shares").insert({
    user_id: userId,
    district_name: districtName,
    city,
    scenario,
    share_text: shareText,
  });

  if (error) {
    reportError(error, "engine-session:log HOMES share");
    return false;
  }

  return true;
}