/* strict-generators.js: layouts that already pass the strict gate.
   The editor's built-in candidate search only tests plot fit and window area, so it can hand
   the gate a layout that the full rule check then rejects (the silent "nothing happens").
   This file replaces that search: every layout it returns has been run through
   __strict.validate() and has no red check. It also explains, in plain words, why a brief
   cannot be built (__strict.lastWhy) and exposes __strict.feasible(b, n) for the UI ticks.
   Load order: config, core, generators, gate. */
(function () {
  if (!window.STRICT || !STRICT.enabled || !window.__strict) return;
  if (__strict.cands) return;                       // already installed

  const A = __strict, V = A.validate;
  const clone = o => JSON.parse(JSON.stringify(o));
  const NAME = { R: 'Rectangle', T: 'T', L: 'L', U: 'U' };
  const MAX_PASS = 5;                               // stop after this many green layouts
  const memo = new Map();

  // One living-width variant of a single house, using the editor's own generator.
  function baseHouse(b, sh, LW) {
    const c = fresh(b, sh), r = build(b, sh, LW);
    c.rooms = r.rooms; c.doors = r.doors; c.wins = r.wins;
    c.clad = {}; c.opens = []; c.multi = 1;
    return __rules.settle(c);
  }

  function size(c) { const x = __fz.wb(c); return { w: x.x1 - x.x0, d: x.z1 - x.z0 }; }

  // ---- detached house -------------------------------------------------------------------
  function single(b, shapes, quick) {
    const E = __fz.envOf(S.plot), tgt = TARGET[b], on = !!S.porch.on;
    const depths = [S.porch.d || 1.8, 1.2, 0];
    const why = { f: 0, d: 0, v: 0 }, list = [], loose = [];
    let built = 0;

    shapes.forEach(sh => {
      const lw0 = S.auto === false ? DEFLW[b] : solve(b, sh);
      for (let i = 60; i <= 115; i++) {             // living width 6.0 .. 11.5 m
        const LW = i / 10; let c0;
        try { c0 = baseHouse(b, sh, LW); } catch (e) { continue; }
        // The brief's gross-area rule (target +-8%) is cheap to test, so prune here.
        if (Math.abs(gross(c0.rooms) - tgt) / tgt > 0.08 + 1e-9) { why.d++; continue; }
        depths.forEach((d, k) => {
          if (k && !on) return;                     // porch off: a single variant is enough
          const c = clone(c0);
          c.porch = Object.assign({}, S.porch, d && on ? { d } : { on: false });
          if (window.__porch) __porch.fit(c);       // keep the entrance door under the porch
          built++;
          const z = size(c);
          const over = Math.max(0, z.w - E.w) + Math.max(0, z.d - E.d);
          const it = {
            c, sh, k, LW, over, w: z.w, dd: z.d,
            // Prefer the full porch, then a footprint shaped like the buildable area, then the
            // editor's own suggested size, and keep the shape the person already has.
            sc: k * 10 + Math.abs(Math.log((z.w / z.d) / (E.w / E.d))) + Math.abs(LW - lw0) * 0.05 -
                (b == S.beds && sh == S.shape ? 0.3 : 0)
          };
          if (over > 1e-6) { why.f++; if (!c.porch.on) loose.push(it); return; }
          list.push(it);
        });
      }
    });

    list.sort((p, q) => p.sc - q.sc);
    const pass = []; let bestFail = null;
    for (const it of list) {
      A.placePlot(it.c);
      const red = V(it.c);
      if (!red.length) { pass.push(it); if (pass.length >= (quick ? 1 : MAX_PASS)) break; }
      else { why.v++; if (!bestFail || red.length < bestFail.red.length) bestFail = { it, red }; }
    }
    if (pass.length) return { best: pass[0], n: built, fit: pass.length, why, lastWhy: '' };

    // Nothing passes. Look at layouts that are too big for the setbacks (porch off) so the
    // message can say what would actually unlock the brief, not just "no".
    loose.sort((p, q) => p.over - q.over);
    loose.slice(0, 24).forEach(it => {
      A.placePlot(it.c);
      const red = V(it.c);
      if (!bestFail || red.length < bestFail.red.length ||
          (red.length == bestFail.red.length && it.over < bestFail.it.over)) bestFail = { it, red };
    });
    // Layouts that break NOTHING except the plot/setback limit tell the person exactly what
    // would unlock the brief (more width or depth), which is more useful than a rule name.
    const onlySize = loose.filter(it => {
      A.placePlot(it.c);
      const red = V(it.c);
      return red.length && red.every(m => /setback|plot boundary/i.test(m));
    }).sort((p, q) => p.over - q.over)[0];
    let msg;
    if (onlySize) {
      msg = 'a ' + b + '-bed that passes every rule needs about ' + onlySize.w.toFixed(1) + ' × ' + onlySize.dd.toFixed(1) +
        ' m of walls, but only ' + E.w.toFixed(1) + ' × ' + E.d.toFixed(1) +
        ' m is buildable after setbacks. Reduce the setbacks or use a bigger plot' +
        (bestFail ? '. (Layouts that do fit still break: ' + bestFail.red.slice(0, 2).join('; ') + ')' : '');
    } else if (bestFail) {
      msg = 'closest layout (' + NAME[bestFail.it.sh] + ', living ' + bestFail.it.LW.toFixed(1) +
        ' m, about ' + bestFail.it.w.toFixed(1) + ' × ' + bestFail.it.dd.toFixed(1) +
        ' m of walls vs ' + E.w.toFixed(1) + ' × ' + E.d.toFixed(1) + ' m buildable) still breaks: ' +
        bestFail.red.slice(0, 2).join('; ');
    } else {
      msg = 'no layout lands within ±8% of the ' + tgt + ' m² brief';
    }
    return { best: null, n: built, fit: 0, why, lastWhy: msg };
  }

  // ---- semi-detached / terrace ----------------------------------------------------------
  // The editor's linear() block builder makes bare-bones units that break the room minimums
  // (e.g. master bedroom 3.40 m deep vs 3.60 m) and sit just under the 10% window-to-wall rule.
  // Here the block is built in the plan's own frame (front = S), repaired, and only then turned
  // to the chosen facing, so a green block is possible for any facing.
  const SIDE = { x: { E: 'W', W: 'E', N: 'N', S: 'S' }, y: { N: 'S', S: 'N', E: 'E', W: 'W' }, t: { N: 'W', S: 'E', W: 'N', E: 'S' } };
  function refl(c, ax, W, D) {
    const by = {}; c.rooms.forEach(r => by[r.id] = r);
    const fx = a => { const r = by[a.r], h = a.s == 'N' || a.s == 'S';
      if (ax == 'x' ? h : !h) a.o = +((h ? r.w : r.h) - a.o - a.w).toFixed(2); a.s = SIDE[ax][a.s]; };
    c.doors.forEach(fx); c.wins.forEach(fx);
    c.rooms.forEach(r => { if (ax == 'x') r.x = +(W - (r.x + r.w)).toFixed(2); else r.y = +(D - (r.y + r.h)).toFixed(2); });
  }
  function transpose(c) {
    c.doors.concat(c.wins).forEach(a => a.s = SIDE.t[a.s]);
    c.rooms.forEach(r => { [r.x, r.y, r.w, r.h] = [r.y, r.x, r.h, r.w]; });
  }
  function turn(c, F) {
    const W = Math.max(...c.rooms.map(r => r.x + r.w)), D = Math.max(...c.rooms.map(r => r.y + r.h));
    if (F == 'N') refl(c, 'y', W, D);
    else if (F == 'E' || F == 'W') { transpose(c); if (F == 'W') refl(c, 'x', D, W); }
  }
  // Deepen any row of rooms whose depth is below a room minimum; rows below shift down.
  function growRows(c) {
    const o = S; let un; S = c;
    try { un = undersized(); } finally { S = o; }
    const need = {};
    un.forEach(({ r, m }) => { if (r.h < m) { const k = r.y.toFixed(2); need[k] = Math.max(need[k] || 0, m - r.h + 0.01); } });
    const rows = [...new Set(c.rooms.map(r => r.y.toFixed(2)))].sort((p, q) => p - q);
    let cum = 0;
    rows.forEach(k => {
      const d = +(need[k] || 0).toFixed(2);
      c.rooms.forEach(r => { if (r.y.toFixed(2) == k) { r.y = +(r.y + cum).toFixed(2); r.h = +(r.h + d).toFixed(2); } });
      cum += d;
    });
  }
  // Widen a unit whose narrow side is below a room minimum (e.g. a 3.00 m wide bedroom vs 3.60 m).
  // Every unit is stretched sideways by the same factor, row by row, so outlines stay aligned.
  function growCols(c) {
    const o = S; let un; S = c;
    try { un = undersized(); } finally { S = o; }
    let k = 1;
    un.forEach(({ r, m }) => { if (r.w < m) k = Math.max(k, m / r.w); });
    if (k <= 1 + 1e-9) return;
    k = Math.ceil(k * 1000) / 1000 + 0.01;
    const n = c.multi, uOf = r => +String(r.id).slice(-1), U = [];
    for (let u = 0; u < n; u++) {
      const rs = c.rooms.filter(r => uOf(r) == u); if (!rs.length) return;
      const x0 = Math.min(...rs.map(r => r.x)), x1 = Math.max(...rs.map(r => r.x + r.w));
      U.push({ rs, x0, W: x1 - x0 });
    }
    const gap = n > 1 ? U[1].x0 - U[0].x0 - U[0].W : 0, by = {};
    c.rooms.forEach(r => by[r.id] = r);
    const old = new Map(); c.rooms.forEach(r => old.set(r, { x: r.x, w: r.w }));
    let nx = U[0].x0;
    U.forEach(u => {
      const Wk = u.W * k, rows = {};
      u.rs.forEach(r => (rows[r.y.toFixed(2)] = rows[r.y.toFixed(2)] || []).push(r));
      Object.values(rows).forEach(row => {
        row.sort((p, q) => old.get(p).x - old.get(q).x);
        let cx = nx;
        row.forEach((r, j) => {
          const od = old.get(r), prev = j ? old.get(row[j - 1]) : null;
          const lead = j ? od.x - (prev.x + prev.w) : od.x - u.x0;
          const x = cx + lead, w = j == row.length - 1 ? nx + Wk - x : od.w * k;
          r.x = +x.toFixed(2); r.w = +w.toFixed(2); cx = x + w;
        });
      });
      nx += Wk + gap;
    });
    c.doors.concat(c.wins).forEach(a => {      // N/S openings keep their relative place in the room
      const r = by[a.r]; if (a.s != 'N' && a.s != 'S') return;
      const od = old.get(r), cen = (a.o + a.w / 2) / od.w * r.w - a.w / 2;
      a.o = +Math.max(0, Math.min(r.w - a.w, cen)).toFixed(2);
    });
  }
  // Widen windows by factor g (keeps each one centred; never closer than a 450 mm pier to a neighbour or a door,
  // never closer than the wall-end return to a corner). Whatever is left out of line is re-laid by __rules.settle().
  function glaze(c, g) {
    if (g == 1) return;
    const by = {}; c.rooms.forEach(r => by[r.id] = r);
    const groups = {};
    c.wins.forEach(w => (groups[w.r + w.s] = groups[w.r + w.s] || []).push(w));
    Object.keys(groups).forEach(k => {
      const ws = groups[k], r = by[ws[0].r], s = ws[0].s, L = s == 'N' || s == 'S' ? r.w : r.h;
      const spans = c.doors.filter(d => d.r == r.id && d.s == s).map(d => [d.o, d.o + d.w]);
      const next = ws.map(w => { const nw = +Math.min(w.w * g, L - 0.4).toFixed(2);
        return { w, nw, no: +Math.max(__rules.RET, Math.min(L - nw - __rules.RET, w.o - (nw - w.w) / 2)).toFixed(2) }; });
      const box = next.map(x => [x.no, x.no + x.nw]).concat(spans).sort((p, q) => p[0] - q[0]);
      for (let i = 1; i < box.length; i++) if (box[i][0] < box[i - 1][1] + __rules.PIER) return;   // less than a pier (450 mm) between openings: keep as is
      next.forEach(x => { x.w.w = x.nw; x.w.o = x.no; });
    });
  }
  function block(b, n, wide, g) {
    const F = S.facing || 'S', o = S; let c;
    S = Object.assign({}, o, { facing: 'S' });
    try { c = __fz.linear(b, n, wide); } finally { S = o; }
    c.multi = n; c.beds = b; c.facing = F; c.shape = 'R';
    c.porch = Object.assign({}, S.porch, { on: false });
    c.plot = Object.assign({}, S.plot, { x: null, y: null });
    growRows(c); growCols(c); glaze(c, g); turn(c, F);
    return __rules.settle(c);
  }
  function multi(b, n) {
    const E = __fz.envOf(S.plot), why = { f: 0, d: 0, v: 0 }, list = [];
    let bestFail = null, built = 0;
    [0, 1].forEach(wide => [1, 1.15, 1.3, 1.45].forEach((g, k) => {
      let c; try { c = block(b, n, wide, g); } catch (e) { return; }
      built++;
      const z = size(c), over = Math.max(0, z.w - E.w) + Math.max(0, z.d - E.d);
      const it = { c, sh: wide ? 'wide layout' : 'deep layout', k, over, w: z.w, dd: z.d,
                   sc: k * 0.1 + Math.abs(Math.log((z.w / z.d) / (E.w / E.d))) };
      if (over > 1e-6) { why.f++; if (!bestFail || over < bestFail.it.over) bestFail = { it, red: [], size: true }; return; }
      list.push(it);
    }));
    list.sort((p, q) => p.sc - q.sc);
    for (const it of list) {
      A.placePlot(it.c);
      const red = V(it.c);
      if (!red.length) return { best: it, n: built, fit: 1, why, lastWhy: '' };
      why.v++; if (!bestFail || bestFail.size || red.length < bestFail.red.length) bestFail = { it, red };
    }
    const f = bestFail;
    const dim = f && f.it.w.toFixed(1) + ' × ' + f.it.dd.toFixed(1);
    const msg = f ? (f.size
      ? 'the block needs about ' + dim + ' m of walls but only ' + E.w.toFixed(1) + ' × ' + E.d.toFixed(1) +
        ' m is buildable after setbacks. Reduce the setbacks or use a bigger plot'
      : f.red.slice(0, 2).join('; ')) : 'no block layout could be built';
    return { best: null, n: built, fit: 0, why, lastWhy: msg };
  }

  // ---- public API -------------------------------------------------------------------------
  function keyOf(b, n, shapes, quick) {
    const P = S.plot;       // S.beds / S.shape only change which green layout is preferred
    return JSON.stringify([b, n, shapes, quick, P.on, P.w, P.d, SB.front, SB.rear, SB.side, S.facing || 'S',
      S.porch.on, S.porch.d, S.mins, S.auto, S.wh, S.pitch, quick ? 0 : S.beds, quick ? 0 : S.shape]);
  }

  // Same contract as the editor's cands(): {best:{c,sc,sh,k}, n, fit, why}. best.c is green.
  A.cands = function (b, shapes, rp, n, quick) {
    n = n || S.multi || 1;
    shapes = shapes && shapes.length ? shapes : avail(b);
    const key = keyOf(b, n, shapes, !!quick);
    let m = memo.get(key);
    if (!m) {
      const r = n > 1 ? multi(b, n) : single(b, shapes, quick);
      m = {
        ok: !!r.best, json: r.best ? JSON.stringify(r.best.c) : null,
        best: r.best ? { sc: r.best.sc, sh: NAME[r.best.sh] || r.best.sh, k: r.best.k } : null,
        n: r.n, fit: r.fit, why: r.why, lastWhy: r.lastWhy
      };
      memo.set(key, m);
      if (memo.size > 200) memo.delete(memo.keys().next().value);
    }
    A.lastWhy = m.ok ? '' : m.lastWhy;
    if (!m.ok) return { best: null, n: m.n, fit: 0, why: m.why };
    return { best: Object.assign({}, m.best, { c: JSON.parse(m.json) }), n: m.n, fit: m.fit, why: m.why };
  };

  // True feasibility for the Plot-feasibility ticks: is there a layout with no red check?
  A.feasible = function (b, n) {
    const r = A.cands(b, null, false, n || 1, true);
    return { ok: !!r.best, why: r.best ? '' : A.lastWhy };
  };
  A.clearCache = () => memo.clear();
})();