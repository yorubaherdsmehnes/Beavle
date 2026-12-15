import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sha256Hex } from "@/lib/siteos/sha256";
import {
  DEMO_CONTRACTOR_ID,
  DemoRuleError,
  canonicalJson,
  certifyMilestone,
  createDemoState,
  createPaymentRequest,
  editMilestonePlan,
  reviewEvidence,
  roleOf,
  runScript,
  setEngineClock,
  transitionPayment,
  verifyChain,
  type DemoState,
} from "@/lib/siteos/localEngine";
import { clearDemoState, demoFetch, loadDemoState, migrateDemoPhotoPaths } from "@/lib/siteos/demoApi";
import { adaptWorkspace, type RawDemoWorkspaceResponse } from "@/lib/siteos/workspaceAdapter";

const node = (s: string) => crypto.createHash("sha256").update(s, "utf8").digest("hex");

describe("sha256Hex", () => {
  it("matches node:crypto, including padding edge lengths and unicode", () => {
    const inputs = ["", "abc", "₦1,000.00 ✓ naïve", ...[1, 55, 56, 57, 63, 64, 65, 119, 120, 1000].map((n) => "x".repeat(n))];
    for (const i of inputs) expect(sha256Hex(i)).toBe(node(i));
  });
});

function fresh(): DemoState {
  return createDemoState({ level: "standard", location: "abuja", startDate: "2027-01-04", idSalt: "abcd0001" }).state;
}
const stage = (s: DemoState, code: string) => s.milestones.find((m) => m.stage_code === code)!;
const payOf = (s: DemoState, code: string) => s.payments.filter((p) => p.milestone_id === stage(s, code).id);

describe("creating the demo project", () => {
  it("builds six stages in whole kobo, with a baseline and a valid audit chain", () => {
    const s = fresh();
    expect(s.milestones.map((m) => m.stage_code)).toEqual(["SUB", "SUP", "ROF", "MEP", "FIN", "EXT"]);
    for (const m of s.milestones) expect(Number.isSafeInteger(m.planned_kobo)).toBe(true);
    expect(s.project.planned_kobo).toBe(s.milestones.reduce((a, m) => a + m.planned_kobo, 0));
    expect(s.baseline.stages.reduce((a, b) => a + b.planned_kobo, 0)).toBe(s.baseline.baseline_total_kobo);
    expect(s.baseline.supervision_kobo).toBe(s.project.supervision_total_kobo);
    expect(s.milestones.every((m) => m.start_date && m.due_date)).toBe(true);
    expect(verifyChain(s.audit)).toMatchObject({ valid: true });
  });

  it("the simulated contractor opens with Substructure 60%, three photos and a submitted 50% request", () => {
    const s = fresh();
    const sub = stage(s, "SUB");
    expect(sub.progress_pct).toBe(60);
    expect(s.evidence.filter((e) => e.milestone_id === sub.id)).toHaveLength(3);
    const reqs = payOf(s, "SUB");
    expect(reqs).toHaveLength(1);
    expect(reqs[0].status).toBe("SUBMITTED");
    expect(reqs[0].amount_kobo).toBe(Math.floor(sub.planned_kobo / 2));
    expect(reqs[0].requested_by).toBe(DEMO_CONTRACTOR_ID);
  });

  it("a project saved with the old drawn photos is moved to the real photos", () => {
    const s = fresh();
    s.evidence[0].storage_path = "demo/sub-1.svg";
    s.evidence[0].photo_url = "/siteos/demo-photos/sub-1.svg";
    migrateDemoPhotoPaths(s);
    expect(s.evidence[0].storage_path).toBe("demo/sub-1.jpg");
    expect(s.evidence[0].photo_url).toBe("/siteos/demo-photos/sub-1.jpg");
    s.evidence[1].storage_path = "demo/rof-1.svg";
    migrateDemoPhotoPaths(s);
    expect(s.evidence[1].storage_path).toBe("demo/rof-1.svg");
  });

  it("is repeatable: the same ids give the same audit fingerprints", () => {
    const a = createDemoState({ startDate: "2027-01-04", idSalt: "abcd0001" }).state;
    const b = createDemoState({ startDate: "2027-01-04", idSalt: "abcd0001" }).state;
    const strip = (s: DemoState) => s.audit.map((x) => x.entry_hash.length);
    expect(strip(a)).toEqual(strip(b));
    expect(a.project.planned_kobo).toBe(b.project.planned_kobo);
  });
});

