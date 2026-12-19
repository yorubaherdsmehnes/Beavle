/* 20-pan-zoom.js - Pan and zoom for the 2D plan. Works by overriding the SVG viewBox; the engine rewrites the viewBox on every redraw, so a MutationObserver re-applies the user's view.
   Gestures: wheel = zoom at cursor | middle mouse, Space+drag, or drag on empty background = pan | two fingers = pan + pinch | double-click empty background = fit.
   window.__panAll (set by a host page) makes a one-finger drag pan everywhere, for view-only screens. window.__view.fit() returns to the fitted view. */
(function () {
  var svg = document.getElementById("p");
  if (!svg) return;
  svg.style.touchAction = "none";
  var tapId = null, tapX = 0, tapY = 0, ov = null, base = null, mine = "", pts = {}, mode = null, anchor = null, p0 = null, space = false, synth = false;

  function vb() { return svg.getAttribute("viewBox").split(/\s+/).map(Number); }
  function toUser(cx, cy) {
    var m = svg.getScreenCTM(); if (!m) return { x: 0, y: 0 };
    var q = new DOMPoint(cx, cy).matrixTransform(m.inverse()); return { x: q.x, y: q.y };
  }
  function set(a) { if (a.length !== 4 || a.some(function (n) { return !isFinite(n); })) return; ov = a; mine = a.join(" "); svg.setAttribute("viewBox", mine); }
  function begin() { if (!base) base = vb(); if (!ov) ov = base.slice(); }
  /* Keep user point u under client point (cx, cy) at width w. */
  function place(u, cx, cy, w) {
    var k = w / ov[2], a = [ov[0], ov[1], w, ov[3] * k];
    set(a);
    var q = toUser(cx, cy); a[0] += u.x - q.x; a[1] += u.y - q.y; set(a);
  }
  function clampW(w) { return Math.min(Math.max(w, base[2] * 0.12), base[2] * 6); }
  function isBg(t) { return t === svg || !(t.closest && t.closest("[data-id],[data-r],[data-h],[data-k],[data-m]")); }
  function ids() { return Object.keys(pts); }

  new MutationObserver(function () {
    /* mine is "" until the first pan/zoom step after fit(): writing it then would blank the plan (empty viewBox). */
    if (!ov || !mine) return;
    var cur = svg.getAttribute("viewBox");
    if (cur !== mine) { base = vb(); svg.setAttribute("viewBox", mine); }
  }).observe(svg, { childList: true });

  function startPan(e) { begin(); mode = "pan"; anchor = toUser(e.clientX, e.clientY); }
  function startPinch() {
    begin(); mode = "pinch";
    var a = pts[ids()[0]], b = pts[ids()[1]];
    p0 = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, w: ov[2] };
    anchor = toUser((a.x + b.x) / 2, (a.y + b.y) / 2);
  }
  function eat(e) { e.stopPropagation(); e.preventDefault(); }

  document.addEventListener("pointerdown", function (e) {
    if (synth || !svg.contains(e.target)) return;
    /* A primary pointerdown means no other finger is down. If a tap redrew the plan, its pointerup went to a removed node and never reached us, leaving a ghost finger that made the next tap look like a pinch (and swallowed it). */
    if (e.isPrimary) { pts = {}; mode = null; tapId = null; }
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (ids().length === 2) {
      if (mode !== "pan") { /* a one-finger edit may be in flight: cancel it cleanly */
        synth = true;
        try { svg.dispatchEvent(new PointerEvent("pointercancel", { pointerId: +ids()[0], pointerType: e.pointerType, bubbles: true, cancelable: true })); } catch (x) {}
        synth = false;
      }
      startPinch(); eat(e); return;
    }
    if (window.__tapSelect && e.pointerType !== "mouse" || window.__tapSelect && e.button === 0) {
      var rc = e.target.closest && e.target.closest("rect[data-id]");
      if (rc && !e.target.closest("[data-m=open]")) { tapId = rc.getAttribute("data-id"); tapX = e.clientX; tapY = e.clientY; startPan(e); try { svg.setPointerCapture(e.pointerId); } catch (x) {} eat(e); return; }
    }
    var want = e.pointerType === "mouse"
      ? e.button === 1 || (e.button === 0 && (space || isBg(e.target)))
      : window.__panAll || isBg(e.target);
    if (want) { tapId = null; startPan(e); try { svg.setPointerCapture(e.pointerId); } catch (x) {} eat(e); }
  }, true);

  document.addEventListener("pointermove", function (e) {
    if (synth || !pts[e.pointerId]) return;
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (tapId && Math.hypot(e.clientX - tapX, e.clientY - tapY) > 8) tapId = null;
    if (mode === "pan" && ids().length === 1) {
      var q = toUser(e.clientX, e.clientY); set([ov[0] + anchor.x - q.x, ov[1] + anchor.y - q.y, ov[2], ov[3]]); eat(e);
    } else if (mode === "pinch" && ids().length >= 2) {
      var a = pts[ids()[0]], b = pts[ids()[1]], d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      place(anchor, (a.x + b.x) / 2, (a.y + b.y) / 2, clampW(p0.w * (p0.d / d))); eat(e);
    }
  }, true);

  function up(e) {
    if (synth || !pts[e.pointerId]) return;
    delete pts[e.pointerId];
    var was = mode;
    if (tapId && was === "pan" && !ids().length) { sel = tapId; sels = [tapId]; selO = null; selEdge = null; draw(); }
    tapId = null;
    if (was === "pinch" && ids().length === 1) { var r = pts[ids()[0]]; mode = "pan"; anchor = toUser(r.x, r.y); eat(e); return; }
    if (!ids().length) mode = null;
    if (was) eat(e);
  }
  document.addEventListener("pointerup", up, true);
  document.addEventListener("pointercancel", up, true);

  /* captured on document so the engine's own wheel-zoom (which keeps a separate view) never also fires */
  document.addEventListener("wheel", function (e) {
    if (!svg.contains(e.target)) return;
    e.preventDefault(); e.stopPropagation(); begin();
    var f = Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
    place(toUser(e.clientX, e.clientY), e.clientX, e.clientY, clampW(ov[2] * f));
  }, { passive: false, capture: true });

  window.__view = {
    fit: function () { ov = null; base = null; mine = ""; pts = {}; mode = null; if (typeof draw === "function") draw(); },
    /* Keyboard zoom about the centre of the current view: f < 1 zooms in, f > 1 zooms out. */
    zoom: function (f) {
      begin();
      var w = clampW(ov[2] * f), h = ov[3] * (w / ov[2]);
      set([ov[0] + ov[2] / 2 - w / 2, ov[1] + ov[3] / 2 - h / 2, w, h]);
    }
  };
  svg.addEventListener("dblclick", function (e) { if (isBg(e.target)) window.__view.fit(); });
  window.addEventListener("keydown", function (e) { if (e.code === "Space" && !/INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || "")) { space = true; e.preventDefault(); } });
  window.addEventListener("keyup", function (e) { if (e.code === "Space") space = false; });
})();