import type { StageCode } from "@/domains/siteos/beginMapping";

export interface DemoPhotoSpec {
  file: string;
  caption: string;
}

export interface DemoScriptEvent {
  id: string;
  stepIndex: number;
  stageCode: StageCode;
  progressPct: number;
  photos: DemoPhotoSpec[];
  requestPct: number;
  note: string;
  isFollowUp?: boolean;
  requiresCertifiedStage?: StageCode;
}

export interface DemoScriptStateView {
  scriptStep: number;
  doneEvents: string[];
  milestones: Array<{
    id: string;
    stage_code: string;
    status: string;
    progress_pct: number;
    planned_kobo: number;
    supervision_kobo: number;
    committed_kobo: number;
    confirmed_kobo: number;
  }>;
  payments: Array<{
    id: string;
    milestone_id: string;
    amount_kobo: number;
    status: string;
    latest_note?: string | null;
  }>;
  evidence: Array<{
    id: string;
    milestone_id: string;
    review_status: string;
    storage_path: string;
  }>;
}

// Stages whose demo photos are real .jpg files; the other stages still use the drawn .svg scenes.
const REAL_PHOTO_STAGES: ReadonlySet<string> = new Set(["SUB", "SUP"]);

export const DEMO_SCRIPT_EVENTS: ReadonlyArray<DemoScriptEvent> = [
  {
    id: "EV_1A_SUB_50",
    stepIndex: 1,
    stageCode: "SUB",
    progressPct: 60,
    photos: [
      { file: "sub-1.jpg", caption: "Substructure: strip foundation trench, north side" },
      { file: "sub-2.jpg", caption: "Substructure: reinforcement cage and blinding" },
      { file: "sub-3.jpg", caption: "Substructure: foundation footing pour" },
    ],
    requestPct: 50,
    note: "Demo contractor (simulated): Substructure 60% complete; first 50% milestone request.",
  },
  {
    id: "EV_1B_SUB_99",
    stepIndex: 2,
    stageCode: "SUB",
    progressPct: 99,
    photos: [
      { file: "sub-4.jpg", caption: "Substructure: blockwork plinth to DPC" },
      { file: "sub-5.jpg", caption: "Substructure: hardcore fill and slab preparation" },
    ],
    requestPct: 50,
    note: "Demo contractor (simulated): Substructure at 99%; final 50% request ready for certification.",
  },
  {
    id: "EV_2A_SUP_45",
    stepIndex: 3,
    stageCode: "SUP",
    progressPct: 45,
    photos: [
      { file: "sup-1.jpg", caption: "Superstructure: ground columns and tie beams" },
      { file: "sup-2.jpg", caption: "Superstructure: block walls up to lintel level" },
      { file: "sup-3.jpg", caption: "Superstructure: formwork deck before slab pour" },
    ],
    requestPct: 50,
    note: "Demo contractor (simulated): Superstructure 45%; first 50% request.",
    requiresCertifiedStage: "SUB",
  },
  {
    id: "EV_2B_SUP_CAP_60",
    stepIndex: 4,
    stageCode: "SUP",
    progressPct: 99,
    photos: [
      { file: "sup-4.jpg", caption: "Superstructure: upper walling and gable blocks" },
      { file: "sup-5.jpg", caption: "Superstructure: ring beam finished" },
    ],
    requestPct: 60,
    note: "Demo contractor (simulated): Superstructure at 99%; requesting 60% of stage budget.",
  },
  {
    id: "EV_3_ROF_100",
    stepIndex: 5,
    stageCode: "ROF",
    progressPct: 99,
    photos: [
      { file: "rof-1.svg", caption: "Roof sheets, north side only" },
    ],
    requestPct: 100,
    note: "Demo contractor (simulated): Roof sheets on north side at 99%; requesting 100%.",
    requiresCertifiedStage: "SUP",
  },
  {
    id: "EV_4_MEP_100",
    stepIndex: 6,
    stageCode: "MEP",
    progressPct: 99,
    photos: [
      { file: "mep-1.svg", caption: "MEP: electrical conduit and distribution box" },
      { file: "mep-2.svg", caption: "MEP: plumbing pressure test and manifolds" },
    ],
    requestPct: 100,
    note: "Demo contractor (simulated): Conduit, wiring and plumbing at 99%.",
    requiresCertifiedStage: "ROF",
  },
  {
    id: "EV_5A_FIN_60",
    stepIndex: 7,
    stageCode: "FIN",
    progressPct: 70,
    photos: [
      { file: "fin-1.svg", caption: "Finishes: internal plastering complete" },
      { file: "fin-2.svg", caption: "Finishes: floor tiling in living and bedrooms" },
      { file: "fin-3.svg", caption: "Finishes: first coat emulsion paint" },
    ],
    requestPct: 60,
    note: "Demo contractor (simulated): Finishes at 70%; first 60% request.",
    requiresCertifiedStage: "MEP",
  },
  {
    id: "EV_5B_FIN_40",
    stepIndex: 8,
    stageCode: "FIN",
    progressPct: 99,
    photos: [
      { file: "fin-4.svg", caption: "Finishes: interior and exterior doors hung" },
      { file: "fin-5.svg", caption: "Finishes: final paint touch-ups and fittings" },
    ],
    requestPct: 40,
    note: "Demo contractor (simulated): Finishes at 99%; remaining 40% request.",
  },
  {
    id: "EV_6_EXT_100",
    stepIndex: 9,
    stageCode: "EXT",
    progressPct: 99,
    photos: [
      { file: "ext-1.svg", caption: "External works: perimeter fence and gate" },
      { file: "ext-2.svg", caption: "External works: compound paving and drainage" },
    ],
    requestPct: 100,
    note: "Demo contractor (simulated): External works at 99%; final 100% request.",
    requiresCertifiedStage: "FIN",
  },
];

