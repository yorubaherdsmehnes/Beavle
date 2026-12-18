/* strict-ventilation.js: where windows go (domain logic, read by the checklist, the gate and the generators).

   THE RULE
     Habitable rooms (living, dining, kitchen, bedrooms, study) take their windows at the ENDS of their
     outside walls, where two walls meet, and as far from the neighbouring window as the plan allows:

     1. A room with ONE outside wall gets TWO windows, one at each end of that wall.
        (If the wall is too short or a door leaves no room for two, it gets one window, centred.)
     2. A room with TWO OR MORE outside walls gets one window per wall. Each sits at the end of its
        wall chosen so the windows are as far apart as possible (the longest air path through the
        room), measured between the window anchors. Corner room: the far ends from the shared corner.
        Opposite walls: diagonally opposite ends.

     "End" means the end of the usable wall run: the 0.225 m return from the wall end, or a 0.45 m pier
     from a door, whichever applies. Window width keeps the room's glazing (never less than 10 % of the
     floor area) and respects the 75 % opening cap. Rooms with no outside wall are left alone, and so
     are bathrooms / WCs / lobbies: their small openings are a ventilation-row matter, not placement.

   WHAT USES IT
     rows(add)  checklist rows (and therefore gate): "single-wall rooms: window at each end" and
                "windows at wall ends, farthest apart". Red here means blocked, like every other row.
     place(c)   lays the windows out for a whole state (generators, loaded plans, wall drags)
     Hooks in this file keep the editor's own tools consistent with the rule: dragging a wall or a door
     re-seats the windows, "Add window" / "Centre" / "Space evenly" on a habitable room re-seat them
     instead of breaking the rule.
   Switch off with STRICT.ventPlacement = false. Load order: config, rules, ventilation, core, generators, gate. */
