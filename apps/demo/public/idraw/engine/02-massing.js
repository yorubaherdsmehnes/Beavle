/* 02-massing.js - Massing panels, bounding box and plot fitting. Classic script: shares global scope with the other engine files; load order matters. */
      function massPanels() {
        const rs = S.rooms,
          st = (k) => (open[k] ? " open" : ""),
          TY = [
            ["living", "Living"],
            ["dining", "Dining"],
            ["kitchen", "Kitchen"],
            ["master-bedroom", "Master bedroom"],
            ["bedroom", "Bedroom"],
            ["bathroom", "Bathroom"],
            ["corridor", "Corridor"],
            ["study", "Study"],
          ],
          BR = {
            living: 1,
            dining: 1,
            kitchen: 1,
            "master-bedroom": 1,
            bedroom: S.beds - 1,
            bathroom: S.beds + 1,
            corridor: S.beds == 3 ? 1 : 0,
          },
          MN = [
            ["living", "Living"],
            ["dining", "Dining"],
            ["kitchen", "Kitchen"],
            ["master-bedroom", "Master bedroom"],
            ["bedroom", "Bedroom"],
            ["bathroom", "Bath (Ensuite)"],
            ["guest-wc", "Guest WC"],
            ["corridor", "Corridor"],
            ["study", "Study"],
          ];
        let h =
          `<details data-s="size"${st("size")}><summary><b>Building size &amp; shape</b></summary><div id="sz" class="m" style="margin:6px 0"></div><div class="m">Move an outer wall by 0.3 m (+ grows the building):</div><div class="chips">` +
          ["N", "E", "S", "W"]
            .map(
              (s) =>
                `<span>${s} wall <button data-a="sz:${s}:-">−</button> <button data-a="sz:${s}:+">+</button></span>`,
            )
            .join("") +
          `</div><div class="m" style="margin-top:8px">Notch a corner (shortens that corner room by 1.2 m to make an L):</div><div class="chips">` +
          ["NE", "NW", "SE", "SW"]
            .map((c) => `<button data-a="ntc:${c}">${c}</button>`)
            .join("") +
          `</div></details>`;
        h +=
          `<details data-s="rooms"${st("rooms")}><summary><b>Number of rooms</b> · ${rs.length}</summary>` +
          TY.map(([k, n]) => {
            const c = rs.filter((r) => r.type == k).length;
            return `<div class="row" style="align-items:center"><span style="flex:1">${n} <span class="m">${BR[k] != null ? "(brief " + BR[k] + ")" : ""}</span></span><button data-a="rm-:${k}">−</button><b style="width:28px;text-align:center">${c}</b><button data-a="rm+:${k}">+</button></div>`;
          }).join("") +
          `<div class="m">Adding or removing a room re-plans the whole layout (positions, doors and windows) for the new room count. Drag rooms afterwards to fine-tune; Go back undoes a re-plan. − removes the selected room if it is that type, otherwise the newest.</div></details>`;
        h +=
          `<details data-s="min"${st("min")}><summary><b>Minimum room sizes</b> (shorter side)</summary>` +
          MN.map(
            ([k, n]) =>
              `<div class="row" style="align-items:center"><span style="flex:1">${n}</span><button data-a="mn:${k}:-">−</button><b style="width:60px;text-align:center">${uLen(S.mins[k])}</b><button data-a="mn:${k}:+">+</button></div>`,
          ).join("") +
          `<div class="m">Master ${uNum(3.6)} and bedroom ${uNum(3.3)} ${uName()} come from your brief. The rest are starting values: set them to your practice. Rooms below their minimum turn amber and trigger the warning above the plan.</div></details>`;
        h += wallPanel();
        h += orientPanel();
        {
          const P = S.porch,
            sh = P.shape || "R",
            al = P.al || "C";
          h +=
            `<details data-s="porch"${st("porch")}><summary><b>Front porch</b> · ${P.on ? "on" : "off"}</summary><div class="chips"><button data-a="porch">${P.on ? "Remove porch" : "Add porch"}</button></div>` +
            (P.on
              ? `<div class="m" style="margin-top:6px">Shape</div><div class="chips">` +
                [
                  ["R", "Rectangle"],
                  ["C", "Chamfered"],
                  ["U", "Curved"],
                  ["S", "Stepped"],
                ]
                  .map(
                    ([k, n]) =>
                      `<button data-a="psh:${k}" class="${sh == k ? "on" : ""}">${n}</button>`,
                  )
                  .join("") +
                `</div><div class="row" style="align-items:center;margin-top:6px"><span style="flex:1">Width</span><button data-a="pw:-">−</button><b style="width:84px;text-align:center">${P.w ? uLen(P.w, 1) : "Full"}</b><button data-a="pw:+">+</button></div><div class="row" style="align-items:center"><span style="flex:1">Depth</span><button data-a="pd:-">−</button><b style="width:84px;text-align:center">${uLen(P.d)}</b><button data-a="pd:+">+</button></div><div class="m">Position</div><div class="chips">` +
                [
                  ["L", "Left"],
                  ["C", "Centre"],
                  ["R", "Right"],
                ]
                  .map(
                    ([k, n]) =>
                      `<button data-a="pal:${k}" class="${al == k ? "on" : ""}">${n}</button>`,
                  )
                  .join("") +
                `</div><div class="m">The eaves slab (0.9 m wide, 0.3 m high) wraps the porch on columns (eaves on in 3D). Area ${porchA().toFixed(1)} m².</div><div class="m">On the plan: drag the porch to slide it along the wall, its two corner handles for width, its outer handle for depth. It must keep the entrance door under it.</div>`
              : "") +
            `</details>`;
        }
        {
          const P = S.plot,
            L = S.land;
          plotFix();
          h +=
            `<details data-s="plot"${st("plot")}><summary><b>Plot</b> · ${P.on ? plotLine(P) : "off"}</summary><div class="chips"><button data-a="X:u:m" class="${isFt() ? "" : "on"}" title="Show lengths in metres">m</button><button data-a="X:u:ft" class="${isFt() ? "on" : ""}" title="Show lengths in feet">ft</button><button data-a="X:pon">${P.on ? "Hide plot" : "Show plot"}</button></div>` +
            (P.on
              ? `<div class="chips" style="margin-top:6px"><button data-a="X:ps:20x30" class="${P.w == 20 && P.d == 30 ? "on" : ""}">20 × 30</button><button data-a="X:ps:18x36" class="${P.w == 18 && P.d == 36 ? "on" : ""}">18 × 36</button><button data-a="X:sw">Rotate 90°</button></div><div class="m" style="margin-top:6px">Half plots (split side to side, or front to back)</div><div class="chips"><button data-a="X:ps:10x30" class="${P.w == 10 && P.d == 30 ? "on" : ""}">20×30 ½ across · 10 × 30</button><button data-a="X:ps:20x15" class="${P.w == 20 && P.d == 15 ? "on" : ""}">20×30 ½ deep · 20 × 15</button><button data-a="X:ps:9x36" class="${P.w == 9 && P.d == 36 ? "on" : ""}">18×36 ½ across · 9 × 36</button><button data-a="X:ps:18x18" class="${P.w == 18 && P.d == 18 ? "on" : ""}">18×36 ½ deep · 18 × 18</button></div><div class="row" style="align-items:center;margin-top:6px"><span style="flex:1">Total built area</span><b id="ba" style="width:auto;text-align:right"></b></div><div class="m">Move plot 0.5 m</div><div class="chips"><button data-a="X:pm:l">←</button><button data-a="X:pm:u">↑</button><button data-a="X:pm:d">↓</button><button data-a="X:pm:r">→</button><button data-a="X:pc">Centre on building</button></div><div class="m">Plot area ${areaLine(P)}. Turn Dims on in the plan to see setbacks to each boundary.</div>`
              : "") +
            `</details><details data-s="land"${st("land")}><summary><b>Landscape</b> · ${L.on ? "on" : "off"}</summary><div class="chips"><button data-a="X:lon">${L.on ? "Remove landscape" : "Add landscape"}</button></div>` +
            (L.on
              ? `<div class="row" style="align-items:center;margin-top:6px"><span style="flex:1">Trees</span><button data-a="X:lt:-">−</button><b style="width:40px;text-align:center">${L.trees}</b><button data-a="X:lt:+">+</button></div><div class="chips"><button data-a="X:ld">${L.drive ? "Driveway 3 m" : "Footpath 1.5 m"} (tap to switch)</button></div><div class="m">Lawn, hedge boundary, an entrance path from the porch to the plot edge, and trees kept clear of the house. Needs the plot on.</div>`
              : "") +
            `</details>`;
        }
        {
          const ev = eaves();
          h += `<details data-s="eaves"${st("eaves")}><summary><b>Roof eaves</b> · ${EAVE_W.toFixed(2)} m wide × ${EAVE_H.toFixed(2)} m high</summary><div class="m" style="margin-top:6px">Extends ${EAVE_W.toFixed(2)} m out from the outer wall faces all round, porch included, and is ${EAVE_H.toFixed(2)} m deep (soffit and fascia). Plan area ${ev.area.toFixed(1)} m² · outer edge ${ev.per.toFixed(1)} m. Toggle in the 3D view.</div></details>`;
        }
        return h;
      }
      function bb(ro) {
        const rs = S.rooms,
          W = 0.225;
        let x0 = Math.min(...rs.map((r) => r.x)) - W,
          y0 = Math.min(...rs.map((r) => r.y)) - W,
          x1 = Math.max(...rs.map((r) => r.x + r.w)) + W,
          y1 = Math.max(...rs.map((r) => r.y + r.h)) + W;
        const pr = ro ? null : porchRect();
        if (pr) {
          x0 = Math.min(x0, pr.x);
          y0 = Math.min(y0, pr.y);
          x1 = Math.max(x1, pr.x + pr.w);
          y1 = Math.max(y1, pr.y + pr.h);
        }
        return { x0, y0, x1, y1 };
      }
      function plotFix() {
        const P = S.plot;
        if (P.x == null) {
          const b = bb();
          P.x = +((b.x0 + b.x1) / 2 - P.w / 2).toFixed(2);
          P.y = +((b.y0 + b.y1) / 2 - P.d / 2).toFixed(2);
        }
      }
      function setPlot(w, d) {
        const P = S.plot;
        plotFix();
        P.x = +(P.x + (P.w - w) / 2).toFixed(2);
        P.y = +(P.y + (P.d - d) / 2).toFixed(2);
        P.w = w;
        P.d = d;
      }