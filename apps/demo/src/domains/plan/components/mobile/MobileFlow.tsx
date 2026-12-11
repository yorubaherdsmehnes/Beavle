"use client";
import { IDRAW_MOBILE_FRAME_SRC } from "@/domains/plan/idrawAssets";
import "./mobile.css";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Frame,
  Hand,
  RotateCw,
  ArrowLeft,
  ArrowRight,
  Eye,
  Ellipsis,
  Layers,
  Link2,
  Maximize,
  Minus,
  PencilRuler,
  Plus,
  Redo2,
  RotateCcw,
  Sparkles,
  Undo2,
} from "lucide-react";
import AreaBar, { type AreaInfo, type Unit } from "./AreaBar";
import ShapeStep from "./ShapeStep";
import { HouseTypeStep, KindStep } from "./HouseSteps";
import ExportStep, { type Prep } from "./ExportStep";
import { preloadExportLibs } from "@/domains/plan/export/preload";

const STEPS = ["Type", "Bedrooms", "Shape", "Plan", "3D", "Preview"] as const;
const TITLES = [
  "Building type",
  "How many bedrooms",
  "House shape",
  "Your floor plan",
  "See it in 3D",
  "Preview & download",
] as const;

const KIND = 0, HOUSE = 1, SHAPE = 2, PLAN = 3, VIEW3D = 4, EXPORT = 5;

type Info = {
  o: null | { k: string; w: number; o: number; len: number; room: string; side: string };
  e: null | { room: string; side: string; len: number; sh: string | null; op: boolean };
  sel: string | null;
  single: boolean;
};

const INFO_JS = `(function(){var o=null,e=null,L,d,g,r,s,t;
if(selO){L=selO.k=="d"?S.doors:S.wins;d=L[selO.i];if(d){g=G(R(d.r),d.s,0);o={k:selO.k,w:d.w,o:d.o,len:g[6],room:R(d.r).name,side:d.s}}}
if(selEdge&&(r=R(selEdge.id))){s=selEdge.m.toUpperCase();t=otherAt(r,s);e={room:r.name,side:s,len:G(r,s,0)[6],sh:t?t.name:null,op:t?!!isOpen(r,t):false}}
return JSON.stringify({o:o,e:e,sel:sel&&R(sel)?R(sel).name:null,single:!!(window.FREE&&FREE.single)})})()`;

const AREA_JS = `(function(){try{var rs=S.rooms;if(!rs||!rs.length)return null;var x0=1e9,y0=1e9,x1=-1e9,y1=-1e9,s;rs.forEach(function(r){x0=Math.min(x0,r.x);y0=Math.min(y0,r.y);x1=Math.max(x1,r.x+r.w);y1=Math.max(y1,r.y+r.h)});try{s=shape()[0]}catch(e){}return JSON.stringify({a:builtArea(),w:x1-x0+.45,d:y1-y0+.45,u:UNIT,s:s})}catch(e){return null}})()`;

