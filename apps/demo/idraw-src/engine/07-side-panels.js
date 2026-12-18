/* 07-side-panels.js - Wall panel, UI sync, built area, facade and orientation panels. Classic script: shares global scope with the other engine files; load order matters. */
      function wallPanel() {
        let h = `<details data-s="walls"${open.walls ? " open" : ""}><summary><b>Wall lines</b> · drag to move</summary>`;
        const r = selEdge && R(selEdge.id);
        if (r) {
          const s = selEdge.m.toUpperCase(),
            o = otherAt(r, s),
            L = G(r, s, 0)[6],
            auto =
              o &&
              ((o.type == "living" && r.type == "dining") ||
                (o.type == "dining" && r.type == "living")),
            op = o && isOpen(r, o);
          h +=
            `<div class="m" style="margin-top:8px">Selected: <b>${r.name}</b>, ${{ N: "north", E: "east", S: "south", W: "west" }[s]} wall · ${L.toFixed(2)} m${o ? " · shared with <b>" + o.name + "</b>" : " · outer wall"}</div>` +
            (o && !auto
              ? `<div class="chips"><button data-a="opn">${op ? "Close wall" : "Open wall"}</button></div>`
              : auto
                ? '<div class="m">Walls between living and dining are always removed.</div>'
                : "");
        }
        return (
          h +
          `<div class="m">Drag a blue wall line to move the whole straight run of wall; the rooms joined to it stretch with it, so nothing comes loose. Hold Alt or Shift as you start the drag to move only this room's wall (makes a step). Arrow keys move the selected wall 50 mm (Shift 0.5 m). Rooms themselves cannot be moved.</div></details>`
        );
      }
      function uiSync() {
        $("ttl").textContent = {
          1: "1-Bed Bungalow",
          2: "2-Bed Bungalow",
          3: "T03 · 3-Bed Bungalow",
        }[S.beds];
        $("mst").textContent = "Multi: " + (msel ? "on" : "off");
        $("mst").classList.toggle("on", msel);
        $("msn").textContent =
          sels.length > 1 ? sels.length + " rooms selected" : "";
        document
          .querySelectorAll("#vw button")
          .forEach(
            (x) =>
              x.dataset.w &&
              x.classList.toggle("on", (x.dataset.w == "3d") == view3d),
          );
        document
          .querySelectorAll("#bd button")
          .forEach((x) => x.classList.toggle("on", +x.dataset.b == S.beds));
        const av = avail(S.beds);
        document.querySelectorAll("#sh button").forEach((x) => {
          x.classList.toggle("on", x.dataset.p == S.shape);
          x.disabled = !av.includes(x.dataset.p);
        });
        $("au").textContent = "Suggest size: " + (S.auto ? "on" : "off");
        document
          .querySelectorAll("#un button")
          .forEach((x) => x.classList.toggle("on", x.dataset.u == UNIT));
        $("sg").textContent =
          `Target ~${isFt() ? Math.round(TARGET[S.beds] * FT2_M2) + " ft²" : TARGET[S.beds] + " m²"} · ${(() => { const lv = S.rooms.find((r) => r.type == "living"); return lv ? (S.auto !== false ? "living " : "living width ") + uLen(lv.w, 1) + (S.auto !== false ? " wide" : " (Suggest size is off)") : ""; })()}` +
          (S.beds == 3
            ? " · 3-bed: T or L only"
            : S.beds == 1
              ? " · U needs 2+ bedrooms"
              : "");
      }
      /* Total built area in m2 = house (outside wall faces, minus any notched corner) + porch.
         One figure for the plan info line, the Plot panel row and the Total built area field, so all three always agree. */
      function builtArea() {
        const b = bb(1);
        return (b.x1 - b.x0) * (b.y1 - b.y0) - shape()[1] + porchA();
      }
      /* "916 ft²" or "85.2 m²" */
      const uAreaTxt = (a, dp) =>
        isFt() ? Math.round(a * FT2_M2).toLocaleString("en-US") + " ft²" : a.toFixed(dp == null ? 1 : dp) + " m²";
      function szUpd() {
        if (!$("sz")) return;
        if ($("ba")) $("ba").textContent = uAreaTxt(builtArea());
        const rs = S.rooms,
          x0 = Math.min(...rs.map((r) => r.x)),
          y0 = Math.min(...rs.map((r) => r.y)),
          x1 = Math.max(...rs.map((r) => r.x + r.w)),
          y1 = Math.max(...rs.map((r) => r.y + r.h)),
          W = x1 - x0 + 0.45,
          D = y1 - y0 + 0.45,
          sh = shape();
        $("sz").textContent =
          `Outside ${uNum(W)} × ${uNum(D)} ${uName()} · total built ${uAreaTxt(builtArea())} · footprint ${sh[0]}${porchA() ? " · porch " + porchA().toFixed(1) + " m²" : ""} · eaves ${EAVE_W} m`;
      }
      const WH = () => S.wh || 3.2;
      const BEAR = { N: 0, E: 90, S: 180, W: 270 },
        CL = { 0: "N", 90: "E", 180: "S", 270: "W" },
        cmp = (s) => CL[(BEAR[s] + BEAR[S.facing || "S"] + 180) % 360];
      const BU = [
        {
          n: "Render & paint",
          stack:
            "225 mm sandcrete block, 2-coat cement-sand render, primer, exterior emulsion",
          watch:
            "Hairline cracking and algae in heavy rain: use mesh at block and column joints and a breathable finish.",
        },
        {
          n: "Face brick",
          stack:
            "225 mm sandcrete block, drained cavity with weep holes, brick veneer on wall ties",
          watch:
            "Weight and detailing at openings: flashings and weep holes at sills, heads and base.",
        },
        {
          n: "Natural stone",
          stack:
            "225 mm sandcrete block, weather barrier, stainless anchors on adjustable brackets, ventilated cavity, stone or porcelain panels",
          watch:
            "Heavy, so the substructure must be designed for it; cost; staining on some stones.",
        },
        {
          n: "Timber slats",
          stack:
            "225 mm sandcrete block, weather barrier, treated battens (ventilated cavity), thermally modified timber or composite slats",
          watch:
            "Moisture, UV fading and insect attack: avoid on west walls and plan maintenance.",
        },
        {
          n: "Aluminium panel",
          stack:
            "225 mm sandcrete block, weather barrier, aluminium or galvanised sub-frame (optional continuous insulation), ventilated cavity, aluminium or ACP panels",
          watch:
            "Thermal expansion and denting; verify the fire rating of any ACP core; coat for coastal air.",
        },
      ];
      const NOTE =
        "Specify corrosion-resistant fixings (stainless or hot-dip galvanised), flashings at every opening and roof junction, and access for cleaning.";
      function facades() {
        const f = {
          N: { l: 0, g: 0 },
          E: { l: 0, g: 0 },
          S: { l: 0, g: 0 },
          W: { l: 0, g: 0 },
        };
        S.rooms.forEach((r) =>
          ["N", "E", "S", "W"].forEach((s) => {
            const iv = ext(r, s);
            if (!iv.length) return;
            const c = cmp(s);
            iv.forEach(([a, b]) => (f[c].l += b - a));
            S.wins.forEach((w) => {
              if (w.r == r.id && w.s == s) {
                const m = w.o + w.w / 2;
                if (iv.some(([a, b]) => m >= a && m <= b)) f[c].g += w.w * 1.2;
              }
            });
          }),
        );
        return f;
      }
      function facadePanel() {
        const f = facades(),
          SD = {
            N: "horizontal overhangs",
            S: "horizontal overhangs",
            E: "vertical fins or louvres",
            W: "vertical fins or louvres",
          },
          NM2 = { N: "North", E: "East", S: "South", W: "West" };
        return (
          '<div style="margin-top:10px"><div class="m"><b>Facade summary</b> · front faces ' +
          (S.facing || "S") +
          "</div>" +
          ["N", "E", "S", "W"]
            .map((c) => {
              const a = f[c].l * WH(),
                p = a ? (f[c].g / a) * 100 : 0;
              return `<div class="row"><span>${NM2[c]}: ${f[c].l.toFixed(1)} m wall · ${f[c].g.toFixed(1)} m² glass · ${p.toFixed(0)}% · shade with ${SD[c]}</span></div>`;
            })
            .join("") +
          '<div class="m">Glass area assumes 1.2 m high windows and a ' +
          WH().toFixed(1) +
          " m wall height.</div></div>"
        );
      }
      function orientPanel() {
        return (
          `<details data-s="orient"${open.orient ? " open" : ""}><summary><b>Orientation</b> · front faces ${S.facing || "S"}</summary><div class="m" style="margin-top:6px">The entrance wall of the plan faces:</div><div class="chips">` +
          ["N", "E", "S", "W"]
            .map(
              (c) =>
                `<button data-a="fc:${c}" class="${(S.facing || "S") == c ? "on" : ""}">${c}</button>`,
            )
            .join("") +
          `</div><div class="m">The red arrow on the plan points north. Long facades should face north and south.</div></details>`
        );
      }
