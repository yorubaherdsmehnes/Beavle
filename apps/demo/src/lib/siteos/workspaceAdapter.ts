import { publicError } from "@/lib/errors/client";
import { formatKobo } from "@/domains/siteos/money";

export type DemoStatusChipLabel =
  | "Not started"
  | "In progress"
  | "Waiting for you"
  | "Certified"
  | "Paid";

export interface RawDemoMilestone {
  id: string;
  sort_order?: number;
  stage_code: string;
  title: string;
  trade?: string | null;
  planned_kobo: number;
  supervision_kobo: number;
  committed_kobo: number;
  confirmed_kobo: number;
  progress_pct: number;
  status: "pending" | "in_progress" | "certified" | "completed" | string;
  start_date: string | null;
  due_date: string | null;
  certified_at: string | null;
  duration_days?: number;
  curing_days?: number;
  weather_sensitive?: boolean;
}

export interface RawDemoPayment {
  id: string;
  milestone_id: string;
  requested_by: string;
  amount_kobo: number;
  status: string;
  latest_note: string | null;
  bank_reference: string | null;
  created_at: string;
  updated_at?: string | null;
}

export interface RawDemoEvidence {
  id: string;
  milestone_id: string;
  uploaded_by: string;
  storage_path: string;
  photo_url: string | null;
  caption: string | null;
  review_status: "pending" | "approved" | "rejected" | string;
  review_note: string | null;
  has_gps?: boolean;
  created_at: string;
}

export interface RawDemoProject {
  id: string;
  owner_id: string;
  title: string;
  location_label: string;
  status: string;
  planned_kobo: number;
  committed_kobo: number;
  confirmed_kobo: number;
  created_at: string;
  schedule_start: string | null;
  rainy_months: number[] | null;
  weather_buffer_pct: number | null;
  extra_holidays: string[] | null;
}

export interface RawDemoAuditEntry {
  seq: number;
  project_id: string;
  actor_id: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: Record<string, unknown> | null;
  prev_hash: string;
  entry_hash: string;
}

export interface RawDemoWorkspaceResponse {
  me: string;
  names: Record<string, string>;
  role: string;
  project: RawDemoProject;
  baseline: {
    stages?: Array<{
      stage_code?: string;
      code?: string;
      planned_kobo?: number;
      supervision_kobo?: number;
    }>;
  } | null;
  milestones: RawDemoMilestone[];
  payments: RawDemoPayment[];
  evidence: RawDemoEvidence[];
  audit: RawDemoAuditEntry[];
  demo: {
    level: string;
    location: string;
    scriptStep: number;
    doneEvents: string[];
    runnerError: string | null;
    expiresAt: string;
  };
}

export interface AdaptedStage {
  id: string;
  sortOrder: number;
  code: string;
  title: string;
  trade: string;
  plannedKobo: number;
  supervisionKobo: number;
  stageTotalKobo: number;
  committedKobo: number;
  confirmedKobo: number;
  remainingKobo: number;
  originalPlannedKobo: number;
  progressPct: number;
  dbStatus: string;
  chipLabel: DemoStatusChipLabel;
  startDate: string | null;
  dueDate: string | null;
  certifiedAt: string | null;
  durationDays: number;
  curingDays: number;
  weatherSensitive: boolean;
  payments: RawDemoPayment[];
  evidence: RawDemoEvidence[];
  hasNonRejectedPhoto: boolean;
  pendingPhotosCount: number;
  allPhotosRejected: boolean;
  activePayment: RawDemoPayment | null;
  approvedUnpaidPayment: RawDemoPayment | null;
}

export interface NextStepFact {
  label: string;
  value: string;
}

export interface NextStepAction {
  sentence: string;
  /** Short headline for the card, e.g. "Review payment request". */
  title?: string;
  /** Key details shown as small label/value pairs under the headline. */
  facts?: NextStepFact[];
  buttonLabel: string;
  href: string;
  stageCode: string | null;
}