const ROW_CSS = `
.mf .mf-arearow{position:relative;z-index:6;flex:none;display:flex;flex-direction:row;flex-wrap:nowrap;align-items:center;gap:8px;margin:12px 14px 0}
.mf .mf-arearow .mf-area{flex:0 1 auto;display:flex;align-items:center;height:44px;margin:0;padding:0 14px;border-radius:20px;background:var(--mf-sheet);color:#1a1d24;white-space:nowrap}
.mf .mf-arearow .mf-area-num{display:flex;align-items:baseline;gap:4px}
.mf .mf-arearow .mf-area-num b{font-size:24px;line-height:1}
.mf .mf-arearow .mf-rowctl{margin-left:auto;display:flex;flex-direction:row;flex-wrap:nowrap;align-items:center;gap:8px;flex:none}
.mf .mf-arearow .mf-mode{flex:none;display:flex;flex-direction:row;align-items:center;gap:2px;width:auto;height:44px;padding:3px;border:1px solid var(--mf-line);border-radius:22px;background:var(--mf-sheet);box-shadow:var(--shadow-button)}
.mf .mf-arearow .mf-mode button{flex:none;min-width:52px;height:36px;min-height:0;padding:0 10px;border:0;border-radius:18px;background:transparent;box-shadow:none;font:600 15px var(--font-inter),system-ui,sans-serif;color:#1a1d2480!important}
.mf .mf-arearow .mf-mode button.on,.mf .mf-arearow[data-edit="true"] .mf-mode button.on{background:var(--mf-acc);color:#fff!important}
.mf .mf-tn-back.lab{width:auto;padding:0 12px;gap:4px}
.mf .mf-fabs.tr .mf-menuwrap{position:relative;display:block}
.mf .mf-fabs.tr .mf-pop{top:100%;left:auto;right:0;margin-top:8px;z-index:8}
.mf .mf-fabs.tr .mf-pop button.on{background:color-mix(in srgb,var(--mf-acc) 12%,transparent)}
.mf .mf-chrome .mf-bar{position:absolute;left:14px;right:14px;bottom:12px;display:grid;grid-template-columns:1fr auto 1fr;align-items:end;gap:0}
.mf .mf-chrome .mf-bar .mf-bgrp{display:flex;flex-direction:column-reverse;justify-self:start;align-items:center;gap:8px;flex:none}
.mf .mf-chrome .mf-bar .mf-bgrp.r{grid-column:3;justify-self:end;flex-direction:column-reverse}
.mf .mf-chrome .mf-bar>.mf-fab{justify-self:end;grid-column:3}
.mf .mf-chrome .mf-bar .mf-fab{width:44px;height:44px;flex:none}
.mf .mf-chrome .mf-bar .mf-step{grid-column:2;justify-self:center;align-self:end;display:flex;flex-direction:row;align-items:center;justify-content:center;gap:6px;flex:none;margin:0 0 -2px;padding:0;border:0;background:none;box-shadow:none}
.mf .mf-chrome .mf-bar .mf-step button.mf-fab{width:48px;height:48px;border-radius:50%;background:var(--mf-acc);border-color:transparent;color:#fff;box-shadow:0 6px 14px -6px color-mix(in srgb,var(--mf-acc) 70%,#000)}
.mf .mf-chrome .mf-bar .mf-step span{min-width:58px;text-align:center;white-space:nowrap;font:700 15px var(--font-ibm-plex-mono),monospace;letter-spacing:-.01em;color:#1a1d24}
.mf .mf-vp.plan iframe{inset:0;width:100%;height:100%}
.mf .mf-chrome .mf-fabs.tl,.mf .mf-chrome .mf-fabs.tr{top:12px}
.mf .mf-chrome .mf-fabs.tl{left:14px}.mf .mf-chrome .mf-fabs.tr{right:14px}
.mf .mf-chrome .mf-fabs .mf-fab,.mf .mf-chrome .mf-bar .mf-fab{width:44px;height:44px;border-color:color-mix(in srgb,#1a1d24 7%,transparent);box-shadow:0 3px 10px -5px #1a1d2440,0 1px 1px #1a1d2414;color:#1a1d24d9}
.mf .mf-chrome .mf-fabs.tl .mf-fab{font-size:16px}
.mf .mf-vp .mf-hint{z-index:9}
.mf .mf-vp .mf-hint[data-plan="true"]{bottom:74px;max-width:calc(100% - 28px);overflow:visible;text-overflow:clip}
.mf .mf-scrim{position:fixed;inset:0;z-index:7;border:0;padding:0;background:transparent}
.mf .mf-chrome .mf-fabs.tr .mf-pop{position:absolute;top:calc(100% + 8px);right:0;left:auto;z-index:8;display:flex;flex-direction:column;align-items:stretch;gap:2px;width:max-content;min-width:164px;margin:0;padding:6px;border:1px solid color-mix(in srgb,#1a1d24 8%,transparent);border-radius:20px;background:#fff;color:#1a1d24;box-shadow:0 14px 32px -10px #1a1d2466,0 1px 2px #1a1d2420;pointer-events:auto}
.mf .mf-chrome .mf-fabs.tr .mf-pop button{display:flex;flex-direction:row;align-items:center;justify-content:flex-start;gap:12px;width:100%;height:46px;margin:0;padding:0 14px;border:0;border-radius:14px;background:transparent;box-shadow:none;color:#1a1d24;font:600 15px/1 var(--font-inter),system-ui,sans-serif;text-align:left;white-space:nowrap}
.mf .mf-chrome .mf-fabs.tr .mf-pop button svg{flex:none;width:18px;height:18px;color:var(--mf-acc)}
.mf .mf-chrome .mf-fabs.tr .mf-pop button:active{background:color-mix(in srgb,var(--mf-acc) 10%,transparent)}
.mf .mf-chrome .mf-fabs.tr .mf-pop button.on{background:color-mix(in srgb,var(--mf-acc) 12%,transparent);color:var(--mf-acc);font-weight:700}
`;

