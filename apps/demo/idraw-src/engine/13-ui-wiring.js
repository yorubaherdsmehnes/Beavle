/* 13-ui-wiring.js - Button/tab/input handlers and first draw. Must load after all engine modules. Classic script: shares global scope with the other engine files; load order matters. */
      $("vw").onclick = (e) => {
        const g = e.target.dataset.g;
        if (g) {
          if (g == "grid") showGrid = !showGrid;
          else showDim = !showDim;
          draw();
          return;
        }
        const w = e.target.dataset.w;
        if (!w) return;
        view3d = w == "3d";
        svg.style.display = view3d ? "none" : "block";
        cvs.style.display = view3d ? "block" : "none";
        $("v3bar").style.display = view3d ? "flex" : "none";
        draw();
      };
      $("msr").onclick = (e) => {
        const k = e.target.dataset.ms;
        if (!k) return;
        if (k == "t") {
          msel = !msel;
          if (!msel && sel) sels = [sel];
        } else if (k == "all") {
          msel = true;
          sels = S.rooms.map((r) => r.id);
          sel = sels[0];
        } else {
          sels = [];
          sel = null;
          msel = false;
        }
        draw();
      };
      $("v3sel").onchange = (e) => {
        v3r = e.target.value || null;
        if (!v3r && v3e) {
          v3e = false;
          cam.pitch = 1.0;
        }
        draw();
      };
      $("v3bar").onclick = (e) => {
        const v = e.target.dataset.v;
        if (!v) return;
        if (v == "iso") {
          camReset();
        } else if (v == "front") {
          cam.yaw = 0;
          cam.pitch = 0.22;
        } else if (v == "top") {
          cam.yaw = 0;
          cam.pitch = 1.45;
        } else if (v == "zi") cam.zoom = Math.min(3, cam.zoom * 1.2);
        else if (v == "zo") cam.zoom = Math.max(0.4, cam.zoom / 1.2);
        else if (v == "ext") {
          v3m = "ext";
          cam.pitch = CAM_DEF.pitch;
        } else if (v == "int") {
          v3m = "int";
          cam.pitch = 1.0;
        } else if (v == "cut") cut3 = !cut3;
        else if (v == "rprev" || v == "rnext") {
          const ids = S.rooms.map((r) => r.id);
          if (ids.length) {
            const i = ids.indexOf(v3r),
              d = v == "rnext" ? 1 : -1;
            v3r =
              ids[
                i < 0
                  ? d > 0
                    ? 0
                    : ids.length - 1
                  : (i + d + ids.length) % ids.length
              ];
          }
        } else if (v == "reye") {
          v3e = !v3e;
          if (v3e && !(v3r && R(v3r)))
            v3r = sel && R(sel) ? sel : (S.rooms[0] || {}).id || null;
          if (!v3r) v3e = false;
          cam.pitch = v3e ? 0.8 : 1.0;
        } else if (v == "rl") cam.yaw += Math.PI / 2;
        else if (v == "rr") cam.yaw -= Math.PI / 2;
        else if (v == "roof") roof3 = !roof3;
        else if (v == "eaves") eaves3 = !eaves3;
        else if (v == "p-" || v == "p+")
          ch(
            "pitch",
            Math.max(10, Math.min(45, (S.pitch || 30) + (v == "p+" ? 5 : -5))),
          );
        else if (v == "s-" || v == "s+")
          ch(
            "slab",
            Math.max(
              0.1,
              Math.min(
                0.6,
                +((S.slab || 0.3) + (v == "s+" ? 0.05 : -0.05)).toFixed(2),
              ),
            ),
          );
        else if (v == "h-" || v == "h+")
          ch(
            "wh",
            Math.max(
              2.4,
              Math.min(4.5, +(WH() + (v == "h+" ? 0.1 : -0.1)).toFixed(1)),
            ),
          );
        draw();
      };
      document.querySelector(".tabs").onclick = (e) => {
        const k = e.target.dataset.t;
        if (!k) return;
        mode = k;
        selO = null;
        selWall = null;
        draw();
      };
      $("ctl").onclick = (e) => {
        const b = e.target.closest("button");
        if (!b) return;
        const a = b.dataset.a,
          L = selO && (selO.k == "d" ? S.doors : S.wins),
          o = L && L[selO.i];
        if (a == "wm") {
          wallMode = !wallMode;
          draw();
          return;
        }
        hist.push(clone(S));
        if (a == "w-" || a == "w+") {
          if (o)
            o.w = Math.max(
              0.4,
              Math.min(
                G(R(o.r), o.s, 0)[6] - 0.2,
                +(o.w + (a == "w+" ? 0.05 : -0.05)).toFixed(2),
              ),
            );
        } else if (a == "flip") {
          if (o) {
            o.h = o.h ? 0 : 1;
            o.fl = 0;
          }
        } else if (a == "flipsw") {
          if (o) o.f = o.f ? 0 : 1;
        } else if (a == "ctr") {
          if (o && window.__rules) __rules.centre(o);
        } else if (a == "spc") {
          if (o && window.__rules) __rules.spaceWall(o);
        } else if (a == "del") {
          if (o) {
            L.splice(selO.i, 1);
            selO = null;
          }
        } else if (a == "addw" || a == "addd") {
          const r = sel && R(sel);
          if (r) {
            const s = $("sd").value,
              len = G(r, s, 0)[6],
              w = a == "addw" ? 1 : 0.9;
            sd = s;
            if (a == "addw" && isTerraceBlind(S, s)) {
              hist.pop();
              flash(
                `${r.name}: terrace side walls stay blind, no window on the ${{ N: "north", E: "east", S: "south", W: "west" }[s]} wall`,
              );
            } else if (len < w + 0.2) {
              hist.pop();
              flash(
                `${r.name} ${s} wall is ${len.toFixed(2)} m: too short for a ${w.toFixed(2)} m ${a == "addw" ? "window" : "door"}`,
              );
            } else if (len >= w + 0.2) {
              const K = a == "addw" ? S.wins : S.doors;
              K.push({ r: r.id, s, w, o: +((len - w) / 2).toFixed(2) });
              selO = { k: a == "addw" ? "w" : "d", i: K.length - 1 };
              if (
                window.__rules &&
                !__rules.place(K[K.length - 1], a == "addw" ? "w" : "d")
              ) {
                K.pop();
                selO = null;
                hist.pop();
                flash(
                  `${r.name} ${s} wall has no free run long enough for a ${a == "addw" ? "window" : "door"} (it needs ${(w + 0.45).toFixed(2)} m clear)`,
                );
              }
            }
          }
        } else if (a == "all") {
          const m = S.clad[selWall] || 0;
          S.rooms.forEach((r) =>
            "NESW".split("").forEach((s) => {
              if (ext(r, s).length) S.clad[r.id + s] = m;
            }),
          );
        } else if (a.slice(0, 3) == "mat") {
          if (selWall) S.clad[selWall] = +a.slice(3);
        } else if (a.slice(0, 3) == "sz:") {
          const [, s, sg] = a.split(":"),
            r = outer(s),
            dir = s == "E" || s == "S" ? 1 : -1;
          wallMove(s.toLowerCase(), r.id, WALL_STEP * dir * (sg == "+" ? 1 : -1));
        } else if (a.slice(0, 4) == "ntc:") notch(a.slice(4));
        else if (a.slice(0, 3) == "rm+") addRoom(a.slice(4));
        else if (a.slice(0, 3) == "rm-") {
          const k = a.slice(4),
            q =
              sel && R(sel) && R(sel).type == k
                ? R(sel)
                : [...S.rooms].reverse().find((r) => r.type == k);
          if (q) delRoom(q.id);
        } else if (a == "porch") {
          S.porch.on = !S.porch.on;
        } else if (a.slice(0, 3) == "fc:") {
          S.facing = a[3];
        } else if (a == "opn") {
          const r = selEdge && R(selEdge.id);
          if (r) {
            const o = otherAt(r, selEdge.m.toUpperCase());
            if (o) {
              const k = pk(r, o),
                i = S.opens.indexOf(k);
              if (i < 0) S.opens.push(k);
              else S.opens.splice(i, 1);
            }
          }
        } else if (a.slice(0, 3) == "pd:") {
          S.porch.d = Math.max(
            0.9,
            Math.min(4, +(S.porch.d + (a[3] == "+" ? 0.1 : -0.1)).toFixed(2)),
          );
        } else if (a.slice(0, 3) == "pw:") {
          const L0 = porchL() || 8;
          S.porch.w = Math.max(
            1.2,
            Math.min(
              L0,
              +((S.porch.w || L0) + (a[3] == "+" ? 0.3 : -0.3)).toFixed(2),
            ),
          );
          if (S.porch.w >= L0 - 1e-6) S.porch.w = null;
        } else if (a.slice(0, 4) == "psh:") {
          S.porch.shape = a[4];
        } else if (a.slice(0, 4) == "pal:") {
          S.porch.al = a[4];
          delete S.porch.u;
        } else if (a.slice(0, 2) == "X:") xAct(a.slice(2));
        else if (a.slice(0, 3) == "mn:") {
          const [, k, sg] = a.split(":");
          S.mins[k] = Math.max(
            0.6,
            Math.min(
              mxf(k),
              +(S.mins[k] + (sg == "+" ? 0.05 : -0.05)).toFixed(2),
            ),
          );
        }
        draw();
      };
      $("ctl").addEventListener(
        "toggle",
        (e) => {
          const k = e.target.dataset && e.target.dataset.s;
          if (k) open[k] = e.target.open;
        },
        true,
      );
      /* A new starting layout comes from the Beavle layout engine; it replaces the plan only if the plan has not been touched meanwhile. */
      const newPlan = (o, done) => {
        const snap = JSON.stringify(S);
        RemoteEngine.run(
          "fresh",
          { state: RemoteEngine.plan(S), sb: RemoteEngine.sb(), beds: o.beds, shape: o.shape },
          (r) => {
            if (JSON.stringify(S) !== snap) return;
            ["mins", "porch", "land", "rates", "plot"].forEach((k) => (r[k] = clone(r[k])));
            done(r);
          },
          "Could not build the layout just now. Your plan is unchanged.",
          "plan",
        );
      };
      const go = (b, p) => {
        const av = avail(b);
        if (!av.includes(p)) p = av[0];
        const before = clone(S);
        newPlan(
          { beds: b, shape: p },
          (r) => {
            hist.push(before);
            S = r;
            sel = null;
            selO = null;
            selWall = null;
            selEdge = null;
            draw();
          },
        );
      };
      $("bd").onclick = (e) => {
        const b = +e.target.dataset.b;
        if (b && b != S.beds) go(b, S.shape);
      };
      $("sh").onclick = (e) => {
        const p = e.target.dataset.p;
        if (p && !e.target.disabled && p != S.shape) go(S.beds, p);
      };
      $("un").onclick = (e) => {
        const u = e.target.dataset.u;
        if (!u || u == UNIT) return;
        setUnit(u);
        draw();
      };
      $("au").onclick = () => {
        const before = clone(S),
          probe = clone(S);
        probe.auto = !S.auto;
        S.auto = probe.auto;
        draw();
        RemoteEngine.run(
          "fresh",
          { state: RemoteEngine.plan(probe), sb: RemoteEngine.sb(), beds: S.beds, shape: S.shape },
          (r) => {
            ["mins", "porch", "land", "rates", "plot"].forEach((k) => (r[k] = clone(r[k])));
            hist.push(before);
            S = r;
            draw();
          },
          "Could not rebuild the layout just now. Suggest size is unchanged.",
          "plan",
          () => {
            if (S.auto === probe.auto) {
              S.auto = !probe.auto;
              draw();
            }
          },
        );
        return;
      };
      $("ifc").onclick = async () => {
        const m = $("exm"),
          x = buildIFC();
        let dl = null;
        try {
          dl = window.claude && (await claude.use("downloads"));
        } catch (e) {}
        if (dl) {
          try {
            await dl.save({
              filename: "eazybuild_plan_ifc_export.zip",
              data: zip([
                ["model.ifc", x.ifc],
                ["quantities.json", x.json],
              ]),
            });
            m.textContent = "Saved: model.ifc and quantities.json (zip).";
          } catch (e) {
            m.textContent =
              e && e.code == "declined"
                ? "Save cancelled."
                : "Could not save the file here; the IFC text is below.";
            if (!(e && e.code == "declined")) ifcShow(x.ifc);
          }
        } else {
          ifcShow(x.ifc);
          m.textContent =
            "Saving is not available here: the IFC text is in the box below. Copy it into a .ifc file.";
        }
      };
      $("bk").onclick = () => {
        if (!hist.length) return;
        S = hist.pop();
        if (sel && !R(sel)) sel = null;
        selO = null;
        if (selWall && !R(selWall.slice(0, -1))) selWall = null;
        draw();
      };
      $("ctl").onchange = (e) => {
        if (e.target.id == "sd") sd = e.target.value;
        if (e.target.dataset && e.target.dataset.plot) {
          hist.push(clone(S));
          const x0 = parseFloat(e.target.value) / (isFt() ? FT_M : 1),
            q = isFt() ? 100 : 10,
            v = Number.isFinite(x0)
              ? Math.round(Math.max(5, Math.min(100, x0)) * q) / q
              : S.plot[e.target.dataset.plot];
          if (e.target.dataset.plot == "w") setPlot(v, S.plot.d);
          else setPlot(S.plot.w, v);
          draw();
          return;
        }
        if (e.target.dataset && e.target.dataset.rate !== undefined) {
          hist.push(clone(S));
          S.rates = S.rates.slice();
          S.rates[+e.target.dataset.rate] = Math.min(
            1e6,
            Math.max(0, +e.target.value || 0),
          );
          draw();
        }
      };
      $("rs").onclick = () => {
        const before = clone(S);
        newPlan({ beds: S.beds, shape: S.shape }, (r) => {
          hist.push(before);
          S = r;
          sel = null;
          selEdge = null;
          selO = null;
          selWall = null;
          draw();
        });
      };
      $("cp").onclick = () => {
        const t = $("js");
        t.select();
        try {
          navigator.clipboard.writeText(t.value);
        } catch (e) {
          try {
            document.execCommand("copy");
          } catch (_) {}
        }
        $("cp").textContent = "Copied";
        setTimeout(() => ($("cp").textContent = "Copy layout JSON"), 1200);
      };
      S = clone(INIT);
      S.beds = 2;
      S.shape = "R";
      S.auto = true;
      S.opens = S.opens || [];
      /* The opening layout is built by the layout engine; skipped if a saved plan arrives or the user has already edited. */
      RemoteEngine.run(
        "fresh",
        { state: RemoteEngine.plan(S), sb: RemoteEngine.sb(), beds: 2, shape: "R" },
        (r) => {
          if (window.__planLoaded || hist.length) return;
          ["mins", "porch", "land", "rates", "plot"].forEach((k) => (r[k] = clone(r[k])));
          S = r;
          draw();
        },
        null,
        "plan",
      );
      draw();