export interface AdaptedWorkspace {
  projectId: string;
  title: string;
  locationLabel: string;
  scheduleStart: string | null;
  rainyMonths: number[];
  weatherBufferPct: number;
  extraHolidays: string[];
  plannedKobo: number;
  committedKobo: number;
  confirmedKobo: number;
  remainingProjectKobo: number;
  overallPct: number;
  plannedFinishDate: string | null;
  stages: AdaptedStage[];
  payments: RawDemoPayment[];
  evidence: RawDemoEvidence[];
  audit: Array<{
    seq: number;
    actorLabel: string;
    actorRole: string;
    action: string;
    entityType: string;
    summary: string;
    prevHash: string;
    entryHash: string;
  }>;
  nextStep: NextStepAction;
  allStagesCertifiedAndPaid: boolean;
  scriptStep: number;
  runnerError: string | null;
  expiresAt: string;
}

function computeChipLabel(
  dbStatus: string,
  progressPct: number,
  payments: RawDemoPayment[],
  evidence: RawDemoEvidence[],
): DemoStatusChipLabel {
  const hasPaid = payments.some((p) => p.status === "PAYMENT_CONFIRMED");
  if (dbStatus === "completed" || (dbStatus === "certified" && hasPaid && payments.every((p) => p.status !== "APPROVED_FOR_PAYMENT"))) {
    return hasPaid && dbStatus === "certified" ? "Certified" : "Paid";
  }
  if (dbStatus === "certified") {
    return "Certified";
  }
  const hasWaitingPayment = payments.some(
    (p) => p.status === "SUBMITTED" || p.status === "APPROVED_FOR_PAYMENT",
  );
  const hasPendingPhoto = evidence.some((e) => e.review_status === "pending");
  if (hasWaitingPayment || hasPendingPhoto) {
    return "Waiting for you";
  }
  if (progressPct > 0 || dbStatus === "in_progress" || payments.length > 0 || evidence.length > 0) {
    return "In progress";
  }
  return "Not started";
}

function formatAuditSummary(entry: RawDemoAuditEntry): string {
  const details = entry.details ?? {};
  const reason = typeof details.reason === "string" ? details.reason : null;
  const note = typeof details.note === "string" ? details.note : null;
  const pct = typeof details.progress_pct === "number" ? `${details.progress_pct}%` : null;
  const amount =
    typeof details.amount_kobo === "number" ? formatKobo(details.amount_kobo) : null;
  const parts = [entry.action.replace(/_/g, " ")];
  if (pct) parts.push(`progress ${pct}`);
  if (amount) parts.push(amount);
  if (reason) parts.push(`reason: ${reason}`);
  else if (note) parts.push(`note: ${note}`);
  return parts.join(" · ");
}

