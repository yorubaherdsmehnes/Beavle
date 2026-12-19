/* 11-controls-and-checks.js - Inspector controls (ctl) and the massing checks (check). Classic script: shares global scope with the other engine files; load order matters. */
      function ctl() {
        const c = $("ctl");
        c.style.display = "";
        let h = "";
        if (mode == "massing") h += massPanels();
        if (mode == "fen") {
          const L = selO && (selO.k == "d" ? S.doors : S.wins),
            o = L && L[selO.i],
            r = sel && R(sel);
          h += o
            ? `<div class="m"><b>${selO.k == "d" ? "Door" : "Window"}</b> in ${R(o.r).name}, ${o.s} wall · ${o.w.toFixed(2)} m wide</div><div class="chips"><button data-a="w-">Narrower</button><button data-a="w+">Wider</button>${selO.k == "d" ? '<button data-a="flip">Flip hinge</button><button data-a="flipsw">Flip swing</button>' : '<button data-a="flip">Flip sash</button>'}<button data-a="ctr">Centre</button><button data-a="spc">Space evenly</button><button data-a="del">Delete</button></div>`
            : '<div class="m">No opening selected.</div>';
          h += r
            ? `<div class="m" style="margin-top:10px">Add to <b>${r.name}</b> on side <select id="sd">${"NESW"
                .split("")
                .map(
                  (s) => `<option ${s == sd ? "selected" : ""}>${s}</option>`,
                )
                .join(
                  "",
                )}</select> <button data-a="addw">+ Window</button> <button data-a="addd">+ Door</button></div>`
            : '<div class="m" style="margin-top:10px">Tap a room to add a door or window.</div>';
          h += facadePanel();
        }
        if (mode == "clad") {
          h +=
            `<div class="m">${selWall ? "Finish for " + R(selWall.slice(0, -1)).name + ", " + selWall.slice(-1) + " wall" : "No wall selected."}</div><div class="chips">` +
            MAT.map(
              ([n, k], i) =>
                `<button data-a="mat${i}" class="${selWall && (S.clad[selWall] || 0) == i ? "on" : ""}"><span class="sw" style="background:${k}"></span>${n}</button>`,
            ).join("") +
            `</div><div class="chips" style="margin-top:8px"><button data-a="all">Apply selected finish to all outer walls</button></div>`;
          const t = take(),
            sw = selWall && (S.clad[selWall] || 0);
          if (selWall)
            h += `<div class="m" style="margin-top:8px"><b>${BU[sw].n} build-up</b> (structure outward)<br>${BU[sw].stack}<br><i>Watch:</i> ${BU[sw].watch}</div>`;
          let tot = 0;
          h +=
            '<div style="margin-top:10px">' +
            Object.keys(t)
              .map((i) => {
                const cost = t[i][1] * (S.rates[i] || 0);
                tot += cost;
                return `<div class="row" style="align-items:center;flex-wrap:wrap"><span style="flex:1"><span class="sw" style="background:${MAT[i][1]}"></span>${MAT[i][0]}: ${t[i][0].toFixed(1)} m run · ${t[i][1].toFixed(1)} m²</span><span>₦<input type="number" data-rate="${i}" value="${S.rates[i] || 0}" style="width:84px"> /m² = ₦${Math.round(cost).toLocaleString("en-NG")}</span></div>`;
              })
              .join("") +
            `<div class="row"><b style="width:auto">Cladding total ₦${Math.round(tot).toLocaleString("en-NG")}</b></div><div class="m">Net of openings: ${WH().toFixed(1)} m wall height, doors 2.1 m, windows 1.2 m high. Rates are indicative placeholders: replace them with BEGiN rates. ${NOTE}</div></div>`;
        }
        c.innerHTML = h;
      }
      function check() {
        const rs = S.rooms,
          out = [],
          c = (k, t, g = "m") => out.push([k, t, g]);
        bad = new Set();
        for (let i = 0; i < rs.length; i++)
          for (let j = i + 1; j < rs.length; j++) {
            const a = rs[i],
              b = rs[j];
            if (
              a.x < b.x + b.w - 1e-6 &&
              b.x < a.x + a.w - 1e-6 &&
              a.y < b.y + b.h - 1e-6 &&
              b.y < a.y + a.h - 1e-6
            ) {
              bad.add(a.id);
              bad.add(b.id);
            }
          }
        c(
          !bad.size,
          bad.size ? "Rooms overlap (outlined red)" : "No overlapping rooms",
        );
        const n = (t) => rs.filter((r) => r.type == t).length;
        c(
          n("living") == 1 &&
            n("dining") == 1 &&
            n("kitchen") == 1 &&
            n("master-bedroom") == 1 &&
            n("bedroom") == S.beds - 1 &&
            n("bathroom") == S.beds + 1 &&
            n("corridor") == (S.beds == 3 ? 1 : 0),
          `Room count: living, dining, kitchen, master + ${S.beds - 1} bedroom${S.beds > 2 ? "s" : ""}, ${S.beds + 1} bathrooms${S.beds == 3 ? ", 1 lobby" : ""}`,
        );
        const x0 = Math.min(...rs.map((r) => r.x)),
          y0 = Math.min(...rs.map((r) => r.y)),
          x1 = Math.max(...rs.map((r) => r.x + r.w)),
          y1 = Math.max(...rs.map((r) => r.y + r.h)),
          SH = shape(),
          A = (x1 - x0 + 0.45) * (y1 - y0 + 0.45) - SH[1];
        const AT = TARGET[S.beds];
        c(
          Math.abs(A - AT) / AT <= 0.08,
          `Gross area ${isFt() ? Math.round(A * FT2_M2) + " ft²" : A.toFixed(1) + " m²"} (brief ~${isFt() ? Math.round(AT * FT2_M2) : AT} ±8%)`,
        );
        const M = rs.find((r) => T(r) == "master-bedroom"),
          B = rs.find((r) => T(r) == "bedroom"),
          BD = rs.filter((r) => T(r) == "bedroom");
        if (M)
          BD.forEach((B) => {
            const q = (M.w * M.h) / (B.w * B.h);
            c(
              Math.abs(q / 1.2 - 1) <= 0.03,
              `Master ÷ ${B.name} area ${q.toFixed(2)} (1.20 ±3%)`,
            );
          });
        if (0) {
        }
        const got = {},
          key = (a, b) => [a, b].sort().join("|"),
          gt = [];
        S.doors.forEach((d) => {
          const g = geo(d);
          if (!g || (g.other && isOpen(g.r, g.other))) return;
          const k = key(T(g.r), g.other ? T(g.other) : "outside");
          got[k] = (got[k] || 0) + 1;
          gt.push([g.r, g.other]);
        });
        const exp = {};
        [
          ["outside", "living"],
          ["living", "bathroom"],
          ["living", "kitchen"],
          ["living", "master-bedroom"],
          ["living", "bedroom"],
          ["master-bedroom", "bathroom"],
          ["bedroom", "bathroom"],
          ["kitchen", "outside"],
        ]
          .filter((q) => S.beds > 1 || !q.includes("bedroom"))
          .flatMap((q) =>
            S.beds == 3 && q[0] == "living" && q[1] == "bedroom"
              ? [
                  ["living", "corridor"],
                  ["corridor", "bedroom"],
                  ["corridor", "bedroom"],
                ]
              : S.beds == 3 && q[0] == "bedroom"
                ? [q, q]
                : [q],
          )
          .forEach(([a, b]) => (exp[key(a, b)] = (exp[key(a, b)] || 0) + 1));
        const miss = Object.keys(exp).filter((k) => got[k] != exp[k]),
          f = (k) => k.replace("|", " – ");
        {
          const mo = miss.filter(
            (k) => !(S.opens.includes(k) && (got[k] || 0) < (exp[k] || 0)),
          );
          miss.length = 0;
          mo.forEach((k) => miss.push(k));
        }
        if ((S.porch.on || (S.land && S.land.on)) && !entranceDoor())
          c(false, "No entrance door: add a door on an outer living-room wall");
        c(
          !miss.length,
          miss.length
            ? "Door flow off: " +
                miss
                  .map((k) =>
                    (got[k] || 0) > exp[k]
                      ? f(k) + " (extra)"
                      : f(k) + " (missing)",
                  )
                  .concat(
                    Object.keys(got)
                      .filter((k) => !exp[k])
                      .map((k) => f(k) + " (extra)"),
                  )
                  .join(", ")
            : "Door flow matches the brief",
          "f",
        );
        const wc = gt
          .map(([r, o]) =>
            o && T(r) == "bathroom" && T(o) == "living"
              ? r
              : T(r) == "living" && o && T(o) == "bathroom"
                ? o
                : null,
          )
          .find(Boolean);
        if (wc) {
          const s = Math.min(wc.w, wc.h);
          c(
            s >= 0.9 - 1e-6 && s <= 1 + 1e-6,
            `Visitors toilet short side ${uLen(s)} (${uNum(0.9)}–${uNum(1.0)})`,
          );
        } else
          c(false, "Visitors toilet: no bathroom opens off the living room");
        [M, ...BD].filter(Boolean).forEach((r) => {
          const k = new Set(S.wins.filter((w) => w.r == r.id).map((w) => w.s))
            .size;
          c(
            k >= 2,
            `${r.name} cross-ventilated (${k} wall${k == 1 ? "" : "s"} with windows)`,
            "f",
          );
        });
        const FA = facades(),
          TL = FA.N.l + FA.E.l + FA.S.l + FA.W.l,
          TG = FA.N.g + FA.E.g + FA.S.g + FA.W.g,
          EWg = FA.E.g + FA.W.g,
          wwr = TL ? TG / (TL * WH()) : 0,
          pc = (v) => (TG ? ((v / TG) * 100).toFixed(0) : 0);
        c(
          TG > 0 && EWg / TG <= 0.35,
          `East + west glazing ${pc(EWg)}% of total (max 35%; west ${pc(FA.W.g)}%)`,
          "f",
        );
        c(
          wwr >= 0.1 && wwr <= 0.25,
          `Window-to-wall ratio ${(wwr * 100).toFixed(1)}% (target 10-25%)`,
          "f",
        );
        {
          let tw = false;
          S.rooms.forEach((r) =>
            ["N", "E", "S", "W"].forEach((s) => {
              if (
                (S.clad[r.id + s] || 0) == 3 &&
                cmp(s) == "W" &&
                ext(r, s).length
              )
                tw = true;
            }),
          );
          c(
            !tw,
            tw
              ? "Timber slats on a west-facing wall (UV and moisture exposure)"
              : "No timber cladding on west-facing walls",
            "c",
          );
        }
        const un = undersized();
        c(
          !un.length,
          un.length
            ? "Below minimum: " +
                un
                  .map(
                    (u) =>
                      u.r.name +
                      " " +
                      Math.min(u.r.w, u.r.h).toFixed(2) +
                      " (min " +
                      u.m.toFixed(2) +
                      ")",
                  )
                  .join(", ")
            : "All rooms meet their minimum sizes",
        );
        c(SH[0] != "Complex", "Footprint: " + SH[0]);
        {
          const P = S.plot;
          if (P.on) {
            const e = eaves(),
              ok =
                Math.min(...e.rects.map((r) => r.x0)) >= P.x - 1e-6 &&
                Math.max(...e.rects.map((r) => r.x1)) <= P.x + P.w + 1e-6 &&
                Math.min(...e.rects.map((r) => r.z0)) >= P.y - 1e-6 &&
                Math.max(...e.rects.map((r) => r.z1)) <= P.y + P.d + 1e-6;
            c(
              ok,
              ok
                ? `House and eaves sit inside the ${P.w} × ${P.d} m plot`
                : `House or eaves cross the ${P.w} × ${P.d} m plot boundary (try Rotate 90° or move the plot)`,
            );
          }
        }
        const ew = TL ? (FA.E.l + FA.W.l) / TL : 0;
        c(
          ew <= 0.45,
          `East and west walls are ${(ew * 100).toFixed(1)}% of the exterior wall length (max 45%)`,
        );
        {
          const dn = S.rooms.find((r) => r.type == "dining"),
            lv = S.rooms.find((r) => r.type == "living");
          if (dn && lv) {
            const o = isOpen(dn, lv);
            c(
              o,
              o
                ? "Living and dining are open-plan (no wall)"
                : "Dining does not touch the living room, so its wall cannot be removed",
            );
          }
        }
        return out;
      }