export function computeRequestAmountKobo(stagePlannedKobo: number, pct: number): number {
  if (!Number.isSafeInteger(stagePlannedKobo) || stagePlannedKobo < 0) {
    throw new Error("Invalid stagePlannedKobo");
  }
  if (!Number.isSafeInteger(pct) || pct <= 0 || pct > 100) {
    throw new Error("Invalid request percentage");
  }
  const amount = Math.floor((stagePlannedKobo * pct) / 100);
  if (!Number.isSafeInteger(amount)) {
    throw new Error("Computed request amount exceeded safe integer");
  }
  return amount;
}

export function nextEvent(state: DemoScriptStateView): DemoScriptEvent | null {
  const done = new Set(state.doneEvents);
  const milestoneById = new Map(state.milestones.map((m) => [m.id, m]));
  const milestoneByCode = new Map(state.milestones.map((m) => [m.stage_code, m]));

  for (const ms of state.milestones) {
    if (ms.status === "certified" || ms.status === "completed") continue;
    const msPhotos = state.evidence.filter((e) => e.milestone_id === ms.id);
    if (msPhotos.length > 0 && msPhotos.every((p) => p.review_status === "rejected")) {
      const replId = `EV_${ms.stage_code}_REPLACEMENT_PHOTO`;
      if (!done.has(replId)) {
        const stepForStage =
          DEMO_SCRIPT_EVENTS.find((e) => e.stageCode === ms.stage_code)?.stepIndex ?? state.scriptStep;
        return {
          id: replId,
          stepIndex: stepForStage,
          stageCode: ms.stage_code as StageCode,
          progressPct: ms.progress_pct,
          photos: [
            {
              file: `${ms.stage_code.toLowerCase()}-replacement.${REAL_PHOTO_STAGES.has(ms.stage_code) ? "jpg" : "svg"}`,
              caption: `${ms.stage_code}: replacement photo after all previous photos were rejected`,
            },
          ],
          requestPct: 0,
          note: "Demo contractor (simulated): Added a replacement photo after previous photos were rejected.",
          isFollowUp: true,
        };
      }
    }
  }

  for (const pay of state.payments) {
    const ms = milestoneById.get(pay.milestone_id);
    if (!ms) continue;
    const code = ms.stage_code as StageCode;

    if (code === "SUP" && pay.status === "MORE_INFO_REQUIRED") {
      const resendId = "EV_2B_SUP_RESUBMIT_50";
      if (!done.has(resendId)) {
        return {
          id: resendId,
          stepIndex: 4,
          stageCode: "SUP",
          progressPct: 99,
          photos: [],
          requestPct: 50,
          note: "Demo contractor (simulated): Resubmitted 50% within remaining budget after send-back.",
          isFollowUp: true,
        };
      }
    }

    if (code === "SUP" && pay.status === "REJECTED") {
      const newReqId = "EV_2B_SUP_NEW_50";
      if (!done.has(newReqId)) {
        return {
          id: newReqId,
          stepIndex: 4,
          stageCode: "SUP",
          progressPct: 99,
          photos: [],
          requestPct: 50,
          note: "Demo contractor (simulated): Submitted fresh 50% request after rejection.",
          isFollowUp: true,
        };
      }
    }

    if (code === "ROF" && pay.status === "MORE_INFO_REQUIRED") {
      const rofResubmitId = "EV_3_ROF_RESUBMIT_SIDES";
      if (!done.has(rofResubmitId)) {
        return {
          id: rofResubmitId,
          stepIndex: 5,
          stageCode: "ROF",
          progressPct: 99,
          photos: [
            { file: "rof-2.svg", caption: "Roof sheets, south side" },
            { file: "rof-3.svg", caption: "Roof ridge cap and weather seal" },
          ],
          requestPct: 100,
          note: "Demo contractor (simulated): Added south side and ridge photos; resubmitting 100%.",
          isFollowUp: true,
        };
      }
    }
  }

  const candidate = DEMO_SCRIPT_EVENTS.find((ev) => !done.has(ev.id));
  if (!candidate) {
    return null;
  }

  if (candidate.requiresCertifiedStage) {
    const reqStage = milestoneByCode.get(candidate.requiresCertifiedStage);
    if (!reqStage || reqStage.status !== "certified") {
      return null;
    }
  }

  const targetStage = milestoneByCode.get(candidate.stageCode);
  if (targetStage) {
    const stagePayments = state.payments.filter((p) => p.milestone_id === targetStage.id);
    const hasOpenPayment = stagePayments.some(
      (p) =>
        p.status === "DRAFT" ||
        p.status === "SUBMITTED" ||
        p.status === "MORE_INFO_REQUIRED" ||
        p.status === "APPROVED_FOR_PAYMENT",
    );
    if (hasOpenPayment) {
      return null;
    }
  }

  return candidate;
}
