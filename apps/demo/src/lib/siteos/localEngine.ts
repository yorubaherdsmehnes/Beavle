/**
 * Standalone demo engine. No database, no server.
 *
 * It holds one demo project as a plain object and applies the same rules as the SiteOS database functions
 * (see supabase/migrations). Where a rule already exists as shared domain code, that code is reused:
 *   - payment moves:  evaluateTransition (paymentMachine.ts, parity-tested against the SQL)
 *   - schedule:       buildSchedule (schedule.ts)
 *   - estimate:       buildDemoEstimate (demoEstimate.ts)
 *   - contractor:     nextEvent (demoScript.ts)
 * Money is whole kobo. The audit log is append-only: this module only ever pushes to it, and the tamper
 * demonstration works on a copy.
 */
import { evaluateTransition } from "@/domains/siteos/paymentMachine";
import { buildSchedule } from "@/domains/siteos/schedule";
import { buildDemoEstimate } from "@/domains/siteos/demoEstimate";
import { isWholeKobo } from "@/domains/siteos/money";
import {
  computeRequestAmountKobo,
  nextEvent,
  type DemoScriptEvent,
  type DemoScriptStateView,
} from "@/domains/siteos/demoScript";
import type { PaymentAction, PaymentStatus, SiteosRole } from "@/domains/siteos/types";
import { sha256Hex } from "@/lib/siteos/sha256";
import type {
  RawDemoAuditEntry,
  RawDemoEvidence,
  RawDemoMilestone,
  RawDemoPayment,
  RawDemoProject,
  RawDemoWorkspaceResponse,
} from "@/lib/siteos/workspaceAdapter";

/** A rule said no. The message is plain language and safe to show to the visitor. */
export class DemoRuleError extends Error {}

export const DEMO_CONTRACTOR_ID = "00000000-0000-4000-8000-00000000c0de";
export const DEMO_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const DUPLICATE_REQUEST_WINDOW_MS = 15 * 60 * 1000;
const ZERO_HASH = "0".repeat(64);

let clock: () => number = () => Date.now();
/** Tests only. */
export function setEngineClock(fn: (() => number) | null): void {
  clock = fn ?? (() => Date.now());
}
const nowIso = () => new Date(clock()).toISOString();

// ---------------------------------------------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------------------------------------------

export interface EngineMilestone extends RawDemoMilestone {
  project_id: string;
  sort_order: number;
  duration_days: number;
  curing_days: number;
  weather_sensitive: boolean;
  person_days: number | null;
  crew_size: number | null;
  certified_by: string | null;
}

export interface EnginePayment extends RawDemoPayment {
  project_id: string;
  confirmed_at: string | null;
  updated_at: string;
}

export interface EngineEvidence extends RawDemoEvidence {
  project_id: string;
  sha256_hex: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
}

export interface DemoState {
  version: 1;
  idSalt: string;
  idCounter: number;
  projectId: string;
  ownerId: string;
  contractorId: string;
  session: {
    level: string;
    location: string;
    scriptStep: number;
    doneEvents: string[];
    createdAt: string;
    expiresAt: string;
  };
  project: RawDemoProject & { supervision_total_kobo: number; updated_at: string };
  baseline: {
    source_kind: string;
    baseline_total_kobo: number;
    supervision_kobo: number;
    stages: Array<{
      stage_code: string;
      title: string;
      base_kobo: number;
      supervision_kobo: number;
      planned_kobo: number;
    }>;
  };
  milestones: EngineMilestone[];
  payments: EnginePayment[];
  evidence: EngineEvidence[];
  audit: RawDemoAuditEntry[];
}

function newId(s: DemoState): string {
  s.idCounter += 1;
  return `${s.idSalt}-0000-4000-8000-${s.idCounter.toString(16).padStart(12, "0")}`;
}

function randomSalt(): string {
  const g = globalThis as { crypto?: { getRandomValues?: (a: Uint32Array) => Uint32Array } };
  if (g.crypto?.getRandomValues) {
    const a = new Uint32Array(1);
    g.crypto.getRandomValues(a);
    return a[0].toString(16).padStart(8, "0");
  }
  return Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, "0");
}