export function adaptWorkspace(raw: RawDemoWorkspaceResponse): AdaptedWorkspace {
  const baselineMap = new Map<string, number>();
  for (const b of raw.baseline?.stages ?? []) {
    const code = b.stage_code ?? b.code;
    if (code && typeof b.planned_kobo === "number") {
      baselineMap.set(code, b.planned_kobo);
    }
  }

  const stages: AdaptedStage[] = [...(raw.milestones ?? [])]
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((m, idx) => {
      const msPayments = (raw.payments ?? []).filter((p) => p.milestone_id === m.id);
      const msEvidence = (raw.evidence ?? []).filter((e) => e.milestone_id === m.id);
      const plannedKobo = Number(m.planned_kobo ?? 0);
      const supervisionKobo = Number(m.supervision_kobo ?? 0);
      const committedKobo = Number(m.committed_kobo ?? 0);
      const confirmedKobo = Number(m.confirmed_kobo ?? 0);
      const stageTotalKobo = plannedKobo;
      const remainingKobo = Math.max(0, stageTotalKobo - committedKobo - confirmedKobo);
      const cappedProgress = Number(m.progress_pct ?? 0);
      const hasNonRejectedPhoto = msEvidence.some((e) => e.review_status !== "rejected");
      const pendingPhotosCount = msEvidence.filter((e) => e.review_status === "pending").length;
      const allPhotosRejected =
        msEvidence.length > 0 && msEvidence.every((e) => e.review_status === "rejected");

      const approvedUnpaidPayment =
        msPayments.find((p) => p.status === "APPROVED_FOR_PAYMENT") ?? null;
      const activePayment =
        approvedUnpaidPayment ??
        msPayments.find((p) => p.status === "SUBMITTED") ??
        msPayments.find((p) => p.status === "MORE_INFO_REQUIRED") ??
        msPayments.find((p) => p.status === "REJECTED") ??
        msPayments[msPayments.length - 1] ??
        null;

      return {
        id: m.id,
        sortOrder: m.sort_order ?? idx + 1,
        code: m.stage_code,
        title: m.title,
        trade: m.trade ?? m.title,
        plannedKobo,
        supervisionKobo,
        stageTotalKobo,
        committedKobo,
        confirmedKobo,
        remainingKobo,
        originalPlannedKobo: baselineMap.get(m.stage_code) ?? stageTotalKobo,
        progressPct: cappedProgress,
        dbStatus: m.status,
        chipLabel: computeChipLabel(m.status, cappedProgress, msPayments, msEvidence),
        startDate: m.start_date,
        dueDate: m.due_date,
        certifiedAt: m.certified_at,
        durationDays: Number(m.duration_days ?? 1),
        curingDays: Number(m.curing_days ?? 0),
        weatherSensitive: Boolean(m.weather_sensitive),
        payments: msPayments,
        evidence: msEvidence,
        hasNonRejectedPhoto,
        pendingPhotosCount,
        allPhotosRejected,
        activePayment,
        approvedUnpaidPayment,
      };
    });

  const weight = stages.reduce((a, s) => a + s.durationDays, 0) || 1;
  const overallPct = Math.round(stages.reduce((a, s) => a + s.progressPct * s.durationDays, 0) / weight);

  const plannedKobo = Number(raw.project?.planned_kobo ?? 0);
  const committedKobo = Number(raw.project?.committed_kobo ?? 0);
  const confirmedKobo = Number(raw.project?.confirmed_kobo ?? 0);
  const remainingProjectKobo = Math.max(0, plannedKobo - committedKobo - confirmedKobo);

  const dueDates = stages
    .map((s) => s.dueDate)
    .filter((d): d is string => Boolean(d))
    .sort();
  const plannedFinishDate = dueDates.length > 0 ? dueDates[dueDates.length - 1] : null;

  const allStagesCertifiedAndPaid =
    stages.length === 6 &&
    stages.every(
      (s) =>
        (s.dbStatus === "certified" || s.dbStatus === "completed") &&
        s.committedKobo === 0 &&
        s.confirmedKobo > 0,
    );

  let nextStep: NextStepAction = {
    sentence: "All six stages are certified and paid. Review your project wrap-up.",
    title: "All six stages are certified and paid",
    facts: [],
    buttonLabel: "Open wrap-up",
    href: "/siteos/project/wrap-up",
    stageCode: null,
  };

  const stageToRecord = stages.find((s) => Boolean(s.approvedUnpaidPayment));
  const stageToReviewPayment = stages.find(
    (s) => s.activePayment && s.activePayment.status === "SUBMITTED",
  );
  const stageToCertify = stages.find(
    (s) =>
      s.dbStatus !== "certified" &&
      s.dbStatus !== "completed" &&
      s.progressPct >= 99 &&
      s.hasNonRejectedPhoto &&
      !s.approvedUnpaidPayment &&
      !s.payments.some((p) => p.status === "SUBMITTED"),
  );
  const stageToReviewPhotos = stages.find((s) => s.pendingPhotosCount > 0);
  const stageWaitingReplacement = stages.find((s) => s.allPhotosRejected);

  if (stageToRecord && stageToRecord.approvedUnpaidPayment) {
    nextStep = {
      sentence: `Record your payment: ${formatKobo(stageToRecord.approvedUnpaidPayment.amount_kobo)}. Enter the bank reference.`,
      title: "Record your payment",
      facts: [
        { label: "Amount", value: formatKobo(stageToRecord.approvedUnpaidPayment.amount_kobo) },
        { label: "Stage", value: stageToRecord.trade },
        { label: "Needed", value: "Bank reference" },
      ],
      buttonLabel: "Record payment",
      href: `/siteos/project/stage/${stageToRecord.code.toLowerCase()}#record`,
      stageCode: stageToRecord.code,
    };
  } else if (stageToReviewPayment && stageToReviewPayment.activePayment) {
    nextStep = {
      sentence: `Review the contractor's payment request: ${formatKobo(stageToReviewPayment.activePayment.amount_kobo)} for ${stageToReviewPayment.trade}. ${stageToReviewPayment.evidence.length} photos attached.`,
      title: "Review payment request",
      facts: [
        { label: "Amount", value: formatKobo(stageToReviewPayment.activePayment.amount_kobo) },
        { label: "Stage", value: stageToReviewPayment.trade },
        { label: "Photos", value: `${stageToReviewPayment.evidence.length} attached` },
      ],
      buttonLabel: "Review request",
      href: `/siteos/project/stage/${stageToReviewPayment.code.toLowerCase()}#payment`,
      stageCode: stageToReviewPayment.code,
    };
  } else if (stageToCertify) {
    nextStep = {
      sentence: `${stageToCertify.trade} is at ${stageToCertify.progressPct}%. Certify it as finished.`,
      title: `Certify ${stageToCertify.trade}`,
      facts: [
        { label: "Progress", value: `${stageToCertify.progressPct}%` },
        { label: "Needed", value: "Your sign-off" },
      ],
      buttonLabel: "Certify stage",
      href: `/siteos/project/stage/${stageToCertify.code.toLowerCase()}#certify`,
      stageCode: stageToCertify.code,
    };
  } else if (stageToReviewPhotos) {
    nextStep = {
      sentence: `Review ${stageToReviewPhotos.pendingPhotosCount} new photos on ${stageToReviewPhotos.trade}.`,
      title: "Review new photos",
      facts: [
        { label: "Stage", value: stageToReviewPhotos.trade },
        { label: "Photos", value: `${stageToReviewPhotos.pendingPhotosCount} new` },
      ],
      buttonLabel: "Review photos",
      href: `/siteos/project/stage/${stageToReviewPhotos.code.toLowerCase()}#photos`,
      stageCode: stageToReviewPhotos.code,
    };
  } else if (stageWaitingReplacement) {
    nextStep = {
      sentence: `Waiting for the contractor to add a photo on ${stageWaitingReplacement.trade}.`,
      title: "Waiting for the contractor",
      facts: [
        { label: "Stage", value: stageWaitingReplacement.trade },
        { label: "Needed", value: "A new photo" },
      ],
      buttonLabel: "Open stage",
      href: `/siteos/project/stage/${stageWaitingReplacement.code.toLowerCase()}#photos`,
      stageCode: stageWaitingReplacement.code,
    };
  } else if (!allStagesCertifiedAndPaid) {
    const firstOpen = stages.find((s) => s.dbStatus !== "certified" && s.dbStatus !== "completed") ?? stages[0];
    if (firstOpen) {
      nextStep = {
        sentence: `Follow progress on ${firstOpen.trade} (${firstOpen.progressPct}%).`,
      title: "Follow progress",
      facts: [
          { label: "Stage", value: firstOpen.trade },
          { label: "Progress", value: `${firstOpen.progressPct}%` },
        ],
        buttonLabel: "Open stage",
        href: `/siteos/project/stage/${firstOpen.code.toLowerCase()}`,
        stageCode: firstOpen.code,
      };
    }
  }

  const audit = (raw.audit ?? []).map((entry) => {
    const actorLabel =
      entry.actor_id === raw.me
        ? "You"
        : raw.names?.[entry.actor_id] ??
          (entry.actor_role === "contractor" ? "Demo contractor (simulated)" : "Project member");
    return {
      seq: entry.seq,
      actorLabel,
      actorRole: entry.actor_role,
      action: entry.action,
      entityType: entry.entity_type,
      summary: formatAuditSummary(entry),
      prevHash: entry.prev_hash,
      entryHash: entry.entry_hash,
    };
  });

  return {
    projectId: raw.project.id,
    title: raw.project.title,
    locationLabel: raw.project.location_label,
    scheduleStart: raw.project.schedule_start,
    rainyMonths: Array.isArray(raw.project.rainy_months) ? raw.project.rainy_months : [],
    weatherBufferPct: Number(raw.project.weather_buffer_pct ?? 15),
    extraHolidays: Array.isArray(raw.project.extra_holidays) ? raw.project.extra_holidays : [],
    plannedKobo,
    committedKobo,
    confirmedKobo,
    remainingProjectKobo,
    overallPct,
    plannedFinishDate,
    stages,
    payments: raw.payments ?? [],
    evidence: raw.evidence ?? [],
    audit,
    nextStep,
    allStagesCertifiedAndPaid,
    scriptStep: raw.demo?.scriptStep ?? 0,
    runnerError: raw.demo?.runnerError ? publicError(raw.demo.runnerError, "siteos/runner") : null,
    expiresAt: raw.demo?.expiresAt ?? "",
  };
}
