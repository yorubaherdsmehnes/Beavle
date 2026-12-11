/* 09-render-3d.js - 3D roof blocks, render3d(), picking and hint text. Classic script: shares global scope with the other engine files; load order matters. */
      let showGrid = false,
        showDim = false,
        view3d = false,
        roof3 = true,
        eaves3 = true,
        v3m = "ext",
        cut3 = true,
        v3r = null,
        v3e = false,
        cam = { yaw: 0.62, pitch: 0.6, zoom: 1 },
        P3 = null,
        F3 = [];
      /* Default 3D view: three-quarter view from the front-right corner at a low camera angle, framed on the house with the garden around it
         (the same view the PDF's 3D sheet uses). It follows the entrance wall until the user moves the camera. "Default" puts it back. */
      const CAM_DEF = { off: 0.3, pitch: 0.18, zoom: 1.35 };
      let camAuto = true,
        camLast = null;
      const camAngDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
      const camFront = () => {
        const d = typeof entranceDoor === "function" ? entranceDoor() : null;
        return d && d.s ? d.s : "S";
      };
      const camDefault = () => ({
        yaw: ({ S: 0, E: Math.PI / 2, N: Math.PI, W: (3 * Math.PI) / 2 }[camFront()] || 0) + CAM_DEF.off,
        pitch: CAM_DEF.pitch,
        zoom: CAM_DEF.zoom,
      });
      const camIsDefault = () => {
        const d = camDefault();
        return camAngDiff(cam.yaw, d.yaw) < 0.005 && Math.abs(cam.pitch - d.pitch) < 0.005 && Math.abs(cam.zoom - d.zoom) < 0.005;
      };
      /* Called at the start of every 3D draw: while the view is untouched it tracks the default; any change by the user stops that. */
      function camSync() {
        if (camAuto && camLast && (camAngDiff(cam.yaw, camLast.yaw) > 1e-6 || cam.pitch !== camLast.pitch || cam.zoom !== camLast.zoom)) camAuto = false;
        if (camAuto) {
          camLast = camDefault();
          cam.yaw = camLast.yaw;
          cam.pitch = camLast.pitch;
          cam.zoom = camLast.zoom;
        }
      }
      function camReset() {
        Object.assign(cam, camDefault());
        camAuto = true;
        camLast = null;
      }
      const hex2 = (h) => [
          parseInt(h.slice(1, 3), 16),
          parseInt(h.slice(3, 5), 16),
          parseInt(h.slice(5, 7), 16),
        ],
        LD = (() => {
          const l = [0.45, 0.8, 0.35],
            m = Math.hypot(...l);
          return l.map((v) => v / m);
        })();
      const inPoly = (x, y, P) => {
        let c = false;
        for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
          if (
            P[i][1] > y != P[j][1] > y &&
            x <
              ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) +
                P[i][0]
          )
            c = !c;
        }
        return c;
      };
      const nrmOf = (p) => {
        const a = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]],
          b = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
        let n = [
          a[1] * b[2] - a[2] * b[1],
          a[2] * b[0] - a[0] * b[2],
          a[0] * b[1] - a[1] * b[0],
        ];
        const m = Math.hypot(...n) || 1;
        n = n.map((v) => v / m);
        return n[1] < 0 ? n.map((v) => -v) : n;
      };
      function roofBlocks() {
        const rs = S.rooms,
          x0 = Math.min(...rs.map((r) => r.x)),
          y0 = Math.min(...rs.map((r) => r.y)),
          x1 = Math.max(...rs.map((r) => r.x + r.w)),
          y1 = Math.max(...rs.map((r) => r.y + r.h)),
          st = 0.1,
          nx = Math.ceil((x1 - x0) / st - 1e-9),
          ny = Math.ceil((y1 - y0) / st - 1e-9),
          O = [];
        for (let i = 0; i < nx; i++) {
          O.push(new Uint8Array(ny));
          for (let j = 0; j < ny; j++) {
            const x = x0 + (i + 0.5) * st,
              y = y0 + (j + 0.5) * st;
            O[i][j] = rs.some(
              (r) =>
                x > r.x - 0.1 &&
                x < r.x + r.w + 0.1 &&
                y > r.y - 0.1 &&
                y < r.y + r.h + 0.1,
            )
              ? 1
              : 0;
          }
        }
        const merge = (get, n1, n2) => {
          let act = new Map(),
            out = [];
          for (let k = 0; k <= n1; k++) {
            const runs = [];
            if (k < n1) {
              let s = -1;
              for (let m = 0; m <= n2; m++) {
                const v = m < n2 && get(k, m);
                if (v && s < 0) s = m;
                if (!v && s >= 0) {
                  runs.push([s, m - 1]);
                  s = -1;
                }
              }
            }
            const nx2 = new Map();
            runs.forEach(([a, b]) => {
              const key = a + "," + b;
              if (act.has(key)) {
                const r = act.get(key);
                r[3] = k;
                nx2.set(key, r);
              } else nx2.set(key, [a, b, k, k]);
            });
            act.forEach((r, key) => {
              if (!nx2.has(key)) out.push(r);
            });
            act = nx2;
          }
          return out;
        };
        const A = merge((k, m) => O[m][k], ny, nx).map(([i0, i1, j0, j1]) => [
            i0,
            i1,
            j0,
            j1,
          ]),
          B = merge((k, m) => O[k][m], nx, ny).map(([j0, j1, i0, i1]) => [
            i0,
            i1,
            j0,
            j1,
          ]),
          R2 = B.length < A.length ? B : A;
        const xe = rs.flatMap((r) => [r.x, r.x + r.w]),
          ze = rs.flatMap((r) => [r.y, r.y + r.h]),
          sn2 = (v, a, mx) => {
            let b = v,
              d = 0.25;
            a.forEach((c) => {
              const ok = mx ? c <= v + 0.02 : c >= v - 0.12;
              if (ok && Math.abs(c - v) < d) {
                d = Math.abs(c - v);
                b = c;
              }
            });
            return b;
          };
        return R2.map(([i0, i1, j0, j1]) => ({
          x0: sn2(x0 + i0 * st, xe, false),
          x1: sn2(x0 + (i1 + 1) * st, xe, true),
          z0: sn2(y0 + j0 * st, ze, false),
          z1: sn2(y0 + (j1 + 1) * st, ze, true),
        })).filter((b) => b.x1 - b.x0 >= 1 && b.z1 - b.z0 >= 1);
      }
      function render3d() {
        const cv = $("cv");
        if (!cv || cv.clientWidth < 10) return;
        const W = cv.clientWidth,
          Hh = Math.round(W * 0.8),
          dpr = window.devicePixelRatio || 1;
        cv.style.height = Hh + "px";
        cv.width = Math.round(W * dpr);
        cv.height = Math.round(Hh * dpr);
        const ctx = cv.getContext("2d");
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const SL = S.slab || 0.3,
          HW = WH(),
          E0 = SL + HW,
          tp = Math.tan(((S.pitch || 30) * Math.PI) / 180);
        $("rf").textContent = "Roof: " + (roof3 ? "on" : "off");
        $("ea").textContent = "Eaves: " + (eaves3 ? "on" : "off");
        $("hv").textContent = uNum(HW, 1);
        $("pv").textContent = S.pitch || 30;
        $("sv").textContent = uNum(SL, 2);
        const rs = S.rooms,
          pp = porchPoly(),
          pr = pp ? porchRect() : null,
          xs = rs.flatMap((r) => [r.x, r.x + r.w]),
          ys = rs.flatMap((r) => [r.y, r.y + r.h]);
        if (pr) {
          xs.push(pr.x, pr.x + pr.w);
          ys.push(pr.y, pr.y + pr.h);
        }
        const bx0 = Math.min(...xs),
          bx1 = Math.max(...xs),
          by0 = Math.min(...ys),
          by1 = Math.max(...ys);
        if (!(drag && cam.fit))
          cam.fit = {
            tx: (bx0 + bx1) / 2,
            tz: (by0 + by1) / 2,
            dist:
              (Math.hypot(
                bx1 - bx0 + (S.plot.on ? 9 : 3.6),
                by1 - by0 + (S.plot.on ? 9 : 3.6),
              ) /
                2 /
                Math.tan(0.35)) *
              1.15,
          };
        const { tx, tz } = cam.fit,
          dist = cam.fit.dist / cam.zoom,
          cp = [
            tx + dist * Math.cos(cam.pitch) * Math.sin(cam.yaw),
            1.5 + dist * Math.sin(cam.pitch),
            tz + dist * Math.cos(cam.pitch) * Math.cos(cam.yaw),
          ];
        const nrm = (v) => {
            const m = Math.hypot(...v);
            return v.map((a) => a / m);
          },
          cr = (a, b) => [
            a[1] * b[2] - a[2] * b[1],
            a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0],
          ],
          dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
        const f = nrm([tx - cp[0], 1.5 - cp[1], tz - cp[2]]),
          rt = nrm(cr(f, [0, 1, 0])),
          up = cr(rt, f),
          FL = Hh / 2 / Math.tan(0.35),
          pj = (x, y, z) => {
            const v = [x - cp[0], y - cp[1], z - cp[2]],
              zc = dt(v, f);
            return [
              W / 2 + (dt(v, rt) / zc) * FL,
              Hh / 2 - (dt(v, up) / zc) * FL,
              zc,
            ];
          };
        P3 = { cp, f, rt, up, FL, W, Hh, pj };
        const F = [],
          face = (pts, col, tag, n, two, sl, alpha, ns, lay) =>
            F.push({ pts, col, tag, n, two, sl, alpha, ns, lay }),
          box = (x0, x1, z0, z1, y0, y1, col, tag, sl, sc) => {
            sc = sc || col;
            face(
              [
                [x0, y1, z0],
                [x1, y1, z0],
                [x1, y1, z1],
                [x0, y1, z1],
              ],
              col,
              tag,
              [0, 1, 0],
              0,
              sl,
            );
            face(
              [
                [x1, y0, z0],
                [x1, y0, z1],
                [x1, y1, z1],
                [x1, y1, z0],
              ],
              sc,
              tag,
              [1, 0, 0],
              0,
              sl,
            );
            face(
              [
                [x0, y0, z1],
                [x0, y0, z0],
                [x0, y1, z0],
                [x0, y1, z1],
              ],
              sc,
              tag,
              [-1, 0, 0],
              0,
              sl,
            );
            face(
              [
                [x0, y0, z1],
                [x1, y0, z1],
                [x1, y1, z1],
                [x0, y1, z1],
              ],
              sc,
              tag,
              [0, 0, 1],
              0,
              sl,
            );
            face(
              [
                [x1, y0, z0],
                [x0, y0, z0],
                [x0, y1, z0],
                [x1, y1, z0],
              ],
              sc,
              tag,
              [0, 0, -1],
              0,
              sl,
            );
          },
          prism = (P, y0, y1, col, sc, tag) => {
            const A = P.reduce((s, a, i) => {
              const b = P[(i + 1) % P.length];
              return s + a[0] * b[1] - b[0] * a[1];
            }, 0);
            face(
              P.map((a) => [a[0], y1, a[1]]),
              col,
              tag,
              [0, 1, 0],
              0,
              false,
            );
            P.forEach((a, i) => {
              const b = P[(i + 1) % P.length],
                dx = b[0] - a[0],
                dz = b[1] - a[1],
                L = Math.hypot(dx, dz) || 1;
              let nx = dz / L,
                nz = -dx / L;
              if (A < 0) {
                nx = -nx;
                nz = -nz;
              }
              face(
                [
                  [a[0], y0, a[1]],
                  [b[0], y0, b[1]],
                  [b[0], y1, b[1]],
                  [a[0], y1, a[1]],
                ],
                sc,
                tag,
                [nx, 0, nz],
                0,
                false,
              );
            });
          };
        const selR = (id) => sels.includes(id) && mode != "clad",
          SC = "#bdb8ae";
        rs.forEach((r) =>
          box(
            r.x,
            r.x + r.w,
            r.y,
            r.y + r.h,
            0,
            SL,
            Z[r.type],
            { t: "floor", id: r.id },
            selR(r.id),
            SC,
          ),
        );
        for (let i = 0; i < rs.length; i++)
          for (let j = i + 1; j < rs.length; j++) {
            const a = adj(rs[i], rs[j]);
            if (a && isOpen(rs[i], rs[j]))
              box(
                a.x,
                a.x + a.w,
                a.y,
                a.y + a.h,
                0,
                SL,
                Z[rs[i].type],
                { t: "floor", id: rs[i].id },
                false,
                SC,
              );
          }
        const WL = [];
        rs.forEach((r) =>
          ["N", "E", "S", "W"].forEach((s) => {
            const g = G(r, s, 0),
              L = g[6];
            ext(r, s).forEach(([a, b]) => {
              const a2 = a < 1e-6 ? a - 0.225 : a,
                b2 = b > L - 1e-6 ? b + 0.225 : b,
                sx = g[0] + g[2] * a2,
                sy = g[1] + g[3] * a2,
                ex = g[0] + g[2] * b2,
                ey = g[1] + g[3] * b2,
                ox = -g[4] * 0.225,
                oy = -g[5] * 0.225,
                X = [sx, ex, sx + ox, ex + ox],
                Y = [sy, ey, sy + oy, ey + oy],
                k = r.id + s;
              WL.push({
                x0: Math.min(...X),
                x1: Math.max(...X),
                z0: Math.min(...Y),
                z1: Math.max(...Y),
                col: MAT[S.clad[k] || 0][1],
                tag: { t: "ewall", id: r.id, key: k },
                sl: selWall == k && mode == "clad",
                ops: [],
              });
            });
          }),
        );
        for (let i = 0; i < rs.length; i++)
          for (let j = i + 1; j < rs.length; j++) {
            const a = adj(rs[i], rs[j]);
            if (a && !isOpen(rs[i], rs[j]))
              WL.push({
                x0: a.x,
                x1: a.x + a.w,
                z0: a.y,
                z1: a.y + a.h,
                col: "#f1eee8",
                tag: { t: "iwall" },
                ops: [],
              });
          }
        [
          ...S.doors.map((d, i) => [d, i, "d"]),
          ...S.wins.map((d, i) => [d, i, "w"]),
        ].forEach(([d, i, k]) => {
          const g = geo(d);
          if (!g || (g.other && isOpen(g.r, g.other))) return;
          const th = g.other ? 0.15 : 0.225,
            cx = g.x + (g.tx * g.w) / 2 - (g.nx * th) / 2,
            cy = g.y + (g.ty * g.w) / 2 - (g.ny * th) / 2,
            w = WL.find(
              (q) =>
                cx > q.x0 - 1e-3 &&
                cx < q.x1 + 1e-3 &&
                cy > q.z0 - 1e-3 &&
                cy < q.z1 + 1e-3,
            );
          if (!w) return;
          const u0 = g.tx ? g.x : g.y;
          w.ops.push({
            u0,
            u1: u0 + g.w,
            y0: k == "d" ? 0 : 0.9,
            y1: Math.min(2.1, HW - 0.1),
            k,
            i,
            id: d.r,
            key: d.r + d.s,
            sl: !!(selO && selO.k == k && selO.i == i),
          });
        });
        WL.forEach((w) => {
          const hx = w.x1 - w.x0 >= w.z1 - w.z0,
            lo = hx ? w.x0 : w.z0,
            hi = hx ? w.x1 : w.z1,
            seg = (u0, u1, y0, y1) => {
              if (u1 - u0 > 1e-4 && y1 - y0 > 1e-4)
                hx
                  ? box(
                      u0,
                      u1,
                      w.z0,
                      w.z1,
                      y0 + SL,
                      y1 + SL,
                      w.col,
                      w.tag,
                      w.sl,
                    )
                  : box(
                      w.x0,
                      w.x1,
                      u0,
                      u1,
                      y0 + SL,
                      y1 + SL,
                      w.col,
                      w.tag,
                      w.sl,
                    );
            };
          let c = lo;
          w.ops
            .sort((a, b) => a.u0 - b.u0)
            .forEach((o) => {
              seg(c, o.u0, 0, HW);
              seg(o.u0, o.u1, 0, o.y0);
              seg(o.u0, o.u1, o.y1, HW);
              const m = hx ? (w.z0 + w.z1) / 2 : (w.x0 + w.x1) / 2,
                tg = { t: "open", k: o.k, i: o.i, id: o.id, key: o.key },
                a0 = o.y0 + SL,
                a1 = o.y1 + SL;
              face(
                hx
                  ? [
                      [o.u0, a0, m],
                      [o.u1, a0, m],
                      [o.u1, a1, m],
                      [o.u0, a1, m],
                    ]
                  : [
                      [m, a0, o.u0],
                      [m, a0, o.u1],
                      [m, a1, o.u1],
                      [m, a1, o.u0],
                    ],
                o.k == "d" ? "#8a5a36" : "#9ec9ee",
                tg,
                [0, 0, 1],
                1,
                o.sl,
                o.k == "d" ? 1 : 0.6,
              );
              c = o.u1;
            });
          seg(c, hi, 0, HW);
        });
        if (pp) {
          prism(pp.pts, 0, SL - 0.1, "#d9cdb8", "#b9b5ac", { t: "ground" });
          if (eaves3)
            pp.cols.forEach((c) => {
              const top = E0 - EAVE_H;
              if (top > SL)
                box(
                  c[0] - 0.09,
                  c[0] + 0.09,
                  c[1] - 0.09,
                  c[1] + 0.09,
                  SL - 0.1,
                  top,
                  "#e7e2d6",
                  { t: "ground" },
                  false,
                );
            });
        }
        if (eaves3) {
          const EV = eaves(),
            yt = E0,
            yb = E0 - EAVE_H,
            TG = { t: "eave" },
            ch = (a, b) => {
              const n = Math.max(1, Math.ceil((b - a) / 1.2 - 1e-9));
              return Array.from(
                { length: n + 1 },
                (_, i) => a + ((b - a) * i) / n,
              );
            };
          EV.rects.forEach((r) => {
            const xs = ch(r.x0, r.x1),
              zs = ch(r.z0, r.z1);
            for (let i = 0; i < xs.length - 1; i++)
              for (let j = 0; j < zs.length - 1; j++) {
                const a = xs[i],
                  b = xs[i + 1],
                  c = zs[j],
                  d = zs[j + 1];
                face(
                  [
                    [a, yt, c],
                    [b, yt, c],
                    [b, yt, d],
                    [a, yt, d],
                  ],
                  "#c9c2b2",
                  TG,
                  [0, 1, 0],
                  0,
                  false,
                  1,
                  true,
                  1,
                );
                face(
                  [
                    [a, yb, d],
                    [b, yb, d],
                    [b, yb, c],
                    [a, yb, c],
                  ],
                  "#a8a090",
                  TG,
                  [0, -1, 0],
                  0,
                  false,
                  1,
                  true,
                  1,
                );
              }
          });
          EV.edges.forEach((e) => {
            const L = Math.hypot(e.x1 - e.x0, e.z1 - e.z0),
              n = Math.max(1, Math.ceil(L / 1.2 - 1e-9));
            for (let i = 0; i < n; i++) {
              const t0 = i / n,
                t1 = (i + 1) / n,
                ax = e.x0 + (e.x1 - e.x0) * t0,
                az = e.z0 + (e.z1 - e.z0) * t0,
                bx2 = e.x0 + (e.x1 - e.x0) * t1,
                bz = e.z0 + (e.z1 - e.z0) * t1;
              face(
                [
                  [ax, yb, az],
                  [bx2, yb, bz],
                  [bx2, yt, bz],
                  [ax, yt, az],
                ],
                "#f3efe6",
                TG,
                [e.nx, 0, e.nz],
                0,
                false,
                1,
                true,
                1,
              );
            }
          });
        }
        if (roof3)
          roofMesh().forEach((f) => {
            const q = f.map(([x, h, z]) => [x, E0 + h * tp, z]);
            face(
              q,
              "#8a4b3a",
              { t: "roof" },
              nrmOf(q),
              0,
              false,
              undefined,
              true,
              2,
            );
          });
        {
          const LN = land();
          if (LN)
            LN.trees.forEach((t) => {
              box(
                t.x - 0.1,
                t.x + 0.1,
                t.y - 0.1,
                t.y + 0.1,
                0,
                1.2,
                "#6b4a2b",
                { t: "ground" },
                false,
              );
              prism(
                Array.from({ length: 8 }, (_, k) => [
                  t.x + t.r * Math.cos((k * Math.PI) / 4),
                  t.y + t.r * Math.sin((k * Math.PI) / 4),
                ]),
                1.1,
                1.1 + t.r * 2.2,
                "#4f8a3c",
                "#427a32",
                { t: "ground" },
              );
            });
        }
        F.forEach((q) => {
          let a = 0,
            b = 0,
            c = 0;
          q.pts.forEach((p) => {
            a += p[0];
            b += p[1];
            c += p[2];
          });
          const n = q.pts.length;
          q.d =
            (a / n - cp[0]) ** 2 + (b / n - cp[1]) ** 2 + (c / n - cp[2]) ** 2;
          q.sp = q.pts.map((p) => pj(p[0], p[1], p[2]));
        });
        const vis = F.filter(
          (q) =>
            (q.two ||
              dt(q.n, [
                cp[0] - q.pts[0][0],
                cp[1] - q.pts[0][1],
                cp[2] - q.pts[0][2],
              ]) > 0) &&
            q.sp.every((s) => s[2] > 0.2),
        ).sort((a, b) => (a.lay || 0) - (b.lay || 0) || b.d - a.d);
        F3 = vis;
        ctx.fillStyle = "#ece9e1";
        ctx.fillRect(0, 0, W, Hh);
        {
          const PL = S.plot,
            GB = PL.on
              ? [
                  Math.min(bx0 - 5, PL.x - 3),
                  Math.min(by0 - 5, PL.y - 3),
                  Math.max(bx1 + 5, PL.x + PL.w + 3),
                  Math.max(by1 + 5, PL.y + PL.d + 3),
                ]
              : [bx0 - 5, by0 - 5, bx1 + 5, by1 + 5],
            g = [
              [GB[0], -0.01, GB[1]],
              [GB[2], -0.01, GB[1]],
              [GB[2], -0.01, GB[3]],
              [GB[0], -0.01, GB[3]],
            ].map((p) => pj(...p));
          ctx.fillStyle = "#dcd8cc";
          ctx.beginPath();
          g.forEach((p, i) =>
            i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]),
          );
          ctx.fill();
        }
        if (S.plot.on) {
          const P = S.plot,
            fl = (pts, col) => {
              ctx.fillStyle = col;
              ctx.beginPath();
              pts.forEach(([x, z], i) => {
                const p = pj(x, -0.005, z);
                i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
              });
              ctx.closePath();
              ctx.fill();
            },
            LN = land();
          fl(
            [
              [P.x, P.y],
              [P.x + P.w, P.y],
              [P.x + P.w, P.y + P.d],
              [P.x, P.y + P.d],
            ],
            S.land.on ? "#bcd7a0" : "#d4cfc2",
          );
          if (LN && LN.path) fl(LN.path, "#cfc7b6");
          const ln = (x1, z1, x2, z2) => {
            const a = pj(x1, 0, z1),
              b = pj(x2, 0, z2);
            ctx.beginPath();
            ctx.moveTo(a[0], a[1]);
            ctx.lineTo(b[0], b[1]);
            ctx.stroke();
          };
          if (showGrid) {
            ctx.strokeStyle = "rgba(0,0,0,.18)";
            ctx.lineWidth = 0.6;
            for (let k = 0; k <= P.w; k++) ln(P.x + k, P.y, P.x + k, P.y + P.d);
            for (let k = 0; k <= P.d; k++) ln(P.x, P.y + k, P.x + P.w, P.y + k);
          }
          ctx.strokeStyle = "#4a7c34";
          ctx.lineWidth = 3;
          ln(P.x, P.y, P.x + P.w, P.y);
          ln(P.x + P.w, P.y, P.x + P.w, P.y + P.d);
          ln(P.x + P.w, P.y + P.d, P.x, P.y + P.d);
          ln(P.x, P.y + P.d, P.x, P.y);
        }
        vis.forEach((q) => {
          const k = 0.62 + 0.38 * Math.max(0, dt(q.n, LD)),
            [r, g, b] = hex2(q.col);
          ctx.fillStyle = `rgb(${(r * k) | 0},${(g * k) | 0},${(b * k) | 0})`;
          ctx.globalAlpha = q.alpha || 1;
          ctx.beginPath();
          q.sp.forEach((p, i) =>
            i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]),
          );
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.strokeStyle = q.sl
            ? "#2563eb"
            : q.ns
              ? ctx.fillStyle
              : "rgba(0,0,0,.28)";
          ctx.lineWidth = q.sl ? 2.5 : q.ns ? 0.8 : 0.7;
          ctx.stroke();
        });
        if (mode != "clad")
          sels.forEach((id) => {
            const r = R(id);
            if (!r) return;
            const o = [
              [r.x, r.y],
              [r.x + r.w, r.y],
              [r.x + r.w, r.y + r.h],
              [r.x, r.y + r.h],
            ].map(([x, z]) => pj(x, SL + 0.03, z));
            ctx.strokeStyle = "#2563eb";
            ctx.lineWidth = id == sel ? 3 : 2;
            ctx.beginPath();
            o.forEach((p, i) =>
              i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]),
            );
            ctx.closePath();
            ctx.stroke();
          });
        if (sel && R(sel) && mode == "massing" && sels.length < 2 && !msel) {
          const r = R(sel);
          [
            [r.x + r.w / 2, r.y],
            [r.x + r.w / 2, r.y + r.h],
            [r.x, r.y + r.h / 2],
            [r.x + r.w, r.y + r.h / 2],
          ].forEach(([x, z]) => {
            const p = pj(x, SL + 0.03, z);
            ctx.fillStyle = "#2563eb";
            ctx.strokeStyle = "#fff";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(p[0], p[1], 9, 0, 7);
            ctx.fill();
            ctx.stroke();
          });
        }
      }
      function pick3(e) {
        if (!P3) return {};
        const rc = $("cv").getBoundingClientRect(),
          sx = e.clientX - rc.left,
          sy = e.clientY - rc.top;
        if (mode == "massing" && sel && R(sel) && sels.length < 2 && !msel) {
          const r = R(sel);
          for (const [m, x, z] of [
            ["n", r.x + r.w / 2, r.y],
            ["s", r.x + r.w / 2, r.y + r.h],
            ["w", r.x, r.y + r.h / 2],
            ["e", r.x + r.w, r.y + r.h / 2],
          ]) {
            const p = P3.pj(x, (S.slab || 0.3) + 0.03, z);
            if (Math.hypot(p[0] - sx, p[1] - sy) < 20) return { m, id: sel };
          }
        }
        for (let i = F3.length - 1; i >= 0; i--) {
          const q = F3[i];
          if (!inPoly(sx, sy, q.sp)) continue;
          const t = q.tag;
          if (t && (t.t == "roof" || t.t == "eave" || t.t == "iwall")) continue;
          if (!t || t.t == "ground" || t.t == "iwall") return {};
          if (mode == "massing") return t.id ? { m: "move", id: t.id } : {};
          if (mode == "fen")
            return t.t == "open"
              ? { m: "open", k: t.k, i: t.i }
              : t.id
                ? { m: "pick", id: t.id }
                : {};
          return t.key ? { m: "wall", k: t.key } : {};
        }
        return {};
      }
      function ground(e, hh) {
        const rc = $("cv").getBoundingClientRect(),
          sx = e.clientX - rc.left,
          sy = e.clientY - rc.top,
          { cp, f, rt, up, FL, W, Hh } = P3,
          d = [0, 1, 2].map(
            (i) =>
              f[i] + ((sx - W / 2) / FL) * rt[i] - ((sy - Hh / 2) / FL) * up[i],
          );
        if (d[1] > -1e-6) return { x: 0, y: 0 };
        const t = (hh - cp[1]) / d[1];
        return { x: cp[0] + d[0] * t, y: cp[2] + d[2] * t };
      }
      function ext(r, s) {
        const g = G(r, s, 0),
          L = g[6],
          n = Math.max(1, Math.round(L / 0.05)),
          o = [];
        let a = null;
        for (let i = 0; i < n; i++) {
          const u = ((i + 0.5) * L) / n,
            x = g[0] + g[2] * u - g[4] * 0.4,
            y = g[1] + g[3] * u - g[5] * 0.4,
            e = !S.rooms.some(
              (q) =>
                q !== r && x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h,
            );
          if (e && a === null) a = (i * L) / n;
          if (!e && a !== null) {
            o.push([a, (i * L) / n]);
            a = null;
          }
        }
        if (a !== null) o.push([a, L]);
        return o;
      }
      const bx = (X, Y, f, ex) =>
        `<rect x="${Math.min(...X)}" y="${Math.min(...Y)}" width="${Math.max(...X) - Math.min(...X)}" height="${Math.max(...Y) - Math.min(...Y)}" fill="${f}" ${ex}/>`;
      function take() {
        const t = {};
        S.rooms.forEach((r) =>
          ["N", "E", "S", "W"].forEach((s) => {
            const iv = ext(r, s);
            if (!iv.length) return;
            const m = S.clad[r.id + s] || 0;
            let L = 0;
            iv.forEach(([a, b]) => (L += b - a));
            let A = L * WH();
            [
              ...S.doors.map((d) => [d, 2.1]),
              ...S.wins.map((d) => [d, 1.2]),
            ].forEach(([d, hh]) => {
              if (d.r == r.id && d.s == s) {
                const mid = d.o + d.w / 2;
                if (iv.some(([a, b]) => mid >= a && mid <= b)) A -= d.w * hh;
              }
            });
            t[m] = t[m] || [0, 0];
            t[m][0] += L;
            t[m][1] += A;
          }),
        );
        return t;
      }
      const HINT = {
        massing:
          "Tap a room to select it. Drag a blue wall line to move the whole wall run (Alt or Shift: one wall only). Snaps to 50 mm.",
        fen: "Tap a door or window (blue circle) and drag it along its wall. Tap a room to add openings.",
        clad: "Tap an outer wall strip, then choose its finish.",
      };