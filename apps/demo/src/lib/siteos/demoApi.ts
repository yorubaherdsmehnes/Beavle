/**
 * Browser-only stand-in for the old /api/try/* routes.
 *
 * `demoFetch` takes the same URLs and JSON bodies the screens already use and answers with a real Response, so the
 * screens need no other change. Everything runs in this browser. The demo project is saved in localStorage (with an
 * in-memory fallback when storage is blocked, for example in some private tabs) and is dropped after seven days.
 */
import {
  DemoRuleError,
  addHoliday,
  certifyMilestone,
  createDemoState,
  editMilestonePlan,
  isExpired,
  reviewEvidence,
  runScript,
  toWorkspace,
  transitionPayment,
  verifyChain,
  type ChainCheck,
  type DemoState,
} from "@/lib/siteos/localEngine";

export const DEMO_STORAGE_KEY = "siteos_try_demo_v1";

let memoryState: DemoState | null = null;

// Substructure and Superstructure demo photos changed from drawn .svg files to real .jpg photos. A demo project saved
// in the browser before that change still holds the old .svg paths, so point those photos at the new files.
const REAL_PHOTO_PATH = /^demo\/((?:sub|sup)-(?:\d|replacement))\.svg$/;

export function migrateDemoPhotoPaths(state: DemoState): DemoState {
  for (const e of state.evidence) {
    const m = REAL_PHOTO_PATH.exec(e.storage_path);
    if (m) {
      e.storage_path = `demo/${m[1]}.jpg`;
      e.photo_url = `/siteos/demo-photos/${m[1]}.jpg`;
    }
  }
  return state;
}

function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadDemoState(): DemoState | null {
  let state: DemoState | null = memoryState;
  const store = storage();
  if (store) {
    try {
      const raw = store.getItem(DEMO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DemoState;
        if (parsed && parsed.version === 1 && Array.isArray(parsed.milestones) && Array.isArray(parsed.audit)) {
          state = migrateDemoPhotoPaths(parsed);
        }
      }
    } catch {
      /* unreadable saved data: fall back to memory or nothing */
    }
  }
  if (state && isExpired(state)) {
    clearDemoState();
    return null;
  }
  memoryState = state;
  return state;
}

export function saveDemoState(state: DemoState): void {
  memoryState = state;
  const store = storage();
  if (!store) return;
  try {
    store.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked: the demo keeps working from memory for this visit */
  }
}

export function clearDemoState(): void {
  memoryState = null;
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(DEMO_STORAGE_KEY);
  } catch {
    /* nothing to clear */
  }
}

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

