/* 23-material-pins.js - Material pins on the exterior 3D view (phone flow). Classic script: shares global scope with the other engine files; load order matters.
   The host page switches the pins on and passes the supplier list: window.IdrawPins.set({ on, items }). 16-three-view.js calls
   window.IdrawPins.frame(camera, root, W, H) after every render. Pins sit on real surfaces of the model (walls, windows, doors, plinth, roof, ground),
   are decluttered like map labels (few labels at the default zoom, more as you zoom in), and the rest fold into a "+N" badge.
   Tapping a badge freezes the view under a scrim and spreads the bundled materials out; tapping the scrim goes back. Mirrors src/domains/plan/materialPins. */
(function () {
  /* Every ad bubble opens the same WhatsApp chat. Keep in sync with AD_BUBBLE_WHATSAPP_URL in src/domains/plan/materialPins/materials.ts. */
  const AD_BUBBLE_WHATSAPP_URL = "https://wa.me/2348167380662?text=" + encodeURIComponent("I am interested in your bubble ads");
  const T = THREE,
    cvq = document.getElementById("cv"),
    UP = [0, 1, 0];
  let cfg = { on: false, items: [] },
    layer = null,
    bundleEl = null,
    dlgEl = null,
    noteEl = null,
    noteT = 0,
    els = {},
    itemsKey = "",
    shown = [],
    anchorsFor = null,
    anchors = {},
    cur = {},
    last = null,
    raf = 0,
    sig = "",
    lastKeyView = "";

  /* ---------- styles ---------- */
  function css() {
    if (document.getElementById("mpn-css")) return;
    const s = document.createElement("style");
    s.id = "mpn-css";
    s.textContent =
      ".mpn{position:absolute;overflow:hidden;pointer-events:none;z-index:5}" +
      ".mpn-pin{position:absolute;left:0;top:0;width:0;height:0;visibility:hidden}" +
      ".mpn-dot{position:absolute;left:-6px;top:-6px;width:8px;height:8px;border-radius:50%;background:var(--acc,#4f46e5);border:2px solid var(--card,#ffffff)}" +
      ".mpn-stem{position:absolute;left:-.5px;bottom:6px;width:1px;height:9px;background:var(--acc,#4f46e5)}" +
      ".mpn-tag,.mpn-chip{display:flex;flex-direction:column;align-items:center;gap:0;white-space:nowrap;border-radius:99px;border:1px solid var(--bdr,#c9ced6);background:var(--card,#ffffff);color:var(--fg,#1a1d24);font-family:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}" +
      ".mpn-tag{position:absolute;left:0;bottom:15px;transform:translateX(-50%);padding:3px 8px;pointer-events:auto}" +
      ".mpn-tag small,.mpn-chip small{font:600 8px/1.25 system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--dim,#6b7280)}" +
      ".mpn-tag b,.mpn-chip b{font:600 10.5px/1.25 system-ui,sans-serif}" +
      ".mpn-badge{position:absolute;right:-6px;top:-7px;min-width:17px;height:17px;padding:0 4px;box-sizing:border-box;border-radius:9px;background:var(--acc,#4f46e5);color:#fff;font:700 9.5px/17px system-ui,sans-serif;text-align:center}" +
      ".mpn-bundle,.mpn-dlg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:14px;background:color-mix(in srgb,var(--fg,#1a1d24) 52%,transparent);touch-action:none}" +
      ".mpn-bundle{z-index:6;cursor:pointer}.mpn-dlg{z-index:7}" +
      ".mpn-bwrap{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;align-content:center;max-height:100%;overflow:hidden}" +
      ".mpn-chip{min-height:44px;padding:8px 16px;justify-content:center}.mpn-chip b{font-size:12.5px}" +
      ".mpn-card{width:100%;max-width:320px;display:flex;flex-direction:column;gap:9px;padding:16px;border-radius:var(--rcard,16px);background:var(--card,#ffffff);border:1px solid var(--bdr,#c9ced6);color:var(--fg,#1a1d24);font-family:inherit;cursor:default}" +
      ".mpn-card h3{margin:0;font:700 15px system-ui,sans-serif}.mpn-card p{margin:0;font:400 13px/1.45 system-ui,sans-serif;color:var(--mut,#5b6270)}" +
      ".mpn-act{display:flex;justify-content:flex-end;gap:8px}" +
      ".mpn-act button{height:40px;padding:0 15px;border-radius:var(--rc,12px);border:1px solid var(--bdr,#c9ced6);background:var(--card,#ffffff);color:var(--fg,#1a1d24);font:600 13.5px system-ui,sans-serif}" +
      ".mpn-act button.go{background:var(--acc,#4f46e5);border-color:transparent;color:#fff}" +
      ".mpn-note{position:absolute;left:50%;bottom:74px;transform:translateX(-50%);z-index:8;max-width:calc(100% - 28px);padding:7px 13px;border-radius:99px;background:var(--fg,#1a1d24);color:var(--card,#ffffff);font:500 12px/1.35 system-ui,sans-serif;text-align:center;pointer-events:none}";
    document.head.appendChild(s);
  }
  function host() {
    return cvq && cvq.parentElement;
  }
  function ensureLayer() {
    const h = host();
    if (!h) return null;
    css();
    if (getComputedStyle(h).position === "static") h.style.position = "relative";
    if (!layer || layer.parentElement !== h) {
      layer = document.createElement("div");
      layer.className = "mpn";
      layer.setAttribute("data-pins", "1");
      h.appendChild(layer);
      els = {};
      itemsKey = "";
    }
    return layer;
  }

  /* ---------- anchors: points on real surfaces of the built scene ---------- */
  const rooms = () => (typeof S !== "undefined" && S.rooms) || [],
    inRooms = (x, z, pad) => rooms().some((r) => x >= r.x - pad && x <= r.x + r.w + pad && z >= r.y - pad && z <= r.y + r.h + pad),
    clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  function sidesOf(b, slab) {
    const s = b.getSize(new T.Vector3()),
      c = b.getCenter(new T.Vector3());
    if (slab)
      return [[1, 0], [-1, 0], [0, 1], [0, -1]].map((d) => ({ c, n: [d[0], 0, d[1]], t: d[0] ? [0, 0, 1] : [1, 0, 0], thick: d[0] ? s.x : s.z, len: d[0] ? s.z : s.x, y0: b.min.y, y1: b.max.y }));
    const tx = s.x < s.z;
    return [1, -1].map((k) => ({ c, n: tx ? [k, 0, 0] : [0, 0, k], t: tx ? [0, 0, 1] : [1, 0, 0], thick: tx ? s.x : s.z, len: tx ? s.z : s.x, y0: b.min.y, y1: b.max.y }));
  }
  /* Outward faces: open air in front, the building behind. Slabs face outward where no other slab is in front. */
  function outward(boxes, slab, floorBoxes) {
    const out = [];
    boxes.forEach((b) =>
      sidesOf(b, slab).forEach((f) => {
        const fx = f.c.x + f.n[0] * (f.thick / 2 + 0.3),
          fz = f.c.z + f.n[2] * (f.thick / 2 + 0.3),
          bx = f.c.x - f.n[0] * (f.thick / 2 + 0.3),
          bz = f.c.z - f.n[2] * (f.thick / 2 + 0.3);
        const front = slab ? floorBoxes.some((q) => fx >= q.min.x && fx <= q.max.x && fz >= q.min.z && fz <= q.max.z) : inRooms(fx, fz, 0);
        if (!front && (slab || inRooms(bx, bz, 0.6))) out.push(f);
      }),
    );
    return out.sort((a, b) => b.len - a.len);
  }
  function onFace(f, frac, y, lift) {
    const along = (frac - 0.5) * f.len * 0.7,
      d = f.thick / 2 + (lift || 0),
      pad = Math.min(0.08, (f.y1 - f.y0) / 2);
    return [f.c.x + f.n[0] * d + f.t[0] * along, clamp(y, f.y0 + pad, f.y1 - pad), f.c.z + f.n[2] * d + f.t[2] * along];
  }
  function rebuild(root) {
    root.updateMatrixWorld(true);
    const ew = [], op = {}, fl = [], rf = [];
    root.traverse((o) => {
      if (!o.isMesh) return;
      const t = o.userData && o.userData.tag;
      if (!t) return;
      if (t.t === "ewall") ew.push(new T.Box3().setFromObject(o));
      else if (t.t === "open") {
        const k = t.k + ":" + t.i + ":" + t.id;
        (op[k] = op[k] || { k: t.k, b: new T.Box3() }).b.union(new T.Box3().setFromObject(o));
      } else if (t.t === "floor") fl.push({ b: new T.Box3().setFromObject(o), id: t.id });
      else if (t.t === "roof") rf.push(o);
    });
    const res = {};
    if (!ew.length) return res;
    const house = ew.reduce((a, b) => a.union(b), new T.Box3()),
      hc = house.getCenter(new T.Vector3()),
      hs = house.getSize(new T.Vector3()),
      hx = hs.x / 2,
      hz = hs.z / 2,
      base = house.min.y,
      walls = outward(ew, false),
      opens = Object.values(op),
      wins = outward(opens.filter((o) => o.k === "w").map((o) => o.b), false),
      doors = outward(opens.filter((o) => o.k === "d").map((o) => o.b), false),
      floorBoxes = fl.map((q) => q.b),
      slabs = outward(floorBoxes, true, floorBoxes),
      porch = fl.filter((q) => !q.id).sort((a, b) => b.b.getSize(new T.Vector3()).x * b.b.getSize(new T.Vector3()).z - a.b.getSize(new T.Vector3()).x * a.b.getSize(new T.Vector3()).z)[0],
      rc = new T.Raycaster();
    const roofAt = (x, z, part) => {
      rc.set(new T.Vector3(x, house.max.y + 12, z), new T.Vector3(0, -1, 0));
      const h = rc.intersectObjects(rf, false)[0];
      if (!h || !h.face) return null;
      const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
      if (n.y < 0) n.negate();
      return { part, p: [h.point.x, h.point.y, h.point.z], n: n.toArray() };
    };
    const spread = (faces, y, rot, part) =>
      faces.slice(0, 4).map((_, k) => {
        const f = faces[(rot + k) % faces.length];
        return { part, p: onFace(f, 0.5 + ((rot * 0.13 + k * 0.29) % 0.5) - 0.25, y), n: f.n };
      });
    /* Ground slots, placed relative to the front of the house (the porch side, else south). */
    let fx = 0, fz = 1;
    if (typeof porchRect === "function") {
      const pr = porchRect();
      if (pr) {
        const dx = pr.x + pr.w / 2 - hc.x, dz = pr.y + pr.h / 2 - hc.z;
        if (Math.abs(dx) > Math.abs(dz)) { fx = Math.sign(dx); fz = 0; } else { fx = 0; fz = Math.sign(dz) || 1; }
      }
    }
    const rx = fz, rz = -fx,
      df = Math.abs(fx) * hx + Math.abs(fz) * hz,
      dr = Math.abs(rx) * hx + Math.abs(rz) * hz,
      at = (a, b, up) => [hc.x + fx * a + rx * b, (up || 0) + 0.02, hc.z + fz * a + rz * b],
      slots = {
        paving: [at(df + 3.2, 0), at(df + 2.4, dr * 0.6), at(-(df + 3), 0)].map((p) => ({ part: "paved area", p, n: UP })),
        aggregates: [at(-(df + 2.2), -(dr + 2)), at(-(df + 2.2), dr + 2), at(df + 2.8, -(dr + 2.5))].map((p) => ({ part: "stockpile", p, n: UP })),
        tank: [at(0, dr + 2.5, 0.3), at(-df * 0.5, -(dr + 2.8), 0.3), at(df * 0.4, dr + 3.5, 0.3)].map((p) => ({ part: "tank stand", p, n: UP })),
        secure: [at(df + 4, dr + 4, 0.4), at(df + 4, -(dr + 4), 0.4), at(-(df + 4), dr + 4, 0.4), at(-(df + 4), -(dr + 4), 0.4)].map((p) => ({ part: "perimeter", p, n: UP })),
      };
    const pick = (a) => a.filter(Boolean);
    cfg.items.forEach((m) => {
      let a = [];
      switch (m.kind) {
        case "wall": a = spread(walls, base + (m.y || 2), m.rot || 0, "wall"); break;
        case "plinth": a = spread(slabs, (slabs[0] ? (slabs[0].y0 + slabs[0].y1) / 2 : 0.1), m.rot || 0, "plinth"); break;
        case "window": a = wins.map((w) => ({ part: "window", p: onFace(w, 0.5, (w.y0 + w.y1) / 2, 0.03), n: w.n })); break;
        case "windowTop": a = wins.map((w) => ({ part: "window glass", p: onFace(w, 0.5, w.y0 + (w.y1 - w.y0) * 0.8, 0.03), n: w.n })); break;
        case "door": a = doors.map((d) => ({ part: "door", p: onFace(d, 0.5, (d.y0 + d.y1) / 2, 0.04), n: d.n })); break;
        case "doorHandle": a = doors.map((d) => ({ part: "door hardware", p: onFace(d, 0.8, d.y0 + 0.95, 0.04), n: d.n })); break;
        case "porchFloor": if (porch) a = [{ part: "porch floor", p: [porch.b.getCenter(new T.Vector3()).x, porch.b.max.y + 0.01, porch.b.getCenter(new T.Vector3()).z], n: UP }]; break;
        case "roof": a = pick([roofAt(hc.x, hc.z + hz * 0.5, "roof slope"), roofAt(hc.x, hc.z - hz * 0.5, "roof slope"), roofAt(hc.x + hx * 0.5, hc.z, "roof slope"), roofAt(hc.x - hx * 0.5, hc.z, "roof slope")]); break;
        case "roofSolar": a = pick([roofAt(hc.x - hx * 0.2, hc.z + hz * 0.35, "roof slope"), roofAt(hc.x + hx * 0.2, hc.z - hz * 0.35, "roof slope"), roofAt(hc.x + hx * 0.35, hc.z + hz * 0.1, "roof slope")]); break;
        case "roofEave": a = pick([roofAt(hc.x, hc.z + hz * 0.85, "roof eaves"), roofAt(hc.x, hc.z - hz * 0.85, "roof eaves"), roofAt(hc.x + hx * 0.85, hc.z, "roof eaves"), roofAt(hc.x - hx * 0.85, hc.z, "roof eaves")]); break;
        case "ground": a = slots[m.slot || "paving"] || []; break;
      }
      res[m.id] = a;
    });
    res.__occluders = [];
    root.traverse((o) => {
      const t = o.isMesh && o.userData && o.userData.tag;
      if (t && t.t !== "ground") res.__occluders.push(o);
    });
    return res;
  }

  /* ---------- declutter (same rules as materialPins/declutter.ts) ---------- */
  const PAD = 4, STEM = 15;
  const rect = (c) => ({ x0: c.x - c.w / 2 - PAD, x1: c.x + c.w / 2 + PAD, y0: c.y - STEM - c.h - PAD, y1: c.y + 6 }),
    hit = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  function declutter(cands, cap) {
    const kept = [];
    cands
      .slice()
      .sort((a, b) => b.pri - a.pri)
      .forEach((c) => {
        const r = rect(c);
        let into = null;
        if (kept.length >= cap) {
          let bd = Infinity;
          kept.forEach((k) => { const d = Math.hypot(k.c.x - c.x, k.c.y - c.y); if (d < bd) { bd = d; into = k; } });
        } else into = kept.find((k) => hit(r, k.r)) || null;
        if (into) into.s.members.push(c.id);
        else kept.push({ c, r, s: { id: c.id, members: [] } });
      });
    return kept.map((k) => k.s);
  }

  /* ---------- per-frame update ---------- */
  function hideAll() {
    if (layer) Object.keys(els).forEach((k) => (els[k].style.visibility = "hidden"));
    shown = [];
    sig = "";
  }
  function items() {
    return cfg.items.filter((i) => els[i.id]);
  }
  function build() {
    const L = ensureLayer();
    if (!L) return;
    const key = cfg.items.map((i) => i.id + ":" + i.name).join("|");
    if (key === itemsKey) return;
    itemsKey = key;
    L.innerHTML = "";
    els = {};
    anchorsFor = null;
    sig = "";
    cfg.items.forEach((it) => {
      const e = document.createElement("div");
      e.className = "mpn-pin";
      e.innerHTML = '<span class="mpn-dot"></span><span class="mpn-stem"></span><button type="button" class="mpn-tag"><small></small><b></b><i class="mpn-badge" hidden></i></button>';
      e.querySelector("small").textContent = it.label;
      e.querySelector("b").textContent = it.name;
      e.querySelector("button").addEventListener("click", () => tap(it.id));
      L.appendChild(e);
      els[it.id] = e;
    });
  }
  function update() {
    raf = 0;
    if (!last) return;
    const { cm, root, W, Hh } = last;
    const ok = cfg.on && root && typeof v3m !== "undefined" && v3m === "ext" && !(typeof v3e !== "undefined" && v3e) && !(typeof EXPORTING !== "undefined" && EXPORTING);
    if (!ok) { if (layer) layer.style.display = "none"; hideAll(); return; }
    build();
    if (!layer) return;
    layer.style.display = bundleEl ? "none" : "";
    layer.style.left = cvq.offsetLeft + "px";
    layer.style.top = cvq.offsetTop + "px";
    layer.style.width = cvq.clientWidth + "px";
    layer.style.height = cvq.clientHeight + "px";
    if (anchorsFor !== root) {
      anchors = rebuild(root);
      anchorsFor = root;
      cur = {};
    }
    const ray = new T.Raycaster(),
      v = new T.Vector3(),
      to = new T.Vector3(),
      n = new T.Vector3(),
      out = new T.Vector3(),
      dir = new T.Vector3(),
      occ = anchors.__occluders || [],
      pos = {},
      cands = [];
    cm.updateMatrixWorld(true);
    cfg.items.forEach((it) => {
      const list = anchors[it.id] || [],
        hw = (Math.max(it.label.length * 5, it.name.length * 5.8) + 22) / 2;
      const scored = list
        .map((a, i) => {
          v.set(a.p[0], a.p[1], a.p[2]).project(cm);
          to.set(a.p[0], a.p[1], a.p[2]).sub(cm.position);
          const dist = to.length();
          n.set(a.n[0], a.n[1], a.n[2]);
          const dot = -to.divideScalar(dist).dot(n);
          return { a, i, dot, sx: ((v.x + 1) / 2) * W, sy: ((1 - v.y) / 2) * Hh, ok: v.z <= 1 && ((v.x + 1) / 2) * W - hw >= 2 && ((v.x + 1) / 2) * W + hw <= W - 2 && v.y <= 1 && v.y >= -1 && dot >= 0.12 };
        })
        .filter((s) => s.ok)
        .sort((p, q) => q.dot + (q.i === cur[it.id] ? 0.15 : 0) - (p.dot + (p.i === cur[it.id] ? 0.15 : 0)));
      let best = null;
      for (const s of scored) {
        out.set(s.a.p[0] + s.a.n[0] * 0.04, s.a.p[1] + s.a.n[1] * 0.04, s.a.p[2] + s.a.n[2] * 0.04);
        dir.copy(out).sub(cm.position);
        const dd = dir.length();
        dir.divideScalar(dd);
        ray.set(cm.position, dir);
        ray.far = dd - 0.01;
        if (!ray.intersectObjects(occ, false).length) { best = s; break; }
      }
      cur[it.id] = best ? best.i : -1;
      if (!best) return;
      pos[it.id] = { x: best.sx, y: best.sy, z: cm.position.distanceTo(out.set(best.a.p[0], best.a.p[1], best.a.p[2])) };
      cands.push({ id: it.id, pri: it.pri, x: best.sx, y: best.sy, w: hw * 2, h: 32 });
    });
    const ratio = 1 / Math.max(typeof cam !== "undefined" && cam.zoom ? cam.zoom : 1, 0.2),
      cap = clamp(Math.round(4 / Math.pow(ratio, 1.2)), 2, 10);
    const next = declutter(cands, cap),
      nsig = next.map((s) => s.id + ":" + s.members.join("+")).join("|");
    shown = next;
    const on = {};
    next.forEach((s) => (on[s.id] = s));
    cfg.items.forEach((it) => {
      const e = els[it.id];
      if (!e) return;
      const p = pos[it.id], s = on[it.id];
      if (!p || !s) { e.style.visibility = "hidden"; return; }
      e.style.visibility = "visible";
      e.style.transform = "translate3d(" + p.x.toFixed(1) + "px," + p.y.toFixed(1) + "px,0)";
      e.style.zIndex = String(1000 - Math.round(p.z * 10));
      if (nsig !== sig) {
        const b = e.querySelector(".mpn-badge");
        b.hidden = !s.members.length;
        b.textContent = "+" + s.members.length;
      }
    });
    sig = nsig;
  }
  function schedule() {
    if (!raf) raf = requestAnimationFrame(update);
  }

  /* ---------- bundle view, supplier prompt ---------- */
  const byId = (id) => cfg.items.find((i) => i.id === id);
  function stop(e) { e.stopPropagation(); }
  function freeze(el) {
    ["pointerdown", "pointermove", "pointerup", "touchstart", "touchmove", "touchend", "mousedown", "wheel", "click"].forEach((t) => {
      if (t !== "click") el.addEventListener(t, stop, { passive: true });
    });
  }
  function closeBundle() {
    if (bundleEl) bundleEl.remove();
    bundleEl = null;
    schedule();
  }
  function tap(id) {
    const s = shown.find((x) => x.id === id);
    if (s && s.members.length) openBundle([id].concat(s.members));   /* a "+N" bubble houses several: spread them out first, no ad yet */
    else chooseSupplier(byId(id));                                              /* a lone bubble: straight to the pick */
  }
  /* A supplier was chosen (a lone bubble, or one picked inside a bundle). If the host registered onPick (the phone flow does, to show
     its ad), it gets the item and a fallback that opens the normal "You're leaving EazyBuild" prompt; the host calls the fallback
     when it has no ad to show. Without onPick (desktop) it is the prompt straight away. */
  function chooseSupplier(it) {
    if (!it) return;
    if (typeof cfg.onPick === "function") {
      try { cfg.onPick(it, () => confirmSupplier(it)); return; } catch (e) { /* fall through to the prompt */ }
    }
    confirmSupplier(it);
  }
  function openBundle(ids) {
    const h = host();
    if (!h) return;
    closeBundle();
    bundleEl = document.createElement("div");
    bundleEl.className = "mpn-bundle";
    bundleEl.setAttribute("role", "dialog");
    bundleEl.setAttribute("aria-label", "Materials grouped at this spot");
    const w = document.createElement("div");
    w.className = "mpn-bwrap";
    ids.forEach((id) => {
      const it = byId(id);
      if (!it) return;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mpn-chip";
      b.innerHTML = "<small></small><b></b>";
      b.firstChild.textContent = it.label;
      b.lastChild.textContent = it.name;
      b.addEventListener("click", (e) => { e.stopPropagation(); chooseSupplier(it); });
      w.appendChild(b);
    });
    bundleEl.appendChild(w);
    bundleEl.addEventListener("click", (e) => { if (e.target === bundleEl || e.target === w) closeBundle(); });
    freeze(bundleEl);
    h.appendChild(bundleEl);
    if (layer) layer.style.display = "none";
  }
  function toast(t) {
    const h = host();
    if (!h) return;
    if (noteEl) noteEl.remove();
    noteEl = document.createElement("div");
    noteEl.className = "mpn-note";
    noteEl.setAttribute("role", "status");
    noteEl.textContent = t;
    h.appendChild(noteEl);
    clearTimeout(noteT);
    noteT = setTimeout(() => { if (noteEl) noteEl.remove(); noteEl = null; }, 4500);
  }
  function confirmSupplier(it) {
    const h = host();
    if (!it || !h) return;
    if (dlgEl) dlgEl.remove();
    dlgEl = document.createElement("div");
    dlgEl.className = "mpn-dlg";
    dlgEl.setAttribute("role", "alertdialog");
    dlgEl.setAttribute("aria-modal", "true");
    dlgEl.innerHTML = '<div class="mpn-card"><h3>You\u2019re leaving EazyBuild</h3><p></p><div class="mpn-act"><button type="button">Cancel</button><button type="button" class="go">Continue</button></div></div>';
    dlgEl.querySelector("p").textContent = it.name + " is a sponsored supplier for " + it.label.toLowerCase() + ". EazyBuild does not guarantee their prices or work. Continue to their WhatsApp?";
    const done = () => { dlgEl.remove(); dlgEl = null; };
    dlgEl.querySelectorAll("button")[0].addEventListener("click", done);
    dlgEl.querySelectorAll("button")[1].addEventListener("click", () => { done(); closeBundle(); window.open(AD_BUBBLE_WHATSAPP_URL, "_blank", "noopener,noreferrer"); });
    freeze(dlgEl);
    h.appendChild(dlgEl);
    dlgEl.querySelector(".go").focus();
  }

  window.IdrawPins = {
    set(c) {
      const wasOn = cfg.on;
      cfg = Object.assign({}, cfg, c);
      if (!cfg.on && wasOn) { closeBundle(); if (dlgEl) { dlgEl.remove(); dlgEl = null; } }
      schedule();
    },
    frame(cm, root, W, Hh) {
      last = { cm, root, W, Hh };
      if (cfg.on || layer) schedule();
    },
    /* test hook */
    _state() { return { shown, anchors: Object.keys(anchors).length }; },
  };
})();