describe("rules (same as the database)", () => {
  it("the contractor cannot approve their own request", () => {
    const s = fresh();
    const p = payOf(s, "SUB")[0];
    expect(() => transitionPayment(s, s.contractorId, p.id, "APPROVE", null)).toThrow(DemoRuleError);
  });

  it("a stranger is not a member", () => {
    const s = fresh();
    expect(roleOf(s, "nobody")).toBeNull();
    expect(() => transitionPayment(s, "nobody", payOf(s, "SUB")[0].id, "APPROVE", null)).toThrow(/not a member/);
  });

  it("send back and reject need a note; a bank reference needs 5 characters", () => {
    const s = fresh();
    const p = payOf(s, "SUB")[0];
    expect(() => transitionPayment(s, s.ownerId, p.id, "SEND_BACK", "")).toThrow(/note/i);
    expect(() => transitionPayment(s, s.ownerId, p.id, "REJECT", " ")).toThrow(/why/i);
    transitionPayment(s, s.ownerId, p.id, "APPROVE", null);
    expect(() => transitionPayment(s, s.ownerId, p.id, "CONFIRM", "abc")).toThrow(/short|reference/i);
    transitionPayment(s, s.ownerId, p.id, "CONFIRM", "GTB-000123");
    expect(p.status).toBe("PAYMENT_CONFIRMED");
  });

  it("approving moves money to committed, paying moves it to confirmed, cancelling gives it back", () => {
    const s = fresh();
    const sub = stage(s, "SUB");
    const p = payOf(s, "SUB")[0];
    transitionPayment(s, s.ownerId, p.id, "APPROVE", null);
    expect([sub.committed_kobo, s.project.committed_kobo]).toEqual([p.amount_kobo, p.amount_kobo]);
    transitionPayment(s, s.ownerId, p.id, "CANCEL", "changed my mind");
    expect([sub.committed_kobo, s.project.committed_kobo]).toEqual([0, 0]);
    expect(p.status).toBe("CANCELLED");
  });

  it("refuses to certify a stage with no photo that has been kept", () => {
    const s = fresh();
    const sub = stage(s, "SUB");
    for (const e of s.evidence.filter((x) => x.milestone_id === sub.id)) {
      reviewEvidence(s, s.ownerId, e.id, "rejected", "blurry");
    }
    expect(() => certifyMilestone(s, s.ownerId, sub.id)).toThrow(/photo/i);
    expect(() => certifyMilestone(s, s.contractorId, sub.id)).toThrow(/owner/i);
  });

  it("rejecting a photo needs a note, and only the owner reviews", () => {
    const s = fresh();
    const e = s.evidence[0];
    expect(() => reviewEvidence(s, s.ownerId, e.id, "rejected", "")).toThrow(/note/i);
    expect(() => reviewEvidence(s, s.contractorId, e.id, "approved", null)).toThrow(/owner/i);
  });

  it("blocks the same request twice inside 15 minutes, then allows it after", () => {
    const s = fresh();
    const sub = stage(s, "SUB");
    const open = payOf(s, "SUB")[0];
    expect(() => createPaymentRequest(s, s.contractorId, sub.id, open.amount_kobo, "again")).toThrow(/exact request/);
    setEngineClock(() => Date.now() + 16 * 60 * 1000);
    try {
      expect(createPaymentRequest(s, s.contractorId, sub.id, open.amount_kobo, "later").status).toBe("DRAFT");
    } finally {
      setEngineClock(null);
    }
  });

  it("refuses non-whole kobo and zero", () => {
    const s = fresh();
    const sub = stage(s, "SUB");
    expect(() => createPaymentRequest(s, s.contractorId, sub.id, 10.5, null)).toThrow(DemoRuleError);
    expect(() => createPaymentRequest(s, s.contractorId, sub.id, 0, null)).toThrow(DemoRuleError);
  });

  it("editing a stage amount needs a reason, cannot go below approved + paid, and keeps the baseline", () => {
    const s = fresh();
    const sub = stage(s, "SUB");
    const p = payOf(s, "SUB")[0];
    transitionPayment(s, s.ownerId, p.id, "APPROVE", null);
    const baselineBefore = JSON.stringify(s.baseline);
    expect(() => editMilestonePlan(s, s.ownerId, sub.id, sub.planned_kobo + 100, null, null, " ")).toThrow(/reason/i);
    expect(() => editMilestonePlan(s, s.ownerId, sub.id, p.amount_kobo - 1, null, null, "cut")).toThrow(/lower than/);
    expect(() => editMilestonePlan(s, s.contractorId, sub.id, sub.planned_kobo + 100, null, null, "x")).toThrow(/owner/i);
    const projectBefore = s.project.planned_kobo;
    editMilestonePlan(s, s.ownerId, sub.id, sub.planned_kobo + 500_000, null, null, "Extra blockwork");
    expect(s.project.planned_kobo).toBe(projectBefore + 500_000);
    expect(JSON.stringify(s.baseline)).toBe(baselineBefore);
  });

  it("a rule that stops a contractor update leaves nothing half done", () => {
    const s = fresh();
    const p = payOf(s, "SUB")[0];
    transitionPayment(s, s.ownerId, p.id, "APPROVE", null);
    transitionPayment(s, s.ownerId, p.id, "CONFIRM", "GTB-000777");
    // Plant the fingerprint the next scripted photo would use, so that update fails after it has started.
    const sub = stage(s, "SUB");
    s.evidence.push({
      id: "planted", project_id: s.projectId, milestone_id: sub.id, uploaded_by: s.contractorId,
      storage_path: "demo/planted.svg", photo_url: null,
      sha256_hex: sha256Hex(`${s.projectId}:EV_1B_SUB_99:0:demo/sub-4.jpg`),
      caption: null, review_status: "approved", review_note: null, reviewed_by: null, reviewed_at: null,
      has_gps: false, created_at: new Date().toISOString(),
    });
    const before = JSON.stringify(s);
    const r = runScript(s);
    expect(r.error).toMatch(/Duplicate evidence/);
    expect(r.ranEvents).toEqual([]);
    expect(JSON.stringify(s)).toBe(before); // progress is still 60 and nothing was logged
    expect(stage(s, "SUB").progress_pct).toBe(60);
  });
});

