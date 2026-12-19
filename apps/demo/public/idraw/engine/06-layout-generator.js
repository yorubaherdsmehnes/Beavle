/* 06-layout-generator.js - Auto layout: target areas, build/solve/fresh layouts, room adjacency. Classic script: shares global scope with the other engine files; load order matters. */
      const TARGET = { 1: 85, 2: 120, 3: 160 },
        DEFLW = { 1: 6.4, 2: 7.9, 3: 7.9 },
        GP = 0.15,
        SOLVED = {};
      const avail = (b) =>
        b == 3 ? ["T", "L"] : b == 1 ? ["R", "T", "L"] : ["R", "T", "L", "U"];
      function build(beds, shape, LW) {
        const rooms = [],
          doors = [],
          wins = [],
          xc = 3.96 + GP,
          TR = 2.55,
          mk = (id, name, type, x, y, w, h) => {
            const r = {
              id,
              name,
              type,
              x: +x.toFixed(2),
              y: +y.toFixed(2),
              w: +w.toFixed(2),
              h: +h.toFixed(2),
            };
            rooms.push(r);
            return r;
          };
        const dr = (a, s, b, w, h) => {
          const v = s == "E" || s == "W",
            lo = v ? Math.max(a.y, b.y) : Math.max(a.x, b.x),
            hi = v
              ? Math.min(a.y + a.h, b.y + b.h)
              : Math.min(a.x + a.w, b.x + b.w),
            o = (lo + hi) / 2 - w / 2 - (v ? a.y : a.x);
          doors.push({
            r: a.id,
            s,
            o: +Math.max(0, o).toFixed(2),
            w,
            ...(h ? { h: 1 } : {}),
          });
        };
        const wn = (a, s, o, w) =>
          wins.push({ r: a.id, s, o: +o.toFixed(2), w });
        let ensH = 1.8,
          mbH = 4.95,
          Dc = 6.9,
          wy = 0,
          ky = 0;
        if (beds < 3 && (shape == "L" || shape == "T")) {
          ensH = 3;
        }
        if (shape == "T" && beds < 3) wy = -(ensH + GP + mbH - 6.9) / 2;
        if (shape == "U") Dc = 5.7;
        const me = mk("me", "Bath (Master Ensuite)", "bathroom", 0, wy, 3.96, ensH),
          mb = mk(
            "mb",
            "Master bedroom",
            "master-bedroom",
            0,
            wy + ensH + GP,
            3.96,
            mbH,
          ),
          dw = (LW - 1.3) / 2,
          wc = mk("wc", "WC", "bathroom", xc, 0, 1, TR),
          di = mk("di", "Dining", "dining", xc + 1.15, 0, dw, TR),
          ki = mk("ki", "Kitchen", "kitchen", xc + 1.15 + dw + GP, 0, dw, TR),
          li = mk("li", "Living", "living", xc, TR + GP, LW, Dc - TR - GP),
          Xe = xc + LW + GP;
        let b2, e2, b3, e3, lb;
        if (beds == 2) {
          e2 = mk("e2", "Bath (Bedroom 2 Ensuite)", "bathroom", Xe, 0, 3.3, 1.8);
          b2 = mk("b2", "Bedroom 2", "bedroom", Xe, 1.95, 3.3, 4.95);
        }
        if (beds == 3) {
          ky = shape == "T" ? -3.5 : 0;
          b2 = mk("b2", "Bedroom 2", "bedroom", Xe, ky, 3.3, 4.95);
          const by = ky + 5.1;
          lb = mk("lb", "Lobby", "corridor", Xe, by, 1.2, 3.75);
          e2 = mk(
            "e2",
            "Bath (Bedroom 2 Ensuite)",
            "bathroom",
            Xe + 1.35,
            by,
            1.95,
            1.8,
          );
          e3 = mk(
            "e3",
            "Bath (Bedroom 3 Ensuite)",
            "bathroom",
            Xe + 1.35,
            by + 1.95,
            1.95,
            1.8,
          );
          b3 = mk("b3", "Bedroom 3", "bedroom", Xe, by + 3.9, 3.3, 4.95);
        }
        dr(wc, "S", li, 0.75);
        /* Kitchen: the door from the living room and the door out sit on the SAME line (a straight circulation
           lane, pushed to the east side), so the cabinets and appliances take the other side. There is no door
           between dining and kitchen; a service window in the shared wall serves instead. */
        const kl = +Math.max(0, dw - 1.2).toFixed(2);
        doors.push(
          { r: "ki", s: "S", o: kl, w: 0.9 },
          { r: "li", s: "S", o: +((LW - 1.2) / 2).toFixed(2), w: 1.2 },
          { r: "ki", s: "N", o: kl, w: 0.9 },
        );
        dr(mb, "E", li, 0.9, 1);
        dr(mb, "N", me, 0.75);
        if (beds == 2) {
          dr(b2, "W", li, 0.9, 1);
          dr(b2, "N", e2, 0.75);
        }
        if (beds == 3) {
          dr(lb, "W", li, 0.9);
          dr(b2, "S", lb, 0.9);
          dr(b3, "N", lb, 0.9);
          dr(b2, "S", e2, 0.75);
          dr(b3, "N", e3, 0.75);
        }
        const d0 = (LW - 1.2) / 2;
        wn(li, "S", 0.4, 1.5);
        wn(li, "S", d0 + 1.8, 1.5);
        if (LW >= 7.5) wn(li, "S", (1.9 + d0) / 2 - 0.525, 1.05);
        wn(me, "N", 1.48, 1);
        wn(mb, "S", 1.38, 1.2);
        wn(mb, "W", (mbH - 1.2) / 2, 1.2);
        wn(wc, "N", 0.3, 0.4);
        wn(di, "N", (dw - 1.2) / 2, 1.2);
        wn(di, "E", (TR - 1.2) / 2, 1.2); // service window to the kitchen
        wn(ki, "N", 0.3, Math.min(1.2, dw - 1.65));
        if (beds == 2) {
          wn(e2, "N", 1.25, 0.8);
          wn(b2, "S", 1.05, 1.2);
          wn(b2, "E", 1.88, 1.2);
        }
        if (beds == 3) {
          wn(b2, "N", 1.05, 1.2);
          wn(b2, "E", 1.88, 1.2);
          wn(b3, "S", 1.05, 1.2);
          wn(b3, "E", 1.88, 1.2);
          wn(e2, "E", 0.5, 0.8);
          wn(e3, "E", 0.5, 0.8);
        }
        return { rooms, doors, wins };
      }
      function gross(rs) {
        const x0 = Math.min(...rs.map((r) => r.x)),
          y0 = Math.min(...rs.map((r) => r.y)),
          x1 = Math.max(...rs.map((r) => r.x + r.w)),
          y1 = Math.max(...rs.map((r) => r.y + r.h));
        return (x1 - x0 + 0.45) * (y1 - y0 + 0.45) - shape(rs)[1];
      }
      function solve(beds, sh) {
        const k = beds + sh;
        if (SOLVED[k]) return SOLVED[k];
        let best = 7.9,
          bd = 1e9;
        for (let w = 6.4; w <= 11.01; w += 0.1) {
          const L = +w.toFixed(1),
            d = Math.abs(gross(build(beds, sh, L).rooms) - TARGET[beds]);
          if (d < bd) {
            bd = d;
            best = L;
          }
        }
        return (SOLVED[k] = best);
      }
      function fresh(beds, sh) {
        const a = S.auto !== false,
          L = build(beds, sh, a ? solve(beds, sh) : DEFLW[beds]);
        return {
          rooms: L.rooms,
          doors: L.doors,
          wins: L.wins,
          clad: {},
          opens: [],
          mins: S.mins,
          porch: S.porch,
          plot: Object.assign({}, S.plot, { x: null, y: null }),
          land: S.land,
          rates: S.rates,
          facing: S.facing || "S",
          wh: S.wh || 3.2,
          pitch: beds == S.beds ? S.pitch || 30 : beds == 3 ? 40 : 30,
          slab: S.slab || 0.3,
          beds,
          shape: sh,
          auto: a,
          unit: UNIT,
        };
      }
      function adj(a, b) {
        const gx = Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w),
          gy = Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h);
        if (gx < -0.3 && gy >= -1e-6 && gy <= 0.3)
          return {
            x: Math.max(a.x, b.x),
            y: Math.min(a.y + a.h, b.y + b.h),
            w: -gx,
            h: gy,
          };
        if (gy < -0.3 && gx >= -1e-6 && gx <= 0.3)
          return {
            x: Math.min(a.x + a.w, b.x + b.w),
            y: Math.max(a.y, b.y),
            w: gx,
            h: -gy,
          };
        return null;
      }
      const pk = (a, b) =>
        a.id < b.id ? a.id + "|" + b.id : b.id + "|" + a.id;
      const isOpen = (a, b) =>
        !!adj(a, b) &&
        ((a.type == "living" && b.type == "dining") ||
          (a.type == "dining" && b.type == "living") ||
          S.opens.includes(pk(a, b)));
      function otherAt(r, s) {
        const g = G(r, s, 0),
          L = g[6],
          x = g[0] + (g[2] * L) / 2 - g[4] * 0.4,
          y = g[1] + (g[3] * L) / 2 - g[5] * 0.4;
        return S.rooms.find(
          (q) =>
            q !== r && x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h,
        );
      }