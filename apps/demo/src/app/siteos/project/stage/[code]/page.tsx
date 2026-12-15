"use client";

import { publicError } from "@/lib/errors/client";
import React, { useCallback, useEffect, useState } from "react";
import { demoFetch } from "@/lib/siteos/demoApi";
import Link from "next/link";
import { WithTm } from "@/components/Tm";
import { useParams, useRouter } from "next/navigation";
import { formatKobo, nairaToKobo } from "@/domains/siteos/money";
import {
  adaptWorkspace,
  type AdaptedStage,
  type AdaptedWorkspace,
  type RawDemoWorkspaceResponse,
} from "@/lib/siteos/workspaceAdapter";

export default function TryStagePage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const stageCode = String(params?.code ?? "").toUpperCase();

  const [workspace, setWorkspace] = useState<AdaptedWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [rejectNotes, setRejectNotes] = useState<Record<string, string>>({});
  const [paymentNote, setPaymentNote] = useState("");
  const [bankRef, setBankRef] = useState("");
  const [certifyConfirmed, setCertifyConfirmed] = useState(false);

  const [raiseOpen, setRaiseOpen] = useState(false);
  const [raiseNairaInput, setRaiseNairaInput] = useState("");
  const [raiseReason, setRaiseReason] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await demoFetch("/api/try/workspace", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(publicError(data.error ?? `HTTP ${res.status}`, "siteos/project/stage/[code]"));
        setLoading(false);
        return;
      }
      const adapted = adaptWorkspace(data as RawDemoWorkspaceResponse);
      setWorkspace(adapted);
      const st = adapted.stages.find((s) => s.code === stageCode);
      if (st) {
        setRaiseNairaInput(String(Math.round(st.stageTotalKobo / 100)));
      }
      setLoading(false);
    } catch (err) {
      setErrorMsg(publicError(err, "siteos/project/stage/[code]"));
      setLoading(false);
    }
  }, [stageCode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function completeOwnerActionAndReturn(
    url: string,
    payload: Record<string, unknown>,
    successMsg: string,
  ) {
    setBusy(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const res = await demoFetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(publicError(data.error ?? `HTTP ${res.status}`, "siteos/project/stage/[code]"));
        setBusy(false);
        return;
      }
      setFeedback(successMsg);
      router.push("/siteos/project");
    } catch (err) {
      setErrorMsg(publicError(err, "siteos/project/stage/[code]"));
      setBusy(false);
    }
  }

  if (loading && !workspace) {
    return (
      <main className="mx-auto min-h-[calc(100dvh-69px)] w-full max-w-2xl bg-wave-bg px-4 py-8 text-wave-ink sm:px-6">
        <div className="rounded-2xl border border-wave-line bg-wave-card p-6 text-base font-medium">
          Working…
        </div>
      </main>
    );
  }

  const stage: AdaptedStage | undefined = workspace?.stages.find((s) => s.code === stageCode);

  if (!workspace || !stage) {
    return (
      <main className="mx-auto min-h-[calc(100dvh-69px)] w-full max-w-2xl bg-wave-bg px-4 py-8 text-wave-ink sm:px-6">
        <div className="space-y-4 rounded-2xl border border-wave-line bg-wave-card p-6">
          <p className="text-sm text-wave-ink">{errorMsg || "Stage not found."}</p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={loadData}
              className="min-h-12 rounded-full bg-wave-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-wave-accent-dark transition-colors"
            >
              Retry
            </button>
            <Link
              href="/siteos/project"
              className="inline-flex min-h-12 items-center rounded-full px-4 py-2.5 text-sm font-semibold border border-wave-teal bg-transparent text-wave-teal hover:bg-wave-teal-tint transition-colors"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const activeReq = stage.activePayment;
  const exceedsRemaining =
    Boolean(activeReq) &&
    activeReq?.status === "SUBMITTED" &&
    Number(activeReq.amount_kobo) > stage.remainingKobo;

  const approveBlockedNoPhoto =
    Boolean(activeReq) &&
    activeReq?.status === "SUBMITTED" &&
    !stage.hasNonRejectedPhoto;

  const approveBlockedReason = exceedsRemaining
    ? "This request is larger than what is left on the stage budget. Raise the stage amount first, then approve."
    : approveBlockedNoPhoto
      ? "This stage has no photo evidence, so the request cannot be approved."
      : null;

  const approveDisabled = busy || Boolean(approveBlockedReason);
  const canCertify =
    stage.hasNonRejectedPhoto &&
    stage.dbStatus !== "certified" &&
    stage.dbStatus !== "completed";

  const showPaymentSection = stage.payments.length > 0 || stage.progressPct > 0;
  const showCertifySection =
    stage.payments.some((p) => p.status === "APPROVED_FOR_PAYMENT" || p.status === "PAYMENT_CONFIRMED") ||
    stage.dbStatus === "certified" ||
    stage.dbStatus === "completed";
  const showRecordSection = Boolean(stage.approvedUnpaidPayment) || stage.confirmedKobo > 0;

  return (
    <main className="mx-auto min-h-[calc(100dvh-69px)] w-full max-w-2xl space-y-5 bg-wave-bg px-4 py-6 text-wave-ink sm:px-6">
      <header className="flex items-center justify-between gap-2">
        <Link
          href="/siteos/project"
          className="inline-flex min-h-12 items-center rounded-full px-4 py-2 text-sm font-semibold border-[1.5px] border-wave-accent bg-transparent text-wave-accent hover:bg-wave-accent/10 hover:text-wave-accent-dark transition-colors"
        >
          ← Home
        </Link>
        <span className="text-xs font-medium text-wave-muted">Demo contractor (simulated)</span>
      </header>

      <section className="rounded-2xl border border-wave-line bg-wave-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-bold text-wave-ink">
            {stage.code} · {stage.trade}
          </h1>
          <span className="rounded-full bg-wave-bg px-3 py-1 text-xs font-semibold text-wave-ink">
            {stage.chipLabel}
          </span>
        </div>
        <p className="mt-1 text-sm text-wave-muted">{stage.title}</p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          <div>
            <span className="block text-wave-muted">Stage budget</span>
            <span className="font-semibold text-wave-ink">{formatKobo(stage.stageTotalKobo)}</span>
          </div>
          <div>
            <span className="block text-wave-muted">Left on stage</span>
            <span className="font-semibold text-wave-ink">{formatKobo(stage.remainingKobo)}</span>
          </div>
          <div>
            <span className="block text-wave-muted">Approved unpaid</span>
            <span className="font-semibold text-wave-ink">{formatKobo(stage.committedKobo)}</span>
          </div>
          <div>
            <span className="block text-wave-muted">Paid</span>
            <span className="font-semibold text-wave-ink">{formatKobo(stage.confirmedKobo)}</span>
          </div>
        </div>
      </section>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          {errorMsg}
        </div>
      ) : null}

      {feedback ? (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
          {feedback}
        </div>
      ) : null}

      <section id="progress" className="space-y-2 rounded-2xl border border-wave-line bg-wave-card p-5">
        <h2 className="text-base font-bold text-wave-ink">1. Progress</h2>
        <p className="text-sm text-wave-ink">
          Reported progress: <strong>{stage.progressPct}%</strong> (Demo contractor (simulated))
        </p>
        {activeReq?.latest_note ? (
          <p className="text-xs text-wave-muted">Contractor note: {activeReq.latest_note}</p>
        ) : null}
      </section>

      <section id="photos" className="space-y-3 rounded-2xl border border-wave-line bg-wave-card p-5">
        <h2 className="text-base font-bold text-wave-ink">2. Photos</h2>
        {stage.evidence.length === 0 ? (
          <p className="text-sm text-wave-muted">No photos attached to this stage yet.</p>
        ) : (
          <div className="space-y-4">
            {stage.evidence.map((ev) => (
              <div
                key={ev.id}
                className="space-y-2.5 rounded-xl border border-wave-line bg-wave-bg p-3"
              >
                {ev.photo_url ? (
                  <img
                    src={ev.photo_url}
                    alt={ev.caption || `${stage.trade} site photo`}
                    className="h-44 w-full rounded-lg object-cover"
                  />
                ) : null}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium text-wave-ink">
                    {ev.caption || "Site photo"}
                  </p>
                  <span className="rounded-full bg-wave-card px-2.5 py-0.5 text-xs font-semibold text-wave-ink">
                    {ev.review_status}
                  </span>
                </div>
                {ev.review_note ? (
                  <p className="text-xs text-wave-muted">Note: {ev.review_note}</p>
                ) : null}

                {ev.review_status === "pending" ? (
                  <div className="space-y-2 pt-1">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          completeOwnerActionAndReturn(
                            "/api/try/review-evidence",
                            {
                              projectId: workspace.projectId,
                              evidenceId: ev.id,
                              decision: "approved",
                            },
                            "Photo approved.",
                          )
                        }
                        className="min-h-12 rounded-full bg-wave-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 hover:bg-wave-accent-dark transition-colors"
                      >
                        {busy ? "Working…" : "Approve photo"}
                      </button>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        placeholder="Reason to reject (required)"
                        value={rejectNotes[ev.id] ?? ""}
                        onChange={(e) =>
                          setRejectNotes((prev) => ({ ...prev, [ev.id]: e.target.value }))
                        }
                        className="min-h-12 flex-1 rounded-xl border border-wave-line-strong bg-wave-card px-3 text-sm text-wave-ink"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          completeOwnerActionAndReturn(
                            "/api/try/review-evidence",
                            {
                              projectId: workspace.projectId,
                              evidenceId: ev.id,
                              decision: "rejected",
                              note: rejectNotes[ev.id] ?? "",
                            },
                            "Photo rejected.",
                          )
                        }
                        className="min-h-12 rounded-full px-4 py-2 text-sm font-semibold hover:border-red-500 disabled:opacity-50 border border-wave-teal bg-transparent text-wave-teal hover:bg-wave-teal-tint transition-colors"
                      >
                        Reject photo
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {showPaymentSection ? (
        <section id="payment" className="space-y-3 rounded-2xl border border-wave-line bg-wave-card p-5">
          <h2 className="text-base font-bold text-wave-ink">3. Payment</h2>
          {activeReq ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-wave-line bg-wave-bg p-3.5 text-sm">
                <p className="font-semibold text-wave-ink">
                  Request: {formatKobo(Number(activeReq.amount_kobo))} · Status: {activeReq.status}
                </p>
                <p className="mt-1 text-xs text-wave-muted">
                  Left on stage: {formatKobo(stage.remainingKobo)} · Requested by Demo contractor
                  (simulated)
                </p>
                <p className="mt-1 text-xs text-wave-ink">
                  Requested by your contractor. You approve, nobody else can.
                </p>
              </div>

              {activeReq.status === "SUBMITTED" ? (
                <>
                  {approveBlockedReason ? (
                    <div
                      role="status"
                      className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950"
                    >
                      <p>{approveBlockedReason}</p>
                      {exceedsRemaining ? (
                        <button
                          type="button"
                          onClick={() => setRaiseOpen((prev) => !prev)}
                          className="mt-2.5 inline-flex min-h-12 items-center rounded-full bg-wave-accent px-4 py-2 text-sm font-semibold text-white hover:bg-wave-accent-dark transition-colors"
                        >
                          Raise this stage&apos;s amount
                        </button>
                      ) : null}
                    </div>
                  ) : null}

                  {raiseOpen ? (
                    <div className="space-y-2.5 rounded-xl border border-wave-line bg-wave-bg p-4">
                      <p className="text-xs font-semibold text-wave-ink">
                        Original estimate: {formatKobo(stage.originalPlannedKobo)} · Planned now:{" "}
                        {formatKobo(stage.stageTotalKobo)}
                      </p>
                      <label className="block text-xs font-medium text-wave-ink">
                        New stage total in naira (₦)
                      </label>
                      <input
                        type="number"
                        min={1}
                        step={1}
                        value={raiseNairaInput}
                        onChange={(e) => setRaiseNairaInput(e.target.value)}
                        className="min-h-12 w-full rounded-xl border border-wave-line-strong bg-wave-card px-3 text-sm text-wave-ink"
                      />
                      <label className="block text-xs font-medium text-wave-ink">
                        Reason for raising amount (required)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Extra blockwork and reinforcement needed"
                        value={raiseReason}
                        onChange={(e) => setRaiseReason(e.target.value)}
                        className="min-h-12 w-full rounded-xl border border-wave-line-strong bg-wave-card px-3 text-sm text-wave-ink"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          const parsedNaira = Number(raiseNairaInput);
                          const newTotalKobo = nairaToKobo(parsedNaira);
                          const newPlannedOnlyKobo = newTotalKobo;
                          completeOwnerActionAndReturn(
                            "/api/try/edit-plan",
                            {
                              projectId: workspace.projectId,
                              milestoneId: stage.id,
                              plannedKobo: newPlannedOnlyKobo,
                              startDate: stage.startDate,
                              dueDate: stage.dueDate,
                              reason: raiseReason,
                            },
                            "Stage amount updated.",
                          );
                        }}
                        className="min-h-12 rounded-full bg-wave-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 hover:bg-wave-accent-dark transition-colors"
                      >
                        {busy ? "Working…" : "Save new stage amount"}
                      </button>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      disabled={approveDisabled}
                      onClick={() =>
                        completeOwnerActionAndReturn(
                          "/api/try/payment-transition",
                          {
                            projectId: workspace.projectId,
                            paymentRequestId: activeReq.id,
                            action: "APPROVE",
                          },
                          "Payment request approved.",
                        )
                      }
                      className="min-h-12 rounded-full bg-wave-accent px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 hover:bg-wave-accent-dark transition-colors"
                    >
                      {busy ? "Working…" : "Approve"}
                    </button>
                  </div>

                  <div className="space-y-2 border-t border-wave-line pt-3">
                    <label htmlFor="payment-note-input" className="block text-xs font-medium text-wave-muted">
                      Note for Send back or Reject (required)
                    </label>
                    <input
                      id="payment-note-input"
                      type="text"
                      placeholder="Explain what needs fixing or why you reject"
                      value={paymentNote}
                      onChange={(e) => setPaymentNote(e.target.value)}
                      className="min-h-12 w-full rounded-xl border border-wave-line-strong bg-wave-card px-3 text-sm text-wave-ink"
                    />
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          completeOwnerActionAndReturn(
                            "/api/try/payment-transition",
                            {
                              projectId: workspace.projectId,
                              paymentRequestId: activeReq.id,
                              action: "SEND_BACK",
                              note: paymentNote,
                            },
                            "Sent back for more info.",
                          )
                        }
                        className="min-h-12 rounded-full px-4 py-2.5 text-sm font-semibold disabled:opacity-50 border border-wave-teal bg-transparent text-wave-teal hover:bg-wave-teal-tint transition-colors"
                      >
                        Send back
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          completeOwnerActionAndReturn(
                            "/api/try/payment-transition",
                            {
                              projectId: workspace.projectId,
                              paymentRequestId: activeReq.id,
                              action: "REJECT",
                              note: paymentNote,
                            },
                            "Payment request rejected.",
                          )
                        }
                        className="min-h-12 rounded-full px-4 py-2.5 text-sm font-semibold text-red-700 hover:border-red-500 disabled:opacity-50 border border-wave-teal bg-transparent text-wave-teal hover:bg-wave-teal-tint transition-colors"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-wave-muted">No payment request on this stage yet.</p>
          )}
        </section>
      ) : null}

      {showCertifySection ? (
        <section id="certify" className="space-y-3 rounded-2xl border border-wave-line bg-wave-card p-5">
          <h2 className="text-base font-bold text-wave-ink">4. Certify</h2>
          {stage.dbStatus === "certified" || stage.dbStatus === "completed" ? (
            <p className="text-sm font-medium text-emerald-800">
              This stage is certified as finished. Its dates are locked.
            </p>
          ) : (
            <>
              {!stage.hasNonRejectedPhoto ? (
                <p className="text-sm text-amber-900">
                  Add or keep at least one non-rejected photo on this stage before certifying.
                </p>
              ) : null}
              <label className="flex min-h-12 cursor-pointer items-center gap-2.5 text-sm text-wave-ink">
                <input
                  type="checkbox"
                  checked={certifyConfirmed}
                  onChange={(e) => setCertifyConfirmed(e.target.checked)}
                  className="h-5 w-5"
                />
                <span>
                  I confirm this stage is complete and lock its schedule dates.
                </span>
              </label>
              <button
                type="button"
                disabled={busy || !canCertify || !certifyConfirmed}
                onClick={() =>
                  completeOwnerActionAndReturn(
                    "/api/try/certify",
                    {
                      projectId: workspace.projectId,
                      milestoneId: stage.id,
                      confirmed: certifyConfirmed,
                    },
                    "Stage certified.",
                  )
                }
                className="min-h-12 rounded-full bg-wave-accent px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 hover:bg-wave-accent-dark transition-colors"
              >
                {busy ? "Working…" : "Certify this stage as finished"}
              </button>
            </>
          )}
        </section>
      ) : null}

      {showRecordSection ? (
        <section id="record" className="space-y-3 rounded-2xl border border-wave-line bg-wave-card p-5">
          <h2 className="text-base font-bold text-wave-ink">5. Record payment</h2>
          <div className="rounded-xl border border-wave-line bg-wave-bg px-4 py-3 text-sm font-medium text-wave-ink">
            <WithTm text="SiteOS never moved any money." /> You paid your contractor yourself.
          </div>

          {stage.approvedUnpaidPayment ? (
            <div className="space-y-2.5">
              <p className="text-sm text-wave-ink">
                Amount to record:{" "}
                <strong>{formatKobo(Number(stage.approvedUnpaidPayment.amount_kobo))}</strong>
              </p>
              <label htmlFor="bank-ref-input" className="block text-xs font-medium text-wave-muted">
                Bank reference (at least 5 characters)
              </label>
              <input
                id="bank-ref-input"
                type="text"
                placeholder="e.g. GTB-TRF-884920"
                value={bankRef}
                onChange={(e) => setBankRef(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-wave-line-strong bg-wave-card px-3.5 text-sm text-wave-ink"
              />
              <button
                type="button"
                disabled={busy || bankRef.trim().length < 5}
                onClick={() =>
                  completeOwnerActionAndReturn(
                    "/api/try/payment-transition",
                    {
                      projectId: workspace.projectId,
                      paymentRequestId: stage.approvedUnpaidPayment!.id,
                      action: "CONFIRM",
                      note: bankRef.trim(),
                    },
                    "Payment recorded.",
                  )
                }
                className="min-h-12 rounded-full bg-wave-accent px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 hover:bg-wave-accent-dark transition-colors"
              >
                {busy ? "Working…" : "Record payment"}
              </button>
            </div>
          ) : (
            <p className="text-sm text-wave-muted">
              Paid on this stage: <strong>{formatKobo(stage.confirmedKobo)}</strong>.
            </p>
          )}
        </section>
      ) : null}
    </main>
  );
}