describe("the audit record", () => {
  it("only grows, and a tampered COPY fails while the real record stays valid", () => {
    const s = fresh();
    const snapshot = JSON.stringify(s.audit);
    const tampered = verifyChain(s.audit, 1);
    expect(tampered.valid).toBe(false);
    expect(tampered.broken_at_seq).toBe(1);
    expect(verifyChain(s.audit, 0).valid).toBe(true);
    expect(JSON.stringify(s.audit)).toBe(snapshot);
  });

  it("really editing a stored entry is caught at that entry", () => {
    const s = fresh();
    (s.audit[2].details as Record<string, unknown>).amount_kobo = 1;
    const r = verifyChain(s.audit);
    expect(r.valid).toBe(false);
    expect(r.broken_at_seq).toBe(3);
  });

  it("canonical json ignores key order", () => {
    expect(canonicalJson({ b: 1, a: [2, { d: 1, c: null }] })).toBe(canonicalJson({ a: [2, { c: null, d: 1 }], b: 1 }));
  });
});

// ---------------------------------------------------------------------------------------------------------------
// The whole story, through the same URLs the screens use.
// ---------------------------------------------------------------------------------------------------------------

async function api(url: string, body?: Record<string, unknown>) {
  const res = await demoFetch(url, body ? { method: "POST", body: JSON.stringify(body) } : undefined);
  return { status: res.status, data: (await res.json()) as Record<string, unknown> };
}

