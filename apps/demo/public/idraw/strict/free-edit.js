/* free-edit.js
   Adds, on top of the editor:
     - Free editing switch     (FREE.on: the "never red" gate stops reverting edits)
     - Move / rotate tool      (building only, plot only, or building + plot; rotation in 90 deg steps)
     - Resize-plot tool        (drag the plot edges / corners)
     - Building outer size     (two number boxes)
     - Plot limit switch       (plot stays drawn as a dashed outline but stops constraining the building)
   Load order: ... strict-gate.js, then this file. */
(function () {
  if (window.__free) return;
  const F = window.FREE = Object.assign({ on: true }, window.FREE || {});
  F.tool = 'walls';            // 'walls' (normal) | 'move' | 'plot' (resize plot)
  F.target = 'bld';            // 'bld' | 'plot' | 'both'
  F.single = !!F.single;    

  const r3 = v => +(+v).toFixed(3), r2 = v => +(+v).toFixed(2), g5 = v => Math.round(v * 20) / 20, g1 = v => Math.round(v * 10) / 10;
  const fit = () => { const b = [...document.querySelectorAll('#vw button')].find(x => /fit view/i.test(x.textContent)); if (b) b.click(); };
  const clearSel = () => { sel = null; sels = []; selO = null; selWall = null; selEdge = null; };

  // ---------- geometry helpers ---------------------------------------------------------------
  function roomsBox() {
    const rs = S.rooms;
    return { x0: Math.min(...rs.map(r => r.x)), y0: Math.min(...rs.map(r => r.y)), x1: Math.max(...rs.map(r => r.x + r.w)), y1: Math.max(...rs.map(r => r.y + r.h)) };
  }

  // 90 deg turn of the rooms about (cx,cy). Side letters turn with the rooms; where the side's
  // direction of travel reverses (G() runs N,S left->right and W,E top->bottom) offsets, hinge and
  // porch position are mirrored so the openings stay exactly where they were.
  const MAP = { cw: { N: 'E', E: 'S', S: 'W', W: 'N' }, ccw: { E: 'N', S: 'E', W: 'S', N: 'W' } };
  const FLIP = { cw: { N: 0, E: 1, S: 0, W: 1 }, ccw: { E: 0, S: 1, W: 0, N: 1 } };

  function rotateRooms(cx, cy, dir) {
    const M = MAP[dir], FL = FLIP[dir], cw = dir == 'cw';
    const ed = typeof entranceDoor == 'function' ? entranceDoor() : null;     // porch follows the entrance wall
    let porchFlip = false, wallLen = 0;
    if (ed) { const rm = R(ed.r); porchFlip = !!FL[ed.s]; wallLen = (ed.s == 'N' || ed.s == 'S') ? rm.w : rm.h; }
    [S.doors, S.wins].forEach(L => L.forEach(d => {
      const r = R(d.r); if (!r) return;
      const len = (d.s == 'N' || d.s == 'S') ? r.w : r.h;
      if (FL[d.s]) { d.o = r2(len - d.o - d.w); d.h = d.h ? 0 : 1; }
      d.s = M[d.s];
    }));
    S.rooms.forEach(r => {
      const x = r.x, y = r.y, w = r.w, h = r.h;
      if (cw) { r.x = r3(cx - (y + h - cy)); r.y = r3(cy + (x - cx)); }
      else { r.x = r3(cx + (y - cy)); r.y = r3(cy - (x + w - cx)); }
      r.w = h; r.h = w;
    });
    const nc = {};
    Object.keys(S.clad || {}).forEach(k => { const s = k.slice(-1); nc[M[s] ? k.slice(0, -1) + M[s] : k] = S.clad[k]; });
    S.clad = nc;
    if (porchFlip && S.porch) {
      const P = S.porch, wp = Math.min(wallLen, P.w || wallLen);
      if (typeof P.u == 'number') P.u = r2(Math.max(0, wallLen - wp - P.u));
      else if (P.al == 'L') P.al = 'R'; else if (P.al == 'R') P.al = 'L';
    }
  }

  function rotatePlot(cx, cy, dir) {          // plot is a rectangle: turn its centre about (cx,cy) and swap w/d
    plotFix();
    const P = S.plot, pcx = P.x + P.w / 2, pcy = P.y + P.d / 2, cw = dir == 'cw';
    const ncx = cw ? cx - (pcy - cy) : cx + (pcy - cy), ncy = cw ? cy + (pcx - cx) : cy - (pcx - cx);
    const w = P.w; P.w = P.d; P.d = w;
    P.x = r2(ncx - P.w / 2); P.y = r2(ncy - P.d / 2);
  }

  function rotate(dir) {
    const t = F.target;
    if (t != 'plot' && !S.rooms.length) return;
    hist.push(clone(S));
    if (t == 'plot') { plotFix(); rotatePlot(S.plot.x + S.plot.w / 2, S.plot.y + S.plot.d / 2, dir); }
    else if (t == 'bld') { const b = roomsBox(); rotateRooms(g5((b.x0 + b.x1) / 2), g5((b.y0 + b.y1) / 2), dir); }
    else { plotFix(); const cx = g5(S.plot.x + S.plot.w / 2), cy = g5(S.plot.y + S.plot.d / 2); rotateRooms(cx, cy, dir); rotatePlot(cx, cy, dir); }
    clearSel(); draw(); fit();
  }

  // ---------- plot limit on/off --------------------------------------------------------------
  function fitPlotToBuilding() {              // grow (never shrink) the plot so building + eaves + setbacks sit inside
    const P = S.plot; plotFix();
    const b = bb(), ev = typeof eaves == 'function' ? eaves() : { rects: [] }, e = __strict.sbE(S.facing || 'S');
    const X0 = Math.min(b.x0, ...ev.rects.map(r => r.x0)), X1 = Math.max(b.x1, ...ev.rects.map(r => r.x1));
    const Y0 = Math.min(b.y0, ...ev.rects.map(r => r.z0)), Y1 = Math.max(b.y1, ...ev.rects.map(r => r.z1));
    const nx = Math.min(P.x, X0 - e.l), ny = Math.min(P.y, Y0 - e.t);
    const mx = Math.max(P.x + P.w, X1 + e.r), my = Math.max(P.y + P.d, Y1 + e.b);
    P.x = r2(Math.floor(nx * 10) / 10); P.y = r2(Math.floor(ny * 10) / 10);
    P.w = r2(Math.ceil((mx - P.x) * 10) / 10); P.d = r2(Math.ceil((my - P.y) * 10) / 10);
  }
  function setLimit(on) {
    hist.push(clone(S)); plotFix();
    const P = S.plot;
    if (on) { fitPlotToBuilding(); P.on = true; P.ghost = false; } else { P.on = false; P.ghost = true; }
    draw();
  }
  function setFree(on) {
    if (!on) {                                // turning the gate back on may replace a red plan
      const red = window.__strict && __strict.validate ? __strict.validate(S) : [];
      if (red.length && !confirm('The plan breaks ' + red.length + ' rule(s), first: ' + red[0] + '.\nTurning the gate back on replaces it with the last valid layout (Go back restores it). Continue?')) return;
      hist.push(clone(S));
    }
    F.on = on; draw();
  }

    // ---------- single external wall ----------
  function setSingle(on) { F.single = !!on; sync(); }
  const lkBox = $('lk'); if (lkBox) lkBox.addEventListener('change', () => setSingle(!lkBox.checked));

  // ---------- toolbar ------------------------------------------------------------------------
  const bar = document.createElement('div');
  bar.id = 'fe'; bar.className = 'card'; bar.style.cssText = 'margin:6px 0;font-size:13px';
  const lab = t => '<span class="m" style="margin:0;width:46px">' + t + '</span>';
  bar.innerHTML =
    '<div class="chips" style="margin-bottom:6px;align-items:center">' + lab('Free') +
      '<button data-fe="free">Free editing</button><button data-fe="limit">Plot limit</button><button data-fe="single" title="Move one room’s external wall on its own, so the outline can step in and out">Single wall</button></div>' +
    '<div class="chips" style="margin-bottom:6px;align-items:center">' + lab('Tool') +
      '<button data-fe="t:walls" title="Walls (W)">Walls</button><button data-fe="t:move" title="Move (V)">Move</button><button data-fe="t:plot" title="Resize plot (P)">Resize plot</button></div>' +
    '<div class="chips" style="margin-bottom:6px;align-items:center">' + lab('Target') +
      '<button data-fe="g:bld">Building</button><button data-fe="g:plot">Plot</button><button data-fe="g:both">Building + plot</button>' +
      '<button data-fe="r:ccw" title="Rotate 90° anticlockwise">⟲ 90°</button><button data-fe="r:cw" title="Rotate 90° clockwise">⟳ 90°</button></div>' +
    '<div class="m" id="fe-hint" style="margin:0"></div>';
  $('msr').after(bar);

  /* Total built area: a small field pinned to the top-right corner of the 2D plan, in the chosen unit. */
  const paper = svg.parentNode, box = document.createElement('div');
  paper.style.position = 'relative';
  box.id = 'fe-area';
  box.style.cssText = 'position:absolute;top:8px;right:8px;z-index:3;display:flex;align-items:center;gap:5px;padding:3px 7px;font-size:11px;' +
    'background:rgba(255,255,255,.93);border:1px solid #cbd5e1;border-radius:8px;box-shadow:0 1px 3px rgba(0,0,0,.12);color:#334155';
  box.innerHTML = '<span>Total built area</span><input type="number" data-fe-area min="4" max="10000" step="0.1" style="width:72px;padding:2px 4px;font-size:12px"><span id="fe-au">m²</span>';
  paper.appendChild(box);

  const HINT = {
    walls: 'Walls: drag a blue wall line. Alt or Shift moves one room’s wall only.',
    wallsS: 'Walls (single wall): drag a blue wall line to move only that room’s wall. Alt or Shift moves the whole linked run instead.',
    move: 'Move: drag anywhere on the plan to move the chosen target. Esc cancels. Rotation uses the ⟲ ⟳ buttons.',
    plot: 'Resize plot: drag an orange edge or corner of the plot. Alt = no snapping.'
  };
  function sync() {
    const P = S.plot, has = P.on || P.ghost;
    bar.querySelectorAll('[data-fe]').forEach(b => {
      const [k, v] = b.dataset.fe.split(':');
      /* Switches keep a fixed label; the state is the dot/fill (.on) and aria-pressed. */
      const pr = (on) => { b.classList.toggle('on', !!on); b.setAttribute('aria-pressed', String(!!on)); };
      if (k == 'free') { b.textContent = 'Free editing'; pr(F.on); }
      else if (k == 'limit') { b.textContent = 'Plot limit'; pr(P.on); }
      else if (k == 'single') { b.textContent = 'Single wall'; pr(F.single); }
      else if (k == 't') pr(F.tool == v);
      else if (k == 'g') pr(F.target == v);
    });
    /* Total built area: always the figure the plan info line shows, in the chosen unit, refreshed on every draw (drags included). */
    const ft = typeof isFt == 'function' && isFt(), ai = box.querySelector('[data-fe-area]');
    $('fe-au').textContent = ft ? 'ft²' : 'm²'; box.style.display = view3d ? 'none' : 'flex';
    ai.step = ft ? 1 : 0.1; ai.min = ft ? 43 : 4; ai.max = ft ? 107639 : 10000;
    if (document.activeElement !== ai && S.rooms.length) { const a = builtArea(); ai.value = ft ? Math.round(a * 10.7639) : a.toFixed(1); }
    $('fe-hint').textContent = HINT[F.tool == 'walls' && F.single ? 'wallsS' : F.tool] + (F.tool == 'plot' && !has ? ' The plot is hidden: switch Plot limit on, or press Show plot.' : '');
  }

  bar.onclick = e => {
    const b = e.target.closest('button'); if (!b || !b.dataset.fe) return;
    const [k, v] = b.dataset.fe.split(':');
    if (k == 'free') setFree(!F.on);
    else if (k == 'limit') setLimit(!S.plot.on);
    else if (k == 'single') setSingle(!F.single);
    else if (k == 't') { F.tool = v; draw(); }
    else if (k == 'g') { F.target = v; sync(); }
    else if (k == 'r') rotate(v);
  };
  /* Total built area: type a target and the building is scaled (same proportions) until its footprint area matches.
     The unit follows the m / ft switch; the value is stored in metres like everything else. */
  box.onchange = e => {
    if (!('feArea' in e.target.dataset)) return;
    const raw = parseFloat(e.target.value), ft = typeof isFt == 'function' && isFt(), want = ft ? raw / 10.7639 : raw;
    if (!(want >= 4) || !S.rooms.length) { sync(); return; }
    hist.push(clone(S));
    const size = horiz => { const q = bb(1); return horiz ? q.x1 - q.x0 : q.y1 - q.y0; };
    const setSize = (horiz, v) => {                         // wallMove moves at most 9 m per call and never squeezes a room below 0.6 m
      for (let i = 0; i < 20; i++) {
        const d = r2(v - size(horiz)); if (Math.abs(d) < 0.005) break;
        const before = size(horiz);
        if (horiz) wallMove('e', outer('E').id, Math.max(-9, Math.min(9, d))); else wallMove('s', outer('S').id, Math.max(-9, Math.min(9, d)));
        if (Math.abs(size(horiz) - before) < 0.005) break;
      }
    };
    for (let i = 0; i < 6; i++) {                           // notched shapes are not exactly proportional, so refine
      const cur = builtArea(); if (Math.abs(cur - want) < 0.05) break;
      const k = Math.sqrt(want / cur), w = size(true), d = size(false);
      setSize(true, w * k); setSize(false, d * k);
      if (Math.abs(builtArea() - cur) < 0.005) break;
    }
    if (Math.abs(builtArea() - want) > Math.max(0.1, want * 0.01) && typeof flash == 'function')
      flash('Built area limited to ' + uAreaTxt(builtArea(), 1) + ': the rooms cannot get any smaller or larger in proportion. Move the inner walls too.');
    draw(); fit();
  };

  // ---------- drag: move building / plot, resize plot -----------------------------------------
  let fd = null, space = false;
  addEventListener('keydown', e => {
    if (e.key == ' ' && !/INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || '')) space = true;
    if (e.key == 'Escape' && fd) { if (fd.pushed) S = hist.pop(); fd = null; draw(); }
  });
  addEventListener('keyup', e => { if (e.key == ' ') space = false; });
  addEventListener('blur', () => { space = false; });

  svg.addEventListener('pointerdown', e => {
    if (view3d || F.tool == 'walls' || e.button !== 0 || space || !e.isPrimary || fd) return;
    const D = e.target.dataset || {};
    if (F.tool == 'plot' && !D.fe) return;                  // resize tool only grabs the handles
    plotFix();
    const p = pt(e, 0), P = S.plot;
    fd = { k: F.tool, h: D.fe, px: p.x, py: p.y, pre: clone(S), pushed: 0, vb: svg.getAttribute('viewBox'), snapOff: e.altKey,
           rooms: S.rooms.map(r => [r.x, r.y]), plot: [P.x, P.y, P.w, P.d] };
    svg.setPointerCapture(e.pointerId); e.stopPropagation(); e.preventDefault();
  }, true);

  svg.addEventListener('pointermove', e => {
    if (!fd) return;
    const p = pt(e, 0), dx0 = p.x - fd.px, dy0 = p.y - fd.py, P = S.plot, f = fd.snapOff || e.altKey ? (v => r2(v)) : null;
    if (fd.k == 'move') {
      const dx = f ? f(dx0) : g5(dx0), dy = f ? f(dy0) : g5(dy0);
      if (!fd.pushed) { if (!dx && !dy) return; hist.push(fd.pre); fd.pushed = 1; }
      if (F.target != 'plot') S.rooms.forEach((r, i) => { if (fd.rooms[i]) { r.x = r3(fd.rooms[i][0] + dx); r.y = r3(fd.rooms[i][1] + dy); } });
      if (F.target != 'bld') { P.x = r2(fd.plot[0] + dx); P.y = r2(fd.plot[1] + dy); }
    } else {
      const [x0, y0, w0, d0] = fd.plot, h = fd.h, MIN = 3, sn1 = f || g1;
      let x = x0, y = y0, w = w0, d = d0;
      if (h.includes('e')) w = Math.max(MIN, sn1(w0 + dx0));
      if (h.includes('s')) d = Math.max(MIN, sn1(d0 + dy0));
      if (h.includes('w')) { w = Math.max(MIN, sn1(w0 - dx0)); x = x0 + w0 - w; }      // opposite (east) edge stays put
      if (h.includes('n')) { d = Math.max(MIN, sn1(d0 - dy0)); y = y0 + d0 - d; }      // opposite (south) edge stays put
      if (!fd.pushed) { if (x == x0 && y == y0 && w == w0 && d == d0) return; hist.push(fd.pre); fd.pushed = 1; }
      P.x = r2(x); P.y = r2(y); P.w = r2(w); P.d = r2(d);
    }
    draw();
    svg.setAttribute('viewBox', fd.vb);                       // freeze the view while dragging so the plan doesn't slide under the cursor
  });
  const end = () => { if (!fd) return; fd = null; draw(); };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);

  // ---------- overlay: dashed outline for a plot whose limit is off, handles for the resize tool ----------
  function overlay() {
    svg.style.touchAction = F.tool == 'walls' ? '' : 'none';
    svg.style.cursor = F.tool == 'move' ? 'move' : '';
    if (view3d) return;
    const P = S.plot; let h = '';
    if (P.x != null && !P.on && P.ghost)
      h += '<rect pointer-events="none" x="' + P.x + '" y="' + P.y + '" width="' + P.w + '" height="' + P.d + '" fill="none" stroke="#6b7280" stroke-width=".08" stroke-dasharray=".35 .25"/>' +
           '<text pointer-events="none" x="' + (P.x + .3) + '" y="' + (P.y + .7) + '" font-size=".45" fill="#6b7280" font-family="sans-serif">Plot ' + P.w + ' × ' + P.d + ' m (limit off)</text>';
    if (F.tool == 'plot' && P.x != null && (P.on || P.ghost)) {
      const x0 = P.x, y0 = P.y, x1 = P.x + P.w, y1 = P.y + P.d, xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
      const E = (id, a, b, c, d, cur) => '<line data-fe="' + id + '" x1="' + a + '" y1="' + b + '" x2="' + c + '" y2="' + d + '" stroke="#ea580c" stroke-opacity=".55" stroke-width=".14" style="pointer-events:none"/>' +
        '<line data-fe="' + id + '" x1="' + a + '" y1="' + b + '" x2="' + c + '" y2="' + d + '" stroke="transparent" stroke-width=".9" style="cursor:' + cur + ';touch-action:none"/>';
      const C = (id, x, y, cur) => '<circle data-fe="' + id + '" cx="' + x + '" cy="' + y + '" r=".4" fill="#fff" stroke="#ea580c" stroke-width=".08" style="cursor:' + cur + ';touch-action:none"/>';
      h += E('n', x0, y0, x1, y0, 'ns-resize') + E('s', x0, y1, x1, y1, 'ns-resize') + E('w', x0, y0, x0, y1, 'ew-resize') + E('e', x1, y0, x1, y1, 'ew-resize') +
           C('nw', x0, y0, 'nwse-resize') + C('ne', x1, y0, 'nesw-resize') + C('sw', x0, y1, 'nesw-resize') + C('se', x1, y1, 'nwse-resize') +
           '<text pointer-events="none" x="' + xm + '" y="' + (ym) + '" font-size=".5" text-anchor="middle" fill="#ea580c" font-family="sans-serif">' + P.w + ' × ' + P.d + ' m</text>';
    }
    if (h) svg.insertAdjacentHTML('beforeend', '<g id="fe-ov">' + h + '</g>');
  }

  const D0 = draw;
  window.draw = draw = function () {
    const out = D0.apply(this, arguments);
    try { overlay(); sync(); } catch (err) { console.error('free-edit', err); }
    return out;
  };

  // ---------- plot size: never block a manual resize ---------------------------------------------
  const sp0 = window.setPlot;
  window.setPlot = function (w, d) {
    if (!F.on) return sp0.apply(this, arguments);
    const P = S.plot; plotFix();
    P.x = r2(P.x + (P.w - w) / 2); P.y = r2(P.y + (P.d - d) / 2); P.w = w; P.d = d;
  };

  window.__free = { setSingle, rotate, setLimit, setFree, fitPlotToBuilding, rotateRooms, rotatePlot };
  draw();
})();