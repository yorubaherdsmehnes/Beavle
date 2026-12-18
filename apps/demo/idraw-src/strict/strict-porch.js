/* strict-porch.js: the front porch is editable on the plan, and it has one domain rule.

   EDITING (2D plan view, porch on)
     drag the porch body        slides it along the entrance wall           (S.porch.u, 50 mm grid)
     drag a side handle         changes its width from that side            (S.porch.w, min 1.2 m)
     drag the outer handle      changes its depth                           (S.porch.d, 0.9 to 4.0 m, 100 mm grid)
   Every step is tried against the whole rule list. A step that would turn any check red (porch over the
   setback, over the plot edge, off the entrance door) is simply not taken, so the porch stops where the
   rules stop it and the plan never flashes red mid-drag. The Left / Centre / Right buttons clear the
   dragged offset and work as before.

   THE RULE
     The porch shelters the entrance: it must reach at least 0.15 m past both sides of the entrance door.

   fit(c) is used by the generators: a layout built for a different brief keeps the porch depth and shape
   but goes back to full width if the old width or offset would miss the new entrance door.
   Switch off with STRICT.porchEdit = false (the stepper buttons and the rule stay).
   Load order: config, rules, ventilation, porch, core, generators, gate. */
(function () {
  if (!window.STRICT || !STRICT.enabled) return;
  if (!window.__rules || window.__porch) return;

  const COVER = 0.15, MINW = 1.2, MIND = 0.9, MAXD = 4, TOL = 0.006;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const r2 = v => Math.round(v * 100) / 100;

  // where the porch starts along the entrance wall (same rule as porchPoly in the editor)
  function span(P, L) {
    const wp = Math.min(L, P.w || L);
    const u0 = typeof P.u == 'number' ? clamp(P.u, 0, L - wp) : P.al == 'L' ? 0 : P.al == 'R' ? L - wp : (L - wp) / 2;
    return { wp, u0 };
  }
  function cover() {
    const P = S.porch; if (!P || !P.on) return null;
    const d = entranceDoor(); if (!d) return null;
    const L = G(R(d.r), d.s, 0)[6], sp = span(P, L);
    return { d, L, sp, left: d.o - sp.u0, right: sp.u0 + sp.wp - (d.o + d.w) };
  }

  // ---- the rule -----------------------------------------------------------------------------------------
  function rows(add) {
    const c = cover(); if (!c) return;                     // no porch / no entrance: the editor's own rows speak
    const ok = c.left >= COVER - TOL && c.right >= COVER - TOL;
    add(ok, ok ? 'Porch covers the entrance door'
      : 'Porch does not cover the entrance door: needs ' + COVER.toFixed(2) + ' m beyond each side of it (now ' +
        c.left.toFixed(2) + ' m left, ' + c.right.toFixed(2) + ' m right)', 'f');
  }
  function fit(c) {
    __rules.withState(c, () => {
      const k = cover(); if (!k) return;
      if (k.left >= COVER - TOL && k.right >= COVER - TOL) return;
      S.porch.w = null; S.porch.al = 'C'; delete S.porch.u;
    });
    return c;
  }

  // ---- editing on the plan --------------------------------------------------------------------------------
  let pd = null;                                           // the porch drag in progress

  function frame(q) {                                      // entrance wall -> outer face origin, along, outward
    return { ox: q[0] - q[4] * 0.225, oy: q[1] - q[5] * 0.225, t: [q[2], q[3]], n: [-q[4], -q[5]] };
  }
  const uv = (f, p) => ({ u: (p.x - f.ox) * f.t[0] + (p.y - f.oy) * f.t[1], v: (p.x - f.ox) * f.n[0] + (p.y - f.oy) * f.n[1] });

  function start(e, h) {
    const k = cover(); if (!k) return;
    const q = G(R(k.d.r), k.d.s, 0), f = frame(q), p = uv(f, pt(e, 0));
    pd = { h, f, L: k.L, u0: k.sp.u0, wp: k.sp.wp, grab: p.u - k.sp.u0, pre: clone(S), pushed: false, last: clone(S.porch) };
    try { svg.setPointerCapture(e.pointerId); } catch (x) {}
    e.preventDefault();
  }

  function step(e) {
    const P = S.porch, L = pd.L, p = uv(pd.f, pt(e, 0)), g = x => Math.round(x * 20) / 20;
    if (!pd.pushed) { hist.push(pd.pre); pd.pushed = true; }
    const full = w => w >= L - 1e-6;
    if (pd.h == 'd') P.d = clamp(+(Math.round(p.v * 10) / 10).toFixed(1), MIND, MAXD);
    else if (pd.h == 'mv') P.u = r2(clamp(g(p.u - pd.grab), 0, L - pd.wp));
    else if (pd.h == 'l') {
      const R1 = pd.u0 + pd.wp, u = clamp(g(p.u), 0, Math.max(0, R1 - MINW)), w = R1 - u;
      P.u = r2(u); P.w = full(w) ? null : r2(w);
    } else if (pd.h == 'r') {
      const R1 = clamp(g(p.u), pd.u0 + MINW, L), w = R1 - pd.u0;
      P.u = r2(pd.u0); P.w = full(w) ? null : r2(w);
    }
    // The step is only taken if nothing turns red. If it would, the porch goes as far as the rules allow
    // (bisect between the last good size and the one asked for), so it stops AT the limit, not short of it.
    const green = () => { try { return !__strict.validate(S).length; } catch (x) { return true; } };
    if (!green()) {
      const want = clone(P), a = pd.last, Lw = x => x.w == null ? L : x.w;
      const mix = t => {
        const q = Object.assign({}, want);
        q.d = +(Math.round((a.d + (want.d - a.d) * t) * 10) / 10).toFixed(1);
        const u = (typeof a.u == 'number' ? a.u : span(a, L).u0), u1 = (typeof want.u == 'number' ? want.u : span(want, L).u0);
        const w = Lw(a) + (Lw(want) - Lw(a)) * t;
        q.u = r2(Math.round((u + (u1 - u) * t) * 20) / 20); q.w = full(Math.round(w * 20) / 20) ? null : r2(Math.round(w * 20) / 20);
        return q;
      };
      let lo = 0, hi = 1, best = null;
      for (let i = 0; i < 7; i++) {
        const t = (lo + hi) / 2, q = mix(t);
        Object.keys(P).forEach(k => delete P[k]); Object.assign(P, q);
        if (green()) { lo = t; best = q; } else hi = t;
      }
      Object.keys(P).forEach(k => delete P[k]); Object.assign(P, best || pd.last);
    }
    pd.last = clone(P);
    draw();
  }

  if (STRICT.porchEdit !== false && typeof svg != 'undefined' && svg) {
    const down0 = svg.onpointerdown, move0 = svg.onpointermove, up0 = svg.onpointerup;
    svg.onpointerdown = function (e) {
      const D = e.target && e.target.dataset;
      if (!view3d && D && D.m == 'porch') { start(e, D.h); return; }
      return down0.apply(this, arguments);
    };
    svg.onpointermove = function (e) { if (pd) { step(e); return; } return move0.apply(this, arguments); };
    svg.onpointerup = svg.onpointercancel = function (e) {
      if (pd) {
        if (pd.pushed && JSON.stringify(S.porch) == JSON.stringify(pd.pre.porch)) hist.pop();   // nothing moved: no undo step
        pd = null; draw(); return;
      }
      return up0.apply(this, arguments);
    };

    // handles are drawn on top of the plan after every redraw
    const D0 = draw;
    window.draw = draw = function () {
      const out = D0.apply(this, arguments);
      if (!view3d && S.porch && S.porch.on) {
        const pp = porchPoly();
        if (pp) {
          const m = pp.m, pts = pp.pts.map(a => a[0].toFixed(3) + ',' + a[1].toFixed(3)).join(' '), hot = pd && pd.h;
          const hd = (h, [x, y], cur, tip) => '<circle data-m="porch" data-h="' + h + '" cx="' + x.toFixed(3) + '" cy="' + y.toFixed(3) +
            '" r=".3" fill="transparent" stroke="none" style="cursor:' + cur +
            ';touch-action:none"><title>' + tip + '</title></circle>';
          svg.insertAdjacentHTML('beforeend',
            '<g><polygon data-m="porch" data-h="mv" points="' + pts + '" fill="#8a7a5a" fill-opacity="0" style="cursor:move;touch-action:none"><title>Drag to slide the porch along the wall</title></polygon>' +
            hd('l', m([0, pp.dp / 2]), 'ew-resize', 'Drag to change the porch width') +
            hd('r', m([pp.wp, pp.dp / 2]), 'ew-resize', 'Drag to change the porch width') +
            hd('d', m([pp.wp / 2, pp.dp]), 'ns-resize', 'Drag to change the porch depth') + '</g>');
        }
      }
      return out;
    };
  }

  window.__porch = { rows, fit, cover };
})();