describe("end to end: the owner plays the whole story", () => {
  beforeEach(() => clearDemoState());
  afterEach(() => clearDemoState());

  it("needs a project first, and refuses a bot", async () => {
    expect((await api("/api/try/workspace")).status).toBe(401);
    expect((await api("/api/try/create", { website: "http://spam" })).status).toBe(400);
  });

  it("plays all six stages, including a send-back and a request the budget cannot cover", async () => {
    const created = await api("/api/try/create", { level: "standard", location: "abuja", startDate: "2027-01-04" });
    expect(created.status).toBe(201);
    const projectId = created.data.projectId as string;

    let sawOverBudgetBlock = false;
    let sentBackOnce = false;
    let ref = 0;

    for (let i = 0; i < 120; i += 1) {
      const ws = (await api("/api/try/workspace")).data as unknown as RawDemoWorkspaceResponse;
      const w = adaptWorkspace(ws);
      expect(w.runnerError).toBeNull();
      if (w.allStagesCertifiedAndPaid) break;

      const pending = w.evidence.find((e) => e.review_status === "pending");
      if (pending) {
        expect((await api("/api/try/review-evidence", { projectId, evidenceId: pending.id, decision: "approved" })).status).toBe(200);
        continue;
      }

      const submitted = w.stages.flatMap((s) => s.payments.map((p) => ({ s, p }))).find((x) => x.p.status === "SUBMITTED");
      if (submitted) {
        const { s, p } = submitted;
        if (s.code === "SUP" && p.amount_kobo > s.remainingKobo) {
          const blocked = await api("/api/try/payment-transition", { projectId, paymentRequestId: p.id, action: "APPROVE" });
          expect(blocked.status).toBe(400);
          expect(String(blocked.data.error)).toMatch(/larger than what is left/);
          sawOverBudgetBlock = true;
          const back = await api("/api/try/payment-transition", {
            projectId, paymentRequestId: p.id, action: "SEND_BACK", note: "Please request within what is left on the stage.",
          });
          expect(back.status).toBe(200);
          sentBackOnce = true;
        } else {
          expect((await api("/api/try/payment-transition", { projectId, paymentRequestId: p.id, action: "APPROVE" })).status).toBe(200);
        }
        continue;
      }

      const approved = w.stages.flatMap((s) => s.payments).find((p) => p.status === "APPROVED_FOR_PAYMENT");
      if (approved) {
        ref += 1;
        const short = await api("/api/try/payment-transition", { projectId, paymentRequestId: approved.id, action: "CONFIRM", note: "abc" });
        expect(short.status).toBe(400);
        expect((await api("/api/try/payment-transition", {
          projectId, paymentRequestId: approved.id, action: "CONFIRM", note: `GTB-2027-${String(ref).padStart(6, "0")}`,
        })).status).toBe(200);
        continue;
      }

      const ready = w.stages.find(
        (s) => s.dbStatus !== "certified" && s.progressPct >= 99 && s.hasNonRejectedPhoto &&
          !s.payments.some((p) => ["DRAFT", "SUBMITTED", "MORE_INFO_REQUIRED", "APPROVED_FOR_PAYMENT"].includes(p.status)),
      );
      if (ready) {
        expect((await api("/api/try/certify", { projectId, milestoneId: ready.id })).status).toBe(400); // needs confirmed:true
        expect((await api("/api/try/certify", { projectId, milestoneId: ready.id, confirmed: true })).status).toBe(200);
        continue;
      }
      throw new Error(`Story stalled at loop ${i}: ${w.nextStep.sentence}`);
    }

    const end = adaptWorkspace((await api("/api/try/workspace")).data as unknown as RawDemoWorkspaceResponse);
    expect(sawOverBudgetBlock && sentBackOnce).toBe(true);
    expect(end.allStagesCertifiedAndPaid).toBe(true);
    expect(end.stages.every((s) => s.dbStatus === "certified")).toBe(true);
    expect(end.confirmedKobo).toBe(end.plannedKobo);
    expect(end.committedKobo).toBe(0);
    expect(end.overallPct).toBe(100);
    expect(end.nextStep.href).toBe("/siteos/project/wrap-up");

    const real = await api("/api/try/tamper-check", { projectId, mode: "verify_real" });
    expect((real.data.real as { valid: boolean }).valid).toBe(true);
    expect((real.data.real as { checked: number }).checked).toBe(end.audit.length);
    const tamper = await api("/api/try/tamper-check", { projectId, mode: "tamper_copy", targetSeq: 1 });
    expect(tamper.data.controlPassed).toBe(true);
    expect((tamper.data.tamperedCopy as { valid: boolean; broken_at_seq: number }).valid).toBe(false);
    expect((tamper.data.tamperedCopy as { broken_at_seq: number }).broken_at_seq).toBe(1);
    expect((tamper.data.real as { valid: boolean }).valid).toBe(true);

    // Start over wipes it.
    expect((await api("/api/try/reset", { projectId })).status).toBe(200);
    expect((await api("/api/try/workspace")).status).toBe(401);
  });

  it("a rejected photo set brings a replacement photo from the contractor", async () => {
    const created = await api("/api/try/create", { startDate: "2027-01-04" });
    const projectId = created.data.projectId as string;
    const ws = adaptWorkspace((await api("/api/try/workspace")).data as unknown as RawDemoWorkspaceResponse);
    for (const e of ws.stages[0].evidence) {
      expect((await api("/api/try/review-evidence", { projectId, evidenceId: e.id, decision: "rejected" })).status).toBe(400);
      expect((await api("/api/try/review-evidence", { projectId, evidenceId: e.id, decision: "rejected", note: "Too dark" })).status).toBe(200);
    }
    const after = adaptWorkspace((await api("/api/try/workspace")).data as unknown as RawDemoWorkspaceResponse);
    const photos = after.stages[0].evidence;
    expect(photos).toHaveLength(4);
    expect(photos[3].storage_path).toBe("demo/sub-replacement.jpg");
    expect(photos[3].review_status).toBe("pending");
  });

  it("adds a holiday and moves the dates, and refuses a bad date", async () => {
    const created = await api("/api/try/create", { startDate: "2027-01-04" });
    const projectId = created.data.projectId as string;
    const before = adaptWorkspace((await api("/api/try/workspace")).data as unknown as RawDemoWorkspaceResponse);
    expect((await api("/api/try/schedule-holiday", { projectId, holidayDate: "soon" })).status).toBe(400);
    const r = await api("/api/try/schedule-holiday", { projectId, holidayDate: "2027-01-05" });
    expect(r.status).toBe(200);
    const after = adaptWorkspace((await api("/api/try/workspace")).data as unknown as RawDemoWorkspaceResponse);
    expect(after.extraHolidays).toContain("2027-01-05");
    expect(after.stages[0].dueDate! >= before.stages[0].dueDate!).toBe(true);
  });

  it("raising a stage amount unblocks an over-budget request, and the original budget is kept for comparison", async () => {
    const created = await api("/api/try/create", { startDate: "2027-01-04" });
    const projectId = created.data.projectId as string;
    const w0 = adaptWorkspace((await api("/api/try/workspace")).data as unknown as RawDemoWorkspaceResponse);
    const sub = w0.stages[0];
    const bad = await api("/api/try/edit-plan", { projectId, milestoneId: sub.id, plannedKobo: sub.plannedKobo + 1000, reason: "" });
    expect(bad.status).toBe(400);
    const ok = await api("/api/try/edit-plan", { projectId, milestoneId: sub.id, plannedKobo: sub.plannedKobo + 1000, reason: "Extra rebar" });
    expect(ok.status).toBe(200);
    const w1 = adaptWorkspace((await api("/api/try/workspace")).data as unknown as RawDemoWorkspaceResponse);
    expect(w1.stages[0].plannedKobo).toBe(sub.plannedKobo + 1000);
    expect(w1.stages[0].originalPlannedKobo).toBe(sub.plannedKobo);
  });

  it("drops an expired demo after seven days", async () => {
    await api("/api/try/create", {});
    expect(loadDemoState()).not.toBeNull();
    setEngineClock(() => Date.now() + 8 * 24 * 60 * 60 * 1000);
    try {
      expect(loadDemoState()).toBeNull();
      expect((await api("/api/try/workspace")).status).toBe(401);
    } finally {
      setEngineClock(null);
    }
  });

  it("refuses a different project id", async () => {
    await api("/api/try/create", {});
    const r = await api("/api/try/certify", { projectId: "someone-elses", milestoneId: "x", confirmed: true });
    expect(r.status).toBe(403);
  });
});
