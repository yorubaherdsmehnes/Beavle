/* 24-trial-events.js - live-trial telemetry + colours for hosts that do not theme the editor. Classic script: loaded last, touches no engine globals.
   Only active when the editor runs inside another same-origin page (the EnumeratorOS trial step). It reports
   what the respondent did by dispatching "trial:event" on the parent window. Standalone, or framed by anything
   that does not listen, it does nothing visible. No plan data, no typed values: only control labels and counts. */
(function () {
  "use strict";
  var PRODUCT = "iDRAW";
  var parentWin = null;
  try {
    if (window.parent && window.parent !== window) parentWin = window.parent;
  } catch (e) {}
  if (!parentWin) return;

  /* The editor normally takes its colours from the EazyBuild site (18-host-bridge.js reads the site's --color-wave-*
     tokens). A host without those tokens (the EnumeratorOS trial step) never themes it, which leaves active buttons
     unreadable. For such hosts only, apply the site's light theme directly. The EazyBuild site is unaffected. */
  var LIGHT = {
    "--bg": "#eaeee4", "--fg": "#1a1d24", "--card": "#fcfbff", "--ok": "#6b7a52", "--bad": "#9b4a3d",
    "--acc": "#4c5fff", "--warn": "#a98544", "--mut": "color-mix(in srgb,#1a1d24 62%,transparent)",
    "--bd": "color-mix(in srgb,#949983 55%,transparent)", "--dim": "#949983",
    "--bdr": "color-mix(in srgb,#949983 35%,transparent)", "--wb": "#949983", "--rc": "12px", "--rcard": "16px",
    "--sh": "0 1px 3px rgba(20,20,15,.05),0 8px 24px rgba(20,20,15,.06)",
    "--shb": "0 1px 1px rgba(255,255,255,.25) inset,0 1px 2px rgba(20,20,15,.08),0 4px 10px rgba(20,20,15,.10)",
    "--shba": "0 1px 2px rgba(20,20,15,.12) inset",
    "--shi": "inset 0 1.5px 3px rgba(30,50,48,.09),inset 0 -1px 0 rgba(255,255,255,.5)",
    "--ease": "cubic-bezier(.4,0,.2,1)"
  };
  try {
    var hostAccent = parentWin.getComputedStyle(parentWin.document.documentElement).getPropertyValue("--color-wave-accent");
    if (!String(hostAccent).trim()) {
      var root = document.documentElement;
      root.setAttribute("data-theme", "light");
      Object.keys(LIGHT).forEach(function (k) { root.style.setProperty(k, LIGHT[k]); });
    }
  } catch (e) {}

  function clip(s, n) {
    return String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
  }

  function emit(type, data) {
    try {
      var detail = { product: PRODUCT, type: type, ts: Date.now() };
      if (data) detail.data = data;
      parentWin.dispatchEvent(new parentWin.CustomEvent("trial:event", { detail: detail }));
    } catch (e) {}
  }

  /* A short, stable name for the control that was used (data-* flag, id, aria-label, title, then visible text). */
  function labelOf(el) {
    var c = el && el.closest ? el.closest("button,[role=button],summary,select,input,textarea,a") : null;
    if (!c) return null;
    var ds = c.dataset || {};
    var keys = Object.keys(ds);
    if (keys.length) return clip(keys[0] + "=" + ds[keys[0]], 40);
    return clip(c.id || c.getAttribute("aria-label") || c.getAttribute("title") || c.textContent, 40) || c.tagName.toLowerCase();
  }

  var planCreated = false;
  var lastCanvasTs = 0;
  var errorCount = 0;

  function inSetup(el) {
    return !!(el && el.closest && el.closest("#z-brief,#z-size,#z-site"));
  }

  function onUse(e) {
    var t = e.target;
    var name = labelOf(t);
    if (name) {
      emit("tool_used", { tool: name });
      if (/export|download|print|pdf|png|dxf|ifc/i.test(name)) emit("plan_exported", { via: name });
    } else if (t && t.closest && t.closest("#p")) {
      /* Taps on the plan drawing itself: counted at most once every 10 s so dragging does not flood the log. */
      var now = Date.now();
      if (now - lastCanvasTs > 10000) {
        lastCanvasTs = now;
        emit("tool_used", { tool: "plan-edit" });
      }
    }
    if (!planCreated && inSetup(t)) {
      planCreated = true;
      emit("plan_created", { via: name || "setup" });
    }
  }

  document.addEventListener("click", onUse, true);
  document.addEventListener(
    "change",
    function (e) {
      var t = e.target;
      if (!planCreated && inSetup(t)) {
        planCreated = true;
        emit("plan_created", { via: labelOf(t) || "setup" });
      }
    },
    true
  );

  function onError(msg) {
    if (errorCount >= 5) return;
    errorCount += 1;
    emit("error", { message: clip(msg, 200) });
  }
  window.addEventListener("error", function (e) {
    onError(e && e.message);
  });
  window.addEventListener("unhandledrejection", function (e) {
    onError(e && e.reason && (e.reason.message || e.reason));
  });

  emit("trial_started");
})();
