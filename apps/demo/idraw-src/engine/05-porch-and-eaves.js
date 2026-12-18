/* 05-porch-and-eaves.js - Front porch geometry and roof eaves ring. Classic script: shares global scope with the other engine files; load order matters. */
      function polyArea(P) {
        return (
          Math.abs(
            P.reduce((s, a, i) => {
              const b = P[(i + 1) % P.length];
              return s + a[0] * b[1] - b[0] * a[1];
            }, 0),
          ) / 2
        );
      }
      const entranceDoor = () =>
        S.doors.find((k) => {
          const g = geo(k);
          return g && !g.other && g.r.type == "living";
        });
      function porchL() {
        const d = entranceDoor();
        return d ? G(R(d.r), d.s, 0)[6] : null;
      }
      function porchPoly() {
        if (!S.porch.on) return null;
        const d = entranceDoor();
        if (!d) return null;
        const rm = R(d.r),
          q = G(rm, d.s, 0),
          L = q[6],
          P = S.porch,
          wp = Math.min(L, P.w || L),
          dp = P.d,
          u0 =
            typeof P.u == "number"
              ? Math.max(0, Math.min(L - wp, P.u))
              : P.al == "L"
                ? 0
                : P.al == "R"
                  ? L - wp
                  : (L - wp) / 2,
          sh = P.shape || "R";
        let loc, cols;
        if (sh == "C") {
          const c = Math.min(0.6, wp / 4, dp / 2);
          loc = [
            [0, 0],
            [wp, 0],
            [wp, dp - c],
            [wp - c, dp],
            [c, dp],
            [0, dp - c],
          ];
          cols = [
            [0.14, dp - c],
            [c + 0.1, dp - 0.14],
            [wp - c - 0.1, dp - 0.14],
            [wp - 0.14, dp - c],
          ];
        } else if (sh == "U") {
          const r = Math.min(wp / 2, dp * 0.8);
          loc = [
            [0, 0],
            [wp, 0],
          ];
          for (let i = 0; i <= 8; i++) {
            const th = (Math.PI * i) / 8;
            loc.push([
              wp / 2 + (wp / 2) * Math.cos(th),
              dp - r + r * Math.sin(th),
            ]);
          }
          cols = [
            [0.14, dp - r],
            [wp / 2, dp - 0.14],
            [wp - 0.14, dp - r],
          ];
        } else if (sh == "S") {
          loc = [
            [0, 0],
            [wp, 0],
            [wp, dp * 0.5],
            [wp * 0.75, dp * 0.5],
            [wp * 0.75, dp],
            [wp * 0.25, dp],
            [wp * 0.25, dp * 0.5],
            [0, dp * 0.5],
          ];
          cols = [
            [0.14, dp * 0.5 - 0.14],
            [wp * 0.25 + 0.12, dp - 0.14],
            [wp * 0.75 - 0.12, dp - 0.14],
            [wp - 0.14, dp * 0.5 - 0.14],
          ];
        } else {
          loc = [
            [0, 0],
            [wp, 0],
            [wp, dp],
            [0, dp],
          ];
          const n = Math.max(2, Math.ceil((wp - 0.28) / 3) + 1);
          cols = [];
          for (let i = 0; i < n; i++)
            cols.push([0.14 + ((wp - 0.28) * i) / (n - 1), dp - 0.14]);
        }
        const ox = q[0] - q[4] * 0.225,
          oy = q[1] - q[5] * 0.225,
          nx = -q[4],
          ny = -q[5],
          m = ([u, v]) => [
            ox + q[2] * (u0 + u) + nx * v,
            oy + q[3] * (u0 + u) + ny * v,
          ];
        return {
          pts: loc.map(m),
          cols: cols.map(m),
          colsLoc: cols,
          loc,
          m,
          wp,
          dp,
          n: [nx, ny],
        };
      }
      function porchRect() {
        const p = porchPoly();
        if (!p) return null;
        const xs = p.pts.map((a) => a[0]),
          ys = p.pts.map((a) => a[1]);
        return {
          x: Math.min(...xs),
          y: Math.min(...ys),
          w: Math.max(...xs) - Math.min(...xs),
          h: Math.max(...ys) - Math.min(...ys),
        };
      }
      const porchA = () => {
        const p = porchPoly();
        return p ? polyArea(p.pts) : 0;
      };
      const EAVE_W = 0.9,
        EAVE_H = 0.3;
      let EVC = { k: "", v: null };
      // roof eaves: ring EAVE_W wide around the outer wall faces of the rooms AND the porch, EAVE_H thick; porch interior is covered by the same slab
      function eaves() {
        const rs = S.rooms,
          pp = porchPoly(),
          WT = 0.225,
          st = 0.05,
          K = Math.round(EAVE_W / st),
          sh = (S.porch && S.porch.shape) || "R";
        const key = JSON.stringify([
          rs.map((r) => [r.x, r.y, r.w, r.h]),
          pp ? pp.pts.map((a) => [+a[0].toFixed(3), +a[1].toFixed(3)]) : 0,
        ]);
        if (EVC.k === key) return EVC.v;
        const ex = [],
          ez = [];
        rs.forEach((r) => {
          ex.push(r.x - WT, r.x + r.w + WT);
          ez.push(r.y - WT, r.y + r.h + WT);
        });
        if (pp)
          pp.pts.forEach((a) => {
            ex.push(a[0]);
            ez.push(a[1]);
          });
        const gx = Math.floor((Math.min(...ex) - EAVE_W - 0.3) / st) * st,
          gz = Math.floor((Math.min(...ez) - EAVE_W - 0.3) / st) * st,
          nx = Math.ceil((Math.max(...ex) + EAVE_W + 0.3 - gx) / st),
          nz = Math.ceil((Math.max(...ez) + EAVE_W + 0.3 - gz) / st);
        const Mr = new Uint8Array(nx * nz);
        rs.forEach((r) => {
          const i0 = Math.max(0, Math.ceil((r.x - WT - gx) / st - 0.5 - 1e-9)),
            i1 = Math.min(
              nx - 1,
              Math.floor((r.x + r.w + WT - gx) / st - 0.5 + 1e-9),
            ),
            j0 = Math.max(0, Math.ceil((r.y - WT - gz) / st - 0.5 - 1e-9)),
            j1 = Math.min(
              nz - 1,
              Math.floor((r.y + r.h + WT - gz) / st - 0.5 + 1e-9),
            );
          for (let j = j0; j <= j1; j++)
            for (let i = i0; i <= i1; i++) Mr[j * nx + i] = 1;
        });
        const dil = (src) => {
          const tmp = new Uint8Array(nx * nz),
            out = new Uint8Array(nx * nz),
            pre = new Int32Array(Math.max(nx, nz) + 1);
          for (let j = 0; j < nz; j++) {
            pre[0] = 0;
            for (let i = 0; i < nx; i++) pre[i + 1] = pre[i] + src[j * nx + i];
            for (let i = 0; i < nx; i++) {
              const a = Math.max(0, i - K),
                b = Math.min(nx - 1, i + K);
              tmp[j * nx + i] = pre[b + 1] - pre[a] > 0 ? 1 : 0;
            }
          }
          for (let i = 0; i < nx; i++) {
            pre[0] = 0;
            for (let j = 0; j < nz; j++) pre[j + 1] = pre[j] + tmp[j * nx + i];
            for (let j = 0; j < nz; j++) {
              const a = Math.max(0, j - K),
                b = Math.min(nz - 1, j + K);
              out[j * nx + i] = pre[b + 1] - pre[a] > 0 ? 1 : 0;
            }
          }
          return out;
        };
        const D = dil(Mr);
        if (pp) {
          const P = pp.pts,
            px0 = Math.min(...P.map((a) => a[0])) - EAVE_W - st,
            px1 = Math.max(...P.map((a) => a[0])) + EAVE_W + st,
            pz0 = Math.min(...P.map((a) => a[1])) - EAVE_W - st,
            pz1 = Math.max(...P.map((a) => a[1])) + EAVE_W + st,
            i0 = Math.max(0, Math.floor((px0 - gx) / st)),
            i1 = Math.min(nx - 1, Math.ceil((px1 - gx) / st)),
            j0 = Math.max(0, Math.floor((pz0 - gz) / st)),
            j1 = Math.min(nz - 1, Math.ceil((pz1 - gz) / st));
          if (sh == "C" || sh == "U") {
            const dseg = (x, y, a, b) => {
              const dx = b[0] - a[0],
                dy = b[1] - a[1],
                L = dx * dx + dy * dy,
                t = L
                  ? Math.max(
                      0,
                      Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L),
                    )
                  : 0;
              return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
            };
            for (let j = j0; j <= j1; j++)
              for (let i = i0; i <= i1; i++) {
                const x = gx + (i + 0.5) * st,
                  y = gz + (j + 0.5) * st;
                let ok = inPoly(x, y, P);
                for (let q = 0; q < P.length && !ok; q++)
                  if (dseg(x, y, P[q], P[(q + 1) % P.length]) <= EAVE_W + 1e-9)
                    ok = true;
                if (ok) D[j * nx + i] = 1;
              }
          } else {
            const Mp = new Uint8Array(nx * nz);
            for (let j = j0; j <= j1; j++)
              for (let i = i0; i <= i1; i++)
                if (inPoly(gx + (i + 0.5) * st, gz + (j + 0.5) * st, P))
                  Mp[j * nx + i] = 1;
            const Dp = dil(Mp);
            for (let k = 0; k < Dp.length; k++) if (Dp[k]) D[k] = 1;
          }
        }
        const slab = new Uint8Array(nx * nz);
        for (let k = 0; k < slab.length; k++) slab[k] = D[k] && !Mr[k] ? 1 : 0;
        const XL = [],
          ZL = [];
        rs.forEach((r) => {
          [0, EAVE_W, -EAVE_W].forEach((d) => {
            XL.push(r.x - WT - d, r.x + r.w + WT + d);
            ZL.push(r.y - WT - d, r.y + r.h + WT + d);
          });
        });
        if (pp)
          pp.pts.forEach((a) => {
            [0, EAVE_W, -EAVE_W].forEach((d) => {
              XL.push(a[0] + d, a[0] - d);
              ZL.push(a[1] + d, a[1] - d);
            });
          });
        const snp = (v, L) => {
            let b = v,
              d = 0.03;
            L.forEach((c) => {
              if (Math.abs(c - v) < d) {
                d = Math.abs(c - v);
                b = c;
              }
            });
            return +b.toFixed(4);
          },
          sx = (v) => snp(v, XL),
          sz = (v) => snp(v, ZL);
        // merge slab cells into rectangles
        const rects = [];
        let act = new Map();
        for (let j = 0; j <= nz; j++) {
          const runs = [];
          if (j < nz) {
            let s0 = -1;
            for (let i = 0; i <= nx; i++) {
              const v = i < nx && slab[j * nx + i];
              if (v && s0 < 0) s0 = i;
              if (!v && s0 >= 0) {
                runs.push([s0, i - 1]);
                s0 = -1;
              }
            }
          }
          const nxt = new Map();
          runs.forEach(([a, b]) => {
            const k = a + "," + b;
            if (act.has(k)) {
              const r = act.get(k);
              r[3] = j;
              nxt.set(k, r);
            } else nxt.set(k, [a, b, j, j]);
          });
          act.forEach((r, k) => {
            if (!nxt.has(k)) rects.push(r);
          });
          act = nxt;
        }
        const RC = rects
          .map(([a, b, c, d]) => ({
            x0: sx(gx + a * st),
            x1: sx(gx + (b + 1) * st),
            z0: sz(gz + c * st),
            z1: sz(gz + (d + 1) * st),
          }))
          .filter((r) => r.x1 - r.x0 > 1e-6 && r.z1 - r.z0 > 1e-6);
        // outer boundary of the eaves (faces the fascia and the dashed plan outline)
        const edges = [];
        for (let j = 0; j <= nz; j++) {
          let s0 = -1,
            dr = 0;
          for (let i = 0; i <= nx; i++) {
            const a = j > 0 && i < nx ? D[(j - 1) * nx + i] : 0,
              b = j < nz && i < nx ? D[j * nx + i] : 0,
              d = i < nx && a != b ? (b ? -1 : 1) : 0;
            if (s0 >= 0 && d != dr) {
              edges.push({
                x0: sx(gx + s0 * st),
                z0: sz(gz + j * st),
                x1: sx(gx + i * st),
                z1: sz(gz + j * st),
                nx: 0,
                nz: dr,
              });
              s0 = -1;
            }
            if (d && s0 < 0) {
              s0 = i;
              dr = d;
            }
          }
        }
        for (let i = 0; i <= nx; i++) {
          let s0 = -1,
            dr = 0;
          for (let j = 0; j <= nz; j++) {
            const a = i > 0 && j < nz ? D[j * nx + i - 1] : 0,
              b = i < nx && j < nz ? D[j * nx + i] : 0,
              d = j < nz && a != b ? (b ? -1 : 1) : 0;
            if (s0 >= 0 && d != dr) {
              edges.push({
                x0: sx(gx + i * st),
                z0: sz(gz + s0 * st),
                x1: sx(gx + i * st),
                z1: sz(gz + j * st),
                nx: dr,
                nz: 0,
              });
              s0 = -1;
            }
            if (d && s0 < 0) {
              s0 = j;
              dr = d;
            }
          }
        }
        const area = RC.reduce((q, r) => q + (r.x1 - r.x0) * (r.z1 - r.z0), 0),
          per = edges.reduce(
            (q, e) => q + Math.hypot(e.x1 - e.x0, e.z1 - e.z0),
            0,
          );
        const v = { rects: RC, edges, area, per, D, nx, nz, gx, gz, st };
        EVC = { k: key, v };
        return v;
      }