function readBody(init?: RequestInit): Record<string, unknown> {
  try {
    const parsed = init?.body ? JSON.parse(String(init.body)) : {};
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const NO_SESSION = "No active demo session found. Start a demo project first.";

export async function demoFetch(input: string, init?: RequestInit): Promise<Response> {
  const path = input.split("?")[0].replace(/\/+$/, "");
  const route = path.replace(/^\/api\/try\//, "");
  const method = (init?.method ?? "GET").toUpperCase();
  const body = readBody(init);

  try {
    if (route === "create" && method === "POST") {
      if (str(body.website)) return reply({ error: "Request could not be completed." }, 400);
      const { state, runner } = createDemoState({
        level: body.level,
        location: body.location,
        startDate: typeof body.startDate === "string" ? body.startDate : null,
      });
      saveDemoState(state);
      return reply(
        { projectId: state.projectId, scriptStep: runner.scriptStep, ranEvents: runner.ranEvents, runnerError: runner.error ?? null },
        201,
      );
    }

    if (route === "reset" && method === "POST") {
      clearDemoState();
      return reply({ ok: true });
    }

    const state = loadDemoState();
    if (!state) return reply({ error: NO_SESSION }, 401);

    const projectId = str(body.projectId);
    if (projectId && projectId !== state.projectId) {
      return reply({ error: "This demo session is not valid for that project." }, 403);
    }

    // Every action ends by letting the simulated contractor react, then saves.
    const finish = (extra: Record<string, unknown> = {}): Response => {
      const runner = runScript(state);
      saveDemoState(state);
      return reply({ ok: true, scriptStep: runner.scriptStep, runnerError: runner.error ?? null, ...extra });
    };

    switch (`${method} ${route}`) {
      case "GET workspace": {
        const runner = runScript(state);
        saveDemoState(state);
        return reply(toWorkspace(state, runner.error ?? null));
      }

      case "POST event-advance": {
        const runner = runScript(state);
        saveDemoState(state);
        return reply({
          ok: true,
          ranEvents: runner.ranEvents,
          scriptStep: runner.scriptStep,
          doneEvents: runner.doneEvents,
          runnerError: runner.error ?? null,
        });
      }

      case "POST review-evidence": {
        const decision = body.decision === "approved" || body.decision === "rejected" ? body.decision : null;
        if (!projectId || !str(body.evidenceId) || !decision) {
          return reply({ error: "Choose whether to approve or reject the photo first." }, 400);
        }
        if (decision === "rejected" && !str(body.note)) {
          return reply({ error: "Write a short note explaining why this photo is rejected." }, 400);
        }
        reviewEvidence(state, state.ownerId, str(body.evidenceId), decision, str(body.note) || null);
        return finish();
      }

      case "POST payment-transition": {
        const action = str(body.action).toUpperCase();
        const allowed = ["SUBMIT", "RESUBMIT", "CANCEL", "APPROVE", "SEND_BACK", "REJECT", "CONFIRM"];
        const note = str(body.note);
        if (!projectId || !str(body.paymentRequestId) || !allowed.includes(action)) {
          return reply({ error: "Invalid payment action request." }, 400);
        }
        if ((action === "SEND_BACK" || action === "REJECT") && !note) {
          return reply({ error: "Add a short note before sending back or rejecting a request." }, 400);
        }
        if (action === "CONFIRM" && note.length < 5) {
          return reply({ error: "Enter a bank reference of at least 5 characters to record payment." }, 400);
        }
        transitionPayment(state, state.ownerId, str(body.paymentRequestId), action, note || null);
        return finish();
      }

      case "POST certify": {
        if (!projectId || !str(body.milestoneId)) return reply({ error: "Stage is required to certify." }, 400);
        if (body.confirmed !== true) {
          return reply({ error: "Confirm that you want to certify this stage as finished." }, 400);
        }
        certifyMilestone(state, state.ownerId, str(body.milestoneId));
        return finish();
      }

      case "POST edit-plan": {
        const plannedKobo = Number(body.plannedKobo);
        if (!projectId || !str(body.milestoneId)) {
          return reply({ error: "Select a stage before changing its planned amount." }, 400);
        }
        if (!Number.isSafeInteger(plannedKobo) || plannedKobo <= 0) {
          return reply({ error: "Enter a valid whole-naira stage amount." }, 400);
        }
        if (!str(body.reason)) return reply({ error: "Write a reason for changing this stage amount." }, 400);
        const iso = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
        editMilestonePlan(state, state.ownerId, str(body.milestoneId), plannedKobo, iso(body.startDate), iso(body.dueDate), str(body.reason));
        return finish();
      }

      case "POST schedule-holiday": {
        const holidayDate = str(body.holidayDate);
        if (!projectId || !/^\d{4}-\d{2}-\d{2}$/.test(holidayDate)) {
          return reply({ error: "Enter a valid holiday date in YYYY-MM-DD format." }, 400);
        }
        const res = addHoliday(state, state.ownerId, holidayDate);
        return finish({ holidayDate, extraHolidays: res.extraHolidays, finish: res.finish });
      }

      case "POST tamper-check": {
        if (!projectId) return reply({ error: "Project is required." }, 400);
        const mode = body.mode === "tamper_copy" ? "tamper_copy" : "verify_real";
        const targetSeq =
          typeof body.targetSeq === "number" && Number.isInteger(body.targetSeq) && body.targetSeq > 0 ? body.targetSeq : 1;

        const real: ChainCheck = verifyChain(state.audit);
        if (mode === "verify_real") return reply({ mode: "verify_real", real });

        // The control runs first, on an untouched copy. A "tamper caught" result is only shown if it passes.
        const control: ChainCheck = verifyChain(state.audit, 0);
        if (!real.valid || !control.valid) {
          return reply({ mode: "tamper_copy", controlPassed: false, real, control, tamperedCopy: null });
        }
        const tamperedCopy: ChainCheck = verifyChain(state.audit, targetSeq);
        return reply({
          mode: "tamper_copy",
          controlPassed: true,
          targetSeq,
          real: verifyChain(state.audit),
          control,
          tamperedCopy,
        });
      }

      default:
        return reply({ error: "Not found." }, 404);
    }
  } catch (err) {
    if (err instanceof DemoRuleError) return reply({ error: err.message }, 400);
    return reply({ error: err instanceof Error ? err.message : "Something went wrong in the demo." }, 500);
  }
}
