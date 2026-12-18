/* 10-plan-draw.js - draw(): the 2D plan renderer. Classic script: shares global scope with the other engine files; load order matters. */
      function draw() {
        S.unit = UNIT;
        plotFix();
        sels = sels.filter((id) => R(id));
        if (sel && !R(sel)) sel = null;
        if (!msel) {
          if (!sel) sels = [];
          else if (!(sels.includes(sel) && sels.length > 1)) sels = [sel];
        } else if (sel && !sels.includes(sel)) sels.push(sel);
        const rs = S.rooms,
          x0 = Math.min(...rs.map((r) => r.x)),
          y0 = Math.min(...rs.map((r) => r.y)),
          x1 = Math.max(...rs.map((r) => r.x + r.w)),
          y1 = Math.max(...rs.map((r) => r.y + r.h));
        const res = check(),
          rm = mode == "massing" ? "sel" : mode == "fen" ? "pick" : "",
          un = undersized(),
          UN = new Set(un.map((u) => u.r.id)),
          pr = porchRect();
        const ev = eaves();
        let h =
          planBg() +
          `<g pointer-events="none"><g fill="none" stroke="none">` +
          ev.rects
            .map(
              (r) =>
                `<rect x="${r.x0}" y="${r.z0}" width="${(r.x1 - r.x0).toFixed(3)}" height="${(r.z1 - r.z0).toFixed(3)}"/>`,
            )
            .join("") +
          `</g><path fill="none" stroke="#8a7a5a" stroke-width=".04" stroke-dasharray=".25 .12" d="${ev.edges.map((e) => `M${e.x0} ${e.z0}L${e.x1} ${e.z1}`).join("")}"/><text x="${(x0 + x1) / 2}" y="${y0 - 0.225 - 0.28}" text-anchor="middle" font-size=".2" font-family="sans-serif" fill="#6b5b3a">roof eaves ${EAVE_W.toFixed(1)} m</text></g>`;
        {
          /* Walls: every room gets a half-wall (.075) margin, so two rooms that face each other across a .15 gap meet in the middle (with a hair of overlap so no seam shows);
             full .225 exterior walls are added only along the stretches that really face outside. No stubs, no stepped corners. */
          const WI = 0.085,
            WE = 0.225,
            wall = (x0, y0, x1, y1) =>
              `<rect x="${Math.min(x0, x1)}" y="${Math.min(y0, y1)}" width="${Math.abs(x1 - x0)}" height="${Math.abs(y1 - y0)}" fill="#2b2b2b"/>`,
            ivs = (r, s) => ext(r, s).filter(([a, b]) => b - a > 0.2),
            touch = (r, s, atEnd) =>
              ivs(r, s).some(([a, b]) =>
                atEnd ? b >= G(r, s, 0)[6] - 1e-6 : a <= 1e-6,
              ),
            /* the two walls that meet the start / end of a side: [side, atEnd] */
            nb = {
              N: [["W", 0], ["E", 0]],
              S: [["W", 1], ["E", 1]],
              W: [["N", 0], ["S", 0]],
              E: [["N", 1], ["S", 1]],
            };
          rs.forEach((r) => {
            h += wall(r.x - WI, r.y - WI, r.x + r.w + WI, r.y + r.h + WI);
            ["N", "E", "S", "W"].forEach((sd) => {
              const g = G(r, sd, 0),
                [c0, c1] = nb[sd].map(([s2, e2]) => (touch(r, s2, !!e2) ? WE : WI));
              ivs(r, sd).forEach(([a, b]) => {
                const ca = a <= 1e-6 ? c0 : 0,
                  cb = b >= g[6] - 1e-6 ? c1 : 0,
                  ax = g[0] + g[2] * (a - ca),
                  ay = g[1] + g[3] * (a - ca),
                  bx = g[0] + g[2] * (b + cb),
                  by = g[1] + g[3] * (b + cb);
                h += wall(ax, ay, bx - g[4] * WE, by - g[5] * WE);
              });
            });
          });
        }
        if (pr && !MOBILE_EMBED) {
          const pp = porchPoly();
          h += `<polygon pointer-events="none" points="${pp.pts.map((a) => a[0].toFixed(3) + "," + a[1].toFixed(3)).join(" ")}" fill="#efe8dc" stroke="#8a7a5a" stroke-width=".05" stroke-dasharray=".2 .1"/><g pointer-events="none" text-anchor="middle" font-family="sans-serif"><text x="${pr.x + pr.w / 2}" y="${pr.y + pr.h / 2}" font-size=".26" font-weight="600" fill="#6b5b3a">Front porch</text><text x="${pr.x + pr.w / 2}" y="${pr.y + pr.h / 2 + 0.28}" font-size=".18" fill="#8a7a5a">${porchA().toFixed(1)} m²</text></g>`;
        }
        rs.forEach(
          (r) =>
            (h += `<rect data-id="${r.id}" data-m="${rm}" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${Z[r.type]}" style="cursor:${rm == "move" ? "move" : "pointer"}"/>`),
        );
        for (let i = 0; i < rs.length; i++)
          for (let j = i + 1; j < rs.length; j++) {
            const f = adj(rs[i], rs[j]);
            if (f && isOpen(rs[i], rs[j]))
              {
                const ex = f.w < f.h ? 0.02 : 0,
                  ey = f.w < f.h ? 0 : 0.02;
                h += `<rect pointer-events="none" x="${f.x - ex}" y="${f.y - ey}" width="${f.w + 2 * ex}" height="${f.h + 2 * ey}" fill="${Z[rs[i].type]}"/>`;
              }
          }
        rs.forEach((r) => {
          const n = r.w < 2,
            cx = r.x + r.w / 2,
            cy = r.y + r.h / 2;
          const fs = Math.min(n ? 0.27 : 0.3, (r.w - 0.2) / (r.name.length * 0.56));
          h += `<g pointer-events="none" text-anchor="middle" font-family="sans-serif"><text x="${cx}" y="${cy}" font-size="${fs}" font-weight="600" fill="${bad.has(r.id) ? "#8f2a1f" : UN.has(r.id) ? "#8a5a12" : "#111"}">${r.name}</text><text x="${cx}" y="${cy + 0.3}" font-size="${n ? 0.17 : 0.2}" fill="#555">${uNum(r.w)}×${uNum(r.h)}</text></g>`;
        });
        /* Warnings: an inset dashed outline in the warning colour, a faint tint and a corner badge with "!". Amber = below minimum size, crimson = fails a check. Never drawn as a full-room box, so it cannot be mistaken for a selection. */
        rs.forEach((r) => {
          const isBad = bad.has(r.id);
          if (!isBad && !UN.has(r.id)) return;
          const c = isBad ? "#b3261e" : "#c28a1a",
            bx0 = r.x + 0.16,
            by0 = r.y + 0.16;
          h += `<g pointer-events="none"><rect x="${r.x + 0.1}" y="${r.y + 0.1}" width="${Math.max(0, r.w - 0.2)}" height="${Math.max(0, r.h - 0.2)}" fill="${c}" fill-opacity=".06" stroke="${c}" stroke-width=".03" stroke-dasharray=".14 .1"/><circle cx="${bx0 + 0.15}" cy="${by0 + 0.15}" r=".15" fill="${c}"/><text x="${bx0 + 0.15}" y="${by0 + 0.21}" font-size=".2" font-weight="800" fill="#fff" text-anchor="middle" font-family="sans-serif">!</text></g>`;
        });
        if (mode == "clad")
          rs.forEach((r) =>
            ["N", "E", "S", "W"].forEach((s) => {
              const k = r.id + s,
                g = G(r, s, 0),
                sl = selWall == k;
              ext(r, s).forEach(([a, b]) => {
                h += bx(
                  [
                    g[0] + g[2] * a,
                    g[0] + g[2] * b,
                    g[0] + g[2] * a - g[4] * 0.45,
                    g[0] + g[2] * b - g[4] * 0.45,
                  ],
                  [
                    g[1] + g[3] * a,
                    g[1] + g[3] * b,
                    g[1] + g[3] * a - g[5] * 0.45,
                    g[1] + g[3] * b - g[5] * 0.45,
                  ],
                  MAT[S.clad[k] || 0][1],
                  `data-m="wall" data-k="${k}" stroke="${sl ? "#1e3a5f" : "#555"}" stroke-width="${sl ? 0.08 : 0.02}" style="cursor:pointer"`,
                );
              });
            }),
          );
        const gap = (g, th, fill, ex) =>
          bx(
            [
              g.x,
              g.x + g.tx * g.w,
              g.x - g.nx * th,
              g.x + g.tx * g.w - g.nx * th,
            ],
            [
              g.y,
              g.y + g.ty * g.w,
              g.y - g.ny * th,
              g.y + g.ty * g.w - g.ny * th,
            ],
            fill,
            ex,
          );
        const hit = (g, th, k, i) => {
          if (mode != "fen") return "";
          const sl = selO && selO.k == k && selO.i == i;
          return `<circle data-m="open" data-k="${k}" data-i="${i}" cx="${g.x + (g.tx * g.w) / 2 - (g.nx * th) / 2}" cy="${g.y + (g.ty * g.w) / 2 - (g.ny * th) / 2}" r=".45" fill="#1e3a5f" fill-opacity="${sl ? 0.35 : 0.12}" stroke="${sl ? "#1e3a5f" : "none"}" stroke-width=".06" style="cursor:pointer"/>`;
        };
        S.wins.forEach((d, i) => {
          const g = geo(d);
          if (!g || (g.other && isOpen(g.r, g.other))) return;
          const th = g.other ? 0.15 : 0.225;
          const P = [g.x, g.y],
            Q = [g.x + g.tx * g.w, g.y + g.ty * g.w],
            Hn = d.h ? Q : P,
            Fr = d.h ? P : Q;
          h +=
            gap(g, th, "#fff", 'pointer-events="none"') +
            `<line pointer-events="none" x1="${P[0] - g.nx * th * 0.5}" y1="${P[1] - g.ny * th * 0.5}" x2="${Q[0] - g.nx * th * 0.5}" y2="${Q[1] - g.ny * th * 0.5}" stroke="#f97316" stroke-width=".06"/>` +
            hit(g, th, "w", i);
        });
        S.doors.forEach((d, i) => {
          const g = geo(d);
          if (!g || (g.other && isOpen(g.r, g.other))) return;
          const th = g.other ? 0.15 : 0.225;
          h += gap(g, th, "#fff", 'pointer-events="none"');
          const w = g.w,
            P = [g.x, g.y],
            Q = [g.x + g.tx * w, g.y + g.ty * w],
            H = d.h ? Q : P,
            O = d.h ? P : Q,
            sg = d.f ? -1 : 1,
            /* Leaf drawn open at 45 degrees; the swing arc runs from the closed position and carries on a few degrees past the leaf tip, so the two just overlap. */
            ux = (O[0] - H[0]) / w,
            uy = (O[1] - H[1]) / w,
            vx = g.nx * sg,
            vy = g.ny * sg,
            at = (deg) => {
              const a = (deg * Math.PI) / 180;
              return [H[0] + w * (Math.cos(a) * ux + Math.sin(a) * vx), H[1] + w * (Math.cos(a) * uy + Math.sin(a) * vy)];
            },
            L = at(45),
            E = at(45 + 7),
            sw = ux * vy - uy * vx > 0 ? 1 : 0;
          h +=
            `<g pointer-events="none" fill="none" stroke="#222"><line x1="${H[0]}" y1="${H[1]}" x2="${L[0]}" y2="${L[1]}" stroke-width=".04"/><path d="M ${O[0]} ${O[1]} A ${w} ${w} 0 0 ${sw} ${E[0]} ${E[1]}" stroke-width=".02"/></g>` +
            hit(g, th, "d", i);
        });
        sels.forEach((id) => {
          const r = R(id);
          if (r && id != sel && mode != "clad" && !(selEdge && mode == "massing" && wallMode))
            h += `<rect pointer-events="none" x="${r.x + 0.1}" y="${r.y + 0.1}" width="${r.w - 0.2}" height="${r.h - 0.2}" rx=".04" fill="#b8532f" fill-opacity=".07" stroke="#b8532f" stroke-opacity=".55" stroke-width=".03"/>`;
        });
        if (sel && R(sel) && mode != "clad" && !(selEdge && mode == "massing" && wallMode)) {
          const r = R(sel);
          h += `<rect pointer-events="none" x="${r.x + 0.1}" y="${r.y + 0.1}" width="${r.w - 0.2}" height="${r.h - 0.2}" rx=".04" fill="#b8532f" fill-opacity=".07" stroke="#b8532f" stroke-width=".045"/>`;
          if (false)
            [
              ["n", r.x + r.w / 2, r.y],
              ["s", r.x + r.w / 2, r.y + r.h],
              ["w", r.x, r.y + r.h / 2],
              ["e", r.x + r.w, r.y + r.h / 2],
            ].forEach(
              ([m, x, y]) =>
                (h += `<circle data-id="${sel}" data-m="${m}" cx="${x}" cy="${y}" r=".42" fill="#1e3a5f" fill-opacity=".9" stroke="#fff" stroke-width=".07"/>`),
            );
        }
        if (mode == "massing" && wallMode)
          rs.forEach((r) =>
            ["N", "E", "S", "W"].forEach((s) => {
              const g = G(r, s, 0),
                L = g[6],
                m = s.toLowerCase(),
                sl = selEdge && selEdge.id == r.id && selEdge.m == m,
                at = `data-id="${r.id}" data-m="${m}" x1="${g[0]}" y1="${g[1]}" x2="${g[0] + g[2] * L}" y2="${g[1] + g[3] * L}"`;
              if (sl) {
                const ex = g[0] + g[2] * L,
                  ey = g[1] + g[3] * L,
                  mx = (g[0] + ex) / 2 - g[4] * 0.5,
                  my = (g[1] + ey) / 2 - g[5] * 0.5,
                  tx = -g[3] * 0.2,
                  ty = g[2] * 0.2,
                  linked = !(window.FREE && FREE.single),
                  gm = linked ? grp(selEdge.id, selEdge.m, true, false) : [],
                  nOther = Math.max(0, gm.filter((q) => !(q.id == r.id && q.s == s.toUpperCase())).length),
                  lab = uLen(L) + (linked && nOther ? "  +" + nOther + " joined" : ""),
                  lw = lab.length * 0.125 + 0.36;
                h += `<g pointer-events="none"><line x1="${g[0]}" y1="${g[1]}" x2="${ex}" y2="${ey}" stroke="#1e3a5f" stroke-opacity=".28" stroke-width=".3" stroke-linecap="butt"/><line x1="${g[0]}" y1="${g[1]}" x2="${ex}" y2="${ey}" stroke="#1e3a5f" stroke-width=".07" stroke-linecap="butt"/><line x1="${g[0] - tx}" y1="${g[1] - ty}" x2="${g[0] + tx}" y2="${g[1] + ty}" stroke="#1e3a5f" stroke-width=".05"/><line x1="${ex - tx}" y1="${ey - ty}" x2="${ex + tx}" y2="${ey + ty}" stroke="#1e3a5f" stroke-width=".05"/><rect x="${mx - lw / 2}" y="${my - 0.15}" width="${lw}" height=".3" rx=".15" fill="#1e3a5f"/><text x="${mx}" y="${my + 0.07}" font-size=".19" font-weight="600" fill="#fffdf6" text-anchor="middle" font-family="sans-serif">${lab}</text></g>`;
                              if (linked)
                  gm.forEach((q) => {
                    if (q.id == r.id && q.s == s.toUpperCase()) return;
                    const hz = q.s == "N" || q.s == "S",
                      x1 = hz ? q.a : q.p, x2 = hz ? q.b : q.p, y1 = hz ? q.p : q.a, y2 = hz ? q.p : q.b;
                    h += `<g pointer-events="none"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#c2410c" stroke-opacity=".22" stroke-width=".3" stroke-linecap="butt"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#c2410c" stroke-width=".07" stroke-dasharray=".22 .12" stroke-linecap="butt"/></g>`;
                  });
              } else h += `<line pointer-events="none" ${at} stroke="#1e3a5f" stroke-opacity=".22" stroke-width=".025" stroke-dasharray=".1 .1"/>`;
              h += `<line ${at} stroke="transparent" stroke-width=".6" style="cursor:${s == "N" || s == "S" ? "ns-resize" : "ew-resize"}"/>`;
            }),
          );
        {
          /* North arrow: a large dial with a filled needle (north half red, south half grey) and a bold N above it. */
          const o = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] },
            v = o[["N", "E", "S", "W"].find((s) => cmp(s) == "N")],
            R0 = 0.7,
            vb4 = vbox(),
            cx = vb4[0] + Math.max(vb4[2] - vb4[0], 13) - R0 - 0.35,
            cy = vb4[1] + R0 + 0.65,
            px = -v[1],
            py = v[0],
            f = (a, b) => (a).toFixed(3) + "," + (b).toFixed(3),
            tip = [cx + v[0] * 0.58, cy + v[1] * 0.58],
            tail = [cx - v[0] * 0.58, cy - v[1] * 0.58],
            lf = [cx + px * 0.22, cy + py * 0.22],
            rt = [cx - px * 0.22, cy - py * 0.22],
            lx = cx + v[0] * (R0 + 0.22),
            ly = cy + v[1] * (R0 + 0.22);
          h += `<g class="north-arrow" pointer-events="none" font-family="sans-serif"><circle cx="${cx}" cy="${cy}" r="${R0}" fill="#fff" stroke="#b8532f" stroke-width=".09"/><circle cx="${cx}" cy="${cy}" r="${R0 - 0.14}" fill="none" stroke="#e5b4b4" stroke-width=".03"/><polygon points="${f(tip[0], tip[1])} ${f(lf[0], lf[1])} ${f(rt[0], rt[1])}" fill="#b8532f"/><polygon points="${f(tail[0], tail[1])} ${f(lf[0], lf[1])} ${f(rt[0], rt[1])}" fill="#9ca3af"/><circle cx="${cx}" cy="${cy}" r=".06" fill="#fff"/><text x="${lx}" y="${ly + 0.17}" font-size=".5" font-weight="800" fill="#b8532f" text-anchor="middle">N</text></g>`;
          /* On screen the arrow is fixed top right (#north-fixed). The copy inside the SVG stays for exports. */
          {
            const nf = document.getElementById("north-fixed"),
              nd = nf && nf.querySelector(".nf-needle");
            if (nf && nd) {
              nf.style.display = view3d ? "none" : "";
              nd.setAttribute("transform", `rotate(${((Math.atan2(v[0], -v[1]) * 180) / Math.PI).toFixed(1)})`);
            }
          }
        }
        if (showDim) h += dimsSvg();
        svg.innerHTML = h;
        if (!drag) {
          const [a, b, c, d] = vbox();
          svg.setAttribute(
            "viewBox",
            `${a} ${b} ${Math.max(c - a, 13)} ${Math.max(d - b, 8)}`,
          );
        }
        const wn = $("warn");
        if (un.length) {
          wn.style.display = "";
          wn.innerHTML =
            `<div class="wn-h"><i>!</i>Below minimum size</div>` +
            un
              .map(
                (u) =>
                  `<div class="wn-i"><b>${u.r.name}</b><span>${uLen(Math.min(u.r.w, u.r.h))}</span><em>min ${uNum(u.m)}</em></div>`,
              )
              .join("");
        } else wn.style.display = "none";
        if (un.some((u) => !prevUn.has(u.r.id)) && navigator.vibrate) {
          try {
            navigator.vibrate(40);
          } catch (e) {}
        }
        prevUn = new Set(un.map((u) => u.r.id));
        $("bk").disabled = !hist.length;
        $("bk").style.display = "";
        document
          .querySelectorAll(".tabs button")
          .forEach((b) => b.classList.toggle("on", b.dataset.t == mode));
        $("hint").textContent = view3d
          ? {
              massing:
                "3D: drag the background to orbit. Tap a room to select it. Move walls in the 2D plan.",
              fen: "3D: tap a window or door (it highlights) and drag it along its wall. Tap a room to add openings.",
              clad: "3D: tap an outer wall, then choose its finish.",
            }[mode]
          : HINT[mode];
        uiSync();
        $("lkw").style.display = "none";
        $("chk").parentNode.style.display = "";
        const sh = res.filter(
            (a) => a[2] == { massing: "m", fen: "f", clad: "c" }[mode],
          ),
          ok = sh.filter((a) => a[0]).length;
        $("chk").innerHTML =
          `<div class="m">${ok} of ${sh.length} ${{ massing: "massing", fen: "fenestration", clad: "cladding" }[mode]} checks pass</div>` +
          sh
            .map(
              ([k, t]) =>
                `<div class="row ${k ? "ok" : "no"}"><b>${k ? "✓" : "✗"}</b><span>${t}</span></div>`,
            )
            .join("");
        if (!drag) ctl();
        szUpd();
        if (view3d) render3d();
        {
          const ed = !view3d;
          $("ctl").style.display = ed ? "" : "none";
          $("msr").style.display = "none";
          $("lkw").style.display = "none";
          document.querySelector(".tabs").style.display = ed ? "" : "none";
          if (!ed)
            $("hint").textContent =
              "3D view is view-only: drag to orbit, scroll to zoom. External shows the outside; Internal is a cutaway of the rooms. Switch to the 2D plan to edit.";
          document.querySelector("#vw [data-g=grid]").textContent =
            "Grid: " + (showGrid ? "on" : "off");
          document.querySelector("#vw [data-g=dim]").textContent =
            "Dims: " + (showDim ? "on" : "off");
          document
            .querySelectorAll("#vw [data-g]")
            .forEach((x) =>
              x.classList.toggle(
                "on",
                x.dataset.g == "grid" ? showGrid : showDim,
              ),
            );
        }
        const OSL = openingSchedule();
        $("js").value = JSON.stringify(
          {
            rooms: rs.map((r) => ({
              name: r.name,
              type: r.type,
              storey: 0,
              x: +r.x.toFixed(2),
              y: +r.y.toFixed(2),
              dxM: +r.w.toFixed(2),
              dyM: +r.h.toFixed(2),
            })),
            openings: [
              ...S.doors.map((d, i) => ({ ...d, kind: "door", i })),
              ...S.wins.map((d, i) => ({ ...d, kind: "window", i })),
            ]
              .filter((d) => OSL.byKey[d.kind + ":" + d.i])
              .map((d) => {
                const w = OSL.byKey[d.kind + ":" + d.i];
                return {
                  mark: w.mark,
                  type: w.type,
                  room: R(d.r).name,
                  side: d.s,
                  facing: w.facing,
                  offsetM: +d.o.toFixed(2),
                  widthM: d.w,
                  heightM: w.heightM,
                  sillM: w.sillM,
                  leadsTo: w.leadsTo,
                  kind: d.kind,
                  ...(d.h ? { hinge: "end" } : {}),
                  ...(d.f ? { swing: "reversed" } : {}),
                  ...(d.fl ? { flush: true } : {}),
                  ...(w.underPorch ? { underPorch: true } : {}),
                };
              }),
            cladding: Object.entries(S.clad)
              .filter(([k]) => R(k.slice(0, -1)))
              .map(([k, v]) => ({
                room: R(k.slice(0, -1)).name,
                side: k.slice(-1),
                finish: MAT[v][0],
              })),
            bedrooms: S.beds,
            porch: pr
              ? {
                  shape: S.porch.shape || "R",
                  widthM: +pr.w.toFixed(2),
                  depthM: S.porch.d,
                  areaM2: +porchA().toFixed(2),
                  columns: porchPoly().cols.length,
                }
              : null,
            eaves: {
              overhangWidthM: EAVE_W,
              heightM: EAVE_H,
              includesPorch: !!pr,
            },
          },
          null,
          1,
        );
      }