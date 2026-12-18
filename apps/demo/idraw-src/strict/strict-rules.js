/* strict-rules.js: ONE list of rules, read by both the checklist panel and the gate.
   evaluate() returns rows [ok, text, group] ('m' massing, 'f' fenestration, 'c' cladding).
     panel : check() is replaced by evaluate(), so the panel shows exactly these rows
     gate  : validate() = the rows that are not ok, so red in the panel means blocked
   Semi-detached / terrace blocks are judged per unit (see unitRows); a detached house keeps
   the editor's own brief rows. Both get the same plan-connected, plot, ventilation and
   opening-spacing rows.

   Opening rules (common practice: confirm the figures with your engineer / the Nigerian code):
     RET   solid wall between an opening and the end of its wall segment (0.225 m = one block;
           with the 0.225 m corner thickness that is about 450 mm at an outside corner)
     PIER  solid wall between neighbouring openings (two 225 mm blocks: lintel bearing)
     CAP   openings may take at most this share of an outside wall run
     doors may not swing into each other.
   Load order: config, rules, core, generators, gate. */
(function () {
  if (!window.STRICT || !STRICT.enabled) return;
  if (window.__rules) return;

  const RET = 0.225, PIER = 0.45, CAP = 0.75, MINW = 0.4, TOL = 0.006, STEP = 0.05;
  const r2 = v => Math.round(v * 100) / 100;
  const cl = o => JSON.parse(JSON.stringify(o));
  const orig = check;                    // the editor's own detached-house checklist

  function withState(c, fn) {
    const o = S, ob = bad;
    S = c;
    try { return fn(); } finally { S = o; bad = ob; }
  }

  // ---- wall segments ----------------------------------------------------------------------
  // A room side is cut into runs: 'x' = outside, otherwise the id of the room on the other side.
  function segs(r, s) {
    const g = G(r, s, 0), L = g[6], n = Math.max(1, Math.round(L / STEP)), out = [];
    let cur = null;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * L / n, x = g[0] + g[2] * u - g[4] * 0.4, y = g[1] + g[3] * u - g[5] * 0.4;
      const q = S.rooms.find(q => q !== r && x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h);
      const k = q ? q.id : 'x';
      if (!cur || cur.k !== k) { if (cur) { cur.b = i * L / n; out.push(cur); } cur = { a: i * L / n, k }; }
    }
    cur.b = L; out.push(cur);
    return out;
  }
  const segAt = (ss, u) => ss.find(s => u >= s.a - 1e-9 && u <= s.b + 1e-9) ||
    ss.reduce((m, s) => Math.min(Math.abs(u - s.a), Math.abs(u - s.b)) < Math.min(Math.abs(u - m.a), Math.abs(u - m.b)) ? s : m);

  // ---- every opening with its wall facts ---------------------------------------------------
  function listOpenings() {
    const out = [], cache = {};
    [['d', S.doors], ['w', S.wins]].forEach(([k, L]) => L.forEach((d, i) => {
      const r = R(d.r); if (!r) return;
      const len = G(r, d.s, 0)[6], ck = r.id + d.s, ss = cache[ck] || (cache[ck] = segs(r, d.s));
      if (len < d.w - 1e-9) { out.push({ k, i, d, r, s: d.s, len, w: d.w, o: 0, tooWide: true, ss }); return; }
      const o = Math.max(0, Math.min(len - d.w, d.o)), seg = segAt(ss, o + d.w / 2);
      const h = d.s == 'N' || d.s == 'S', line = d.s == 'N' ? r.y : d.s == 'S' ? r.y + r.h : d.s == 'W' ? r.x : r.x + r.w;
      const u0 = (h ? r.x : r.y) + o;
      const open = seg.k != 'x' && isOpen(r, S.rooms.find(q => q.id == seg.k));   // open-plan: no wall
      out.push({ k, i, d, r, s: d.s, len, w: d.w, o, seg, ss, open, ext: seg.k == 'x',
        key: seg.k == 'x' ? (h ? 'h' : 'v') + ':' + Math.round(line * 20) : 'in:' + r.id + d.s,
        u0, u1: u0 + d.w, name: (k == 'd' ? 'Door' : 'Window') + ' in ' + r.name + ' (' + d.s + ' wall)' });
    }));
    return out;
  }

  // ---- door swings ---------------------------------------------------------------------------
  function swing(d) {
    const g = geo(d); if (!g) return null;
    const w = g.w, P = [g.x, g.y], Q = [g.x + g.tx * w, g.y + g.ty * w], H = d.h ? Q : P, O = d.h ? P : Q, sg = d.f ? -1 : 1;
    const a0 = Math.atan2(O[1] - H[1], O[0] - H[0]), a1 = Math.atan2(g.ny * sg, g.nx * sg);
    const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
    return { H, w, a0, t: wrap(a1 - a0) > 0 ? 1 : -1, wrap };
  }
  function inSector(s, x, y, m) {
    const dx = x - s.H[0], dy = y - s.H[1], rr = Math.hypot(dx, dy);
    if (rr > s.w - m || rr < 1e-6) return false;
    const u = s.wrap(Math.atan2(dy, dx) - s.a0) * s.t;
    return u > m && u < Math.PI / 2 - m;
  }
  function sectorPoints(s) {
    const p = [];
    [0.35, 0.7, 1].forEach(f => { for (let k = 0; k <= 4; k++) { const a = s.a0 + s.t * k * Math.PI / 8; p.push([s.H[0] + Math.cos(a) * s.w * f, s.H[1] + Math.sin(a) * s.w * f]); } });
    return p;
  }
  function swingsHit(a, b) {
    const A = swing(a), B = swing(b); if (!A || !B) return false;
    return sectorPoints(A).some(p => inSector(B, p[0], p[1], 0.03)) || sectorPoints(B).some(p => inSector(A, p[0], p[1], 0.03));
  }

  // ---- the opening-spacing violations (also used by the generator's settle()) --------------------
  function fenIssues() {
    const L = listOpenings().filter(o => !o.open), ret = [], pier = [], swg = [], cap = [];
    const m = v => v.toFixed(2) + ' m';
    L.forEach(o => {
      if (o.tooWide) { ret.push(o.r.name + ' ' + o.s + ' wall is too short for a ' + m(o.w) + ' opening'); return; }
      const left = o.o - o.seg.a, right = o.seg.b - (o.o + o.w);
      if (o.k == 'w' && !o.ext) return;                                // blind-wall windows are the ventilation row's job
      if (left < -TOL || right < -TOL) { ret.push(o.name + ' crosses the end of its wall run'); return; }
      let needL = RET, needR = RET;
      if (o.k == 'd' && o.d.fl) { if (o.d.h) needR = 0; else needL = 0; }   // deliberate flush door, hinge side only
      if (left < needL - TOL) ret.push(o.name + ': ' + m(left) + ' of solid wall at the start, need ' + m(needL));
      if (right < needR - TOL) ret.push(o.name + ': ' + m(right) + ' of solid wall at the end, need ' + m(needR));
    });
    const groups = {};
    L.filter(o => !o.tooWide).forEach(o => (groups[o.key] = groups[o.key] || []).push(o));
    Object.values(groups).forEach(g => {
      g.sort((p, q) => p.u0 - q.u0);
      for (let i = 1; i < g.length; i++) {
        const gap = g[i].u0 - g[i - 1].u1;
        if (gap < PIER - TOL) pier.push(g[i - 1].name + ' and ' + g[i].name + ': ' + m(Math.max(0, gap)) + ' of wall between, need ' + m(PIER));
      }
    });
    const doors = L.filter(o => o.k == 'd' && !o.tooWide);
    for (let i = 0; i < doors.length; i++) for (let j = i + 1; j < doors.length; j++)
      if (swingsHit(doors[i].d, doors[j].d)) swg.push(doors[i].name + ' and ' + doors[j].name + ' swing into each other');
    const runs = {};
    L.filter(o => o.ext && !o.tooWide).forEach(o => { const k = o.r.id + o.s + o.seg.a.toFixed(2); (runs[k] = runs[k] || { seg: o.seg, o, w: 0 }).w += o.w; });
    Object.values(runs).forEach(q => { const len = q.seg.b - q.seg.a; if (q.w > CAP * len + TOL) cap.push(q.o.r.name + ' ' + q.o.s + ' wall: openings take ' + Math.round(q.w / len * 100) + '% (max ' + CAP * 100 + '%)'); });
    return { ret, pier, swg, cap };
  }

  // ---- plan connected -----------------------------------------------------------------------
  function disconnected() {
    const rs = S.rooms; if (rs.length < 2) return [];
    const seen = new Set([rs[0].id]), q = [rs[0]];
    while (q.length) { const a = q.pop(); rs.forEach(b => { if (!seen.has(b.id) && adj(a, b)) { seen.add(b.id); q.push(b); } }); }
    return rs.filter(r => !seen.has(r.id)).map(r => r.name);
  }

  // ---- semi-detached / terrace: per-unit rows ----------------------------------------------------
  const KEEP = /^(Rooms overlap|No overlapping rooms|Below minimum|All rooms meet|Window-to-wall ratio|House (or|and) eaves)/;
  function unitRows(add) {
    const n = S.multi, b = S.beds, rs = S.rooms;
    const unitOf = r => { const u = +String(r.id).slice(-1); return u >= 0 && u < n ? u : -1; };
    const want = { living: 1, dining: 1, kitchen: 1, 'master-bedroom': 1, bedroom: b - 1 };
    for (let u = 0; u < n; u++) {
      const mine = rs.filter(r => unitOf(r) == u), cnt = t => mine.filter(r => r.type == t).length;
      const wrong = Object.keys(want).filter(t => cnt(t) != want[t]);
      if (cnt('bathroom') < 1) wrong.push('bathroom');
      add(!wrong.length, wrong.length ? 'Unit ' + (u + 1) + ' room count wrong: ' + wrong.join(', ')
        : 'Unit ' + (u + 1) + ' has living, dining, kitchen, master + ' + (b - 1) + ' bedroom' + (b - 1 == 1 ? '' : 's') + ', bathroom', 'm');
      const ids = new Set(mine.map(r => r.id)), seen = new Set(), edges = [];
      let entrance = null;
      S.doors.forEach(d => {
        if (!ids.has(d.r)) return;
        const g = geo(d); if (!g) return;
        if (!g.other) { if (g.r.type == 'living') entrance = g.r; } else if (ids.has(g.other.id)) edges.push([g.r, g.other]);
      });
      mine.forEach(x => mine.forEach(y => { if (x.id < y.id && isOpen(x, y)) edges.push([x, y]); }));
      if (!entrance) { add(false, 'Unit ' + (u + 1) + ': no entrance door on the living room', 'f'); continue; }
      const q = [entrance];
      while (q.length) {
        const r = q.pop(); if (seen.has(r.id)) continue; seen.add(r.id);
        edges.forEach(([x, y]) => { if (x.id == r.id) q.push(y); else if (y.id == r.id) q.push(x); });
      }
      const lost = mine.filter(r => !seen.has(r.id)).map(r => r.name);
      add(!lost.length, lost.length ? 'Unit ' + (u + 1) + ': no door route to ' + lost.join(', ')
        : 'Unit ' + (u + 1) + ': entrance door, and every room reachable', 'f');
    }
  }

  // ---- the one list ---------------------------------------------------------------------------------
  function sbE(f) {
    const a = SB.front, b = SB.rear, c = SB.side;
    return f == 'S' ? { l: c, r: c, t: b, b: a } : f == 'N' ? { l: c, r: c, t: a, b: b }
      : f == 'E' ? { l: b, r: a, t: c, b: c } : { l: a, r: b, t: c, b: c };
  }
  function run() {
    const rows = [], add = (ok, txt, g) => rows.push([ok, txt, g || 'm']);
    const P = S.plot;
    if (P && P.on && P.x == null) plotFix();
    let base; try { base = orig(); } catch (e) { add(false, 'check() threw: ' + e.message); return rows; }
    if ((S.multi || 1) > 1) { base.filter(r => KEEP.test(r[1])).forEach(r => rows.push(r)); unitRows(add); }
    else base.forEach(r => rows.push(r));
    const lost = disconnected();
    add(!lost.length, lost.length ? 'Plan is not one connected piece: ' + lost.join(', ') + ' share no wall with the rest'
      : 'Plan is one connected piece (every room shares a wall with a neighbour)');
    if (P && P.on) {
      const e = sbE(S.facing || 'S'), x = bb();
      const X0 = P.x + e.l, X1 = P.x + P.w - e.r, Y0 = P.y + e.t, Y1 = P.y + P.d - e.b;
      const v = [['left', X0 - x.x0], ['right', x.x1 - X1], ['top', Y0 - x.y0], ['bottom', x.y1 - Y1]].filter(a => a[1] > 0.005);
      add(!v.length, v.length ? 'Crosses the setback: ' + v.map(a => a[0] + ' by ' + a[1].toFixed(2) + ' m').join(', ')
        : 'Walls sit inside the plot setbacks');
    }
    const vt = window.__fz && __fz.vent ? __fz.vent(S) : { bad: [] };
    add(!vt.bad.length, vt.bad.length ? 'Window area under 10% of floor area: ' + vt.bad.join(', ')
      : 'Habitable rooms have windows of at least 10% of floor area, none on blind walls', 'f');
    const fi = fenIssues(), say = (a, ok) => a.length ? a.slice(0, 2).join(' · ') + (a.length > 2 ? ' (+' + (a.length - 2) + ' more)' : '') : ok;
    add(!fi.ret.length, fi.ret.length ? 'Openings too near a wall end: ' + say(fi.ret) : 'Every opening keeps at least ' + RET.toFixed(3).replace(/0$/, '') + ' m of solid wall to the wall end', 'f');
    add(!fi.pier.length, fi.pier.length ? 'Openings too close: ' + say(fi.pier) : 'At least ' + PIER.toFixed(2) + ' m of solid wall between neighbouring openings', 'f');
    add(!fi.swg.length, fi.swg.length ? 'Door swings collide: ' + say(fi.swg) : 'No two door swings collide', 'f');
    add(!fi.cap.length, fi.cap.length ? 'Too much opening: ' + say(fi.cap) : 'Openings take no more than ' + CAP * 100 + '% of any outside wall run', 'f');
    const tb = terraceBlind(S);
    if (tb.length) {                             // terrace: side walls carry no windows
      const bad = S.wins.filter(w => tb.indexOf(w.s) >= 0).map(w => { const r = R(w.r); return (r ? r.name : w.r) + ' (' + w.s + ' wall)'; });
      add(!bad.length, bad.length ? 'Terrace side walls must stay blind, windows on: ' + bad.slice(0, 2).join(' · ') + (bad.length > 2 ? ' (+' + (bad.length - 2) + ' more)' : '')
        : 'Terrace: no windows on the ' + tb.map(x => ({ N: 'north', E: 'east', S: 'south', W: 'west' })[x]).join(' / ') + ' side walls', 'f');
    }
    if (window.__vent) __vent.rows(add);         // window placement: strict-ventilation.js
    if (window.__porch) __porch.rows(add);       // porch must shelter the entrance: strict-porch.js
    return rows;
  }
  function evaluate(c) { return c ? withState(c, run) : run(); }
  const gate = c => evaluate(c).filter(r => !r[0]).map(r => r[1]);

  // The panel shows what the gate enforces.
  window.check = check = function () { return evaluate(); };

  // ---- re-laying openings: used by the generators, and by "Space evenly" ---------------------------
  // Each wall run (room side + segment) that has an opening too close to an end or to another
  // opening is re-laid with equal gaps; windows are narrowed (never below 0.40 m) if they cannot fit.
  function layGroup(g, seg) {
    const len = seg.b - seg.a, ord = g.slice().sort((p, q) => (p.oo + p.w / 2) - (q.oo + q.w / 2));
    let ws = ord.filter(x => x.k == 'w');
    const sumD = ord.filter(x => x.k == 'd').reduce((s, x) => s + x.w, 0);
    const room = () => len - 2 * RET - (ord.length - 1) * PIER;
    let need = ord.reduce((s, x) => s + x.w, 0) - room();
    if (need > 1e-9 && ws.length) {                                   // narrow the windows
      const W = ws.reduce((s, x) => s + x.w, 0), floor = ws.length * MINW;
      const target = Math.max(floor, W - need);
      ws.forEach(x => { x.w = Math.max(MINW, Math.floor(x.w * target / W * 100) / 100); });
      need = ord.reduce((s, x) => s + x.w, 0) - room();
    }
    while (need > 1e-9 && ws.length) {                                // still too tight: drop the smallest window
      const s = ws.reduce((m, x) => x.w < m.w ? x : m, ws[0]);
      s.drop = true; ws = ws.filter(x => x !== s); ord.splice(ord.indexOf(s), 1);
      need = ord.reduce((q, x) => q + x.w, 0) - room();
    }
    const tot = ord.reduce((s, x) => s + x.w, 0), eq = (len - tot) / (ord.length + 1);
    let pos = seg.a + (eq >= PIER ? eq : (len - tot - (ord.length - 1) * PIER) / 2);
    const gap = eq >= PIER ? eq : PIER;
    ord.forEach(x => { x.set = r2(pos); pos += x.w + gap; });
    return ord;
  }
  function settleIn(c, only) {          // only: {room, side, seg} limits the work to one wall run
    withState(c, () => {
      const L = listOpenings().filter(o => !o.tooWide && !o.open && !(o.k == 'w' && !o.ext));
      const by = {};
      L.forEach(o => (by[o.r.id + o.s + o.seg.a.toFixed(2)] = by[o.r.id + o.s + o.seg.a.toFixed(2)] || { seg: o.seg, g: [] }).g.push(o));
      const drops = { d: [], w: [] };
      Object.values(by).forEach(({ seg, g }) => {
        if (only && !(g[0].r.id == only.room && g[0].s == only.side && Math.abs(seg.a - only.seg.a) < 0.01)) return;
        const len = seg.b - seg.a;
        const bad = only || g.some(o => o.o - seg.a < RET - TOL || seg.b - o.o - o.w < RET - TOL) ||
          g.some((o, i) => g.some((p, j) => j > i && o.key == p.key && Math.max(o.u0, p.u0) - Math.min(o.u1, p.u1) < PIER - TOL));
        if (!bad) return;
        if (g.length == 1 && g[0].k == 'd' && len < g[0].w + 2 * RET - 1e-9 && len >= g[0].w + RET - 1e-9) {
          const d = (g[0].k == 'd' ? c.doors : c.wins)[g[0].i];      // a narrow wall: hinge the door against the side wall
          d.o = r2(d.h ? seg.b - d.w : seg.a); d.fl = 1; return;
        }
        if (len < RET * 2 + Math.min(...g.map(o => o.w))) return;      // cannot be fixed by re-laying
        const rel = layGroup(g.map(o => ({ k: o.k, i: o.i, w: o.w, oo: o.o })), seg);
        rel.forEach(x => {
          const o = g.find(q => q.k == x.k && q.i == x.i), L2 = o.k == 'd' ? c.doors : c.wins;
          const d = L2[o.i];
          if (x.drop) { drops[o.k].push(o.i); return; }
          d.w = r2(x.w); d.o = r2(Math.max(0, x.set)); if (d.fl) d.fl = 0;
        });
      });
      ['d', 'w'].forEach(k => drops[k].sort((a, b) => b - a).forEach(i => (k == 'd' ? c.doors : c.wins).splice(i, 1)));
    });
    return c;
  }
  function fixSwings(c) {
    withState(c, () => {
      for (let it = 0; it < 12; it++) {
        const D = S.doors.filter(d => geo(d)), hit = [];
        for (let i = 0; i < D.length; i++) for (let j = i + 1; j < D.length; j++) if (swingsHit(D[i], D[j])) hit.push([D[i], D[j]]);
        if (!hit.length) return;
        const total = () => { let n = 0; const E = S.doors.filter(d => geo(d)); for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) if (swingsHit(E[i], E[j])) n++; return n; };
        const before = total(); let done = false;
        for (const [a, b] of hit) {
          for (const [d, key] of [[a, 'h'], [a, 'f'], [b, 'h'], [b, 'f']]) {
            d[key] = d[key] ? 0 : 1;
            if (total() < before) { done = true; break; }
            d[key] = d[key] ? 0 : 1;
          }
          if (done) break;
        }
        if (!done) return;
      }
    });
  }
  const memo = new Map();
  function settle(c) {
    const key = JSON.stringify([c.rooms, c.doors, c.wins, c.facing, c.multi, c.plot, c.porch, c.mins, c.unit, window.SB]); /* the plot, porch, minimums and setbacks all move openings, so they belong in the key */
    const hit = memo.get(key);
    if (hit) { c.doors = cl(hit.doors); c.wins = cl(hit.wins); return c; }
    withState(c, () => stripTerraceWins(c));     // terrace: side walls stay blind
    if (window.__vent) __vent.place(c);          // windows at the wall ends first,
    settleIn(c);                                 // then any opening still too close is re-laid,
    if (window.__vent) __vent.place(c);          // and the windows are seated again around the final doors
    fixSwings(c);
    memo.set(key, { doors: cl(c.doors), wins: cl(c.wins) });
    if (memo.size > 300) memo.delete(memo.keys().next().value);
    return c;
  }

  // ---- dragging an opening: snap to the usable wall run -------------------------------------------------
  const api = { RET, PIER, CAP, evaluate, gate, segs, listOpenings, settle, orig, guide: null, withState, swingsHit };

  api.snap = function (d, kind, raw, e) {
    api.guide = null;
    const r = R(d.r), len = G(r, d.s, 0)[6], w = d.w, free = e && e.altKey, flush = e && e.shiftKey && kind == 'd';
    const clampO = v => Math.max(0, Math.min(len - w, v)), grid = v => clampO(Math.round(v * 20) / 20);
    if (free) return grid(raw);
    const ss = segs(r, d.s), cen = raw + w / 2;
    let pool = ss.filter(s => s.b - s.a >= w + 2 * RET - 1e-9);
    if (kind == 'w') pool = pool.filter(s => s.k == 'x');
    if (kind == 'd') pool = pool.filter(s => s.k == 'x' || !isOpen(r, S.rooms.find(q => q.id == s.k)));
    if (!pool.length) return grid(raw);
    const seg = pool.find(s => cen >= s.a && cen <= s.b) ||
      pool.reduce((m, s) => Math.min(Math.abs(cen - s.a), Math.abs(cen - s.b)) < Math.min(Math.abs(cen - m.a), Math.abs(cen - m.b)) ? s : m);
    // neighbours in this run (the opening being dragged is excluded)
    const others = listOpenings().filter(o => !(o.d === d) && !o.tooWide && o.r === r && o.s === d.s && o.seg && Math.abs(o.seg.a - seg.a) < 0.01);
    const prev = others.filter(o => o.o + o.w / 2 <= cen).sort((p, q) => q.o - p.o)[0], next = others.filter(o => o.o + o.w / 2 > cen).sort((p, q) => p.o - q.o)[0];
    let lo = seg.a + RET, hi = seg.b - RET - w;
    if (flush) { if (!d.h) lo = seg.a; else hi = seg.b - w; }
    const lo2 = Math.max(lo, prev ? prev.o + prev.w + PIER : -1e9), hi2 = Math.min(hi, next ? next.o - PIER - w : 1e9);
    if (hi2 < lo2 - 1e-9) return d.o;                                  // no room between the neighbours
    const a0 = prev ? prev.o + prev.w : seg.a, b0 = next ? next.o : seg.b;
    const cands = [[(a0 + b0 - w) / 2, prev || next ? 'centre of gap' : 'centre of wall'], [lo2, 'edge'], [hi2, 'edge']];
    if (prev) cands.push([prev.o + prev.w + PIER, 'pier']);
    if (next) cands.push([next.o - PIER - w, 'pier']);
    const tol = (e && e.pointerType == 'touch' ? 0.25 : 0.15);
    let best = null;
    cands.forEach(([v, t]) => { v = Math.max(lo2, Math.min(hi2, v)); if (Math.abs(v - raw) <= tol && (!best || Math.abs(v - raw) < Math.abs(best[0] - raw))) best = [v, t]; });
    let o = best ? best[0] : Math.max(lo2, Math.min(hi2, Math.round(raw * 20) / 20));
    o = r2(o);
    if (kind == 'd') d.fl = ((!d.h && o <= seg.a + TOL) || (d.h && o >= seg.b - w - TOL)) ? 1 : 0;
    const LBL = { 'centre of wall': 'centre of wall', 'centre of gap': 'centre of gap', edge: 'wall end + return', pier: '450 mm pier' };
    let why = best ? best[1] : null;
    if (!why && (o <= lo2 + TOL || o >= hi2 - TOL)) why = flush && kind == 'd' && (o <= seg.a + TOL || o >= seg.b - w - TOL) ? 'flush at corner' : 'edge';
    if (why) api.guide = { room: r.id, side: d.s, at: o + w / 2, text: LBL[why] || why };
    return o;
  };

  api.centre = function (d) {
    const r = R(d.r), ss = segs(r, d.s), w = d.w, len = G(r, d.s, 0)[6], c0 = Math.max(0, Math.min(len - w, d.o)) + w / 2;
    const seg = segAt(ss, c0);
    d.o = r2(Math.max(0, Math.min(len - w, (seg.a + seg.b) / 2 - w / 2))); d.fl = 0;
  };
  api.spaceWall = function (d) {
    const r = R(d.r), ss = segs(r, d.s), len = G(r, d.s, 0)[6], seg = segAt(ss, Math.max(0, Math.min(len - d.w, d.o)) + d.w / 2);
    settleIn(S, { room: r.id, side: d.s, seg });
  };

  // a freshly added opening goes into the longest usable run on the chosen side, then the run is spaced evenly
  api.place = function (d, kind) {
    if (kind == 'w' && isTerraceBlind(S, d.s)) return false;     // terrace side wall: no window
    const r = R(d.r), ss = segs(r, d.s);
    let pool = ss.filter(s => s.b - s.a >= d.w + 2 * RET - 1e-9);
    pool = kind == 'w' ? pool.filter(s => s.k == 'x') : pool.filter(s => s.k == 'x' || !isOpen(r, S.rooms.find(q => q.id == s.k)));
    if (!pool.length) return false;
    const seg = pool.reduce((m, s) => s.b - s.a > m.b - m.a ? s : m);
    d.o = r2((seg.a + seg.b) / 2 - d.w / 2); d.fl = 0;
    settleIn(S, { room: r.id, side: d.s, seg });
    return true;
  };

  // every layout the editor builds comes out with its openings already spaced to the rules

  // the guide line shown while snapping
  const D0 = draw;
  window.draw = draw = function () {
    const out = D0.apply(this, arguments), g = api.guide;
    if (g && drag && drag.m == 'open' && !view3d) {
      const r = R(g.room);
      if (r) {
        const p = G(r, g.side, g.at), k = [p[2], p[3]], n = [p[4], p[5]], L = 0.9;
        svg.insertAdjacentHTML('beforeend', '<g pointer-events="none"><line x1="' + (p[0] - n[0] * L) + '" y1="' + (p[1] - n[1] * L) + '" x2="' + (p[0] + n[0] * L) + '" y2="' + (p[1] + n[1] * L) +
          '" stroke="#e11d48" stroke-width=".03" stroke-dasharray=".12 .08"/><text x="' + (p[0] + n[0] * (L + 0.18)) + '" y="' + (p[1] + n[1] * (L + 0.18)) +
          '" font-size=".2" text-anchor="middle" fill="#e11d48" font-family="sans-serif">' + g.text + '</text></g>');
      }
    }
    return out;
  };
  addEventListener('pointerup', () => { api.guide = null; }, true);

  settle(S);                           // the plan the editor built before this file loaded gets the same treatment

  window.__rules = api;
})();