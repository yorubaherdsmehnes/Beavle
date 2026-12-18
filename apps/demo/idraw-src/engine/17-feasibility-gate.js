/* 17-feasibility-gate.js - Plot setbacks, the Type row and the plot feasibility panel. Classic script: shares global scope with the other engine files; load order matters.
   The layout search and the "does this brief fit this plot" tests run on the Beavle layout engine (api.beavle): this file draws the panel,
   shows the answers and sends the requests (00-remote.js). */
      (function () {
        const PT = 0.225,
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
        window.__fz = { vent, deep, wb, envOf };
        function place(c) {
          if (!c.plot.on) return;
          const x = wb(c),
            e = envOf(c.plot).e,
            cx = (x.x0 + x.x1) / 2,
            cz = (x.z0 + x.z1) / 2;
          c.plot.x = +(cx - c.plot.w / 2 - (e.l - e.r) / 2).toFixed(2);
          c.plot.y = +(cz - c.plot.d / 2 - (e.t - e.b) / 2).toFixed(2);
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
        const okMix = (b, n) => !(n >= 3 && b != 1);
        const REQ = (extra) => {
          const q = Object.assign({ state: RemoteEngine.plan(S), sb: RemoteEngine.sb() }, extra);
          if (q.shapes == null) delete q.shapes;
          return q;
        };
        /* Try a brief on the layout engine; the best layout that fits replaces the plan, or the reason it cannot is shown. */
        const goT = (b, n, sh) =>
          RemoteEngine.run("tryBrief", REQ({ beds: b, shapes: sh || null, n }), (t) => {
            if (!t.ok) {
              note(t.msg);
              return;
            }
            apply({ c: t.best.c }, t.msg);
          });
        const bdb = $("bd"),
          shb = $("sh"),
          mu = document.createElement("div");
        mu.className = "chips";
        mu.style.cssText = "margin-bottom:6px;align-items:center";
        mu.innerHTML =
          '<span class="m" style="margin:0;width:46px">Type</span><button data-m="1">Detached</button><button data-m="2">Semi ×2</button><button data-m="3">Terrace ×3</button>';
        shb.after(mu);
        /* Suppressed, not removed: the Detached / Semi / Terrace row stays in the DOM (the mobile flow and the
           engine still drive it by its data-m buttons) but is hidden on desktop and mobile. Set to false to show it. */
        const SUPPRESS_TYPE_ROW = true;
        if (SUPPRESS_TYPE_ROW) mu.style.display = "none";
        bdb.onclick = (e) => {
          const b = +e.target.dataset.b;
          if (!b || b == S.beds) return;
          const n = nOf();
          if (!okMix(b, n)) {
            note(
              n >= 3
                ? "Terrace is 1-bed only. Switch Type to Detached for " + b + "-bed."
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
        /* Which of 1 / 2 / 3 beds fit this plot, and why not: asked of the layout engine, remembered, and painted when it answers. */
        let MD = null,
          mTimer = 0,
          mAsked = "";
        const MC = new Map();
        const mKey = (P, n) => JSON.stringify([UNIT, P, SB, S.facing, S.beds, n, S.porch, S.mins, S.wh, S.pitch, S.slab, S.auto]);
        function wantMatrix(P, n) {
          const key = mKey(P, n);
          if (MC.has(key)) {
            MD = MC.get(key);
            return;
          }
          if (key === mAsked) return;
          mAsked = key;
          clearTimeout(mTimer);
          mTimer = setTimeout(() => {
            RemoteEngine.run(
              "matrix",
              REQ({ n }),
              (rows) => {
                if (MC.size > 60) MC.clear();
                MC.set(key, rows);
                MD = rows;
                FK = "";
                paint();
              },
              null,
              "matrix",
            );
          }, 200);
        }
        const area = (b) => (MD && MD.find((x) => x.b == b) ? MD.find((x) => x.b == b).area : { ok: true, why: "" });
        const strict = (b) => (MD && MD.find((x) => x.b == b) ? MD.find((x) => x.b == b).sf : { ok: true, why: "" });
        function paint() {
          const P = S.plot,
            n = nOf();
          fz.style.display = P.on ? "" : "none";
          if (P.on) wantMatrix(P, n);
          document.querySelectorAll("#bd button").forEach((x) => {
            const b = +x.dataset.b;
            if (!b) return;
            const f = P.on ? area(b) : { ok: true },
              m = okMix(b, n);
            x.disabled = !f.ok || !m;
            x.title = !m ? "Not available in this building type" : f.ok ? "" : f.why;
          });
          if (n > 1)
            document.querySelectorAll("#sh button").forEach((x) => {
              x.disabled = true;
              x.classList.remove("on");
            });
          mu.querySelectorAll("button").forEach((x) => {
            const m = +x.dataset.m,
              b = m >= 3 ? 1 : S.beds;
            x.classList.toggle("on", m == n);
            x.title = "";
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
            k = JSON.stringify([UNIT, P, SB, S.facing, v.map((a) => a[1].toFixed(2)), S.beds, n, vt, dp, MD]);
          if (k == FK) return;
          FK = k;
          const ni = (q) =>
            `<input type="number" data-sb="${q}" value="${isFt() ? uNum(SB[q], 1) : SB[q]}" min="0" max="${isFt() ? 33 : 10}" step="${isFt() ? 1 : 0.5}" style="width:52px">`;
          fz.innerHTML =
            `<b>Plot feasibility</b> · ${MODE[n]} · buildable ${Math.max(0, E.w).toFixed(1)} × ${Math.max(0, E.d).toFixed(1)} m after setbacks (front = ${S.facing || "S"})<div class="sbk"><span class="sbk-t">Setbacks to the wall (${uName()})</span><label>Front ${ni("front")}</label><label>Rear ${ni("rear")}</label><label>Sides ${ni("side")}</label></div><div class="bf">` +
            [1, 2, 3]
              .map((b) => {
                const f = area(b),
                  m = okMix(b, n),
                  sf = f.ok && m ? strict(b) : { ok: true, why: "" },
                  ok = f.ok && m && sf.ok;
                return `<span class="${ok ? "ok" : "no"}" title="${(m ? f.why || sf.why || "" : "Not available in this building type").replace(/"/g, "&quot;")}">${b}-bed ${ok ? "✓" : "✗"}</span>`;
              })
              .join("") +
            `</div>` +
            [1, 2, 3]
              .map((b) => {
                const f = area(b),
                  m = okMix(b, n),
                  sf = f.ok && m ? strict(b) : { ok: true, why: "" };
                return f.ok && m && !sf.ok
                  ? `<div class="m no">${b}-bed ✗: ${sf.why}.</div>`
                  : "";
              })
              .join("") +
            (v.length
              ? `<div class="no" style="margin-top:4px">Crosses the setback: ${v.map((a) => a[0] + " by " + a[1].toFixed(2) + " m").join(", ")}. Pick the type or brief again to auto-fit.</div>`
              : '<div class="ok" style="margin-top:4px">Inside the setbacks (walls and porch).</div>') +
            `<div class="m">Orientation: ${dp ? "deeper than wide" : "wider than deep"}, chosen to suit the ${E.w.toFixed(1)} × ${E.d.toFixed(1)} m buildable area (plot shape and setbacks decide it).</div><div class="${vt.bad.length ? "no" : "ok"}">${vt.bad.length ? "Ventilation fails: " + vt.bad.join(", ") : "Ventilation OK: habitable rooms have openable windows ≥10% of floor area, none on blind walls."}${vt.mech ? ` ${vt.mech} wet room(s) rely on mechanical extract.` : ""}</div>`;
        }
        const od = window.draw;
        window.draw = function () {
          od();
          paint();
        };
        /* The plan the editor opens with is sized to the plot by the layout engine once it answers (never over a plan the host has loaded). */
        setTimeout(() => {
          if (S.plot.on && !S.multi)
            RemoteEngine.run(
              "tryBrief",
              REQ({ beds: S.beds, shapes: null, n: 1 }),
              (t) => {
                if (!t.ok || window.__planLoaded || hist.length) return;
                const c = t.best.c;
                place(c);
                S = c;
                sel = null;
                draw();
              },
            );
        }, 60);
      })();
