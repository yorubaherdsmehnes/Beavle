"use client";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { Download, LoaderCircle, TriangleAlert } from "lucide-react";
import { asGeometry } from "@/domains/plan/export/geometry";
import { frontSide } from "@/domains/plan/export/views";
import { cacheGet, cachePut, planKey, type Built } from "@/domains/plan/export/pdfCache";
import { makePreviewSheets, type PreviewSheet } from "@/domains/plan/export/preview";
import { buildDetailSvg } from "@/domains/plan/export/detailPlan";
import { inlineSvg } from "@/domains/plan/export/svgInline";
import { downloadBlob } from "@/domains/plan/export/download";
import MobileSheetPreview from "./MobileSheetPreview";
import type { FromEditor, PlanState, RenderedViews } from "@/types/plan";
import { publicError } from "@/lib/errors/client";

const TITLE = "2-Bed Bungalow";
const FILENAME = "2-Bed-Bungalow-Plan.pdf";

export type Prep = { label: string; pct: number } | null;

const paint = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 30)));

export default function ExportStep({
  frame,
  active,
  warm,
  idle,
  ready,
  prepare,
  restoreView,
  onPrep,
}: {
  frame: RefObject<HTMLIFrameElement | null>;
  active: boolean;
  warm: boolean;
  idle: boolean;
  ready: boolean;
  prepare: () => Promise<void>;
  restoreView: () => void;
  onPrep: (p: Prep) => void;
}) {
  const [pdf, setPdf] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [sheets, setSheets] = useState<PreviewSheet[] | null>(null);
  const run = useRef(0);

  const post = useCallback((m: unknown) => frame.current?.contentWindow?.postMessage(m, location.origin), [frame]);

  const ask = useCallback(
    <T,>(type: string, send: Record<string, unknown>, pick: (d: FromEditor) => T | null, ms: number) =>
      new Promise<T | null>((resolve) => {
        const reqId = crypto.randomUUID();
        const timer = setTimeout(() => {
          window.removeEventListener("message", on);
          resolve(null);
        }, ms);
        const on = (e: MessageEvent<FromEditor>) => {
          if (e.origin !== location.origin || e.data?.type !== type || (e.data as { reqId?: string }).reqId !== reqId) return;
          clearTimeout(timer);
          window.removeEventListener("message", on);
          resolve(pick(e.data));
        };
        window.addEventListener("message", on);
        post({ ...send, reqId });
      }),
    [post],
  );

  const getSvg = useCallback((): SVGSVGElement | null => {
    const svg = frame.current?.contentDocument?.getElementById("p") as SVGSVGElement | null;
    return svg && svg.getBoundingClientRect().width > 0 ? svg : null;
  }, [frame]);

  const rv = useRef(restoreView);
  rv.current = restoreView;
  const rp = useRef(onPrep);
  rp.current = onPrep;
  const memo = useRef<({ key: string } & Built) | null>(null);
  const inflight = useRef<{ id: number; p: Promise<void> } | null>(null);

  const build = useCallback((): Promise<void> => {
    if (inflight.current && inflight.current.id === run.current) return inflight.current.p;
    const id = ++run.current;
    const live = () => id === run.current;
    let self: Promise<void> | undefined;
    self = (async () => {
      setBusy(true);
      setErr(null);
      try {
        const got = await ask<{ state: PlanState; cam: string }>(
          "plan:state",
          { type: "plan:get-state" },
          (d) => (d.type === "plan:state" ? { state: d.state, cam: d.cam ?? "def" } : null),
          4000,
        );
        if (!got) throw new Error("Plan not ready. Try again.");
        const { state, cam } = got;
        const g = asGeometry(state);
        if (!g.rooms.length) throw new Error("There is nothing to export yet. Go back and check your plan.");
        const key = `${await planKey(state)}|${TITLE}|${cam}`;
        const hit = memo.current?.key === key ? memo.current : await cacheGet(key);
        if (!live()) return;
        if (hit) {
          memo.current = { key, ...hit };
          setPdf(hit.pdf);
          setNote(hit.note);
          setSheets(hit.sheets);
          return;
        }
        setPdf(null);
        setSheets(null);

        rp.current({ label: "Preparing the plan sheet", pct: 0.25 });
        await prepare();
        const live2d = getSvg();
        const snap = live2d ? (live2d.cloneNode(true) as SVGSVGElement) : null;
        let planMarkup: ReturnType<typeof inlineSvg> | null = null;
        try {
          if (live2d) planMarkup = inlineSvg(live2d, 1100);
        } catch {
          /* preview skips floor plan if inline fails */
        }
        rv.current();
        if (!live()) return;

        rp.current({ label: "Rendering the 3D views", pct: 0.45 });
        await paint();
        const views = await ask<RenderedViews>(
          "plan:views",
          { type: "plan:render-views", front: frontSide(g), small: true },
          (d) => (d.type === "plan:views" && !d.error && d.views ? d.views : null),
          30000,
        );
        if (!live()) return;

        rp.current({ label: "Building the 4-page PDF", pct: 0.75 });
        const light = await makePreviewSheets(planMarkup, views, buildDetailSvg(g));
        if (!live()) return;
        setSheets(light);
        await paint();

        let count = 4;
        const { planToPdf } = await import("@/domains/plan/export/pdf");
        const blob = await planToPdf(g, TITLE, {
          svg: snap,
          views,
          onPages: (n) => {
            count = n;
          },
        });
        if (!live()) return;

        const n = views ? null : "No 3D renderer on this device, so the elevations use the flat drawing.";
        const done: Built = { pdf: blob, note: n, pages: count, sheets: light };
        memo.current = { key, ...done };
        setPdf(blob);
        setNote(n);
        rp.current({ label: "Ready", pct: 1 });
        if (views) void cachePut(key, done);
      } catch (e) {
        if (live()) setErr(publicError(e, "domains/plan/components/mobile/ExportStep"));
      } finally {
        if (live()) {
          setBusy(false);
          rp.current(null);
        }
        if (inflight.current?.p === self) inflight.current = null;
      }
    })();
    inflight.current = { id, p: self };
    return self;
  }, [prepare, ask, getSvg]);

  useEffect(() => {
    if ((active || warm) && ready) void build();
  }, [active, warm, ready, build]);

  useEffect(() => {
    if (idle) {
      run.current++;
      inflight.current = null;
      setBusy(false);
      rp.current(null);
    }
  }, [idle]);

  useEffect(
    () => () => {
      run.current++;
      inflight.current = null;
      rp.current(null);
    },
    [],
  );

  return (
    <div className="mf-exp">
      <div className="mf-fmt one">
        <button
          type="button"
          className="pri"
          disabled={!pdf || busy}
          onClick={() => {
            if (pdf) downloadBlob(pdf, FILENAME, "application/pdf");
          }}
        >
          {busy && !pdf ? <LoaderCircle size={16} className="mp-spin" aria-hidden /> : <Download size={16} aria-hidden />}
          <span>{busy && !pdf ? "Building PDF…" : "Download PDF"}</span>
        </button>
      </div>

      <div className="mf-exp-view">
        {sheets && sheets.length > 0 && <MobileSheetPreview sheets={sheets} />}
        {sheets && sheets.length === 0 && !busy && <div className="mp-state">Preview unavailable on this device. Tap Download PDF above.</div>}
        {!busy && !err && !sheets && (
          <div className="mf-exp-wait" role="status">
            <b>Your drawing set isn’t ready yet</b>
            <button type="button" className="mf-btn" onClick={() => void build()}>Build it now</button>
          </div>
        )}
        {busy && !sheets && (
          <div className="mf-exp-wait" role="status">
            <LoaderCircle size={26} className="mp-spin" aria-hidden />
            <b>Building your 4-page PDF…</b>
            <span>Floor plan, elevations, isometric view and ground floor plan</span>
          </div>
        )}
        {err && !busy && (
          <div className="mf-exp-wait bad" role="alert">
            <TriangleAlert size={26} aria-hidden />
            <b>Could not build the PDF</b>
            <span>{err}</span>
            <button type="button" className="mf-btn" onClick={() => void build()}>Try again</button>
          </div>
        )}
      </div>

      {note && !busy && <p className="mf-exp-note">{note}</p>}
    </div>
  );
}