type Mode = "look" | "walls";
const MODES: { k: Mode; n: string; I: typeof Hand; hint: string }[] = [
  { k: "look", n: "Look", I: Hand, hint: "Drag to pan · pinch to zoom" },
  { k: "walls", n: "Edit", I: Frame, hint: "Tap a wall, then use − or +" },
];

function useSwipe(h: { l?: () => void; r?: () => void }) {
  const s = useRef<{ x: number; y: number } | null>(null);
  return {
    onPointerDown: (e: React.PointerEvent) => {
      s.current = { x: e.clientX, y: e.clientY };
    },
    onPointerUp: (e: React.PointerEvent) => {
      const p = s.current;
      s.current = null;
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 48) return;
      if (Math.abs(dx) > Math.abs(dy)) (dx < 0 ? h.l : h.r)?.();
    },
    onPointerCancel: () => {
      s.current = null;
    },
  };
}

export default function MobileFlow() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<Mode>("look");
  const [info, setInfo] = useState<Info>({ o: null, e: null, sel: null, single: true });
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hintOn, setHintOn] = useState(false);
  const [touching, setTouching] = useState(false);
  const [more, setMore] = useState(false);
  const hide = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [area, setArea] = useState<AreaInfo | null>(null);
  const [expSeen, setExpSeen] = useState(false);
  const [prep, setPrep] = useState<Prep>(null);
  const stepRef = useRef(0);

  const eng = useCallback((sel: string) => {
    (frame.current?.contentDocument?.querySelector(sel) as HTMLElement | null)?.click();
  }, []);

  const [src, setSrc] = useState<string>();
  useEffect(() => {
    const t = setTimeout(() => setSrc(IDRAW_MOBILE_FRAME_SRC), 250);
    return () => clearTimeout(t);
  }, []);

  const ping = useCallback(() => frame.current?.contentWindow?.postMessage({ type: "plan:ping" }, location.origin), []);
  useEffect(() => {
    if (ready || !src) return;
    const id = setInterval(ping, 400);
    return () => clearInterval(id);
  }, [ready, src, ping]);

  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data?.type !== "plan:ready") return;
      frame.current?.contentWindow?.postMessage({ type: "plan:theme", mode: "light" }, location.origin);
      setReady(true);
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, []);

  useEffect(() => {
    if (ready) {
      preloadExportLibs();
      return;
    }
    const t = setTimeout(preloadExportLibs, 3500);
    return () => clearTimeout(t);
  }, [ready]);

  const ev = useCallback((c: string) => {
    try {
      return (frame.current?.contentWindow as (Window & { eval: (c: string) => unknown }) | null | undefined)?.eval(c);
    } catch {
      return undefined;
    }
  }, []);

  const refresh = useCallback(() => {
    const r = ev(INFO_JS);
    if (typeof r === "string") setInfo(JSON.parse(r));
  }, [ev]);

  const later = useCallback(() => setTimeout(refresh, 40), [refresh]);
  const tab = useCallback((t: string) => eng(`.tabs [data-t="${t}"]`), [eng]);
  const byText = useCallback((starts: string) => {
    const bs = Array.from(frame.current?.contentDocument?.querySelectorAll("button") ?? []);
    (bs.find((b) => (b.textContent || "").trim().startsWith(starts)) as HTMLElement | undefined)?.click();
  }, []);
  const act = useCallback((a: string, t = "massing") => {
    tab(t);
    eng(`#ctl [data-a="${a}"]`);
  }, [tab, eng]);

  const nudge = useCallback((sign: 1 | -1) => {
    ev(
      `(function(){var e=selEdge;if(!e||!R(e.id))return;hist.push(clone(S));var dir=(e.m=="e"||e.m=="s")?1:-1;wallMove(e.m,e.id,dir*${sign}*WALL_STEP,${info.single ? "true" : "false"});draw()})()`,
    );
    navigator.vibrate?.(6);
    later();
  }, [ev, later, info.single]);

  useEffect(() => {
    if (!busy || !ready) return;
    const t = setTimeout(() => {
      ev("window.__duplex&&__duplex.clear()");
      eng('#bd [data-b="2"]');
      eng('#sh [data-p="R"]');
      setBusy(false);
    }, 80);
    return () => clearTimeout(t);
  }, [busy, ready, eng, ev]);

  useEffect(() => {
    if (!ready) return;
    const w = frame.current?.contentWindow as
      | (Window & { eval: (c: string) => unknown; __view?: { fit: () => void }; __panAll?: boolean; __tapSelect?: boolean })
      | null
      | undefined;
    if (!w) return;
    w.__tapSelect = false;
    w.__panAll = !(step === PLAN && mode !== "look");
    w.document.documentElement.classList.remove("m-rooms", "m-walls", "m-doors");
    if (step === PLAN && mode !== "look") w.document.documentElement.classList.add("m-" + mode);
    try {
      if (w.eval("S.plot.on")) act("X:pon");
    } catch {}
    w.__view?.fit();
  }, [ready, step, mode, act]);

  useEffect(() => {
    if (!ready) return;
    const d = frame.current?.contentDocument;
    if (!d) return;
    const on = () => later();
    d.addEventListener("pointerup", on, true);
    d.addEventListener("click", on, true);
    return () => {
      d.removeEventListener("pointerup", on, true);
      d.removeEventListener("click", on, true);
    };
  }, [ready, later]);

  const setSingle = useCallback((on: boolean) => {
    const lk = frame.current?.contentDocument?.getElementById("lk") as HTMLInputElement | null | undefined;
    if (lk) {
      lk.checked = !on;
      lk.dispatchEvent(new Event("change", { bubbles: true }));
    }
    later();
  }, [later]);

  useEffect(() => {
    if (ready && step === PLAN && mode === "walls") setSingle(true);
  }, [ready, step, mode, setSingle]);

  useEffect(() => {
    if (ready && step === PLAN) refresh();
  }, [ready, step, mode, refresh]);

  const fit = useCallback(
    () => (frame.current?.contentWindow as (Window & { __view?: { fit: () => void } }) | null | undefined)?.__view?.fit(),
    [],
  );

  const prepareExport = useCallback(async () => {
    eng('#vw [data-w="2d"]');
    await new Promise((r) => setTimeout(r, 280));
    fit();
    await new Promise((r) => setTimeout(r, 120));
  }, [eng, fit]);

  const readArea = useCallback(() => {
    const r = ev(AREA_JS);
    if (typeof r !== "string") return;
    const n = JSON.parse(r) as AreaInfo;
    setArea((p) =>
      p && Math.abs(p.a - n.a) < 1e-3 && Math.abs(p.w - n.w) < 1e-3 && Math.abs(p.d - n.d) < 1e-3 && p.u === n.u && p.s === n.s
        ? p
        : n,
    );
  }, [ev]);

  useEffect(() => {
    if (!ready || step !== PLAN) return;
    readArea();
    const id = setInterval(readArea, 160);
    return () => clearInterval(id);
  }, [ready, step, readArea]);

  const setUnit = useCallback((u: Unit) => {
    eng(`#un [data-u="${u}"]`);
    readArea();
    later();
  }, [eng, readArea, later]);

  useEffect(() => {
    if (ready) readArea();
  }, [ready, readArea]);

  useEffect(() => {
    if (step >= VIEW3D) setExpSeen(true);
  }, [step]);

  const unit: Unit = area?.u ?? "m";
  useEffect(() => {
    if (ready) eng(`#vw [data-w="${step === VIEW3D ? "3d" : "2d"}"]`);
  }, [step, ready, eng]);

  stepRef.current = step;
  const restoreView = useCallback(() => eng(`#vw [data-w="${stepRef.current === VIEW3D ? "3d" : "2d"}"]`), [eng]);

  const go = useCallback((n: number) => {
    const t = Math.max(0, Math.min(STEPS.length - 1, n));
    if (t >= PLAN && stepRef.current < PLAN) setBusy(true);
    setStep(t);
    setMore(false);
    navigator.vibrate?.(8);
  }, []);

  const advance = (from: number) => {
    setTimeout(() => {
      if (stepRef.current === from) go(from + 1);
    }, 220);
  };

  const swipe = useSwipe({
    l: () => go(step + 1),
    r: () => go(step - 1),
  });
  const edgeL = useSwipe({ r: () => go(step - 1) });
  const edgeR = useSwipe({ l: () => go(step + 1) });

  useEffect(() => {
    if (busy || (step !== PLAN && step !== VIEW3D)) return;
    setHintOn(true);
    const t = setTimeout(() => setHintOn(false), 2800);
    return () => clearTimeout(t);
  }, [step, mode, busy]);

  const pickMode = (m: Mode) => {
    setMode(m);
    setMore(false);
    navigator.vibrate?.(8);
  };
  const ms = useSwipe({
    l: () => pickMode(MODES[Math.min(MODES.length - 1, MODES.findIndex((m) => m.k === mode) + 1)].k),
    r: () => pickMode(MODES[Math.max(0, MODES.findIndex((m) => m.k === mode) - 1)].k),
  });
  const modeStrip = {
    onPointerDown: (e: React.PointerEvent) => {
      e.stopPropagation();
      ms.onPointerDown(e);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.stopPropagation();
      ms.onPointerUp(e);
    },
    onPointerCancel: () => ms.onPointerCancel(),
  };

  /* The controls fade while the plan itself is being touched. Pressing a control is not that: it must not dim them. */
  const onControl = (e: React.SyntheticEvent) => !!(e.target as HTMLElement | null)?.closest?.(".mf-chrome button, .mf-pop, .mf-scrim");

  const touchVp = (v: boolean) => {
    clearTimeout(hide.current);
    if (v) setTouching(true);
    else hide.current = setTimeout(() => setTouching(false), 1200);
  };

  const editing = step === PLAN || step === VIEW3D;

  return (
    <div className="mf" data-touch={touching} data-step={step}>
      <style>{ROW_CSS}</style>
      <div className="mf-title" key={`t${step}`}>
        <span className="mf-count">
          {step === 0 && (
            <>
              <a className="mf-alldemos" href="/">&larr; All demos</a> <i>·</i>{" "}
            </>
          )}
          iDRAW Lite <i>·</i> Step {step + 1} of {STEPS.length}
        </span>
        <div className="mf-title-row">
          <h1>{TITLES[step]}</h1>
          <div className="mf-topnav">
            {step > 0 && step < EXPORT && (
              <button type="button" className="mf-tn mf-tn-back lab" aria-label="Previous step" onClick={() => go(step - 1)}>
                <ArrowLeft size={15} />
                Back
              </button>
            )}
            {step < EXPORT && (
              <button type="button" className="mf-tn mf-tn-next" onClick={() => go(step + 1)}>
                {step + 1 === PLAN ? "Create" : step === PLAN ? "View 3D" : step === VIEW3D ? "Preview" : "Next"}
                {step === VIEW3D ? <Eye size={15} /> : <ArrowRight size={15} />}
              </button>
            )}
            {step === EXPORT && (
              <button type="button" className="mf-tn mf-tn-back" aria-label="Previous step" onClick={() => go(VIEW3D)}>
                <ArrowLeft size={16} />
              </button>
            )}
            {step === EXPORT && (
              <button type="button" className="mf-tn mf-tn-back-l" onClick={() => go(PLAN)}>
                <PencilRuler size={15} />
                Edit plan
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="mf-prog" role="tablist" aria-label="Steps">
        {STEPS.map((label, i) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={i === step}
            aria-label={label}
            className={i === step ? "on" : i < step ? "done" : ""}
            onClick={() => go(i)}
          />
        ))}
      </div>

      {step === PLAN && (
        <div className="mf-arearow" data-edit={mode === "walls"}>
          <AreaBar info={area} />
          <div className="mf-rowctl">
            <div className="mf-seg mf-mode" role="tablist" aria-label="Mode" {...modeStrip}>
              {MODES.map((m) => (
                <button key={m.k} type="button" role="tab" className={mode === m.k ? "on" : ""} aria-selected={mode === m.k} onClick={() => pickMode(m.k)}>
                  {m.n}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {step < PLAN && (
        <main key={step} className="mf-card" {...swipe}>
          {step === KIND && <KindStep onSelect={() => advance(KIND)} />}
          {step === HOUSE && <HouseTypeStep onSelect={() => advance(HOUSE)} />}
          {step === SHAPE && <ShapeStep onSelect={() => advance(SHAPE)} />}
        </main>
      )}

      <section
        className={`mf-vp ${editing ? "show" : ""} ${step === PLAN ? "plan" : ""} ${step === VIEW3D ? "v3d" : ""} ${step >= EXPORT ? "off" : ""}`}
        aria-label="Plan viewport"
        aria-hidden={step >= EXPORT}
        onPointerDown={(e) => { if (!onControl(e)) touchVp(true); }}
        onPointerUp={() => touchVp(false)}
        onPointerCancel={() => touchVp(false)}
      >
        <iframe ref={frame} src={src} title="Plan" onLoad={ping} style={{ touchAction: "none" }} />
        <i className="mf-edge l" {...edgeL} />
        <i className="mf-edge r" {...edgeR} />

        {step === PLAN && !busy && (
          <div className="mf-chrome" data-edit={mode === "walls"}>
            <div className="mf-fabs tr">
              <div className="mf-menuwrap">
                <button type="button" className="mf-fab" aria-label="Plan tools" aria-haspopup="menu" aria-expanded={more} onClick={() => setMore((v) => !v)}>
                  <Ellipsis size={22} />
                </button>
                {more && (
                  <>
                    <button type="button" className="mf-scrim" aria-hidden tabIndex={-1} onClick={() => setMore(false)} />
                    <div className="mf-pop" role="menu">
                      {mode === "look" ? (
                        <>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              fit();
                              setMore(false);
                            }}
                          >
                            <Maximize size={16} />
                            Fit
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              eng("#rs");
                              setMore(false);
                            }}
                          >
                            <Layers size={16} />
                            Reset
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            role="menuitemradio"
                            aria-checked={info.single}
                            className={info.single ? "on" : ""}
                            onClick={() => {
                              setSingle(true);
                              setMore(false);
                            }}
                          >
                            <Minus size={16} />
                            This wall only
                          </button>
                          <button
                            type="button"
                            role="menuitemradio"
                            aria-checked={!info.single}
                            className={!info.single ? "on" : ""}
                            onClick={() => {
                              setSingle(false);
                              setMore(false);
                            }}
                          >
                            <Link2 size={16} />
                            Joined walls
                          </button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="mf-fabs tl">
              <button
                type="button"
                className="mf-fab"
                disabled={!area}
                aria-label={`Units: ${unit === "m" ? "metres" : "feet"}. Tap to switch to ${unit === "m" ? "feet" : "metres"}`}
                onClick={() => setUnit(unit === "m" ? "ft" : "m")}
              >
                {unit}
              </button>
            </div>

            <div className="mf-bar" data-edit={mode === "walls"}>
              <div className="mf-bgrp">
                <button type="button" className="mf-fab" aria-label="Undo" onClick={() => eng("#bk")}>
                  <Undo2 size={20} />
                </button>
                {mode === "walls" && (
                  <button type="button" className="mf-fab" aria-label="Redo" onClick={() => byText("Redo")}>
                    <Redo2 size={20} />
                  </button>
                )}
              </div>

              {mode === "walls" && info.e && (
                <div className="mf-step" role="group" aria-label={`Move wall ${unit === "ft" ? "1 foot" : "0.3 metres"}`}>
                  <button type="button" className="mf-fab" aria-label={`Move wall in ${unit === "ft" ? "1 foot" : "0.3 metres"}`} onClick={() => nudge(-1)}>
                    <Minus size={20} />
                  </button>
                  <span>{unit === "ft" ? "1 ft" : "0.3 m"}</span>
                  <button type="button" className="mf-fab" aria-label={`Move wall out ${unit === "ft" ? "1 foot" : "0.3 metres"}`} onClick={() => nudge(1)}>
                    <Plus size={20} />
                  </button>
                </div>
              )}

              <div className="mf-bgrp r">
                <button type="button" className="mf-fab" aria-label="Rotate plan" onClick={() => eng('[data-fe="r:cw"]')}>
                  <RotateCw size={20} />
                </button>
                {mode === "walls" && (
                  <button type="button" className="mf-fab" aria-label="Fit plan to screen" onClick={fit}>
                    <Maximize size={20} />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {step === VIEW3D && !busy && !prep && (
          <div className="mf-chrome">
            <div className="mf-bar">
              <button type="button" className="mf-fab" aria-label="Reset to default view" title="Back to the standard three-quarter view" onClick={() => eng("#v3def")}>
                <RotateCcw size={20} />
              </button>
            </div>
          </div>
        )}

        {busy && (
          <div className="mf-gen">
            <Sparkles size={28} />
            <span>Generating your plan…</span>
          </div>
        )}

        {step === VIEW3D && prep && !busy && (
          <div className="mf-prep" role="status" aria-live="polite">
            <div className="mf-prep-card">
              <b>Preparing your drawings</b>
              <span>{prep.label}…</span>
              <div className="mf-prep-bar" aria-hidden>
                <i style={{ "--p": prep.pct } as React.CSSProperties} />
              </div>
            </div>
          </div>
        )}

        {!busy && !(step === VIEW3D && prep) && editing && (
          <p className="mf-hint" data-plan={step === PLAN || step === VIEW3D} data-on={hintOn}>
            {step === VIEW3D ? "Drag to orbit · pinch to zoom" : MODES.find((m) => m.k === mode)?.hint}
          </p>
        )}
      </section>

      {expSeen && (
        <div className="mf-expwrap" data-on={step === EXPORT}>
          <ExportStep
            frame={frame}
            active={step === EXPORT}
            warm={step === VIEW3D}
            idle={step < VIEW3D}
            ready={ready}
            prepare={prepareExport}
            restoreView={restoreView}
            onPrep={setPrep}
          />
        </div>
      )}
    </div>
  );
}
