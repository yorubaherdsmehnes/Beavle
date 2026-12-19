// LOC8d keeps no server-side log of shares, exports or ratings, and has no database. These stay as no-ops so the
// screens that call them need no changes.
export type ReportExportKind = "homes";
export async function logReportExport(..._args: unknown[]): Promise<boolean> { return false; }
export async function logHomesShare(..._args: unknown[]): Promise<boolean> { return false; }
export async function logExportRating(..._args: unknown[]): Promise<boolean> { return false; }
