/* 14-edit-layer.js - Redo, shortcuts, 2D pan/zoom/pinch, magnetic snap and guides. Classic script: shares global scope with the other engine files; load order matters. */
      /* ===== Non-domain editing layer: redo, shortcuts, 2D pan/zoom/pinch, magnetic snap + guides ===== */
      (() => {
        const rd = [];
        let hl = hist.length,
          busy = 0,
          V = null,
          gd = [],
          sp = 0,
          nt = 0,
          SM = "lines";
        const bk = $("bk"),
          R2 = document.createElement("button"),
          SB = document.createElement("button"),
          FB = document.createElement("button");
        /* Undo then Redo (the usual order), in the bar next to View. Ids and handlers are unchanged; the old History box is hidden once empty. */
        R2.textContent = "\u21B7 Redo";
        R2.title = "Redo (Ctrl+Y or Ctrl+Shift+Z)";
        R2.id = "rd";
        bk.textContent = "\u21B6 Undo";
        bk.title = "Undo (Ctrl+Z)";
        R2.disabled = true;
        {
          const W = document.createElement("div");
          W.className = "hist-btns";
          W.append(bk, R2);
          $("vw").append(W);
        }
        SB.textContent = "Snap: lines";
        FB.textContent = "Fit view";
        $("vw").append(FB);
        svg.style.touchAction = "none";
        const fix = () => {
          if (sel && !R(sel)) sel = null;
          selO = null;
          if (selWall && !R(selWall.slice(0, -1))) selWall = null;
          sels = sels.filter((i) => R(i));
        };
        const undo = () => {
          if (!hist.length) return;
          busy = 1;
          rd.push(clone(S));
          S = hist.pop();
          fix();
          draw();
          busy = 0;
        };
        const redo = () => {
          if (!rd.length) return;
          busy = 1;
          hist.push(clone(S));
          S = rd.pop();
          fix();
          draw();
          busy = 0;
        };
        bk.onclick = undo;
        R2.onclick = redo;
        SB.onclick = () => {
          SM = { lines: "grid", grid: "off", off: "lines" }[SM];
          SB.textContent = "Snap: " + SM;
        };
        /* Fit view frames the building (mode "bld") and drops any pan/zoom; Shift+F frames the whole plot. */
        const fitTo = (m) => {
          window.__vbMode = m || "bld";
          V = null;
          if (window.__view && window.__view.fit) window.__view.fit();
          else draw();
        };
        FB.onclick = (e) => fitTo(e.shiftKey ? "plot" : "bld");
        window.__fitView = fitTo;
        FB.title = "Fit view to the building (F). Shift+F shows the whole plot.";
        const D0 = draw;
        draw = function () {
          if (hist.length > hl && !busy) rd.length = 0;
          if (hist.length > 100) hist.splice(0, hist.length - 100);
          hl = hist.length;
          D0();
          if (!drag && V && !view3d)
            svg.setAttribute("viewBox", `${V.x} ${V.y} ${V.w} ${V.h}`);
          R2.disabled = !rd.length;
          if (gd.length && !view3d) {
            const [x, y, w, h] = svg
              .getAttribute("viewBox")
              .split(" ")
              .map(Number);
            svg.insertAdjacentHTML(
              "beforeend",
              `<g pointer-events="none" stroke="#e11d48" stroke-width=".03" stroke-dasharray=".15 .1">${gd.map((a) => (a[0] == "x" ? `<line x1="${a[1]}" y1="${y}" x2="${a[1]}" y2="${y + h}"/>` : `<line x1="${x}" y1="${a[1]}" x2="${x + w}" y2="${a[1]}"/>`)).join("")}</g>`,
            );
          }
        };
        /* magnetic alignment to neighbouring edges/centres; radius is in screen px (doubled for touch) so it feels the same at any zoom */
        window.mag = (dx, dy, e) => {
          let X = sn(dx),
            Y = sn(dy);
          gd = [];
          if (SM != "lines" || e.altKey) return [X, Y];
          const ids = new Set(drag.os.map((o) => o.id)),
            rad = (e.pointerType == "touch" ? 20 : 10) / svg.getScreenCTM().a;
          let x0 = 1e9,
            y0 = 1e9,
            x1 = -1e9,
            y1 = -1e9;
          drag.os.forEach((o) => {
            const r = R(o.id);
            x0 = Math.min(x0, o.x);
            y0 = Math.min(y0, o.y);
            x1 = Math.max(x1, o.x + r.w);
            y1 = Math.max(y1, o.y + r.h);
          });
          const T = S.rooms.filter((r) => !ids.has(r.id)),
            fit = (lo, hi, ts, d) => {
              let b = null;
              [lo, (lo + hi) / 2, hi].forEach((a) =>
                ts.forEach((t) => {
                  const g = t - (a + d);
                  if (
                    Math.abs(g) <= rad &&
                    (!b || Math.abs(g) < Math.abs(b[0]))
                  )
                    b = [g, t];
                }),
              );
              return b;
            },
            bx = fit(
              x0,
              x1,
              T.flatMap((r) => [r.x, r.x + r.w / 2, r.x + r.w]),
              X,
            ),
            by = fit(
              y0,
              y1,
              T.flatMap((r) => [r.y, r.y + r.h / 2, r.y + r.h]),
              Y,
            );
          if (bx) {
            X = +(X + bx[0]).toFixed(3);
            gd.push(["x", bx[1]]);
          }
          if (by) {
            Y = +(Y + by[0]).toFixed(3);
            gd.push(["y", by[1]]);
          }
          return [X, Y];
        };
        addEventListener(
          "pointerup",
          () => {
            if (gd.length) {
              gd = [];
              draw();
            }
          },
          true,
        );
        /* 2D viewport: wheel zoom at cursor, pinch zoom + two-finger pan, middle-drag / Space-drag pan, double-click to fit */
        const P = new Map();
        let GS = null;
        const w2 = (x, y) => {
            const p = svg.createSVGPoint();
            p.x = x;
            p.y = y;
            return p.matrixTransform(svg.getScreenCTM().inverse());
          },
          cur = () => {
            if (!V) {
              const a = svg.getAttribute("viewBox").split(" ").map(Number);
              V = { x: a[0], y: a[1], w: a[2], h: a[3] };
            }
          },
          put = () =>
            svg.setAttribute("viewBox", `${V.x} ${V.y} ${V.w} ${V.h}`),
          zoom = (c, f, q) => {
            const nw = Math.max(2, Math.min(80, GS ? GS.V.w / f : V.w / f)),
              b = GS ? GS.V : V,
              r = nw / b.w;
            V = { x: b.x, y: b.y, w: nw, h: b.h * r };
            put();
            const p = w2(c[0], c[1]);
            q = q || w2(c[0], c[1]);
            V.x += q.x - p.x;
            V.y += q.y - p.y;
            put();
          };
        svg.addEventListener(
          "wheel",
          (e) => {
            if (view3d) return;
            e.preventDefault();
            cur();
            const c = [e.clientX, e.clientY],
              q = w2(c[0], c[1]);
            zoom(c, e.deltaY < 0 ? 1.12 : 1 / 1.12, q);
          },
          { passive: false },
        );
        svg.addEventListener("dblclick", (e) => {
          if (!view3d && !(e.target.dataset && e.target.dataset.m)) {
            V = null;
            draw();
          }
        });
        svg.addEventListener(
          "pointerdown",
          (e) => {
            if (view3d) return;
            /* A primary touch means every other finger is up. Tapping a wall redraws the plan, so that tap's pointerup lands on a removed node and never arrives: clear the ghost finger, or the next tap counts as a two-finger pinch and is swallowed. */
            if (e.isPrimary && e.pointerType != "mouse") {
              P.clear();
              GS = null;
            }
            if (e.pointerType != "mouse")
              P.set(e.pointerId, [e.clientX, e.clientY]);
            if (P.size == 2) {
              if (drag && drag.pushed && drag.m != "orbit") S = hist.pop();
              drag = null;
              gd = [];
              fix();
              cur();
              const [a, b] = [...P.values()],
                m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
              GS = {
                t: "pinch",
                d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1,
                V: { ...V },
                q: w2(m[0], m[1]),
              };
              draw();
              e.stopPropagation();
              return;
            }
            if (P.size > 2 || GS) {
              e.stopPropagation();
              return;
            }
            if (e.button == 1 || sp) {
              cur();
              GS = {
                t: "pan",
                x: e.clientX,
                y: e.clientY,
                V: { ...V },
                k: svg.getScreenCTM().a,
              };
              svg.setPointerCapture(e.pointerId);
              e.preventDefault();
              e.stopPropagation();
            }
          },
          true,
        );
        svg.addEventListener(
          "pointermove",
          (e) => {
            if (e.pointerType != "mouse" && P.has(e.pointerId))
              P.set(e.pointerId, [e.clientX, e.clientY]);
            if (!GS) return;
            e.stopPropagation();
            if (GS.t == "pan") {
              V.x = GS.V.x - (e.clientX - GS.x) / GS.k;
              V.y = GS.V.y - (e.clientY - GS.y) / GS.k;
              put();
              return;
            }
            if (P.size < 2) return;
            const [a, b] = [...P.values()];
            zoom(
              [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
              Math.hypot(a[0] - b[0], a[1] - b[1]) / GS.d,
              GS.q,
            );
          },
          true,
        );
        const pu = (e) => {
          P.delete(e.pointerId);
          if (GS) {
            e.stopPropagation();
            if (!P.size) GS = null;
          }
        };
        svg.addEventListener("pointerup", pu, true);
        svg.addEventListener("pointercancel", pu, true);
        /* keyboard: undo/redo, Esc cancels a drag (restoring the pre-drag state) or clears selection, arrows nudge 50 mm (Shift 0.5 m) as one undo step */
        addEventListener("keydown", (e) => {
          const a = document.activeElement;
          if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
          const k = e.key,
            c = e.ctrlKey || e.metaKey;
          if (k == " ") {
            if (!(a && /BUTTON|SUMMARY|^A$/.test(a.tagName))) {
              sp = 1;
              if (!view3d) e.preventDefault();
            }
            return;
          }
          if (c && k.toLowerCase() == "z") {
            e.preventDefault();
            e.shiftKey ? redo() : undo();
            return;
          }
          if (c && k.toLowerCase() == "y") {
            e.preventDefault();
            redo();
            return;
          }
          /* single-key shortcuts (no modifiers) */
          if (!c && !e.altKey) {
            const kl = k.toLowerCase(),
              click = (sel_) => {
                const b_ = document.querySelector(sel_);
                if (b_ && !b_.disabled) {
                  b_.click();
                  return true;
                }
                return false;
              };
            if (k == "?" || (e.shiftKey && k == "/")) {
              e.preventDefault();
              window.__toggleKeys && window.__toggleKeys();
              return;
            }
            if (kl == "f") {
              e.preventDefault();
              fitTo(e.shiftKey ? "plot" : "bld");
              return;
            }
            if (k == "2" || k == "3") {
              e.preventDefault();
              click('#vw [data-w="' + k + 'd"]');
              return;
            }
            if (!view3d && !e.shiftKey) {
              const T = { w: "t:walls", v: "t:move", p: "t:plot" }[kl];
              if (T && click('#fe [data-fe="' + T + '"]')) {
                e.preventDefault();
                return;
              }
              if (k == "+" || k == "=" || k == "-") {
                e.preventDefault();
                window.__view && window.__view.zoom(k == "-" ? 1.25 : 0.8);
                return;
              }
              if ((k == "Delete" || k == "Backspace") && sel && R(sel) && mode == "massing") {
                e.preventDefault();
                hist.push(clone(S));
                delRoom(sel);
                sel = null;
                sels = [];
                draw();
                return;
              }
            }
          }
          if (k == "Escape") {
            if (drag && drag.m != "orbit") {
              if (drag.pushed) S = hist.pop();
              drag = null;
              gd = [];
              fix();
            } else {
              sel = null;
              sels = [];
              selO = null;
              selWall = null;
              selEdge = null;
            }
            draw();
            return;
          }
          const A = {
            ArrowLeft: [-1, 0],
            ArrowRight: [1, 0],
            ArrowUp: [0, -1],
            ArrowDown: [0, 1],
          }[k];
          if (A && selEdge && R(selEdge.id) && mode == "massing" && !view3d) {
            const ax = selEdge.m == "e" || selEdge.m == "w" ? A[0] : A[1];
            if (!ax) return;
            e.preventDefault();
            const st = e.shiftKey ? 5 * WALL_STEP : WALL_STEP,
              t = Date.now();
            if (t - nt > 700) hist.push(clone(S));
            nt = t;
            wallMove(
              selEdge.m,
              selEdge.id,
              ax * st,
              !!(window.FREE && FREE.single) !== e.altKey,
            );
            draw();
          }
        });
        addEventListener("keyup", (e) => {
          if (e.key == " ") sp = 0;
        });
        /* ===== Bug-fix layer ===== */
        let FL = "",
          IK = "",
          fk = "",
          nt2 = 0;
        const setFL = (m) => {
            FL = m;
            setTimeout(() => {
              if (FL == m) {
                FL = "";
                draw();
              }
            }, 5000);
          },
          key = () => JSON.stringify([S.rooms, S.doors, S.wins]);
        window.flash = (m) => {
          setFL(m);
          draw();
        };
        window.ch = (k, v) => {
          if (S[k] === v) return;
          const t = Date.now();
          if (t - nt2 > 700) hist.push(clone(S));
          nt2 = t;
          S[k] = v;
        };
        window.mxf = (k) =>
          /liv/.test(k) ? 6 : /bed/.test(k) ? 5 : /bath|wc/.test(k) ? 2.5 : 4;
        /* 2: openings always match their wall; data == drawing */
        const norm = () => {
          let sh = 0,
            rm = 0;
          const fx = (L) => {
            for (let i = L.length - 1; i >= 0; i--) {
              const d = L[i],
                r = R(d.r);
              if (!r) {
                L.splice(i, 1);
                continue;
              }
              const len = G(r, d.s, 0)[6];
              if (len < 0.5) {
                L.splice(i, 1);
                rm++;
                continue;
              }
              let w = d.w,
                o = d.o;
              if (w > len - 0.2) w = +(len - 0.2).toFixed(2);
              o = +Math.max(0, Math.min(len - w, o)).toFixed(2);
              if (w != d.w || Math.abs(o - d.o) > 1e-9) sh++;
              d.w = w;
              d.o = o;
            }
          };
          fx(S.doors);
          fx(S.wins);
          if (sh || rm)
            setFL(
              `${sh} opening${sh == 1 ? "" : "s"} resized, ${rm} removed (click to dismiss)`,
            );
        };
        ["applyEdge", "notch", "wallMove"].forEach((n) => {
          const f = window[n];
          window[n] = function (...a) {
            const r = f.apply(this, a);
            norm();
            return r;
          };
        });
        /* 8: Reset restores the defaults; the starting layout comes from the layout engine */
        $("rs").onclick = () => {
          if (
            hist.length &&
            !confirm("Reset everything to defaults? You can undo.")
          )
            return;
          const before = clone(S),
            base = clone(INIT);
          base.beds = 2;
          base.shape = "R";
          base.auto = true;
          base.opens = base.opens || [];
          RemoteEngine.run(
            "fresh",
            { state: RemoteEngine.plan(base), sb: RemoteEngine.sb(), beds: 2, shape: "R" },
            (r) => {
              ["mins", "porch", "land", "rates", "plot"].forEach((k) => (r[k] = clone(r[k])));
              hist.push(before);
              S = r;
              sel = null;
              selEdge = null;
              selO = null;
              selWall = null;
              V = null;
              draw();
            },
            "Could not reset just now. Your plan is unchanged.",
            "plan",
          );
        };
        /* 3: copy */
        $("cp").onclick = async () => {
          const t = $("js"),
            b = $("cp"),
            L = $("lj");
          if (L) L.open = true;
          t.select();
          let ok = 0,
            m = "Copied";
          try {
            await navigator.clipboard.writeText(t.value);
            ok = 1;
          } catch (e) {
            try {
              ok = document.execCommand("copy");
            } catch (_) {}
          }
          if (!ok) {
            m = "Copy failed: press Ctrl+C";
            t.focus();
            t.select();
          }
          b.textContent = m;
          setTimeout(() => (b.textContent = "Copy layout JSON"), 1800);
        };
        /* 4: IFC fallback has its own box, visible in 2D and 3D, never overwritten */
        window.ifcShow = (txt, m) => {
          let t = $("ifcTxt");
          if (!t) {
            const d = document.createElement("div");
            d.innerHTML =
              '<textarea id="ifcTxt" readonly style="width:100%;height:120px"></textarea><button id="ifcCp">Copy IFC</button>';
            $("exm").after(d);
            t = $("ifcTxt");
            $("ifcCp").onclick = async () => {
              t.select();
              try {
                await navigator.clipboard.writeText(t.value);
                $("ifcCp").textContent = "Copied";
              } catch (e) {
                try {
                  document.execCommand("copy");
                  $("ifcCp").textContent = "Copied";
                } catch (_) {
                  $("ifcCp").textContent = "Copy failed: press Ctrl+C";
                }
              }
              setTimeout(() => ($("ifcCp").textContent = "Copy IFC"), 1800);
            };
          }
          t.value = txt;
          t.parentNode.style.display = "";
          IK = key();
        };
        /* 1: never allow an empty plan; 17: add rooms inside the plot */
        $("ctl").addEventListener(
          "click",
          (e) => {
            const b = e.target.closest("button");
            if (b && /^rm-:/.test(b.dataset.a || "") && S.rooms.length <= 1) {
              e.stopImmediatePropagation();
              flash("Keep at least one room.");
            }
          },
          true,
        );
        const AR = addRoom;
        addRoom = function (k) {
          AR(k);
          const P = S.plot,
            r = S.rooms[S.rooms.length - 1];
          if (!P.on || !r) return;
          plotFix();
          const m = EAVE_W + 0.225,
            o = S.rooms.filter((q) => q !== r);
          for (let y = P.y + m; y + r.h + m <= P.y + P.d + 1e-6; y += 0.5)
            for (let x = P.x + m; x + r.w + m <= P.x + P.w + 1e-6; x += 0.5)
              if (
                !o.some(
                  (q) =>
                    x < q.x + q.w + 0.45 &&
                    q.x < x + r.w + 0.45 &&
                    y < q.y + q.h + 0.45 &&
                    q.y < y + r.h + 0.45,
                )
              ) {
                r.x = +x.toFixed(2);
                r.y = +y.toFixed(2);
                return;
              }
          setFL("New room does not fit on the plot.");
        };
        window.addEventListener("blur", () => (sp = 0));
        const D1 = draw;
        draw = function () {
          if (!S.rooms.length) {
            svg.innerHTML =
              '<text x="1" y="2" font-size=".5" fill="#444">No rooms. Add a room or press Reset.</text>';
            svg.setAttribute("viewBox", "0 0 12 4");
            return;
          }
          const fk2 = S.beds + S.shape;
          if (V) {
            const b = bb();
            if (
              fk != fk2 ||
              b.x0 < V.x ||
              b.y0 < V.y ||
              b.x1 > V.x + V.w ||
              b.y1 > V.y + V.h
            )
              V = null;
          }
          fk = fk2;
          D1();
          SB.classList.toggle("on", SM != "off");
          FB.classList.remove("on");
          if (IK && IK != key())
            $("exm").textContent = "Export is out of date: export again.";
          if (FL) {
            const w = $("warn");
            w.style.display = "";
            w.textContent = FL;
            w.style.cursor = "pointer";
            w.onclick = () => {
              FL = "";
              draw();
            };
          }
        };
        HINT.massing +=
          " Scroll or pinch to zoom, two fingers or middle-drag to pan, double-click to fit. Esc cancels, Ctrl+Z / Ctrl+Shift+Z undo / redo, arrow keys move the selected wall.";
        HINT.fen +=
          " Openings snap to the centre of the wall run, to its ends (keeping a solid return) and to equal gaps. Alt = free, Shift = flush door at the corner.";
        draw();
      })();