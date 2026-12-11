/* 12-pointer-editing.js - Wall dragging, edge grouping and pointer handlers. Classic script: shares global scope with the other engine files; load order matters. */
      /* Walls move in whole feet (1 ft = 0.3048 m), whatever unit is displayed. */
      const WALL_STEP = 0.3048,
        snWall = (v) => +(Math.round(v / WALL_STEP) * WALL_STEP).toFixed(4);
      const pt = (e, hh) => {
        if (view3d) return ground(e, hh || 0);
        const p = svg.createSVGPoint();
        p.x = e.clientX;
        p.y = e.clientY;
        return p.matrixTransform(svg.getScreenCTM().inverse());
      };
      const clone = (o) => JSON.parse(JSON.stringify(o));
      function edges(rs) {
        return rs.flatMap((r) =>
          [
            ["E", r.x + r.w, r.y, r.y + r.h],
            ["W", r.x, r.y, r.y + r.h],
            ["S", r.y + r.h, r.x, r.x + r.w],
            ["N", r.y, r.x, r.x + r.w],
          ].map(([s, p, a, b]) => ({ id: r.id, s, p, a, b })),
        );
      }
      // the wall being dragged: collinear edges + the facing edges of neighbours across the wall, chained by touching spans
      function grp(id, m, force, one) {
        const SD = m.toUpperCase(),
          OP = { E: "W", W: "E", N: "S", S: "N" }[SD],
          all = edges(S.rooms),
          e0 = all.find((e) => e.id == id && e.s == SD);
        const fw = SD == "E" || SD == "S",
          df = (e) => (fw ? e.p - e0.p : e0.p - e.p);
        const cand = all.filter(
          (e) =>
            (one ? e === e0 : e.s == SD && Math.abs(e.p - e0.p) < 0.02) ||
            (e.s == OP &&
              df(e) > -0.02 &&
              df(e) <= 0.3 &&
              (!one || (e.a < e0.b - 0.05 && e0.a < e.b - 0.05))),
        );
        let g = [e0],
          ch = true;
        while (ch) {
          ch = false;
          cand.forEach((c) => {
            if (
              !g.includes(c) &&
              g.some((q) => c.a <= q.b + 0.16 && q.a <= c.b + 0.16)
            ) {
              g.push(c);
              ch = true;
            }
          });
        }
        return g;
      }
      function applyEdge(d) {
        const rs = clone(drag.snap.rooms),
          ds = clone(drag.snap.doors),
          ws = clone(drag.snap.wins);
        drag.g.forEach(({ id, s }) => {
          const r = rs.find((q) => q.id == id);
          if (s == "E") r.w += d;
          if (s == "S") r.h += d;
          if (s == "W") {
            r.x += d;
            r.w -= d;
            [...ds, ...ws].forEach((k) => {
              if (k.r == id && (k.s == "N" || k.s == "S")) k.o -= d;
            });
          }
          if (s == "N") {
            r.y += d;
            r.h -= d;
            [...ds, ...ws].forEach((k) => {
              if (k.r == id && (k.s == "E" || k.s == "W")) k.o -= d;
            });
          }
        });
        S.rooms = rs;
        S.doors = ds;
        S.wins = ws;
      }
      svg.onpointerdown = (e) => {
        const D = view3d ? {} : e.target.dataset || {},
          m = D.m;
        if (!m) {
          if (view3d) {
            drag = {
              m: "orbit",
              x: e.clientX,
              y: e.clientY,
              yaw: cam.yaw,
              pitch: cam.pitch,
              moved: false,
            };
            e.currentTarget.setPointerCapture(e.pointerId);
            return;
          }
          sel = null;
          sels = [];
          selO = null;
          selWall = null;
          selEdge = null;
          draw();
          return;
        }
        const p = pt(e, m == "open" ? 1 : 0);
        if (m == "pick" || m == "sel") {
          sel = D.id;
          sels = [D.id];
          selO = null;
          selEdge = null;
          draw();
          return;
        }
        if (m == "wall") {
          selWall = D.k;
          draw();
          return;
        }
        if (m == "open") {
          const L = D.k == "d" ? S.doors : S.wins,
            d = L[+D.i],
            g = G(R(d.r), d.s, 0);
          selO = { k: D.k, i: +D.i };
          sel = d.r;
          drag = {
            m: "open",
            kind: D.k,
            hh: 1,
            pre: clone(S),
            d,
            g,
            grab: (p.x - g[0]) * g[2] + (p.y - g[1]) * g[3] - d.o,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
          draw();
          return;
        }
        sel = D.id;
        /* Touch: walls are not draggable. A tap only selects the wall; the host's - and + buttons move it. */
        if (m.length == 1 && "nesw".includes(m) && e.pointerType == "touch") {
          sels = [D.id];
          selO = null;
          selEdge = { id: D.id, m };
          draw();
          return;
        }
        let off = false;
        if (m == "move") {
          if (msel) {
            if (!sels.includes(D.id)) sels.push(D.id);
            else off = true;
          } else if (!(sels.includes(D.id) && sels.length > 1)) sels = [D.id];
        }
        drag = {
          m,
          pre: clone(S),
          id: sel,
          px: p.x,
          py: p.y,
          o: { ...R(sel) },
          off,
        };
        if (m == "move")
          drag.os = sels.map((id) => ({ id, x: R(id).x, y: R(id).y }));
        if ("nesw".includes(m)) selEdge = { id: sel, m };
        if (m != "move") {
          drag.g = grp(
            sel,
            m,
            false,
            !!(window.FREE && FREE.single) !== !!(e.altKey || e.shiftKey),
          );
          drag.snap = {
            rooms: clone(S.rooms),
            doors: clone(S.doors),
            wins: clone(S.wins),
          };
        }
        e.currentTarget.setPointerCapture(e.pointerId);
        draw();
      };
      svg.onpointermove = (e) => {
        if (!drag) return;
        if (drag.m == "orbit") {
          const dx = e.clientX - drag.x,
            dy = e.clientY - drag.y;
          if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
          {
            const k = v3m == "int" && v3e && v3r && R(v3r) ? -1 : 1;
            cam.yaw = drag.yaw - k * dx * 0.008;
            cam.pitch = Math.max(
              0.12,
              Math.min(1.45, drag.pitch + k * dy * 0.006),
            );
          }
          render3d();
          return;
        }
        if (!drag.pushed) {
          hist.push(drag.pre);
          drag.pushed = 1;
        }
        const p = pt(e, drag.hh || 0),
          dx = p.x - drag.px,
          dy = p.y - drag.py,
          m = drag.m,
          MIN = 0.6;
        if (m == "open") {
          const g = drag.g,
            d = drag.d;
          {
            const raw = (p.x - g[0]) * g[2] + (p.y - g[1]) * g[3] - drag.grab;
            d.o = window.__rules
              ? __rules.snap(d, drag.kind, raw, e)
              : Math.max(0, Math.min(g[6] - d.w, sn(raw)));
          }
          draw();
          return;
        }
        if (m == "move") {
          const [ddx, ddy] = mag(dx, dy, e);
          drag.os.forEach((o) => {
            const r = R(o.id);
            r.x = +(o.x + ddx).toFixed(2);
            r.y = +(o.y + ddy).toFixed(2);
          });
        } else {
          let d = snWall(m == "e" || m == "w" ? dx : dy),
            lo = -9,
            hi = 9;
          drag.g.forEach(({ id, s }) => {
            const o = drag.snap.rooms.find((q) => q.id == id),
              z = s == "E" || s == "W" ? o.w : o.h;
            if (s == "E" || s == "S") lo = Math.max(lo, MIN - z);
            else hi = Math.min(hi, z - MIN);
          });
          applyEdge(Math.max(lo, Math.min(hi, d)));
        }
        draw();
      };
      const up = () => {
        const o = drag && drag.m == "orbit" && !drag.moved;
        if (drag && drag.off && !drag.pushed) {
          sels = sels.filter((i) => i != drag.id);
          sel = sels[sels.length - 1] || null;
        }
        drag = null;
        if (o) {
          sel = null;
          sels = [];
          selO = null;
          selWall = null;
          selEdge = null;
        }
        draw();
      };
      svg.onpointerup = svg.onpointercancel = up;
      const cvs = $("cv");
      cvs.onpointerdown = svg.onpointerdown;
      cvs.onpointermove = svg.onpointermove;
      cvs.onpointerup = cvs.onpointercancel = up;
      cvs.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          cam.zoom = Math.max(
            0.4,
            Math.min(3, cam.zoom * (e.deltaY < 0 ? 1.1 : 0.9)),
          );
          render3d();
        },
        { passive: false },
      );