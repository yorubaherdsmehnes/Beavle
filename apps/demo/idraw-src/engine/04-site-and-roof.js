/* 04-site-and-roof.js - 2D site drawing: viewbox, landscape, plan background, dimensions, roof mesh. Classic script: shares global scope with the other engine files; load order matters. */
      const MOBILE_EMBED = /[?&]embed=mobile/.test(location.search);
      function vbox() {
        const b = bb(),
          P = S.plot;
        /* Default framing is the building (with a margin); window.__vbMode = "plot" frames the whole plot instead. */
        const pl = P.on && window.__vbMode === "plot";
        /* Phone flow: the plan shows only the trees, so keep them all in frame. */
        const TB = MOBILE_EMBED && window.IdrawEstate && window.IdrawEstate.plan ? window.IdrawEstate.plan() : null,
          tb = TB && TB.box;
        if (tb) return [Math.min(b.x0 - 2, tb[0]), Math.min(b.y0 - 3.4, tb[1]), Math.max(b.x1 + 1.6, tb[2]), Math.max(b.y1 + 2.2, tb[3])];
        return [
          Math.min(b.x0 - 2, pl ? P.x - 0.8 : 1e9),
          Math.min(b.y0 - 3.4, pl ? P.y - 0.8 : 1e9),
          Math.max(b.x1 + 1.6, pl ? P.x + P.w + 0.8 : -1e9),
          Math.max(b.y1 + 2.2, pl ? P.y + P.d + 0.8 : -1e9),
        ];
      }
      function land() {
        const P = S.plot,
          L = S.land;
        if (!P.on || !L.on) return null;
        plotFix();
        const pp = porchPoly();
        let ex, ey, nx, ny;
        if (pp) {
          const m = pp.m([pp.wp / 2, pp.dp]);
          ex = m[0];
          ey = m[1];
          nx = pp.n[0];
          ny = pp.n[1];
        } else {
          const d = entranceDoor();
          if (!d) return { path: null, trees: [] };
          const g = geo(d);
          ex = g.x + (g.tx * g.w) / 2;
          ey = g.y + (g.ty * g.w) / 2;
          nx = -g.nx;
          ny = -g.ny;
        }
        const t =
            nx > 0
              ? P.x + P.w - ex
              : nx < 0
                ? ex - P.x
                : ny > 0
                  ? P.y + P.d - ey
                  : ey - P.y,
          w = (L.drive ? 3 : 1.5) / 2,
          px = -ny * w,
          py = nx * w,
          path =
            t > 0
              ? [
                  [ex + px, ey + py],
                  [ex + nx * t + px, ey + ny * t + py],
                  [ex + nx * t - px, ey + ny * t - py],
                  [ex - px, ey - py],
                ]
              : null;
        const ev = eaves(),
          X0 = Math.min(...ev.rects.map((r) => r.x0)) - 1.5,
          X1 = Math.max(...ev.rects.map((r) => r.x1)) + 1.5,
          Y0 = Math.min(...ev.rects.map((r) => r.z0)) - 1.5,
          Y1 = Math.max(...ev.rects.map((r) => r.z1)) + 1.5,
          c = [];
        for (let u = 1.5; u < P.w - 1.4; u += 2.6)
          c.push([P.x + u, P.y + 1.5], [P.x + u, P.y + P.d - 1.5]);
        for (let v = 4; v < P.d - 3; v += 2.6)
          c.push([P.x + 1.5, P.y + v], [P.x + P.w - 1.5, P.y + v]);
        const ok = c.filter(
            ([x, y]) =>
              !(x > X0 && x < X1 && y > Y0 && y < Y1) &&
              (nx ? Math.abs(y - ey) : Math.abs(x - ex)) > w + 1.4,
          ),
          n = Math.min(L.trees, ok.length),
          trees = [];
        for (let k = 0; k < n; k++) {
          const q = ok[Math.floor((k * ok.length) / n)];
          trees.push({ x: q[0], y: q[1], r: 0.9 + ((k * 7) % 5) * 0.12 });
        }
        return { path, trees };
      }
      function planBg() {
        const P = S.plot,
          [a, b, c, d] = vbox(),
          LN = land();
        let h = "";
        if (P.on && !MOBILE_EMBED)
          h += `<rect x="${P.x}" y="${P.y}" width="${P.w}" height="${P.d}" fill="${S.land.on ? "#e3eed6" : "#f3f1ea"}" stroke="${S.land.on ? "#4a7c34" : "#555"}" stroke-width="${S.land.on ? 0.22 : 0.08}" ${S.land.on ? "" : 'stroke-dasharray=".5 .25"'}/>`;
        if (showGrid) {
          const ox = P.on ? P.x : bb().x0,
            oy = P.on ? P.y : bb().y0;
          for (let k = Math.ceil(a - ox); k <= c - ox; k++)
            h +=
              `<line x1="${ox + k}" y1="${b}" x2="${ox + k}" y2="${d}" stroke="rgba(0,0,0,${k % 5 ? 0.07 : 0.22})" stroke-width="${k % 5 ? 0.012 : 0.025}"/>` +
              (k % 5 == 0
                ? `<text x="${ox + k + 0.08}" y="${b + 0.3}" font-size=".22" fill="#777" font-family="sans-serif">${k}</text>`
                : "");
          for (let k = Math.ceil(b - oy); k <= d - oy; k++)
            h +=
              `<line x1="${a}" y1="${oy + k}" x2="${c}" y2="${oy + k}" stroke="rgba(0,0,0,${k % 5 ? 0.07 : 0.22})" stroke-width="${k % 5 ? 0.012 : 0.025}"/>` +
              (k % 5 == 0 && k
                ? `<text x="${a + 0.08}" y="${oy + k - 0.08}" font-size=".22" fill="#777" font-family="sans-serif">${k}</text>`
                : "");
        }
        if (MOBILE_EMBED) {
          const EP = window.IdrawEstate && window.IdrawEstate.plan ? window.IdrawEstate.plan() : null;
          if (EP) h += EP.svg;
        } else if (LN) {
          if (LN.path)
            h += `<polygon points="${LN.path.map((p) => p.join(",")).join(" ")}" fill="#d9d2c3"/>`;
          /* Foliage, plan view: the same clustered crown as the 3D trees (one big blob + three smaller ones), in teal, with the trunk as a dot. */
          LN.trees.forEach((t) => {
            const R = t.r * 1.1,
              blobs = [
                [0, 0, 1, "#2f8f8a"],
                [t.r * 0.55, t.r * 0.3, 0.72, "#3a9c96"],
                [-t.r * 0.5, -t.r * 0.35, 0.7, "#2a817c"],
                [0.1, t.r * 0.5 * 0.9, 0.62, "#46a8a1"],
              ];
            blobs.forEach(([dx, dy, k, c]) => {
              h += `<circle cx="${(t.x + dx).toFixed(3)}" cy="${(t.y + dy).toFixed(3)}" r="${(R * k).toFixed(3)}" fill="${c}" fill-opacity=".92" stroke="#1f6b67" stroke-width=".04"/>`;
            });
            h += `<circle cx="${t.x}" cy="${t.y}" r=".1" fill="#4a3320"/>`;
          });
        }
        return `<g pointer-events="none">${h}</g>`;
      }
      function dimsSvg() {
        const b = bb(1),
          B = bb(),
          P = S.plot,
          dm = (a, b2, c, d, t) => {
            const mx = (a + c) / 2,
              my = (b2 + d) / 2,
              v = a == c;
            return `<g pointer-events="none" stroke="#c2410c" stroke-width=".03"><line x1="${a}" y1="${b2}" x2="${c}" y2="${d}"/><line x1="${a - (v ? 0.12 : 0)}" y1="${b2 - (v ? 0 : 0.12)}" x2="${a + (v ? 0.12 : 0)}" y2="${b2 + (v ? 0 : 0.12)}"/><line x1="${c - (v ? 0.12 : 0)}" y1="${d - (v ? 0 : 0.12)}" x2="${c + (v ? 0.12 : 0)}" y2="${d + (v ? 0 : 0.12)}"/><text x="${mx}" y="${my}" ${v ? `transform="rotate(-90 ${mx} ${my}) translate(0 -.1)"` : 'dy="-.1"'} text-anchor="middle" font-size=".26" font-weight="600" fill="#c2410c" stroke="none" font-family="sans-serif">${t}</text></g>`;
          },
          yb = B.y1 + 1.45,
          xl = b.x0 - 1.5;
        let h =
          dm(b.x0, yb, b.x1, yb, uLen(b.x1 - b.x0)) +
          dm(xl, b.y0, xl, b.y1, uLen(b.y1 - b.y0));
        if (B.y1 > b.y1 + 0.05)
          h += dm(
            b.x1 + 0.9,
            b.y1,
            b.x1 + 0.9,
            B.y1,
            uLen(B.y1 - b.y1),
          );
        if (P.on) {
          const my = (B.y0 + B.y1) / 2,
            mx = (B.x0 + B.x1) / 2,
            f = (v) => uLen(v);
          h +=
            dm(P.x, my, B.x0, my, f(B.x0 - P.x)) +
            dm(B.x1, my, P.x + P.w, my, f(P.x + P.w - B.x1)) +
            dm(mx, P.y, mx, B.y0, f(B.y0 - P.y)) +
            dm(mx, B.y1, mx, P.y + P.d, f(P.y + P.d - B.y1));
        }
        return h;
      }

      let RMC = { k: "", v: null };
      function roofMesh() {
        const ev = eaves();
        if (RMC.k === EVC.k && RMC.v) return RMC.v;
        const { D, nx, nz, gx, gz, st } = ev,
          d = new Int16Array(nx * nz);
        for (let k = 0; k < d.length; k++) d[k] = D[k] ? 30000 : 0;
        for (let j = 1; j < nz - 1; j++)
          for (let i = 1; i < nx - 1; i++) {
            const k = j * nx + i;
            if (d[k])
              d[k] = Math.min(
                d[k],
                d[k - 1] + 1,
                d[k - nx] + 1,
                d[k - nx - 1] + 1,
                d[k - nx + 1] + 1,
              );
          }
        for (let j = nz - 2; j >= 1; j--)
          for (let i = nx - 2; i >= 1; i--) {
            const k = j * nx + i;
            if (d[k])
              d[k] = Math.min(
                d[k],
                d[k + 1] + 1,
                d[k + nx] + 1,
                d[k + nx + 1] + 1,
                d[k + nx - 1] + 1,
              );
          }
        const na = Math.floor((nx - 2) / 2),
          nb = Math.floor((nz - 2) / 2),
          H = (a, b) => {
            if (a >= na || b >= nb) return -1;
            const k = (1 + 2 * b) * nx + 1 + 2 * a;
            return D[k] ? (d[k] - 0.5) * st : -1;
          },
          X = (a) => gx + (1.5 + 2 * a) * st,
          Z = (b) => gz + (1.5 + 2 * b) * st,
          out = [];
        for (let b = 0; b < nb - 1; b++) {
          let run = null;
          const fl = () => {
            if (run) {
              const { a0, a1 } = run;
              out.push([
                [X(a0), run.h00, Z(b)],
                [X(a1 + 1), run.h10, Z(b)],
                [X(a1 + 1), run.h11, Z(b + 1)],
                [X(a0), run.h01, Z(b + 1)],
              ]);
              run = null;
            }
          };
          for (let a = 0; a < na - 1; a++) {
            const h00 = H(a, b),
              h10 = H(a + 1, b),
              h11 = H(a + 1, b + 1),
              h01 = H(a, b + 1);
            if (h00 < 0 || h10 < 0 || h11 < 0 || h01 < 0) {
              fl();
              continue;
            }
            if (Math.abs(h00 + h11 - h10 - h01) < 1e-6) {
              const gxm = +(h10 - h00).toFixed(4),
                gzm = +(h01 - h00).toFixed(4);
              if (
                run &&
                run.gx == gxm &&
                run.gz == gzm &&
                Math.abs(run.h10 - h00) < 1e-6
              ) {
                run.a1 = a;
                run.h10 = h10;
                run.h11 = h11;
              } else {
                fl();
                run = { a0: a, a1: a, gx: gxm, gz: gzm, h00, h10, h11, h01 };
              }
            } else {
              fl();
              const P = [
                [X(a), h00, Z(b)],
                [X(a + 1), h10, Z(b)],
                [X(a + 1), h11, Z(b + 1)],
                [X(a), h01, Z(b + 1)],
              ];
              out.push([P[0], P[1], P[2]], [P[0], P[2], P[3]]);
            }
          }
          fl();
        }
        RMC = { k: EVC.k, v: out };
        return out;
      }