(function () {
  if (!window.STRICT || !STRICT.enabled || STRICT.ventPlacement === false) return;
  if (!window.__rules || window.__vent) return;

  const RET = __rules.RET, PIER = __rules.PIER, CAP = __rules.CAP, segs = __rules.segs, withState = __rules.withState;
  const MINW = 0.4, MINV = 0.6, MAXW = 2.4, END_TOL = 0.06, SILL = 1.2;   // SILL: the editor's glazing height factor
  // Cross-ventilation wants a window on every outside wall, the editor's solar rule caps east + west glazing at 35 %.
  // So the wall-end window on an east / west wall is a ventilation window and takes a smaller share of the room's glazing.
  const SHARE = { N: 1, S: 1, E: 0.4, W: 0.4 };
  const HAB = ['living', 'kitchen', 'master-bedroom', 'bedroom', 'study', 'dining'];
  const SIDES = ['N', 'E', 'S', 'W'];
  const r2 = v => Math.round(v * 100) / 100;

  // ---- the usable outside wall runs of a room, with the free stretches left by doors ---------------
  function runsOf(r) {
    const out = [];
    SIDES.forEach(s => {
      if (isTerraceBlind(S, s)) return;            // terrace: the side walls stay blind, no window runs there
      const g = G(r, s, 0);
      segs(r, s).forEach(q => {
        if (q.k != 'x' || q.b - q.a < MINV + 2 * RET - 1e-9) return;
        let free = [[q.a + RET, q.b - RET]];
        let doorW = 0;
        S.doors.filter(d => d.r == r.id && d.s == s).forEach(d => {
          if (d.o + d.w <= q.a + 1e-9 || d.o >= q.b - 1e-9) return;
          doorW += d.w;
          const lo = d.o - PIER, hi = d.o + d.w + PIER, nf = [];
          free.forEach(([x, y]) => {
            if (hi <= x || lo >= y) nf.push([x, y]);
            else { if (lo - x > 1e-9) nf.push([x, lo]); if (y - hi > 1e-9) nf.push([hi, y]); }
          });
          free = nf;
        });
        free = free.filter(f => f[1] - f[0] >= MINV - 1e-9);
        if (!free.length) return;
        out.push({ r, s, a: q.a, b: q.b, len: q.b - q.a, free, doorW, P: u => [g[0] + g[2] * u, g[1] + g[3] * u] });
      });
    });
    return out;
  }
  const endU = (run, e) => e == 'a' ? run.free[0][0] : run.free[run.free.length - 1][1];

  // ---- which ends: the pairwise-farthest choice -------------------------------------------------------
  function plan(r) {
    const runs = runsOf(r).sort((p, q) => q.len - p.len || SIDES.indexOf(p.s) - SIDES.indexOf(q.s)).slice(0, 4);
    if (!runs.length) return null;
    let slots;
    if (runs.length == 1) {
      const run = runs[0], f0 = run.free[0];
      const two = run.free.length > 1 || f0[1] - f0[0] >= 2 * MINV + PIER - 1e-9;
      slots = two ? [{ run, e: 'a' }, { run, e: 'b' }] : [{ run, e: 'm' }];
    } else {
      let best = null;
      for (let m = 0; m < (1 << runs.length); m++) {
        const pts = runs.map((run, i) => run.P(endU(run, (m >> i) & 1 ? 'b' : 'a')));
        let mn = 1e9, sum = 0;
        for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
          const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]); mn = Math.min(mn, d); sum += d;
        }
        if (!best || mn > best.mn + 1e-9 || (Math.abs(mn - best.mn) <= 1e-9 && sum > best.sum + 1e-9)) best = { m, mn, sum };
      }
      slots = runs.map((run, i) => ({ run, e: (best.m >> i) & 1 ? 'b' : 'a' }));
    }
    return { room: r, runs, slots, single: runs.length == 1 };
  }

  // ---- how wide: keep the room's glazing, reach 10 % of the floor, stay inside the free stretch and the cap ----
  // Every window gets a ventilation minimum (0.6 m); what is left of the room's glazing is shared by wall
  // (north / south walls take the bulk, east / west walls a smaller share), within the free stretch and the cap.
  function windowsFor(p) {
    const r = p.room, n = p.slots.length;
    const have = S.wins.filter(w => w.r == r.id).reduce((s, w) => s + w.w, 0);
    const target = Math.max(have, 0.1 * r.w * r.h / SILL * 1.1, n * MINV);
    const items = p.slots.map(sl => {
      const run = sl.run, iv = sl.e == 'b' ? run.free[run.free.length - 1] : run.free[0];
      const twoInOne = p.slots.filter(q => q.run === run).length == 2 && run.free.length == 1;
      return { sl, iv, run, w: MINV, k: SHARE[run.s], cap: Math.min(MAXW, twoInOne ? (iv[1] - iv[0] - PIER) / 2 : iv[1] - iv[0]) };
    });
    const left = new Map();
    p.runs.forEach(run => left.set(run, Math.max(0, CAP * run.len - run.doorW - 0.01) - items.filter(i => i.run === run).length * MINV));
    let rem = target - n * MINV, open = items.slice();
    for (let guard = 0; rem > 1e-9 && open.length && guard < 20; guard++) {
      const K = open.reduce((s, i) => s + i.k, 0);
      let moved = false;
      open = open.filter(it => {
        const room = Math.max(0, Math.min(it.cap - it.w, left.get(it.run)));
        const add = Math.min(rem * it.k / K, room);
        if (add > 1e-9) { it.w += add; left.set(it.run, left.get(it.run) - add); moved = true; }
        return room - add > 1e-9;
      });
      rem = target - items.reduce((s, i) => s + i.w, 0);
      if (!moved) break;
    }
    // Widths are whole centimetres. Rounding down loses up to 1 cm per window, so the shortfall against the
    // target is handed back 1 cm at a time (where the free stretch allows). The total therefore stays put when
    // the windows are laid out again: re-seating never makes the glazing creep.
    const cm = items.map(it => Math.floor(it.w * 100 + 1e-9));
    let short = Math.round(target * 100) - cm.reduce((a, b) => a + b, 0);
    for (let guard = 0; short > 0 && guard < 400; guard++) {
      const i = guard % items.length;
      if ((cm[i] + 1) / 100 <= items[i].cap + 1e-9 && left.get(items[i].run) - 0.01 >= -1e-9) { cm[i]++; left.set(items[i].run, left.get(items[i].run) - 0.01); short--; }
    }
    const out = [];
    items.forEach((it, i) => {
      const w = cm[i] / 100;
      if (w < MINV - 1e-9) return;
      const o = it.sl.e == 'a' ? it.iv[0] : it.sl.e == 'b' ? it.iv[1] - w : (it.iv[0] + it.iv[1]) / 2 - w / 2;
      out.push({ r: r.id, s: it.run.s, o: r2(o), w: r2(w) });
    });
    return out.length == n ? out : null;
  }

  // ---- lay out a state (only the rooms listed, or every habitable room) ----------------------------------
  function place(c, only) {
    withState(c, () => {
      S.rooms.forEach(r => {
        if (!HAB.includes(r.type) || (only && only.indexOf(r.id) < 0)) return;
        const p = plan(r), ws = p && windowsFor(p);
        if (!ws) return;
        S.wins = S.wins.filter(w => w.r != r.id).concat(ws);
      });
      stripTerraceWins(S);                        // terrace: never leave a window on an end / party wall
    });
    return c;
  }

  // ---- the checklist rows -------------------------------------------------------------------------------------
  const NAME = { N: 'north', E: 'east', S: 'south', W: 'west' };
  function issues() {
    const single = [], pair = [];
    S.rooms.forEach(r => {
      if (!HAB.includes(r.type)) return;
      const p = plan(r); if (!p) return;
      const wins = S.wins.filter(w => w.r == r.id);
      p.slots.forEach(sl => {
        const run = sl.run, f0 = run.free[0], f1 = run.free[run.free.length - 1];
        const mine = wins.filter(w => w.s == run.s && w.o + w.w / 2 >= run.a - 1e-9 && w.o + w.w / 2 <= run.b + 1e-9);
        const ok = sl.e == 'a' ? mine.some(w => Math.abs(w.o - f0[0]) <= END_TOL)
          : sl.e == 'b' ? mine.some(w => Math.abs(w.o + w.w - f1[1]) <= END_TOL) : mine.length > 0;
        if (ok) return;
        const far = p.slots.find(q => q !== sl);
        if (p.single) single.push(r.name + ' (' + NAME[run.s] + ' wall): window needed at the ' + (sl.e == 'a' ? 'start' : 'end'));
        else pair.push(r.name + ' ' + NAME[run.s] + ' wall: window at the ' + (sl.e == 'a' ? 'start' : 'end') +
          (far ? ', farthest from the ' + NAME[far.run.s] + ' window' : ''));
      });
    });
    return { single, pair };
  }
  const say = a => a.slice(0, 2).join(' · ') + (a.length > 2 ? ' (+' + (a.length - 2) + ' more)' : '');
  function rows(add) {
    const q = issues();
    add(!q.single.length, q.single.length ? 'Single-wall rooms need a window at each end: ' + say(q.single)
      : 'Rooms with one outside wall have a window at each end of it', 'f');
    add(!q.pair.length, q.pair.length ? 'Windows belong at the wall ends farthest apart: ' + say(q.pair)
      : 'Rooms with two or more outside walls have their windows at the wall ends farthest apart (cross-ventilation)', 'f');
  }

  // ---- keep the editor's own tools consistent with the rule ----------------------------------------------------
  const say2 = m => { try { window.flash && window.flash(m); } catch (e) {} };
  const habRoom = id => { const r = R(id); return r && HAB.includes(r.type) ? r : null; };

  // dragging a wall: openings are rebuilt from the snapshot on every move, so re-seat the windows after it
  if (typeof applyEdge == 'function') {
    const AE = applyEdge;
    applyEdge = function () { const o = AE.apply(this, arguments); try { place(S); } catch (e) {} return o; };
  }
  // dragging a door: the free stretches change, so the windows of that room move with them
  const snap0 = __rules.snap;
  __rules.snap = function (d, kind, raw, e) {
    const o = snap0.apply(this, arguments);
    if (kind == 'd' && habRoom(d.r)) { const keep = d.o; d.o = o; try { place(S, [d.r]); } finally { d.o = keep; } }
    return o;
  };
  // Add window / Add door
  const place0 = __rules.place;
  __rules.place = function (d, kind) {
    const room = habRoom(d.r);
    if (kind == 'w' && isTerraceBlind(S, d.s)) return false;   // terrace side wall: no window
    if (kind == 'w' && room) {
      S.wins = S.wins.filter(w => w !== d);
      const p = plan(room);
      if (!p) { S.wins.push(d); return place0.apply(this, arguments); }       // blind wall: the editor's own rule answers
      place(S, [room.id]);
      selO = S.wins.length ? { k: 'w', i: S.wins.length - 1 } : null;
      say2(room.name + ': windows set at the wall ends' + (p.single ? ' (one at each end)' : ', farthest apart'));
      return true;
    }
    const ok = place0.apply(this, arguments);
    if (ok && kind == 'd' && room) place(S, [room.id]);
    return ok;
  };
  // Centre / Space evenly would break the rule on a habitable window: seat it at the wall ends instead
  ['centre', 'spaceWall'].forEach(k => {
    const f0 = __rules[k];
    __rules[k] = function (d) {
      const room = habRoom(d.r), isWin = S.wins.indexOf(d) >= 0;
      if (room && isWin && plan(room)) { place(S, [room.id]); selO = null; return; }
      return f0.apply(this, arguments);
    };
  });

  window.__vent = { place, plan, rows, issues, HAB };
  place(S);                                   // the plan built before this file loaded gets the same treatment
})();