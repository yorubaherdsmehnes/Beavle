/* 17-feasibility-gate.js - Plot feasibility gate and Type (detached/semi/terrace) row. Classic script: shares global scope with the other engine files; load order matters. */
      (function () {
        /* Feasibility gate. ASSUMPTIONS (edit to match local rules): setbacks, min room areas, 15% wall allowance, 60% max coverage, windows >=10% of floor area (1.2 m high), party wall 225 mm. */
        const MINA = {
            living: 12,
            dining: 8,
            kitchen: 6,
            "master-bedroom": 12,
            bedroom: 9,
            bathroom: 3,
            "guest-wc": 1.5,
            corridor: 0,
            study: 6,
          },
          GROSS = 1 / 0.85,
          COV = 0.6,
          MINDIM = 5.7,
          PT = 0.225,
          GP = 0.15,
          MODE = { 1: "Detached", 2: "Semi-detached", 3: "Terrace", 4: "Terrace" };
        window.SB = { front: 3, rear: 2, side: 1.5 };
        const note = (m) => (typeof flash == "function" ? flash(m) : alert(m)),
          nOf = () => S.multi || 1,
          sbE = () => {
            const f = S.facing || "S",
              a = SB.front,
              b = SB.rear,
              c = SB.side;
            return f == "S"
              ? { l: c, r: c, t: b, b: a }
              : f == "N"
                ? { l: c, r: c, t: a, b: b }
                : f == "E"
                  ? { l: b, r: a, t: c, b: c }
                  : { l: a, r: b, t: c, b: c };
          };
        const envOf = (P) => {
          if (!P.on) return { e: { l: 0, r: 0, t: 0, b: 0 }, w: 1e3, d: 1e3 };
          const e = sbE();
          return { e, w: P.w - e.l - e.r, d: P.d - e.t - e.b };
        };
        const wb = (c) => {
            const o = S;
            S = c;
            try {
              const b = bb();
              return { x0: b.x0, x1: b.x1, z0: b.y0, z1: b.y1 };
            } finally {
              S = o;
            }
          },
          ev = (c) => {
            const o = S;
            S = c;
            try {
              const E = eaves().rects;
              return {
                x0: Math.min(...E.map((r) => r.x0)),
                x1: Math.max(...E.map((r) => r.x1)),
                z0: Math.min(...E.map((r) => r.z0)),
                z1: Math.max(...E.map((r) => r.z1)),
              };
            } finally {
              S = o;
            }
          },
          inP = (c, P) => {
            if (!P.on) return true;
            const q = ev(c);
            return q.x1 - q.x0 <= P.w + 1e-6 && q.z1 - q.z0 <= P.d + 1e-6;
          };
        function areaFeas(b, P, n) {
          P = P || S.plot;
          n = n || 1;
          if (!P.on) return { ok: true };
          const E = envOf(P),
            c = fresh(b, avail(b)[0]),
            need =
              c.rooms.reduce((s, r) => s + (MINA[r.type] || 0), 0) * GROSS * n,
            bw = E.w - 0.45,
            bd = E.d - 0.45,
            have = Math.max(0, bw) * Math.max(0, bd);
          let why = "";
          if (Math.min(bw, bd) < MINDIM)
            why = `buildable width is only ${Math.max(0, Math.min(bw, bd)).toFixed(1)} m inside the setbacks (min ${MINDIM} m)`;
          else if (have < need)
            why = `needs about ${need.toFixed(0)} m² (room minimums plus walls${n > 1 ? ", all " + n + " units" : ""}) but only ${have.toFixed(0)} m² is buildable inside the setbacks`;
          else if (need > COV * P.w * P.d)
            why = `needs ${need.toFixed(0)} m² which is over the ${COV * 100}% plot coverage limit (${(COV * P.w * P.d).toFixed(0)} m²)`;
          return { ok: !why, why, need, have };
        }
        const SIDE = {
          x: { E: "W", W: "E", N: "N", S: "S" },
          y: { N: "S", S: "N", E: "E", W: "W" },
          t: { N: "W", S: "E", W: "N", E: "S" },
        };
        function refl(U, ax, W, D) {
          const by = {};
          U.rooms.forEach((r) => (by[r.id] = r));
          const fx = (a) => {
            const r = by[a.r],
              s = a.s,
              h = s == "N" || s == "S";
            if (ax == "x" ? h : !h)
              a.o = +((h ? r.w : r.h) - a.o - a.w).toFixed(2);
            a.s = SIDE[ax][s];
          };
          U.doors.forEach(fx);
          U.wins.forEach(fx);
          U.rooms.forEach((r) => {
            if (ax == "x") r.x = +(W - (r.x + r.w)).toFixed(2);
            else r.y = +(D - (r.y + r.h)).toFixed(2);
          });
        }
        function tr(U) {
          U.doors.concat(U.wins).forEach((a) => (a.s = SIDE.t[a.s]));
          U.rooms.forEach((r) => {
            [r.x, r.y, r.w, r.h] = [r.y, r.x, r.h, r.w];
          });
        }
        function unit(b, bL, bR) {
          const rooms = [],
            doors = [],
            wins = [],
            mk = (id, name, type, x, y, w, h) => {
              const r = { id, name, type, x, y, w, h };
              rooms.push(r);
              return r;
            },
            dr = (a, s, q, w) => {
              const v = s == "E" || s == "W",
                lo = v ? Math.max(a.y, q.y) : Math.max(a.x, q.x),
                hi = v
                  ? Math.min(a.y + a.h, q.y + q.h)
                  : Math.min(a.x + a.w, q.x + q.w);
              doors.push({
                r: a.id,
                s,
                o: +Math.max(
                  0,
                  (lo + hi) / 2 - w / 2 - (v ? a.y : a.x),
                ).toFixed(2),
                w,
              });
            },
            wn = (a, s, w, at) => {
              const L = s == "N" || s == "S" ? a.w : a.h;
              wins.push({
                r: a.id,
                s,
                o: +(at == null ? (L - w) / 2 : at).toFixed(2),
                w,
              });
            },
            [W, Rr, Rm, Rf] =
              b == 1
                ? [5.25, 3.4, 3, 4.2]
                : b == 2
                  ? [7.05, 3.4, 3, 4.2]
                  : [10.5, 3.8, 1.8, 5.4],
            y2 = Rr + GP,
            y3 = y2 + Rm + GP,
            D = y3 + Rf;
          if (b == 1) {
            const be = mk("be", "Bedroom", "master-bedroom", 0, 0, 3, Rr),
              ki = mk("ki", "Kitchen", "kitchen", 3.15, 0, 2.1, Rr),
              ba = mk("ba", "Bathroom", "bathroom", 0, y2, 1.8, Rm),
              di = mk("di", "Dining", "dining", 1.95, y2, 3.3, Rm),
              li = mk("li", "Living", "living", 0, y3, W, Rf);
            dr(ba, "E", di, 0.75);
            dr(be, "S", di, 0.9);
            dr(ki, "S", di, 0.9);
            doors.push({
              r: "li",
              s: "S",
              o: +((W - 1.2) / 2).toFixed(2),
              w: 1.2,
            });
            wn(li, "S", 1.5, 0.3);
            wn(li, "S", 1.5, W - 1.8);
            wn(be, "N", 1.2);
            wn(ki, "N", 1);
          } else if (b == 2) {
            const ms = mk(
                "ms",
                "Master bedroom",
                "master-bedroom",
                0,
                0,
                3.6,
                Rr,
              ),
              b2 = mk("b2", "Bedroom 2", "bedroom", 3.75, 0, 3.3, Rr),
              ba = mk("ba", "Bathroom", "bathroom", 0, y2, 1.8, Rm),
              di = mk("di", "Dining", "dining", 1.95, y2, 5.1, Rm),
              li = mk("li", "Living", "living", 0, y3, 4.5, Rf),
              ki = mk("ki", "Kitchen", "kitchen", 4.65, y3, 2.4, Rf);
            dr(ba, "E", di, 0.75);
            dr(ms, "S", di, 0.9);
            dr(b2, "S", di, 0.9);
            dr(ki, "N", di, 0.9);
            doors.push({ r: "li", s: "S", o: 1.65, w: 1.2 });
            wn(li, "S", 1.2, 0.3);
            wn(li, "S", 1.2, 3);
            wn(ki, "S", 1.2);
            wn(ms, "N", 1.2);
            wn(b2, "N", 1.2);
          } else {
            const ms = mk(
                "ms",
                "Master bedroom",
                "master-bedroom",
                0,
                0,
                3.6,
                Rr,
              ),
              b2 = mk("b2", "Bedroom 2", "bedroom", 3.75, 0, 3.3, Rr),
              b3 = mk("b3", "Bedroom 3", "bedroom", 7.2, 0, 3.3, Rr),
              ba = mk("ba", "Bathroom", "bathroom", 0, y2, 2.1, Rm),
              co = mk("co", "Corridor", "corridor", 2.25, y2, 8.25, Rm),
              ki = mk("ki", "Kitchen", "kitchen", 0, y3, 2.4, Rf),
              di = mk("di", "Dining", "dining", 2.55, y3, 3, Rf),
              li = mk("li", "Living", "living", 5.7, y3, 4.8, Rf);
            dr(ba, "E", co, 0.75);
            [ms, b2, b3].forEach((r) => dr(r, "S", co, 0.9));
            dr(ki, "N", co, 0.9);
            dr(di, "N", co, 0.9);
            dr(li, "N", co, 0.9);
            doors.push({ r: "li", s: "S", o: 1.8, w: 1.2 });
            wn(li, "S", 1.2, 0.3);
            wn(li, "S", 1.2, 3.3);
            wn(ki, "S", 1.2);
            wn(di, "S", 1.2);
            [ms, b2, b3].forEach((r) => wn(r, "N", 1.2));
          }
          rooms.forEach((r) => {
            if (r.type == "corridor" || r.h < 1.6) return;
            const w = r.type == "bathroom" ? 0.6 : 1.2;
            if (!bL && r.x < 0.01) wn(r, "W", w);
            if (!bR && r.x + r.w > W - 0.01) wn(r, "E", w);
          });
          return { rooms, doors, wins, W, D };
        }
        function unitW(b, bL, bR) {
          const rooms = [],
            doors = [],
            wins = [],
            mk = (id, name, type, x, y, w, h) => {
              const r = { id, name, type, x, y, w, h };
              rooms.push(r);
              return r;
            },
            dr = (a, s, q, w) => {
              const v = s == "E" || s == "W",
                lo = v ? Math.max(a.y, q.y) : Math.max(a.x, q.x),
                hi = v
                  ? Math.min(a.y + a.h, q.y + q.h)
                  : Math.min(a.x + a.w, q.x + q.w);
              doors.push({
                r: a.id,
                s,
                o: +Math.max(
                  0,
                  (lo + hi) / 2 - w / 2 - (v ? a.y : a.x),
                ).toFixed(2),
                w,
              });
            },
            wn = (a, s, w, at) => {
              const L = s == "N" || s == "S" ? a.w : a.h;
              wins.push({
                r: a.id,
                s,
                o: +(at == null ? (L - w) / 2 : at).toFixed(2),
                w,
              });
            },
            Rr = b == 3 ? 3.8 : 3.4,
            Rf = b == 3 ? 5.4 : 4.2,
            y2 = Rr + GP,
            D = y2 + Rf;
          let W;
          if (b == 1) {
            W = 8.55;
            const be = mk("be", "Bedroom", "master-bedroom", 0, 0, 3.6, Rr),
              ba = mk("ba", "Bathroom", "bathroom", 3.75, 0, 1.8, Rr),
              ki = mk("ki", "Kitchen", "kitchen", 0, y2, 2.1, Rf),
              di = mk("di", "Dining", "dining", 2.25, y2, 2.4, Rf),
              li = mk("li", "Living", "living", 4.8, y2, 3.75, Rf);
            dr(be, "S", di, 0.9);
            dr(ba, "S", li, 0.75);
            dr(ki, "E", di, 0.9);
            doors.push({ r: "li", s: "S", o: 2.45, w: 1.2 });
            wn(li, "S", 1.8, 0.2);
            wn(ki, "S", 1);
            wn(di, "S", 1.2);
            wn(be, "N", 1.2);
            wn(ba, "N", 0.6);
          } else if (b == 2) {
            W = 10.5;
            const ms = mk(
                "ms",
                "Master bedroom",
                "master-bedroom",
                0,
                0,
                3.6,
                Rr,
              ),
              b2 = mk("b2", "Bedroom 2", "bedroom", 3.75, 0, 3.3, Rr),
              ba = mk("ba", "Bathroom", "bathroom", 7.2, 0, 3.3, Rr),
              ki = mk("ki", "Kitchen", "kitchen", 0, y2, 2.4, Rf),
              di = mk("di", "Dining", "dining", 2.55, y2, 3, Rf),
              li = mk("li", "Living", "living", 5.7, y2, 4.8, Rf);
            dr(ms, "S", di, 0.9);
            dr(b2, "S", di, 0.9);
            dr(ba, "S", li, 0.75);
            dr(ki, "E", di, 0.9);
            doors.push({ r: "li", s: "S", o: 3.3, w: 1.2 });
            wn(li, "S", 1.8, 0.3);
            wn(ki, "S", 1.2);
            wn(di, "S", 1.2);
            wn(ms, "N", 1.2);
            wn(b2, "N", 1.2);
            wn(ba, "N", 1);
          } else {
            W = 12.75;
            const ms = mk(
                "ms",
                "Master bedroom",
                "master-bedroom",
                0,
                0,
                3.6,
                Rr,
              ),
              b2 = mk("b2", "Bedroom 2", "bedroom", 3.75, 0, 3.3, Rr),
              b3 = mk("b3", "Bedroom 3", "bedroom", 7.2, 0, 3.3, Rr),
              ba = mk("ba", "Bathroom", "bathroom", 10.65, 0, 2.1, Rr),
              ki = mk("ki", "Kitchen", "kitchen", 0, y2, 2.4, Rf),
              di = mk("di", "Dining", "dining", 2.55, y2, 3, Rf),
              li = mk("li", "Living", "living", 5.7, y2, 7.05, Rf);
            dr(ms, "S", di, 0.9);
            dr(b2, "S", di, 0.9);
            dr(b3, "S", li, 0.9);
            dr(ba, "S", li, 0.75);
            dr(ki, "E", di, 0.9);
            doors.push({ r: "li", s: "S", o: 4, w: 1.2 });
            wn(li, "S", 1.8, 0.3);
            wn(li, "S", 1.5, 2.4);
            wn(ki, "S", 1.2);
            wn(di, "S", 1.2);
            [ms, b2, b3].forEach((r) => wn(r, "N", 1.2));
            wn(ba, "N", 0.8);
          }
          rooms.forEach((r) => {
            if (r.h < 1.6) return;
            const w = r.type == "bathroom" ? 0.6 : 1.2;
            if (!bL && r.x < 0.01) wn(r, "W", w);
            if (!bR && r.x + r.w > W - 0.01) wn(r, "E", w);
          });
          return { rooms, doors, wins, W, D };
        }
        function linear(b, n, wide) {
          const base = fresh(b, avail(b)[0]),
            R = [],
            Dr = [],
            Wn = [];
          let W, D;
          for (let u = 0; u < n; u++) {
            const U = (wide ? unitW : unit)(b, n > 2, n > 1);
            W = U.W;
            D = U.D;
            if (n == 2 && u == 1) refl(U, "x", W, D);
            U.rooms.forEach((r) => {
              r.x = +(r.x + u * (W + PT)).toFixed(2);
              r.id += u;
              if (n > 1) r.name += " · unit " + (u + 1);
              R.push(r);
            });
            U.doors.forEach((a) => {
              a.r += u;
              Dr.push(a);
            });
            U.wins.forEach((a) => {
              a.r += u;
              Wn.push(a);
            });
          }
          const Wt = n * W + (n - 1) * PT,
            F = S.facing || "S",
            A = { rooms: R, doors: Dr, wins: Wn };
          /* Terrace (3+ units): the side walls are blind, so no window may sit on an E or W wall (the plan is still in its front = S frame here). */
          if (n >= 3) A.wins = A.wins.filter((w) => w.s != "E" && w.s != "W");
          if (F == "N") refl(A, "y", Wt, D);
          else if (F == "E" || F == "W") {
            tr(A);
            if (F == "W") refl(A, "x", D, Wt);
          }
          const c = Object.assign(base, {
            rooms: R,
            doors: Dr,
            wins: A.wins,
            clad: {},
            opens: [],
            shape: "R",
            multi: n,
          });
          c.porch = Object.assign({}, S.porch, n > 1 ? { on: false } : {});
          return c;
        }
        function vent(c) {
          const o = S;
          S = c;
          const bad = [];
          let mech = 0;
          try {
            c.rooms.forEach((r) => {
              const a = c.wins
                  .filter((w) => w.r == r.id)
                  .reduce((s, w) => s + w.w * 1.2, 0),
                hab = [
                  "living",
                  "kitchen",
                  "master-bedroom",
                  "bedroom",
                  "study",
                  "dining",
                ].includes(r.type);
              if (hab) {
                const bo =
                  r.type == "dining" &&
                  c.rooms.some((q) => q.type == "living" && adj(r, q));
                if (!bo && a < 0.1 * r.w * r.h - 1e-6) bad.push(r.name);
              } else if ((r.type == "bathroom" || r.type == "guest-wc") && !a)
                mech++;
            });
            c.wins.forEach((w) => {
              const r = c.rooms.find((q) => q.id == w.r);
              if (r && isTerraceBlind(c, w.s))
                bad.push("window on terrace side wall: " + r.name);
              else if (
                r &&
                !ext(r, w.s).some(
                  ([a, b]) => w.o >= a - 0.01 && w.o + w.w <= b + 0.01,
                )
              )
                bad.push("window on blind wall: " + r.name);
            });
          } finally {
            S = o;
          }
          return { bad, mech };
        }
        const deepOK = 0,
          deep = (c) => {
            const x = wb(c),
              F = c.facing || "S",
              h = F == "E" || F == "W",
              ac = h ? x.z1 - x.z0 : x.x1 - x.x0,
              dp = h ? x.x1 - x.x0 : x.z1 - x.z0,
              n = c.multi || 1;
            return dp >= (ac - 0.45 - (n - 1) * PT) / n + 0.45 - 1e-6;
          };
        const TY = [
          "living",
          "dining",
          "kitchen",
          "master-bedroom",
          "bedroom",
          "bathroom",
          "corridor",
          "study",
        ];
        function rpCand(b) {
          try {
            const base = fresh(b, avail(b)[0]),
              cnt = {};
            TY.forEach(
              (t) => (cnt[t] = base.rooms.filter((r) => r.type == t).length),
            );
            let u = 1;
            const E = envOf(S.plot),
              res = RP.plan(cnt, (t) => "p" + u++, {
                mins: S.mins,
                plot: { w: E.w + 2, d: E.d + 2 },
              });
            if (!res) return null;
            base.rooms = res.rooms;
            base.doors = res.doors;
            base.wins = res.wins;
            base.opens = [];
            base.clad = {};
            base.shape = "R";
            return base;
          } catch (e) {
            return null;
          }
        }
        function place(c) {
          if (!c.plot.on) return;
          const x = wb(c),
            e = envOf(c.plot).e,
            cx = (x.x0 + x.x1) / 2,
            cz = (x.z0 + x.z1) / 2;
          c.plot.x = +(cx - c.plot.w / 2 - (e.l - e.r) / 2).toFixed(2);
          c.plot.y = +(cz - c.plot.d / 2 - (e.t - e.b) / 2).toFixed(2);
        }
        function cands(b, shapes, rp, n) {
          if (
            window.STRICT &&
            STRICT.enabled &&
            window.__strict &&
            __strict.cands
          )
            return __strict.cands(b, shapes, rp, n);
          const out = [],
            E = envOf(S.plot),
            pd = n > 1 ? [0] : [S.porch.d || 1.8, 1.2, 0],
            why = { f: 0, d: 0, v: 0 };
          let cnt = 0;
          const one = shapes && shapes.length == 1 && n == 1,
            L = one
              ? []
              : [
                  ["deep layout", () => linear(b, n, 0)],
                  ["wide layout", () => linear(b, n, 1)],
                ];
          if (n == 1 && (S.facing || "S") == "S") {
            shapes.forEach((sh) => L.push([sh, () => fresh(b, sh)]));
            if (rp && !one) L.push(["auto-fit", () => rpCand(b)]);
          }
          L.forEach(([sh, mk]) => {
            const base = mk();
            if (!base) return;
            pd.forEach((d, k) => {
              const c = clone(base);
              c.multi = n;
              c.porch = Object.assign(
                {},
                S.porch,
                n == 1 && d && S.porch.on ? { d } : { on: false },
              );
              c.plot = Object.assign({}, S.plot, { x: null, y: null });
              cnt++;
              const x = wb(c),
                w = x.x1 - x.x0,
                dd = x.z1 - x.z0;
              if (!(w <= E.w + 1e-6 && dd <= E.d + 1e-6 && inP(c, S.plot))) {
                why.f++;
                return;
              }
              if (vent(c).bad.length) {
                why.v++;
                return;
              }
              out.push({
                c,
                sc: k * 10 + Math.abs(Math.log(w / dd / (E.w / E.d))),
                sh,
                k,
              });
            });
          });
          out.sort((a, b) => a.sc - b.sc);
          return { best: out[0], n: cnt, fit: out.length, why };
        }
        function apply(r, msg) {
          hist.push(clone(S));
          place(r.c);
          S = r.c;
          sel = null;
          selO = null;
          selWall = null;
          selEdge = null;
          draw();
          note(msg);
        }
        function tryBrief(b, shapes, n) {
          n = n || nOf();
          const f = areaFeas(b, null, n),
            nm = MODE[n];
          if (!f.ok)
            return { ok: false, msg: `${nm} ${b}-bed blocked: ${f.why}.` };
          const r = cands(
            b,
            shapes || avail(b),
            !shapes || shapes.length > 1,
            n,
          );
          if (!r.best) {
            const x = wb(linear(b, n)),
              E = envOf(S.plot);
            return {
              ok: false,
              msg:
                window.STRICT && STRICT.enabled && __strict.lastWhy
                  ? `${nm} ${b}-bed blocked: ${__strict.lastWhy}.`
                  : `${b}-bed does not fit. Needs about ${(x.x1 - x.x0).toFixed(1)} × ${(x.z1 - x.z0).toFixed(1)} m, buildable is ${E.w.toFixed(1)} × ${E.d.toFixed(1)} m.`,
            };
          }
          return {
            ok: true,
            r,
            msg: `${r.best.sh} fits best. ${r.fit} of ${r.n} layouts work.`,
          };
        }
        window.__fz = { tryBrief, linear, vent, deep, wb, areaFeas, envOf };
        const goT = (b, n, sh) => {
            const t = tryBrief(b, sh || null, n);
            if (!t.ok) {
              note(t.msg);
              return;
            }
            apply(t.r.best, t.msg);
          },
          bdb = $("bd"),
          shb = $("sh"),
          mu = document.createElement("div");
        mu.className = "chips";
        mu.style.cssText = "margin-bottom:6px;align-items:center";
        mu.innerHTML =
          '<span class="m" style="margin:0;width:46px">Type</span><button data-m="1">Detached</button><button data-m="2">Semi ×2</button><button data-m="3">Terrace ×3</button><button data-m="4">Terrace ×4</button>';
        shb.after(mu);
        /* Suppressed, not removed: the Detached / Semi / Terrace row stays in the DOM (the mobile flow and the
           engine still drive it by its data-m buttons) but is hidden on desktop and mobile. Set to false to show it. */
        const SUPPRESS_TYPE_ROW = true;
        if (SUPPRESS_TYPE_ROW) mu.style.display = "none";
        const okMix = (b, n) => !(n >= 3 && b != 1);
        /* Strict feasibility: is there a layout with no red check? (the plain area test alone shows false green ticks) */
        const SF = (b, n) =>
          window.__strict && __strict.feasible
            ? __strict.feasible(b, n)
            : { ok: true, why: "" };
        bdb.onclick = (e) => {
          const b = +e.target.dataset.b;
          if (!b || b == S.beds) return;
          const n = nOf();
          if (!okMix(b, n)) {
            note(
              n >= 3
                ? "Terrace is 1-bed only. Switch Type to Detached for " +
                    b +
                    "-bed."
                : "Not available in this building type.",
            );
            return;
          }
          goT(b, n);
        };
        shb.onclick = (e) => {
          const p = e.target.dataset.p;
          if (!p || e.target.disabled || p == S.shape) return;
          if (nOf() > 1) {
            note("Shapes apply to Detached only.");
            return;
          }
          goT(S.beds, 1, [p]);
        };
        mu.onclick = (e) => {
          const n = +e.target.dataset.m;
          if (!n || n == nOf()) return;
          goT(n >= 3 ? 1 : S.beds, n);
        };
        const sp = window.setPlot;
        window.setPlot = function (w, d) {
          const P = S.plot,
            old = [P.w, P.d, P.x, P.y],
            snap = clone(S),
            rev = (m) => {
              P.w = old[0];
              P.d = old[1];
              P.x = old[2];
              P.y = old[3];
              note(`Plot ${w} × ${d} m blocked: ${m}`);
            };
          sp(w, d);
          if (!P.on) return;
          if (![1, 2, 3].some((b) => areaFeas(b, P, 1).ok)) {
            const f = areaFeas(1, P, 1);
            rev(`even a 1-bed fails. It ${f.why}.`);
            return;
          }
          const n0 = nOf(),
            E = envOf(P),
            x = wb(S);
          if (
            vent(S).bad.length == 0 &&
            x.x1 - x.x0 <= E.w + 1e-6 &&
            x.z1 - x.z0 <= E.d + 1e-6 &&
            inP(S, P)
          ) {
            place(S);
            return;
          }
          const T = [[snap.beds, n0]];
          if (n0 > 1) T.push([snap.beds, 1]);
          for (let b = snap.beds - 1; b >= 1; b--) T.push([b, 1]);
          for (const [b, n] of T) {
            const t = tryBrief(b, null, n);
            if (t.ok) {
              const cur = S;
              S = snap;
              hist.push(clone(S));
              S = cur;
              place(t.r.best.c);
              S = t.r.best.c;
              sel = null;
              selO = null;
              selWall = null;
              selEdge = null;
              note(
                `Plot ${w} × ${d} m: ` +
                  (b == snap.beds && n == n0
                    ? "redesigned to fit. "
                    : `switched to ${MODE[n]} ${b}-bed. `) +
                  t.msg,
              );
              return;
            }
          }
          rev("no tested layout passes the setbacks and ventilation rules.");
        };
        const fz = document.createElement("div");
        fz.id = "fz";
        fz.className = "card";
        fz.style.cssText = "margin:6px 0;font-size:13px";
        $("warn").after(fz);
        let FK = "";
        fz.addEventListener("change", (e) => {
          const k = e.target.dataset.sb;
          if (!k) return;
          SB[k] = Math.max(0, Math.min(10, (+e.target.value || 0) / (isFt() ? FT_M : 1)));
          if (isFt()) SB[k] = Math.round(SB[k] * 100) / 100;
          FK = "";
          window.setPlot(S.plot.w, S.plot.d);
          draw();
        });
        const od = window.draw;
        window.draw = function () {
          od();
          const P = S.plot,
            n = nOf();
          fz.style.display = P.on ? "" : "none";
          document.querySelectorAll("#bd button").forEach((x) => {
            const b = +x.dataset.b;
            if (!b) return;
            const f = areaFeas(b, P, n),
              m = okMix(b, n);
            x.disabled = !f.ok || !m;
            x.title = !m
              ? "Not available in this building type"
              : f.ok
                ? ""
                : f.why;
          });
          if (n > 1)
            document.querySelectorAll("#sh button").forEach((x) => {
              x.disabled = true;
              x.classList.remove("on");
            });
          mu.querySelectorAll("button").forEach((x) => {
            const m = +x.dataset.m,
              b = m >= 3 ? 1 : S.beds,
              f = areaFeas(b, P, m);
            x.classList.toggle("on", m == n);
            x.title = f.ok ? "" : f.why;
          });
          if (!P.on) return;
          const E = envOf(P),
            x = wb(S),
            e = E.e,
            X0 = P.x + e.l,
            X1 = P.x + P.w - e.r,
            Y0 = P.y + e.t,
            Y1 = P.y + P.d - e.b,
            v = [
              ["left", X0 - x.x0],
              ["right", x.x1 - X1],
              ["top", Y0 - x.z0],
              ["bottom", x.z1 - Y1],
            ].filter((a) => a[1] > 0.005),
            vt = vent(S),
            dp = deep(S),
            k = JSON.stringify([
              UNIT,
              P,
              SB,
              S.facing,
              v.map((a) => a[1].toFixed(2)),
              S.beds,
              n,
              vt,
              dp,
              [1, 2, 3].map((b) => SF(b, n).ok),
            ]);
          if (k == FK) return;
          FK = k;
          const ni = (q) =>
            `<input type="number" data-sb="${q}" value="${isFt() ? uNum(SB[q], 1) : SB[q]}" min="0" max="${isFt() ? 33 : 10}" step="${isFt() ? 1 : 0.5}" style="width:52px">`;
          fz.innerHTML =
            `<b>Plot feasibility</b> · ${MODE[n]} · buildable ${Math.max(0, E.w).toFixed(1)} × ${Math.max(0, E.d).toFixed(1)} m after setbacks (front = ${S.facing || "S"})<div class="sbk"><span class="sbk-t">Setbacks to the wall (${uName()})</span><label>Front ${ni("front")}</label><label>Rear ${ni("rear")}</label><label>Sides ${ni("side")}</label></div><div class="bf">` +
            [1, 2, 3]
              .map((b) => {
                const f = areaFeas(b, P, n),
                  m = okMix(b, n),
                  sf = f.ok && m ? SF(b, n) : { ok: true, why: "" },
                  ok = f.ok && m && sf.ok;
                return `<span class="${ok ? "ok" : "no"}" title="${(m ? f.why || sf.why || "" : "Not available in this building type").replace(/"/g, "&quot;")}">${b}-bed ${ok ? "✓" : "✗"}</span>`;
              })
              .join("") +
            `</div>` +
            [1, 2, 3]
              .map((b) => {
                const f = areaFeas(b, P, n),
                  m = okMix(b, n),
                  sf = f.ok && m ? SF(b, n) : { ok: true, why: "" };
                return f.ok && m && !sf.ok
                  ? `<div class="m no">${b}-bed ✗: ${sf.why}.</div>`
                  : "";
              })
              .join("") +
            (v.length
              ? `<div class="no" style="margin-top:4px">Crosses the setback: ${v.map((a) => a[0] + " by " + a[1].toFixed(2) + " m").join(", ")}. Pick the type or brief again to auto-fit.</div>`
              : '<div class="ok" style="margin-top:4px">Inside the setbacks (walls and porch).</div>') +
            `<div class="m">Orientation: ${dp ? "deeper than wide" : "wider than deep"}, chosen to suit the ${E.w.toFixed(1)} × ${E.d.toFixed(1)} m buildable area (plot shape and setbacks decide it).</div><div class="${vt.bad.length ? "no" : "ok"}">${vt.bad.length ? "Ventilation fails: " + vt.bad.join(", ") : "Ventilation OK: habitable rooms have openable windows ≥10% of floor area, none on blind walls."}${vt.mech ? ` ${vt.mech} wet room(s) rely on mechanical extract.` : ""}</div>`;
        };
        setTimeout(() => {
          if (S.plot.on && !S.multi) {
            const t = tryBrief(S.beds, null, 1);
            if (t.ok) {
              const c = t.r.best.c;
              place(c);
              S = c;
              sel = null;
              draw();
            }
          }
        }, 60);
      })();