export function roleOf(s: DemoState, actorId: string): SiteosRole | null {
  if (actorId === s.ownerId) return "owner";
  if (actorId === s.contractorId) return "contractor";
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// Audit log (append-only, hash chained)
// ---------------------------------------------------------------------------------------------------------------

/** Stable JSON: keys sorted, so the same details always give the same fingerprint. */
export function canonicalJson(v: unknown): string {
  if (v === null || v === undefined) return "null";
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(",")}]`;
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v);
}

export function computeAuditHash(
  prevHash: string,
  e: Pick<RawDemoAuditEntry, "project_id" | "actor_id" | "actor_role" | "action" | "entity_type" | "entity_id">,
  detailsText: string,
): string {
  return sha256Hex(
    [prevHash, e.project_id, e.actor_id, e.actor_role, e.action, e.entity_type, e.entity_id, detailsText].join("|"),
  );
}

function appendAudit(
  s: DemoState,
  actorId: string,
  actorRole: string,
  action: string,
  entityType: string,
  entityId: string,
  details: Record<string, unknown>,
): void {
  const prev = s.audit.length ? s.audit[s.audit.length - 1].entry_hash : ZERO_HASH;
  const entry = {
    project_id: s.projectId,
    actor_id: actorId,
    actor_role: actorRole,
    action,
    entity_type: entityType,
    entity_id: entityId,
  };
  const hash = computeAuditHash(prev, entry, canonicalJson(details));
  s.audit.push({ seq: s.audit.length + 1, ...entry, details, prev_hash: prev, entry_hash: hash });
}

export interface ChainCheck {
  valid: boolean;
  checked: number;
  broken_at_seq: number | null;
  reason: string;
}

/** Walks the chain. With tamperSeq set, that one entry is altered IN A COPY of its details before checking. */
export function verifyChain(audit: ReadonlyArray<RawDemoAuditEntry>, tamperSeq = 0): ChainCheck {
  let prev = ZERO_HASH;
  let checked = 0;
  for (const r of audit) {
    checked += 1;
    const details: Record<string, unknown> =
      tamperSeq > 0 && r.seq === tamperSeq
        ? { ...(r.details ?? {}), _demo_tampered_copy: true }
        : { ...(r.details ?? {}) };
    if (r.prev_hash !== prev) {
      return { valid: false, checked, broken_at_seq: r.seq, reason: "The link to the previous entry does not match" };
    }
    if (r.entry_hash !== computeAuditHash(prev, r, canonicalJson(details))) {
      return { valid: false, checked, broken_at_seq: r.seq, reason: "The entry no longer matches its fingerprint" };
    }
    prev = r.entry_hash;
  }
  return { valid: true, checked, broken_at_seq: null, reason: "All entries match" };
}

// ---------------------------------------------------------------------------------------------------------------
// Rules (each mirrors one database function)
// ---------------------------------------------------------------------------------------------------------------

function milestoneOf(s: DemoState, id: string): EngineMilestone {
  const m = s.milestones.find((x) => x.id === id);
  if (!m) throw new DemoRuleError("Stage not found.");
  return m;
}

function nonRejectedEvidenceCount(s: DemoState, milestoneId: string): number {
  return s.evidence.filter((e) => e.milestone_id === milestoneId && e.review_status !== "rejected").length;
}

/** siteos_update_milestone_progress */
export function updateProgress(
  s: DemoState,
  actorId: string,
  milestoneId: string,
  progressPct: number,
  startDate: string | null = null,
  dueDate: string | null = null,
): EngineMilestone {
  const role = roleOf(s, actorId);
  const ms = milestoneOf(s, milestoneId);
  if (role !== "owner" && role !== "contractor") {
    throw new DemoRuleError(`Forbidden: role ${role ?? "none"} cannot update milestone progress`);
  }
  if (!Number.isInteger(progressPct) || progressPct < 0 || progressPct > 100) {
    throw new DemoRuleError("Progress must be between 0 and 100.");
  }
  let applied = Math.min(progressPct, 99);
  let status = applied > 0 ? "in_progress" : "pending";
  if (ms.status === "certified") {
    applied = 100;
    status = "certified";
  }
  ms.progress_pct = applied;
  ms.status = status;
  ms.start_date = startDate ?? ms.start_date;
  ms.due_date = dueDate ?? ms.due_date;
  appendAudit(s, actorId, role, "MILESTONE_PROGRESS_UPDATED", "siteos_milestones", ms.id, {
    requested_pct: progressPct,
    applied_pct: applied,
    status,
  });
  return ms;
}

/** siteos_submit_evidence */
export function submitEvidence(
  s: DemoState,
  actorId: string,
  milestoneId: string,
  storagePath: string,
  sha256: string,
  caption: string | null,
): EngineEvidence {
  const role = roleOf(s, actorId);
  if (role !== "owner" && role !== "contractor") {
    throw new DemoRuleError(`Forbidden: role ${role ?? "none"} cannot submit evidence`);
  }
  milestoneOf(s, milestoneId);
  const path = (storagePath ?? "").trim();
  if (!path) throw new DemoRuleError("A photo is required.");
  const sha = (sha256 ?? "").trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(sha)) throw new DemoRuleError("Invalid photo fingerprint.");
  if (s.evidence.some((e) => e.sha256_hex === sha)) {
    throw new DemoRuleError(`Duplicate evidence rejected: ${sha} already exists in project`);
  }
  const ev: EngineEvidence = {
    id: newId(s),
    project_id: s.projectId,
    milestone_id: milestoneId,
    uploaded_by: actorId,
    storage_path: path,
    photo_url: path.startsWith("demo/") ? `/siteos/demo-photos/${path.slice("demo/".length)}` : null,
    sha256_hex: sha,
    caption: caption && caption.trim() ? caption.trim() : null,
    review_status: "pending",
    review_note: null,
    reviewed_by: null,
    reviewed_at: null,
    has_gps: false,
    created_at: nowIso(),
  };
  s.evidence.push(ev);
  appendAudit(s, actorId, role, "EVIDENCE_SUBMITTED", "siteos_evidence", ev.id, {
    milestone_id: milestoneId,
    sha256_hex: sha,
    gps_accuracy_meters: null,
    gps_within_accuracy_threshold: false,
  });
  return ev;
}

/** siteos_review_evidence */
export function reviewEvidence(
  s: DemoState,
  actorId: string,
  evidenceId: string,
  decision: string,
  note: string | null,
): EngineEvidence {
  if (decision !== "approved" && decision !== "rejected") {
    throw new DemoRuleError("Choose whether to approve or reject the photo first.");
  }
  const ev = s.evidence.find((e) => e.id === evidenceId);
  if (!ev) throw new DemoRuleError("Photo not found.");
  const role = roleOf(s, actorId);
  if (role !== "owner") throw new DemoRuleError("Only the project owner can review photos.");
  const clean = note && note.trim() ? note.trim() : null;
  if (decision === "rejected" && !clean) {
    throw new DemoRuleError("Write a short note explaining why this photo is rejected.");
  }
  ev.review_status = decision;
  ev.review_note = clean;
  ev.reviewed_by = actorId;
  ev.reviewed_at = nowIso();
  appendAudit(s, actorId, role, "EVIDENCE_REVIEWED", "siteos_evidence", ev.id, { decision, note: clean });
  return ev;
}

/** siteos_create_payment_request (+ the duplicate guard trigger) */
export function createPaymentRequest(
  s: DemoState,
  actorId: string,
  milestoneId: string,
  amountKobo: number,
  note: string | null,
): EnginePayment {
  const role = roleOf(s, actorId);
  if (role !== "owner" && role !== "contractor") {
    throw new DemoRuleError(`Forbidden: role ${role ?? "none"} cannot create payment requests`);
  }
  if (!isWholeKobo(amountKobo) || amountKobo <= 0) {
    throw new DemoRuleError("The amount must be a whole number of kobo greater than zero.");
  }
  milestoneOf(s, milestoneId);
  const cutoff = clock() - DUPLICATE_REQUEST_WINDOW_MS;
  const dup = s.payments.some(
    (p) =>
      p.requested_by === actorId &&
      p.milestone_id === milestoneId &&
      p.amount_kobo === amountKobo &&
      !["REJECTED", "CANCELLED", "PAYMENT_CONFIRMED"].includes(p.status) &&
      Date.parse(p.created_at) > cutoff,
  );
  if (dup) {
    throw new DemoRuleError("You already made this exact request. Find it in the list instead of making it again.");
  }
  const t = nowIso();
  const pay: EnginePayment = {
    id: newId(s),
    project_id: s.projectId,
    milestone_id: milestoneId,
    requested_by: actorId,
    amount_kobo: amountKobo,
    status: "DRAFT",
    latest_note: note && note.trim() ? note.trim() : null,
    bank_reference: null,
    confirmed_at: null,
    created_at: t,
    updated_at: t,
  };
  s.payments.push(pay);
  appendAudit(s, actorId, role, "PAYMENT_DRAFT_CREATED", "siteos_payment_requests", pay.id, {
    milestone_id: milestoneId,
    amount_kobo: amountKobo,
    status: "DRAFT",
  });
  return pay;
}

/** siteos_transition_payment. The move itself is decided by the shared, parity-tested evaluateTransition. */
export function transitionPayment(
  s: DemoState,
  actorId: string,
  paymentId: string,
  action: string,
  note: string | null,
): EnginePayment {
  const pay = s.payments.find((p) => p.id === paymentId);
  if (!pay) throw new DemoRuleError("Payment request not found.");
  const ms = milestoneOf(s, pay.milestone_id);
  const role = roleOf(s, actorId);
  if (!role) throw new DemoRuleError("You are not a member of this project.");

  const clean = note && note.trim() ? note.trim() : null;
  const prevStatus = pay.status;
  const verdict = evaluateTransition({
    role,
    isRequester: pay.requested_by === actorId,
    status: prevStatus as PaymentStatus,
    action: action as PaymentAction,
    hasEvidence: nonRejectedEvidenceCount(s, pay.milestone_id) > 0,
    note: clean,
    amountKobo: pay.amount_kobo,
    remainingKobo: ms.planned_kobo - ms.committed_kobo - ms.confirmed_kobo,
  });
  if (!verdict.ok) throw new DemoRuleError(verdict.reason);

  const amount = pay.amount_kobo;
  if (action === "APPROVE") {
    ms.committed_kobo += amount;
    s.project.committed_kobo += amount;
  } else if (action === "CONFIRM") {
    ms.committed_kobo -= amount;
    ms.confirmed_kobo += amount;
    s.project.committed_kobo -= amount;
    s.project.confirmed_kobo += amount;
  } else if (action === "CANCEL" && prevStatus === "APPROVED_FOR_PAYMENT") {
    ms.committed_kobo -= amount;
    s.project.committed_kobo -= amount;
  }

  pay.status = verdict.next;
  pay.latest_note = clean ?? pay.latest_note;
  if (verdict.next === "PAYMENT_CONFIRMED") {
    pay.bank_reference = clean;
    pay.confirmed_at = nowIso();
  }
  pay.updated_at = nowIso();

  appendAudit(s, actorId, role, `PAYMENT_${action}`, "siteos_payment_requests", pay.id, {
    action,
    from_status: prevStatus,
    to_status: verdict.next,
    amount_kobo: amount,
    note: clean,
  });
  return pay;
}

/** siteos_certify_milestone */
export function certifyMilestone(s: DemoState, actorId: string, milestoneId: string): EngineMilestone {
  const ms = milestoneOf(s, milestoneId);
  const role = roleOf(s, actorId);
  if (role !== "owner") throw new DemoRuleError("Only the project owner can certify a stage as finished.");
  const count = nonRejectedEvidenceCount(s, milestoneId);
  if (count < 1) {
    throw new DemoRuleError("Cannot certify a stage at 100% without at least one photo that has not been rejected.");
  }
  ms.progress_pct = 100;
  ms.status = "certified";
  ms.certified_at = nowIso();
  ms.certified_by = actorId;
  appendAudit(s, actorId, role, "MILESTONE_CERTIFIED_100", "siteos_milestones", ms.id, {
    progress_pct: 100,
    status: "certified",
    evidence_count: count,
  });
  return ms;
}

/** siteos_edit_milestone_plan. The original baseline never changes. */
export function editMilestonePlan(
  s: DemoState,
  actorId: string,
  milestoneId: string,
  plannedKobo: number,
  startDate: string | null,
  dueDate: string | null,
  reason: string,
): EngineMilestone {
  const ms = milestoneOf(s, milestoneId);
  const role = roleOf(s, actorId);
  if (role !== "owner") throw new DemoRuleError("Only the project owner can change the plan.");
  const why = (reason ?? "").trim();
  if (!why) throw new DemoRuleError("Give a reason for the change.");
  if (!isWholeKobo(plannedKobo)) throw new DemoRuleError("The planned amount must be zero or more.");
  if (plannedKobo < ms.committed_kobo + ms.confirmed_kobo) {
    throw new DemoRuleError("The planned amount cannot be lower than what is already approved or paid on this stage.");
  }
  if (startDate && dueDate && dueDate < startDate) {
    throw new DemoRuleError("The end date must be on or after the start date.");
  }
  const old = ms.planned_kobo;
  ms.planned_kobo = plannedKobo;
  ms.start_date = startDate ?? ms.start_date;
  ms.due_date = dueDate ?? ms.due_date;
  s.project.planned_kobo = s.project.planned_kobo - old + plannedKobo;
  appendAudit(s, actorId, role, "PLAN_EDITED", "siteos_milestones", ms.id, {
    old_planned_kobo: old,
    new_planned_kobo: plannedKobo,
    start_date: ms.start_date,
    due_date: ms.due_date,
    reason: why,
  });
  return ms;
}

export interface ScheduleSettingsInput {
  start_date: string;
  weather_buffer_pct: number;
  rainy_months: number[];
  extra_holidays: string[];
}
export interface ScheduleStageInput {
  id: string;
  start_date: string | null;
  due_date: string | null;
  duration_days: number;
  curing_days: number;
  weather_sensitive: boolean;
}

/** siteos_save_schedule. Certified stages keep their dates. */
export function saveSchedule(
  s: DemoState,
  actorId: string,
  settings: ScheduleSettingsInput,
  stages: ScheduleStageInput[],
): void {
  const role = roleOf(s, actorId);
  if (role !== "owner") throw new DemoRuleError("Only the project owner can plan the schedule.");
  if (!stages.length) throw new DemoRuleError("Add the working days for each stage.");
  if (!settings.start_date) throw new DemoRuleError("Choose the date work starts.");
  const buffer = settings.weather_buffer_pct;
  if (!Number.isFinite(buffer) || buffer < 0 || buffer > 100) {
    throw new DemoRuleError("The weather buffer must be between 0 and 100 percent.");
  }
  if (settings.rainy_months.some((m) => !Number.isInteger(m) || m < 1 || m > 12)) {
    throw new DemoRuleError("Rainy months must be numbers from 1 to 12.");
  }
  const holidays = Array.from(new Set(settings.extra_holidays)).sort();
  if (holidays.length > 100) throw new DemoRuleError("Too many extra holidays (100 at most).");

  let scheduled = 0;
  for (const st of stages) {
    const ms = s.milestones.find((m) => m.id === st.id);
    if (!ms) throw new DemoRuleError("A stage in the schedule does not belong to this project.");
    if (ms.status === "certified") continue;
    if (!st.start_date || !st.due_date || st.due_date < st.start_date) {
      throw new DemoRuleError(`Stage "${ms.title}" needs a valid start and end date.`);
    }
    if (!Number.isInteger(st.duration_days) || st.duration_days < 1 || st.duration_days > 3650) {
      throw new DemoRuleError(`Stage "${ms.title}" needs between 1 and 3650 working days.`);
    }
    if (!Number.isInteger(st.curing_days) || st.curing_days < 0 || st.curing_days > 60) {
      throw new DemoRuleError("Curing days must be between 0 and 60.");
    }
    ms.start_date = st.start_date;
    ms.due_date = st.due_date;
    ms.duration_days = st.duration_days;
    ms.curing_days = st.curing_days;
    ms.weather_sensitive = st.weather_sensitive;
    scheduled += 1;
  }
  s.project.schedule_start = settings.start_date;
  s.project.rainy_months = [...settings.rainy_months];
  s.project.weather_buffer_pct = buffer;
  s.project.extra_holidays = holidays;
  const finish = s.milestones.map((m) => m.due_date).filter((d): d is string => !!d).sort().pop() ?? null;
  appendAudit(s, actorId, role, "SCHEDULE_SAVED", "siteos_projects", s.projectId, {
    start_date: settings.start_date,
    finish_date: finish,
    stages_scheduled: scheduled,
    weather_buffer_pct: buffer,
    extra_holidays: holidays,
  });
}

/** Owner adds a holiday; the schedule is rebuilt, certified stages stay fixed. */
export function addHoliday(s: DemoState, actorId: string, holidayDate: string): { extraHolidays: string[]; finish: string | null } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(holidayDate) || Number.isNaN(Date.parse(holidayDate))) {
    throw new DemoRuleError("Enter a valid holiday date in YYYY-MM-DD format.");
  }
  const current = s.project.extra_holidays ?? [];
  const next = current.includes(holidayDate) ? current : [...current, holidayDate].sort();
  const settings: ScheduleSettingsInput = {
    start_date: s.project.schedule_start ?? nowIso().slice(0, 10),
    weather_buffer_pct: Number(s.project.weather_buffer_pct ?? 15),
    rainy_months: s.project.rainy_months ?? [4, 5, 6, 7, 8, 9, 10],
    extra_holidays: next,
  };
  const built = buildSchedule(
    s.milestones.map((m) => ({
      id: m.id,
      durationDays: m.duration_days,
      curingDays: m.curing_days,
      weatherSensitive: m.weather_sensitive,
      fixed: m.status === "certified" && m.start_date && m.due_date ? { start: m.start_date, due: m.due_date } : undefined,
    })),
    {
      startDate: settings.start_date,
      rainyMonths: settings.rainy_months,
      weatherBufferPct: settings.weather_buffer_pct,
      extraHolidays: next,
    },
  );
  const byId = new Map(built.stages.map((x) => [x.id, x]));
  saveSchedule(
    s,
    actorId,
    settings,
    s.milestones.map((m) => {
      const c = byId.get(m.id);
      return {
        id: m.id,
        start_date: m.status === "certified" ? m.start_date : c?.start ?? m.start_date,
        due_date: m.status === "certified" ? m.due_date : c?.due ?? m.due_date,
        duration_days: m.duration_days,
        curing_days: m.curing_days,
        weather_sensitive: m.weather_sensitive,
      };
    }),
  );
  return { extraHolidays: next, finish: built.finish };
}

// ---------------------------------------------------------------------------------------------------------------
// Creating a project (siteos_create_project_from_begin + schedule), then the simulated contractor
// ---------------------------------------------------------------------------------------------------------------

export function defaultNextMondayIso(from: Date = new Date(clock())): string {
  const day = from.getUTCDay();
  const daysUntilMonday = day === 1 ? 7 : (8 - day) % 7 || 7;
  return new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate() + daysUntilMonday))
    .toISOString()
    .slice(0, 10);
}

export interface CreateDemoOptions {
  level?: unknown;
  location?: unknown;
  startDate?: string | null;
  /** Tests only: fixes the ids so runs are repeatable. */
  idSalt?: string;
}

export function createDemoState(opts: CreateDemoOptions = {}): { state: DemoState; runner: RunnerResult } {
  const estimate = buildDemoEstimate(opts.level, opts.location);
  const startDate =
    typeof opts.startDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(opts.startDate)
      ? opts.startDate
      : defaultNextMondayIso();
  const t = nowIso();

  const s: DemoState = {
    version: 1,
    idSalt: opts.idSalt ?? randomSalt(),
    idCounter: 0,
    projectId: "",
    ownerId: "",
    contractorId: DEMO_CONTRACTOR_ID,
    session: {
      level: estimate.level,
      location: estimate.location.key,
      scriptStep: 0,
      doneEvents: [],
      createdAt: t,
      expiresAt: new Date(clock() + DEMO_TTL_MS).toISOString(),
    },
    project: {} as DemoState["project"],
    baseline: { source_kind: "begin_handoff", baseline_total_kobo: 0, supervision_kobo: 0, stages: [] },
    milestones: [],
    payments: [],
    evidence: [],
    audit: [],
  };
  s.projectId = newId(s);
  s.ownerId = newId(s);

  const input = estimate.beginInput as {
    supervision_total_kobo: number;
    stages: Array<{
      code: string;
      title: string;
      trade: string;
      amount_kobo: number;
      supervision_kobo: number;
      duration_days: number;
      curing_days: number;
      weather_sensitive: boolean;
      person_days: number;
      crew_size: number;
    }>;
  };

  // Same check as the database: explicit supervision shares must add up to the supervision total.
  const supSum = input.stages.reduce((a, x) => a + x.supervision_kobo, 0);
  if (supSum !== input.supervision_total_kobo) {
    throw new DemoRuleError("The supervision shares must add up to the supervision total.");
  }

  let total = 0;
  input.stages.forEach((st, i) => {
    const planned = st.amount_kobo + st.supervision_kobo;
    total += planned;
    s.milestones.push({
      id: newId(s),
      project_id: s.projectId,
      sort_order: i + 1,
      stage_code: st.code,
      title: st.title,
      trade: st.trade,
      planned_kobo: planned,
      supervision_kobo: st.supervision_kobo,
      committed_kobo: 0,
      confirmed_kobo: 0,
      progress_pct: 0,
      status: "pending",
      start_date: null,
      due_date: null,
      certified_at: null,
      certified_by: null,
      duration_days: st.duration_days,
      curing_days: st.curing_days,
      weather_sensitive: st.weather_sensitive,
      person_days: st.person_days,
      crew_size: st.crew_size,
    });
    s.baseline.stages.push({
      stage_code: st.code,
      title: st.title,
      base_kobo: st.amount_kobo,
      supervision_kobo: st.supervision_kobo,
      planned_kobo: planned,
    });
  });
  s.baseline.baseline_total_kobo = total;
  s.baseline.supervision_kobo = supSum;

  s.project = {
    id: s.projectId,
    owner_id: s.ownerId,
    title: estimate.title,
    location_label: estimate.location.locationLabel,
    status: "active",
    planned_kobo: total,
    committed_kobo: 0,
    confirmed_kobo: 0,
    supervision_total_kobo: supSum,
    created_at: t,
    updated_at: t,
    schedule_start: null,
    rainy_months: null,
    weather_buffer_pct: null,
    extra_holidays: null,
  };

  appendAudit(s, s.ownerId, "owner", "PROJECT_CREATED_FROM_BEGIN", "siteos_projects", s.projectId, {
    title: estimate.title,
    planned_kobo: total,
    supervision_kobo: supSum,
    milestone_count: input.stages.length,
  });

  const built = buildSchedule(
    s.milestones.map((m) => ({
      id: m.id,
      durationDays: m.duration_days,
      curingDays: m.curing_days,
      weatherSensitive: m.weather_sensitive,
    })),
    {
      startDate,
      rainyMonths: estimate.location.rainyMonths,
      weatherBufferPct: estimate.location.weatherBufferPct,
      extraHolidays: [],
    },
  );
  const byId = new Map(built.stages.map((x) => [x.id, x]));
  saveSchedule(
    s,
    s.ownerId,
    {
      start_date: startDate,
      weather_buffer_pct: estimate.location.weatherBufferPct,
      rainy_months: estimate.location.rainyMonths,
      extra_holidays: [],
    },
    s.milestones.map((m) => ({
      id: m.id,
      start_date: byId.get(m.id)?.start ?? startDate,
      due_date: byId.get(m.id)?.due ?? startDate,
      duration_days: m.duration_days,
      curing_days: m.curing_days,
      weather_sensitive: m.weather_sensitive,
    })),
  );

  const runner = runScript(s);
  return { state: s, runner };
}

// ---------------------------------------------------------------------------------------------------------------
// The simulated contractor. It acts only through the rules above, exactly as the real contractor account would.
// ---------------------------------------------------------------------------------------------------------------

export interface RunnerResult {
  ranEvents: string[];
  scriptStep: number;
  doneEvents: string[];
  error?: string;
}

function scriptView(s: DemoState): DemoScriptStateView {
  return {
    scriptStep: s.session.scriptStep,
    doneEvents: [...s.session.doneEvents],
    milestones: s.milestones.map((m) => ({
      id: m.id,
      stage_code: m.stage_code,
      status: m.status,
      progress_pct: m.progress_pct,
      planned_kobo: m.planned_kobo,
      supervision_kobo: m.supervision_kobo,
      committed_kobo: m.committed_kobo,
      confirmed_kobo: m.confirmed_kobo,
    })),
    payments: s.payments.map((p) => ({
      id: p.id,
      milestone_id: p.milestone_id,
      amount_kobo: p.amount_kobo,
      status: p.status,
      latest_note: p.latest_note,
    })),
    evidence: s.evidence.map((e) => ({
      id: e.id,
      milestone_id: e.milestone_id,
      review_status: e.review_status,
      storage_path: e.storage_path,
    })),
  };
}

function executeEvent(s: DemoState, ev: DemoScriptEvent): void {
  const c = s.contractorId;
  const ms = s.milestones.find((m) => m.stage_code === ev.stageCode);
  if (!ms) throw new DemoRuleError(`Stage ${ev.stageCode} was not found on this demo project.`);

  updateProgress(s, c, ms.id, ev.progressPct);

  ev.photos.forEach((photo, i) => {
    const path = `demo/${photo.file}`;
    submitEvidence(s, c, ms.id, path, sha256Hex(`${s.projectId}:${ev.id}:${i}:${path}`), photo.caption);
  });

  if (ev.requestPct > 0) {
    // Withdraw a sent-back request before asking again, so it does not stay open.
    for (const old of s.payments.filter((p) => p.milestone_id === ms.id && p.status === "MORE_INFO_REQUIRED")) {
      transitionPayment(s, c, old.id, "CANCEL", "Replaced by a new request");
    }
    const amount = computeRequestAmountKobo(ms.planned_kobo, ev.requestPct);
    const draft = createPaymentRequest(s, c, ms.id, amount, ev.note);
    transitionPayment(s, c, draft.id, "SUBMIT", ev.note);
  }
}

/** Plays every contractor update that is due. Each update is all-or-nothing: if a rule stops it, nothing from it is kept. */
export function runScript(s: DemoState): RunnerResult {
  const ranEvents: string[] = [];
  for (let guard = 0; guard < 16; guard += 1) {
    const ev = nextEvent(scriptView(s));
    if (!ev || s.session.doneEvents.includes(ev.id)) break;

    const draft: DemoState = JSON.parse(JSON.stringify(s)) as DemoState; // state is plain JSON; works in older phone browsers
    try {
      draft.session.doneEvents.push(ev.id);
      executeEvent(draft, ev);
      if (!ev.isFollowUp && ev.stepIndex > draft.session.scriptStep) draft.session.scriptStep = ev.stepIndex;
    } catch (err) {
      return {
        ranEvents,
        scriptStep: s.session.scriptStep,
        doneEvents: [...s.session.doneEvents],
        error: err instanceof Error ? err.message : "The simulated contractor hit a rule check and stopped.",
      };
    }
    Object.assign(s, draft);
    ranEvents.push(ev.id);
  }
  return { ranEvents, scriptStep: s.session.scriptStep, doneEvents: [...s.session.doneEvents] };
}

// ---------------------------------------------------------------------------------------------------------------
// What the screens read
// ---------------------------------------------------------------------------------------------------------------

export function toWorkspace(s: DemoState, runnerError: string | null = null): RawDemoWorkspaceResponse {
  return {
    me: s.ownerId,
    names: { [s.ownerId]: "You", [s.contractorId]: "Demo contractor (simulated)" },
    role: "owner",
    project: { ...s.project },
    baseline: {
      stages: s.baseline.stages.map((b) => ({
        stage_code: b.stage_code,
        planned_kobo: b.planned_kobo,
        supervision_kobo: b.supervision_kobo,
      })),
    },
    milestones: s.milestones.map((m) => ({ ...m })),
    payments: s.payments.map((p) => ({ ...p })),
    evidence: s.evidence.map((e) => {
      // The fingerprint is internal; the screens only need the photo and its review.
      const { sha256_hex: _sha, ...rest } = e;
      void _sha;
      return { ...rest };
    }),
    audit: s.audit.map((a) => ({ ...a })),
    demo: {
      level: s.session.level,
      location: s.session.location,
      scriptStep: s.session.scriptStep,
      doneEvents: [...s.session.doneEvents],
      runnerError,
      expiresAt: s.session.expiresAt,
    },
  };
}

export function isExpired(s: DemoState): boolean {
  return Date.parse(s.session.expiresAt) <= clock();
}
