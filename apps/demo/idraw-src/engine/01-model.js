/* 01-model.js - Room model: palette, initial state, geometry helpers, add/delete room, wall moves. Classic script: shares global scope with the other engine files; load order matters. */
      const Z = {
        living: "#f4eee3",
        dining: "#f4eee3",
        kitchen: "#d9c3a0",
        "master-bedroom": "#ddd2c1",
        bedroom: "#ddd2c1",
        bathroom: "#c8c2b4",
        corridor: "#e6e3de",
        study: "#ddd2c1",
      };
      const INIT = {
        rooms: [
          {
            id: "me",
            name: "Bath (Master Ensuite)",
            type: "bathroom",
            x: 0,
            y: 0,
            w: 3.96,
            h: 1.8,
          },
          {
            id: "mb",
            name: "Master bedroom",
            type: "master-bedroom",
            x: 0,
            y: 1.95,
            w: 3.96,
            h: 4.95,
          },
          {
            id: "wc",
            name: "WC",
            type: "bathroom",
            x: 4.11,
            y: 0,
            w: 1,
            h: 2.55,
          },
          {
            id: "di",
            name: "Dining",
            type: "dining",
            x: 5.26,
            y: 0,
            w: 3.3,
            h: 2.55,
          },
          {
            id: "ki",
            name: "Kitchen",
            type: "kitchen",
            x: 8.71,
            y: 0,
            w: 3.3,
            h: 2.55,
          },
          {
            id: "ne",
            name: "Bath (Bedroom 2 Ensuite)",
            type: "bathroom",
            x: 12.16,
            y: 0,
            w: 3.3,
            h: 1.8,
          },
          {
            id: "nb",
            name: "Bedroom 2",
            type: "bedroom",
            x: 12.16,
            y: 1.95,
            w: 3.3,
            h: 4.95,
          },
          {
            id: "li",
            name: "Living",
            type: "living",
            x: 4.11,
            y: 2.7,
            w: 7.9,
            h: 4.2,
          },
        ],
        doors: [
          { r: "li", s: "S", o: 3.88, w: 1.2 },
          { r: "wc", s: "S", o: 0.125, w: 0.75 },
          { r: "di", s: "S", o: 1.2, w: 0.9 },
          { r: "ki", s: "S", o: 2.1, w: 0.9 },
          { r: "mb", s: "E", o: 2.55, w: 0.9, h: 1 },
          { r: "nb", s: "W", o: 2.55, w: 0.9, h: 1 },
          { r: "mb", s: "N", o: 1.2, w: 0.75 },
          { r: "nb", s: "N", o: 0.5, w: 0.75 },
          { r: "ki", s: "N", o: 2.1, w: 0.9 },
        ],
        wins: [
          { r: "me", s: "N", o: 1.5, w: 1 },
          { r: "mb", s: "S", o: 1.4, w: 0.95 },
          { r: "mb", s: "W", o: 2.5, w: 0.95 },
          { r: "wc", s: "N", o: 0.3, w: 0.4 },
          { r: "di", s: "N", o: 1.25, w: 0.8 },
          { r: "di", s: "E", o: 0.68, w: 1.2 }, // service window to the kitchen
          { r: "ki", s: "N", o: 0.35, w: 0.8 },
          { r: "ne", s: "N", o: 1.25, w: 0.8 },
          { r: "nb", s: "S", o: 1.2, w: 0.8 },
          { r: "nb", s: "E", o: 2.15, w: 0.8 },
          { r: "li", s: "S", o: 0.4, w: 1.06 },
          { r: "li", s: "S", o: 2.21, w: 1.06 },
          { r: "li", s: "S", o: 5.83, w: 1.06 },
        ],
      };
      INIT.clad = {};
      INIT.wh = 3.2;
      INIT.rates = [6500, 18000, 38000, 28000, 45000];
      INIT.facing = "S";
      INIT.beds = 2;
      INIT.porch = { on: true, d: 1.8, w: null, al: "C", shape: "R" };
      INIT.plot = { on: true, w: 20, d: 30, x: null, y: null };
      INIT.unit = "m";
      INIT.land = { on: true, trees: 6, drive: false };
      INIT.pitch = 30;
      INIT.slab = 0.3;
      INIT.mins = {
        living: 3,
        dining: 2.4,
        kitchen: 2.1,
        "master-bedroom": 3.6,
        bedroom: 3.3,
        bathroom: 1.5,
        "guest-wc": 0.9,
        corridor: 0.9,
        study: 2.4,
      };
      const MAT = [
        ["Render & paint", "#e9e2d3"],
        ["Face brick", "#b5543a"],
        ["Natural stone", "#9a9a94"],
        ["Timber slats", "#a9733f"],
        ["Aluminium panel", "#5b7a99"],
      ];
      let S = JSON.parse(JSON.stringify(INIT)),
        sel = null,
        drag = null,
        bad = new Set(),
        mode = "massing",
        selO = null,
        selWall = null,
        sd = "S",
        hist = [],
        open = {},
        uid = 1,
        prevUn = new Set(),
        wallMode = true,
        selEdge = null,
        sels = [],
        msel = false;
      const $ = (i) => document.getElementById(i),
        svg = $("p"),
        R = (id) => S.rooms.find((r) => r.id === id),
        sn = (v) => Math.round(v * 20) / 20;
      const T = (r) => r.type;
      /* Terrace side walls. In a terrace (3+ units) the walls at the two ends of the row are blind:
         the middle units share party walls and the end units get no side windows. The row runs along the
         front, so the side walls are E/W when the house faces S or N, and N/S when it faces E or W (the
         block is built in its own front = S frame, then turned). One rule, used by the generator, the
         ventilation placement, Add window, the checklist and the gate. */
      window.terraceBlind = (c) => {
        c = c || S;
        if (!c || (c.multi || 1) < 3) return [];
        const f = c.facing || "S";
        return f == "E" || f == "W" ? ["N", "S"] : ["E", "W"];
      };
      window.isTerraceBlind = (c, side) => terraceBlind(c).indexOf(side) >= 0;
      /* drop every window that sits on a terrace side wall; returns how many were removed */
      window.stripTerraceWins = (c) => {
        c = c || S;
        const b = terraceBlind(c);
        if (!b.length || !c.wins) return 0;
        const n = c.wins.length;
        c.wins = c.wins.filter((w) => b.indexOf(w.s) < 0);
        return n - c.wins.length;
      };
      // side geometry: [x,y,tx,ty,nx,ny,len] for a point at offset o along side s (n = inward normal)
      function G(r, s, o) {
        return {
          N: [r.x + o, r.y, 1, 0, 0, 1, r.w],
          S: [r.x + o, r.y + r.h, 1, 0, 0, -1, r.w],
          W: [r.x, r.y + o, 0, 1, 1, 0, r.h],
          E: [r.x + r.w, r.y + o, 0, 1, -1, 0, r.h],
        }[s];
      }
      function geo(d) {
        const r = R(d.r),
          g = G(r, d.s, 0),
          len = g[6];
        if (len < d.w) return null;
        const o = Math.max(0, Math.min(d.o, len - d.w)),
          [x, y, tx, ty, nx, ny] = G(r, d.s, o),
          w = d.w,
          mx = x + (tx * w) / 2 - nx * 0.4,
          my = y + (ty * w) / 2 - ny * 0.4,
          other = S.rooms.find(
            (q) =>
              q !== r &&
              mx > q.x &&
              mx < q.x + q.w &&
              my > q.y &&
              my < q.y + q.h,
          );
        return { r, x, y, tx, ty, nx, ny, w, o, other };
      }
      function shape(rs) {
        rs = rs || S.rooms;
        const x0 = Math.min(...rs.map((r) => r.x)),
          y0 = Math.min(...rs.map((r) => r.y)),
          x1 = Math.max(...rs.map((r) => r.x + r.w)),
          y1 = Math.max(...rs.map((r) => r.y + r.h)),
          st = 0.1,
          nx = Math.round((x1 - x0) / st),
          ny = Math.round((y1 - y0) / st),
          E = new Uint8Array(nx * ny);
        for (let i = 0; i < nx; i++)
          for (let j = 0; j < ny; j++) {
            const x = x0 + (i + 0.5) * st,
              y = y0 + (j + 0.5) * st;
            if (
              !rs.some(
                (r) =>
                  x > r.x - 0.1 &&
                  x < r.x + r.w + 0.1 &&
                  y > r.y - 0.1 &&
                  y < r.y + r.h + 0.1,
              )
            )
              E[i * ny + j] = 1;
          }
        const seen = new Uint8Array(nx * ny),
          comps = [];
        for (let s = 0; s < nx * ny; s++) {
          if (!E[s] || seen[s]) continue;
          const stk = [s];
          seen[s] = 1;
          let n = 0,
            a = 1e9,
            b = -1,
            c = 1e9,
            d = -1;
          while (stk.length) {
            const k = stk.pop(),
              i = (k / ny) | 0,
              j = k % ny;
            n++;
            a = Math.min(a, i);
            b = Math.max(b, i);
            c = Math.min(c, j);
            d = Math.max(d, j);
            [
              [i + 1, j],
              [i - 1, j],
              [i, j + 1],
              [i, j - 1],
            ].forEach(([u, v]) => {
              if (
                u >= 0 &&
                v >= 0 &&
                u < nx &&
                v < ny &&
                E[u * ny + v] &&
                !seen[u * ny + v]
              ) {
                seen[u * ny + v] = 1;
                stk.push(u * ny + v);
              }
            });
          }
          if (n >= 10)
            comps.push({
              n,
              fill: n / ((b - a + 1) * (d - c + 1)),
              sd:
                (a == 0 ? "W" : b == nx - 1 ? "E" : "") +
                (c == 0 ? "N" : d == ny - 1 ? "S" : ""),
            });
        }
        const area = comps.reduce((q, k) => q + k.n, 0) * st * st;
        if (!comps.length) return ["Rectangle", 0];
        if (comps.some((k) => k.fill < 0.9)) return ["Complex", area];
        if (comps.length == 1) {
          const l = comps[0].sd.length;
          return [l == 2 ? "L-shape" : l == 1 ? "U-shape" : "Complex", area];
        }
        if (
          comps.length == 2 &&
          comps.every((k) => k.sd.length == 2) &&
          (comps[0].sd[0] == comps[1].sd[0] || comps[0].sd[1] == comps[1].sd[1])
        )
          return ["T-shape", area];
        return ["Complex", area];
      }
      function undersized() {
        const wc = new Set();
        S.doors.forEach((d) => {
          const g = geo(d);
          if (g && g.other) {
            const a = g.r.type,
              b = g.other.type;
            if (a == "bathroom" && b == "living") wc.add(g.r.id);
            if (a == "living" && b == "bathroom") wc.add(g.other.id);
          }
        });
        return S.rooms
          .map((r) => ({ r, m: S.mins[wc.has(r.id) ? "guest-wc" : r.type] }))
          .filter((u) => u.m != null && Math.min(u.r.w, u.r.h) < u.m - 1e-6);
      }
      const DEF = {
          living: [4.2, 3.6],
          dining: [3, 3],
          kitchen: [3, 2.6],
          "master-bedroom": [3.9, 4.2],
          bedroom: [3.3, 3.6],
          bathroom: [1.8, 1.8],
          corridor: [1.2, 3],
          study: [3, 3],
        },
        NM = {
          living: "Living",
          dining: "Dining",
          kitchen: "Kitchen",
          "master-bedroom": "Master bedroom",
          bedroom: "Bedroom",
          bathroom: "Bathroom",
          corridor: "Corridor",
          study: "Study",
        };
      function addRoom(k) {
        const rs = S.rooms,
          x1 = Math.max(...rs.map((r) => r.x + r.w)),
          y0 = Math.min(...rs.map((r) => r.y));
        let n = rs.filter((r) => r.type == k).length + 1,
          nm = n > 1 ? NM[k] + " " + n : NM[k];
        while (rs.some((r) => r.name == nm)) nm = NM[k] + " " + ++n;
        const id = "n" + uid++;
        rs.push({
          id,
          name: nm,
          type: k,
          x: +(x1 + 0.6).toFixed(2),
          y: y0,
          w: DEF[k][0],
          h: DEF[k][1],
        });
        sel = id;
      }
      function delRoom(id) {
        S.rooms = S.rooms.filter((r) => r.id != id);
        S.doors = S.doors.filter((d) => d.r != id);
        S.wins = S.wins.filter((d) => d.r != id);
        Object.keys(S.clad).forEach((k) => {
          if (k.slice(0, -1) == id) delete S.clad[k];
        });
        if (sel == id) sel = null;
        selO = null;
      }
      function wallMove(m, id, d, one) {
        const g = grp(id, m, true, one),
          snap = {
            rooms: clone(S.rooms),
            doors: clone(S.doors),
            wins: clone(S.wins),
          };
        let lo = -9,
          hi = 9;
        g.forEach(({ id, s }) => {
          const o = snap.rooms.find((q) => q.id == id),
            z = s == "E" || s == "W" ? o.w : o.h;
          if (s == "E" || s == "S") lo = Math.max(lo, 0.6 - z);
          else hi = Math.min(hi, z - 0.6);
        });
        drag = { g, snap };
        applyEdge(Math.max(lo, Math.min(hi, d)));
        drag = null;
      }
      function outer(s) {
        const rs = S.rooms,
          f = {
            E: (r) => r.x + r.w,
            S: (r) => r.y + r.h,
            W: (r) => -r.x,
            N: (r) => -r.y,
          };
        return rs.reduce((a, b) => (f[s](b) > f[s](a) + 1e-9 ? b : a));
      }
      function notch(c) {
        const rs = S.rooms,
          x0 = Math.min(...rs.map((r) => r.x)),
          y0 = Math.min(...rs.map((r) => r.y)),
          x1 = Math.max(...rs.map((r) => r.x + r.w)),
          y1 = Math.max(...rs.map((r) => r.y + r.h)),
          cx = c[1] == "E" ? x1 : x0,
          cy = c[0] == "N" ? y0 : y1,
          dd = (q) =>
            Math.hypot(
              (c[1] == "E" ? q.x + q.w : q.x) - cx,
              (c[0] == "N" ? q.y : q.y + q.h) - cy,
            ),
          r = rs.reduce((a, b) => (dd(b) < dd(a) ? b : a)),
          n = Math.min(1.2, r.w - 0.6);
        if (n <= 0) return;
        r.w -= n;
        if (c[1] == "W") {
          r.x += n;
          [...S.doors, ...S.wins].forEach((k) => {
            if (k.r == r.id && (k.s == "N" || k.s == "S")) k.o -= n;
          });
        }
      }