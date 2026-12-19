/* strict-gate.js: no frame is ever drawn with a red check.
   Every edit path (drag, keys, undo, type/brief switches, auto-fit, saved layouts) ends in draw().
   draw() is wrapped: the state is validated first, and a red state is replaced by the last
   green state (or a freshly generated green layout when none exists).
   Messages ("Blocked: ...", brief/type switch results) appear as a toast that stays for
   STRICT.noticeMs (10 s by default). */
(function () {
  if (!window.STRICT || !STRICT.enabled || !window.__strict) return;
  if (window.__strictGate) return; // loaded twice: never wrap draw() twice
  const V = __strict.validate,
    cl = (o) => JSON.parse(JSON.stringify(o));
  const floors = cl(S.mins || {}); // rule floors: room minimums may be raised, never lowered
  let good = null,
    goodKey = "",
    busy = false;

  // ---- toast ------------------------------------------------------------------------------
  const css = document.createElement("style");
  css.textContent =
    "#strict-toast{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom,0px));" +
    "z-index:99999;width:max-content;max-width:min(88vw,340px);display:none;align-items:center;gap:10px;padding:8px 16px 8px 8px;" +
    "border-radius:99px;border:1px solid var(--bdr,rgba(0,0,0,.14));background:var(--card,#fff);color:var(--fg,#1a1d24);" +
    "font:600 13.5px/1.3 var(--wf,system-ui),system-ui,sans-serif;box-shadow:0 8px 24px rgba(20,24,40,.16);cursor:pointer;" +
    "animation:stIn .2s ease both}" +
    "@keyframes stIn{from{opacity:0;transform:translate(-50%,8px)}to{opacity:1;transform:translate(-50%,0)}}" +
    "#strict-toast .i{flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:var(--warn,#f59e0b);color:#fff}" +
    "#strict-toast.ok .i{background:var(--acc,#4f5bff)}" +
    "#strict-toast .t{flex:1;min-width:0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}";
  document.head.appendChild(css);

  const box = document.createElement("div");
  box.id = "strict-toast";
  box.setAttribute("role", "status");
  box.setAttribute("aria-live", "polite");
  box.innerHTML = '<i class="i" aria-hidden="true"></i><span class="t"></span>';
  const ICON_OK =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    ICON_WARN =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M12 6v8M12 18.5v.01"/></svg>';
  document.body.appendChild(box);
  let timer = 0,
    left = 0,
    started = 0;

  function hide() {
    clearTimeout(timer);
    box.style.display = "none";
  }
  function arm(ms) {
    clearTimeout(timer);
    left = ms;
    started = Date.now();
    timer = setTimeout(hide, ms);
  }
  function toast(msg, kind) {
    box.className = kind == "ok" ? "ok" : "";
    box.querySelector(".t").textContent = msg;
    box.querySelector(".i").innerHTML = kind == "ok" ? ICON_OK : ICON_WARN;
    box.style.display = "flex";
    box.style.animation = "none";
    void box.offsetWidth;
    box.style.animation = "";
    arm(kind == "ok" ? 2800 : 4500);   // brief: a note, not a banner. Hover or hold pauses it.
  }
  box.addEventListener("click", hide);
  // Hovering (or holding a finger on) the toast pauses the countdown so a long message can be read.
  box.addEventListener("pointerenter", () => {
    if (box.style.display != "none") {
      clearTimeout(timer);
      left -= Date.now() - started;
    }
  });
  box.addEventListener("pointerleave", () => {
    if (box.style.display != "none") arm(Math.max(left, 2000));
  });

  // Brief / type / shape / plot notes all go through the editor's note() -> window.flash().
  // Route them to the toast too, so none of them vanish after 5 s or on the next redraw.
  window.flash = function (m) {
    toast(
      m,
      /blocked|cannot|can't|not fit|fails|does not|no tested/i.test(m)
        ? "warn"
        : "ok",
    );
  };

  // ---- gate -------------------------------------------------------------------------------
  function clampRules() {
    Object.keys(floors).forEach((k) => {
      if (S.mins[k] != null && S.mins[k] < floors[k]) S.mins[k] = floors[k];
    });
  }

  function generate() {
    // first green layout: the current brief first, then the others
    const order = [S.beds, 2, 1, 3].filter((b, i, a) => a.indexOf(b) == i);
    for (const b of order) {
      try {
        const r = __strict.cands(b, null, false, 1);
        if (r && r.best) return r.best.c;
      } catch (e) {}
    }
    for (const b of order)
      for (const s of ["R", "T", "L", "U"]) {
        // legacy fallback
        try {
          const c = fresh(b, s);
          __strict.placePlot(c);
          if (!V(c).length) return c;
        } catch (e) {}
      }
    return null;
  }

   function gate() {
    if (window.FREE && FREE.on) return;        // free editing: never revert an edit
    if (busy) return; busy = true;
    try {
      clampRules();
      const key = JSON.stringify(S);
      if (key === goodKey) return; // identical to a state already proven green
      const red = V(S);
      if (!red.length) {
        good = cl(S);
        goodKey = key;
        return;
      }
      const repl = good && !V(cl(good)).length ? cl(good) : generate();
      if (!repl) return; // nothing green exists: leave state as is, never loop
      S = repl;
      drag = null;
      selO = null;
      selWall = null;
      selEdge = null;
      if (sel && !R(sel)) sel = null;
      good = cl(S);
      goodKey = JSON.stringify(S);
      const j = JSON.stringify(S); // drop the no-op undo entry the blocked edit pushed
      while (hist.length && JSON.stringify(hist[hist.length - 1]) == j)
        hist.pop();
      toast(
        "Blocked: " +
          red[0] +
          (red.length > 1 ? " (+" + (red.length - 1) + " more)" : ""),
        "warn",
      );
    } finally {
      busy = false;
    }
  }

  const _draw = draw;
  window.draw = draw = function () {
    gate();
    return _draw.apply(this, arguments);
  };
  window.__strictGate = { gate, generate, toast };
  gate();
  draw();
})();