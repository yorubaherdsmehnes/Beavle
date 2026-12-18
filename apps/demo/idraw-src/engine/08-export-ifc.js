/* 08-export-ifc.js - GUIDs, door/window schedule, IFC builder and zip writer. Classic script: shares global scope with the other engine files; load order matters. */
      function guid(seed) {
        let h = [0x9e3779b9, 0x85ebca6b, 0xc2b2ae35, 0x27d4eb2f];
        for (let i = 0; i < seed.length; i++) {
          const c = seed.charCodeAt(i);
          h[0] = Math.imul(h[0] ^ c, 597399067);
          h[1] = Math.imul(h[1] ^ c, 2869860233);
          h[2] = Math.imul(h[2] ^ c, 951274213);
          h[3] = Math.imul(h[3] ^ c, 2716044179);
          h = [
            h[1] ^ (h[0] >>> 13),
            h[2] ^ (h[1] >>> 11),
            h[3] ^ (h[2] >>> 15),
            h[0] ^ (h[3] >>> 9),
          ];
        }
        let n = 0n;
        h.forEach((x) => {
          n = (n << 32n) | BigInt(x >>> 0);
        });
        const A =
          "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$";
        let s = A[Number(n >> 126n)];
        for (let i = 0; i < 21; i++)
          s += A[Number((n >> BigInt(120 - 6 * i)) & 63n)];
        return s;
      }
      // Door and window schedule: mark, type, size and place of every real door and window.
      // One source for the IFC, quantities.json and the layout JSON. Openings in an open-plan wall are not counted.
      const DOOR_H = 2.1,
        WIN_H = 1.2,
        SILL_H = 0.9;
      function openingSchedule() {
        const ent = entranceDoor(),
          porchOn = !!porchPoly(),
          out = { doors: [], wins: [], openPlan: 0, types: [], byKey: {} },
          typeMap = {};
        [
          ["door", S.doors],
          ["window", S.wins],
        ].forEach(([kind, list]) => {
          const rows = kind == "door" ? out.doors : out.wins;
          list.forEach((d, i) => {
            const g = geo(d);
            if (!g) return;
            if (g.other && isOpen(g.r, g.other)) {
              out.openPlan++;
              return;
            }
            const isE = kind == "door" && d === ent,
              to = g.other ? g.other.name : "Outside",
              type =
                kind == "window"
                  ? "Casement window"
                  : isE
                    ? "Entrance door"
                    : g.other
                      ? "Internal door"
                      : "External door",
              row = {
                mark: (kind == "door" ? "D" : "W") + (rows.length + 1),
                kind,
                type,
                widthM: +g.w.toFixed(3),
                heightM: kind == "door" ? DOOR_H : WIN_H,
                sillM: kind == "door" ? 0 : SILL_H,
                room: g.r.name,
                side: d.s,
                facing: cmp(d.s),
                offsetM: +g.o.toFixed(3),
                leadsTo: to,
                external: !g.other,
                operation:
                  kind == "window"
                    ? "Single sash, clear glazing"
                    : "Single swing, opens into " +
                      (d.f ? to : g.r.name) +
                      (d.fl ? ", flush to side wall" : ""),
                entrance: isE,
                underPorch: isE && porchOn,
              };
            row.areaM2 = +(row.widthM * row.heightM).toFixed(2);
            rows.push(row);
            out.byKey[kind + ":" + i] = row;
          });
        });
        // The entrance door is always D1; every other door and window keeps plan order.
        out.doors.sort((a, b) => (b.entrance ? 1 : 0) - (a.entrance ? 1 : 0));
        [
          [out.doors, "D"],
          [out.wins, "W"],
        ].forEach(([rows, pre]) =>
          rows.forEach((row, n) => {
            row.mark = pre + (n + 1);
            const tk = row.type + "|" + row.widthM + "|" + row.heightM,
              t = (typeMap[tk] = typeMap[tk] || {
                kind: row.kind,
                type: row.type,
                widthM: row.widthM,
                heightM: row.heightM,
                count: 0,
                marks: [],
                places: [],
              });
            t.count++;
            t.marks.push(row.mark);
            const pl = row.room + " " + row.side;
            if (!t.places.includes(pl)) t.places.push(pl);
          }),
        );
        out.types = Object.values(typeMap);
        return out;
      }
      function buildIFC() {
        const L = [];
        let id = 0;
        const E = (s) => {
            L.push(`#${++id}=${s};`);
            return "#" + id;
          },
          f = (v) => (+v).toFixed(4),
          q = (s) => "'" + String(s).replace(/'/g, "''") + "'",
          pt = (x, y, z) => E(`IFCCARTESIANPOINT((${f(x)},${f(y)},${f(z)}))`);
        const base = `eb:${S.beds}:${S.shape}:`,
          GU = (k) => "'" + guid(base + k) + "'",
          ID = (k) => guid(base + k),
          TH = WH(),
          SLB = S.slab || 0.3;
        const ax = E(`IFCAXIS2PLACEMENT3D(${pt(0, 0, 0)},$,$)`),
          dz = E("IFCDIRECTION((0.,0.,1.))"),
          ctx = E(
            `IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-5,${ax},$)`,
          ),
          body = E(
            `IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Body','Model',*,*,*,*,${ctx},$,.MODEL_VIEW.,$)`,
          );
        const un = E(
          `IFCUNITASSIGNMENT((${E("IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)")},${E("IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)")},${E("IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)")}))`,
        );
        const shn =
            {
              Rectangle: "rectangle",
              "T-shape": "T",
              "L-shape": "L",
              "U-shape": "U",
            }[shape()[0]] || "plan",
          pn = `EazyBuild plan - ${S.beds}-bed ${shn}`;
        const prj = E(
          `IFCPROJECT(${GU("project")},$,${q(pn)},$,$,$,$,(${ctx}),${un})`,
        );
        const spl = E(`IFCLOCALPLACEMENT($,${ax})`),
          site = E(
            `IFCSITE(${GU("site")},$,'Site',$,$,${spl},$,$,.ELEMENT.,$,$,$,$,$)`,
          ),
          bpl = E(`IFCLOCALPLACEMENT(${spl},${ax})`),
          bld = E(
            `IFCBUILDING(${GU("building")},$,'Building',$,$,${bpl},$,$,.ELEMENT.,$,$,$)`,
          ),
          stPl = E(`IFCLOCALPLACEMENT(${bpl},${ax})`),
          st = E(
            `IFCBUILDINGSTOREY(${GU("storey")},$,'Ground floor',$,$,${stPl},$,$,.ELEMENT.,0.)`,
          );
        const box = (cx, cy, z, xd, yd, h) => {
          const p2 = E(
              `IFCAXIS2PLACEMENT2D(${E("IFCCARTESIANPOINT((0.,0.))")},$)`,
            ),
            pr = E(`IFCRECTANGLEPROFILEDEF(.AREA.,$,${p2},${f(xd)},${f(yd)})`),
            so = E(`IFCEXTRUDEDAREASOLID(${pr},${ax},${dz},${f(h)})`),
            rp = E(
              `IFCSHAPEREPRESENTATION(${body},'Body','SweptSolid',(${so}))`,
            ),
            pd = E(`IFCPRODUCTDEFINITIONSHAPE($,$,(${rp}))`),
            pl = E(
              `IFCLOCALPLACEMENT(${stPl},IFCAXIS2PLACEMENT3D(${pt(cx, -cy, z)},$,$))`,
            );
          return [pd, pl];
        };
        const props = (el, key, name, ps) => {
          const a = ps.map(([k, v]) =>
            E(`IFCPROPERTYSINGLEVALUE(${q(k)},$,${v},$)`),
          );
          const s = E(
            `IFCPROPERTYSET(${GU("ps:" + key + name)},$,${q(name)},$,(${a.join(",")}))`,
          );
          E(
            `IFCRELDEFINESBYPROPERTIES(${GU("rp:" + key + name)},$,$,$,(${el}),${s})`,
          );
        };
        const qty = (el, key, qs) => {
          const a = qs.map(([k, t, v]) =>
            E(`IFCQUANTITY${t}(${q(k)},$,$,${f(v)},$)`),
          );
          const s = E(
            `IFCELEMENTQUANTITY(${GU("q:" + key)},$,'BaseQuantities',$,$,(${a.join(",")}))`,
          );
          E(`IFCRELDEFINESBYPROPERTIES(${GU("rq:" + key)},$,$,$,(${el}),${s})`);
        };
        const lab = (v) => `IFCLABEL(${q(v)})`,
          bool = (v) => `IFCBOOLEAN(${v ? ".T." : ".F."})`,
          real = (v) => `IFCREAL(${f(v)})`;
        const OS = openingSchedule();
        const spaces = [],
          cont = [],
          J = {
            project: pn,
            beds: S.beds,
            shape: shape()[0],
            frontFaces: S.facing || "S",
            wallHeightM: TH,
            dpcSlabThicknessM: SLB,
            roofPitchDeg: S.pitch || 30,
            ratesAreIndicativePlaceholders: true,
            rooms: [],
            walls: [],
            openings: [],
            facades: [],
            finishes: [],
          };
        S.rooms.forEach((r) => {
          const [pd, pl] = box(r.x + r.w / 2, r.y + r.h / 2, 0, r.w, r.h, TH),
            sp = E(
              `IFCSPACE(${GU("room:" + r.id)},$,${q(r.name)},$,$,${pl},${pd},$,.ELEMENT.,.INTERNAL.,$)`,
            );
          spaces.push(sp);
          props(sp, "room:" + r.id, "EazyBuild_Space", [
            ["RoomType", lab(r.type)],
            ["ShortSideM", real(Math.min(r.w, r.h))],
          ]);
          qty(sp, "room:" + r.id, [
            ["NetFloorArea", "AREA", r.w * r.h],
            ["Height", "LENGTH", TH],
          ]);
          J.rooms.push({
            globalId: ID("room:" + r.id),
            name: r.name,
            type: r.type,
            areaM2: +(r.w * r.h).toFixed(2),
            shortSideM: +Math.min(r.w, r.h).toFixed(2),
          });
          const [pd2, pl2] = box(
              r.x + r.w / 2,
              r.y + r.h / 2,
              -SLB,
              r.w,
              r.h,
              SLB,
            ),
            sb = E(
              `IFCSLAB(${GU("slab:" + r.id)},$,${q("DPC floor slab - " + r.name)},$,$,${pl2},${pd2},$,.FLOOR.)`,
            );
          cont.push(sb);
          qty(sb, "slab:" + r.id, [
            ["Thickness", "LENGTH", SLB],
            ["GrossArea", "AREA", r.w * r.h],
          ]);
        });
        const pp = porchPoly();
        if (pp) {
          const pl = E(`IFCLOCALPLACEMENT(${stPl},${ax})`),
            ln = E(
              `IFCPOLYLINE((${[...pp.pts, pp.pts[0]].map((a) => E(`IFCCARTESIANPOINT((${f(a[0])},${f(-a[1])}))`)).join(",")}))`,
            ),
            pf = E(`IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,${ln})`),
            so = E(`IFCEXTRUDEDAREASOLID(${pf},${ax},${dz},${f(TH)})`),
            rp = E(
              `IFCSHAPEREPRESENTATION(${body},'Body','SweptSolid',(${so}))`,
            ),
            pd = E(`IFCPRODUCTDEFINITIONSHAPE($,$,(${rp}))`),
            sp = E(
              `IFCSPACE(${GU("porch")},$,'Front porch',$,$,${pl},${pd},$,.ELEMENT.,.EXTERNAL.,$)`,
            ),
            A = polyArea(pp.pts);
          spaces.push(sp);
          qty(sp, "porch", [
            ["NetFloorArea", "AREA", A],
            ["Width", "LENGTH", pp.wp],
            ["Depth", "LENGTH", pp.dp],
            ["Height", "LENGTH", TH],
          ]);
          J.rooms.push({
            globalId: ID("porch"),
            name: "Front porch",
            type: "porch",
            areaM2: +A.toFixed(2),
            shortSideM: +Math.min(pp.wp, pp.dp).toFixed(2),
            shape: S.porch.shape || "R",
          });
          {
            // Porch: measurements, floor slab and columns (the space above is the porch volume)
            const PCW = 0.26,
              pTop = TH - EAVE_H,
              shN = { R: "Rectangular", C: "Chamfered", U: "Rounded", S: "Stepped" },
              ed = entranceDoor(),
              eRow = ed && OS.byKey["door:" + S.doors.indexOf(ed)];
            props(sp, "porch", "EazyBuild_Porch", [
              ["Shape", lab(shN[S.porch.shape || "R"])],
              ["WidthM", real(pp.wp)],
              ["DepthM", real(pp.dp)],
              ["Columns", `IFCINTEGER(${pp.cols.length})`],
              ["EntranceWall", lab(ed ? ed.s : "")],
              ["ShelteredDoorMark", lab(eRow ? eRow.mark : "")],
            ]);
            const ppl = E(
                `IFCLOCALPLACEMENT(${stPl},IFCAXIS2PLACEMENT3D(${pt(0, 0, -SLB)},$,$))`,
              ),
              pso = E(`IFCEXTRUDEDAREASOLID(${pf},${ax},${dz},${f(SLB)})`),
              prp = E(
                `IFCSHAPEREPRESENTATION(${body},'Body','SweptSolid',(${pso}))`,
              ),
              ppd = E(`IFCPRODUCTDEFINITIONSHAPE($,$,(${prp}))`),
              psl = E(
                `IFCSLAB(${GU("porch:slab")},$,'Porch floor slab',$,$,${ppl},${ppd},$,.FLOOR.)`,
              );
            cont.push(psl);
            qty(psl, "porch:slab", [
              ["Thickness", "LENGTH", SLB],
              ["GrossArea", "AREA", A],
            ]);
            pp.cols.forEach((c, ci) => {
              const [cd, cpl] = box(c[0], c[1], 0, PCW, PCW, pTop),
                col = E(
                  `IFCCOLUMN(${GU("porch:col:" + ci)},$,${q("Porch column " + (ci + 1))},$,$,${cpl},${cd},$,.COLUMN.)`,
                );
              cont.push(col);
              qty(col, "porch:col:" + ci, [
                ["Height", "LENGTH", pTop],
                ["CrossSectionArea", "AREA", PCW * PCW],
              ]);
            });
            J.porch = {
              globalId: ID("porch"),
              shape: shN[S.porch.shape || "R"],
              widthM: +pp.wp.toFixed(2),
              depthM: +pp.dp.toFixed(2),
              areaM2: +A.toFixed(2),
              columns: pp.cols.length,
              entranceWall: ed ? ed.s : null,
              shelteredDoorMark: eRow ? eRow.mark : null,
            };
          }
        }
        {
          const EV = eaves(),
            yz = TH - EAVE_H;
          if (EV.rects.length) {
            const items = EV.rects.map((r) => {
                const p2 = E(
                    `IFCAXIS2PLACEMENT2D(${E("IFCCARTESIANPOINT((0.,0.))")},$)`,
                  ),
                  pr = E(
                    `IFCRECTANGLEPROFILEDEF(.AREA.,$,${p2},${f(r.x1 - r.x0)},${f(r.z1 - r.z0)})`,
                  );
                return E(
                  `IFCEXTRUDEDAREASOLID(${pr},IFCAXIS2PLACEMENT3D(${pt((r.x0 + r.x1) / 2, -(r.z0 + r.z1) / 2, yz)},$,$),${dz},${f(EAVE_H)})`,
                );
              }),
              rp = E(
                `IFCSHAPEREPRESENTATION(${body},'Body','SweptSolid',(${items.join(",")}))`,
              ),
              pd = E(`IFCPRODUCTDEFINITIONSHAPE($,$,(${rp}))`),
              pl = E(`IFCLOCALPLACEMENT(${stPl},${ax})`),
              el = E(
                `IFCSLAB(${GU("eaves")},$,'Roof eaves',$,$,${pl},${pd},$,.ROOF.)`,
              );
            cont.push(el);
            props(el, "eaves", "EazyBuild_Eaves", [
              ["OverhangWidthM", real(EAVE_W)],
              ["HeightM", real(EAVE_H)],
              ["IncludesPorch", bool(!!pp)],
            ]);
            qty(el, "eaves", [
              ["Width", "LENGTH", EAVE_W],
              ["Height", "LENGTH", EAVE_H],
              ["OuterEdgeLength", "LENGTH", EV.per],
              ["GrossArea", "AREA", EV.area],
              ["GrossVolume", "VOLUME", EV.area * EAVE_H],
            ]);
            J.eaves = {
              globalId: ID("eaves"),
              overhangWidthM: EAVE_W,
              heightM: EAVE_H,
              includesPorch: !!pp,
              planAreaM2: +EV.area.toFixed(2),
              outerEdgeM: +EV.per.toFixed(2),
              volumeM3: +(EV.area * EAVE_H).toFixed(2),
            };
          }
        }
        const WT = 0.225,
          opArea = (r, s, a, b) => {
            let A = 0;
            S.doors.forEach((d) => {
              const g = geo(d);
              if (
                g &&
                d.r == r.id &&
                d.s == s &&
                g.o + g.w / 2 >= a &&
                g.o + g.w / 2 <= b &&
                !(g.other && isOpen(g.r, g.other))
              )
                A += g.w * 2.1;
            });
            S.wins.forEach((d) => {
              const g = geo(d);
              if (
                g &&
                d.r == r.id &&
                d.s == s &&
                g.o + g.w / 2 >= a &&
                g.o + g.w / 2 <= b &&
                !(g.other && isOpen(g.r, g.other))
              )
                A += g.w * 1.2;
            });
            return A;
          };
        S.rooms.forEach((r) =>
          ["N", "E", "S", "W"].forEach((s) =>
            ext(r, s).forEach(([a, b]) => {
              const g = G(r, s, 0),
                len = b - a,
                k = `wall:${r.id}${s}:${a.toFixed(2)}`,
                c = cmp(s),
                fi = S.clad[r.id + s] || 0,
                cx = g[0] + (g[2] * (a + b)) / 2 - (g[4] * WT) / 2,
                cy = g[1] + (g[3] * (a + b)) / 2 - (g[5] * WT) / 2,
                [pd, pl] = box(cx, cy, 0, g[2] ? len : WT, g[3] ? len : WT, TH),
                w = E(
                  `IFCWALL(${GU(k)},$,${q("External wall - " + r.name + " " + c)},$,$,${pl},${pd},$,.STANDARD.)`,
                ),
                net = Math.max(0, len * TH - opArea(r, s, a, b));
              cont.push(w);
              props(w, k, "Pset_WallCommon", [["IsExternal", bool(1)]]);
              props(w, k, "EazyBuild_Cladding", [
                ["Finish", lab(BU[fi].n)],
                ["BuildUp", `IFCTEXT(${q(BU[fi].stack)})`],
                ["Facing", lab(c)],
                ["RatePerM2Indicative", real(S.rates[fi] || 0)],
              ]);
              qty(w, k, [
                ["Length", "LENGTH", len],
                ["GrossSideArea", "AREA", len * TH],
                ["NetSideArea", "AREA", net],
              ]);
              J.walls.push({
                globalId: ID(k),
                room: r.name,
                external: true,
                facing: c,
                lengthM: +len.toFixed(2),
                grossAreaM2: +(len * TH).toFixed(2),
                netAreaM2: +net.toFixed(2),
                finish: BU[fi].n,
                ratePerM2: S.rates[fi] || 0,
                costNgn: Math.round(net * (S.rates[fi] || 0)),
              });
            }),
          ),
        );
        for (let i = 0; i < S.rooms.length; i++)
          for (let j = i + 1; j < S.rooms.length; j++) {
            const a = S.rooms[i],
              b = S.rooms[j],
              ad = adj(a, b);
            if (!ad || isOpen(a, b)) continue;
            const len = Math.max(ad.w, ad.h),
              k = "wall:" + pk(a, b),
              [pd, pl] = box(
                ad.x + ad.w / 2,
                ad.y + ad.h / 2,
                0,
                ad.w,
                ad.h,
                TH,
              ),
              w = E(
                `IFCWALL(${GU(k)},$,${q("Internal wall - " + a.name + " | " + b.name)},$,$,${pl},${pd},$,.STANDARD.)`,
              );
            cont.push(w);
            props(w, k, "Pset_WallCommon", [["IsExternal", bool(0)]]);
            qty(w, k, [
              ["Length", "LENGTH", len],
              ["GrossSideArea", "AREA", len * TH],
            ]);
            J.walls.push({
              globalId: ID(k),
              room: a.name + " | " + b.name,
              external: false,
              lengthM: +len.toFixed(2),
              grossAreaM2: +(len * TH).toFixed(2),
            });
          }
        const opening = (d, i, kind) => {
          const g = geo(d);
          if (!g || (g.other && isOpen(g.r, g.other))) return;
          const row = OS.byKey[kind + ":" + i],
            th = g.other ? 0.15 : 0.225,
            cx = g.x + (g.tx * g.w) / 2 - (g.nx * th) / 2,
            cy = g.y + (g.ty * g.w) / 2 - (g.ny * th) / 2,
            h = row.heightM,
            z = row.sillM,
            k = `${kind}:${d.r}:${d.s}:${i}`,
            [pd, pl] = box(cx, cy, z, g.tx ? g.w : th, g.ty ? g.w : th, h),
            nm = `${row.mark} ${row.type} - ${g.r.name} ${d.s}`,
            el = E(
              kind == "door"
                ? `IFCDOOR(${GU(k)},$,${q(nm)},$,${q(row.type)},${pl},${pd},${q(row.mark)},${f(h)},${f(g.w)},.DOOR.,.SINGLE_SWING_LEFT.,$)`
                : `IFCWINDOW(${GU(k)},$,${q(nm)},$,${q(row.type)},${pl},${pd},${q(row.mark)},${f(h)},${f(g.w)},.WINDOW.,.SINGLE_PANEL.,$)`,
            );
          cont.push(el);
          props(
            el,
            k,
            kind == "door" ? "Pset_DoorCommon" : "Pset_WindowCommon",
            [
              ["Reference", `IFCIDENTIFIER(${q(row.mark)})`],
              ["IsExternal", bool(!g.other)],
              ["Facing", lab(cmp(d.s))],
            ],
          );
          props(el, k, "EazyBuild_Opening", [
            ["Mark", lab(row.mark)],
            ["Type", lab(row.type)],
            ["Room", lab(g.r.name)],
            ["Wall", lab(d.s)],
            ["LeadsTo", lab(row.leadsTo)],
            ["OffsetFromWallStartM", real(row.offsetM)],
            ["SillHeightM", real(row.sillM)],
            ["Operation", lab(row.operation)],
            ["UnderPorch", bool(row.underPorch)],
          ]);
          qty(el, k, [
            ["Width", "LENGTH", g.w],
            ["Height", "LENGTH", h],
            ["Area", "AREA", g.w * h],
          ]);
          J.openings.push({
            globalId: ID(k),
            mark: row.mark,
            kind,
            type: row.type,
            room: g.r.name,
            side: d.s,
            facing: cmp(d.s),
            offsetM: row.offsetM,
            leadsTo: row.leadsTo,
            widthM: g.w,
            heightM: h,
            sillM: row.sillM,
            areaM2: +(g.w * h).toFixed(2),
            external: !g.other,
            operation: row.operation,
            underPorch: row.underPorch,
          });
        };
        S.doors.forEach((d, i) => opening(d, i, "door"));
        S.wins.forEach((d, i) => opening(d, i, "window"));
        J.openingCounts = {
          doors: OS.doors.length,
          windows: OS.wins.length,
          openPlanNotCounted: OS.openPlan,
        };
        J.openingTypes = OS.types;
        E(`IFCRELAGGREGATES(${GU("agg1")},$,$,$,${prj},(${site}))`);
        E(`IFCRELAGGREGATES(${GU("agg2")},$,$,$,${site},(${bld}))`);
        E(`IFCRELAGGREGATES(${GU("agg3")},$,$,$,${bld},(${st}))`);
        E(`IFCRELAGGREGATES(${GU("agg4")},$,$,$,${st},(${spaces.join(",")}))`);
        E(
          `IFCRELCONTAINEDINSPATIALSTRUCTURE(${GU("cont")},$,$,$,(${cont.join(",")}),${st})`,
        );
        {
          // Overall building measurements, porch included (same figures as the status line under the plan)
          const rs0 = S.rooms,
            bx0 = Math.min(...rs0.map((r) => r.x)),
            by0 = Math.min(...rs0.map((r) => r.y)),
            bx1 = Math.max(...rs0.map((r) => r.x + r.w)),
            by1 = Math.max(...rs0.map((r) => r.y + r.h)),
            bW = bx1 - bx0 + 0.45,
            bD = by1 - by0 + 0.45,
            built = bW * bD - shape()[1],
            gia = rs0.reduce((a, r) => a + r.w * r.h, 0),
            pa = porchA(),
            pp0 = porchPoly(),
            ox = pp0 ? pp0.pts.map((a) => a[0]) : [],
            oy = pp0 ? pp0.pts.map((a) => a[1]) : [];
          J.building = {
            grossInternalAreaM2: +gia.toFixed(2),
            outsideWidthM: +bW.toFixed(2),
            outsideDepthM: +bD.toFixed(2),
            builtAreaM2: +built.toFixed(2),
            porchAreaM2: +pa.toFixed(2),
            builtAreaInclPorchM2: +(built + pa).toFixed(2),
            overallWidthInclPorchM: +(Math.max(bx1 + 0.225, ...ox) - Math.min(bx0 - 0.225, ...ox)).toFixed(2),
            overallDepthInclPorchM: +(Math.max(by1 + 0.225, ...oy) - Math.min(by0 - 0.225, ...oy)).toFixed(2),
          };
          props(bld, "building", "EazyBuild_Building", [
            ["OutsideWidthM", real(bW)],
            ["OutsideDepthM", real(bD)],
            ["IncludesPorch", bool(pa > 0)],
          ]);
          qty(bld, "building", [
            ["GrossFloorArea", "AREA", gia],
            ["FootprintArea", "AREA", built],
            ["PorchArea", "AREA", pa],
            ["FootprintAreaInclPorch", "AREA", built + pa],
          ]);
        }
        const fa = facades();
        ["N", "E", "S", "W"].forEach((c) =>
          J.facades.push({
            facing: c,
            wallLengthM: +fa[c].l.toFixed(2),
            glazingM2: +fa[c].g.toFixed(2),
            glazingRatioPct: fa[c].l
              ? +((fa[c].g / (fa[c].l * TH)) * 100).toFixed(1)
              : 0,
          }),
        );
        const tk = take();
        Object.keys(tk).forEach((i) =>
          J.finishes.push({
            finish: BU[i].n,
            buildUp: BU[i].stack,
            runM: +tk[i][0].toFixed(2),
            netAreaM2: +tk[i][1].toFixed(2),
            ratePerM2: S.rates[i] || 0,
            costNgn: Math.round(tk[i][1] * (S.rates[i] || 0)),
          }),
        );
        J.checks = check().map((a) => ({ pass: a[0], text: a[1] }));
        const ifc = `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition [ReferenceView_V1.2]'),'2;1');\nFILE_NAME('plan.ifc','${new Date().toISOString().slice(0, 19)}',('EazyBuild'),('EazyBuild.ng'),'EazyBuild iDRAW','EazyBuild iDRAW','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n${L.join("\n")}\nENDSEC;\nEND-ISO-10303-21;\n`;
        return { ifc, json: JSON.stringify(J, null, 1) };
      }
      function zip(files) {
        const enc = new TextEncoder(),
          T = new Uint32Array(256);
        for (let n = 0; n < 256; n++) {
          let c = n;
          for (let k = 0; k < 8; k++)
            c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
          T[n] = c >>> 0;
        }
        const crc = (b) => {
            let c = ~0;
            for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8);
            return ~c >>> 0;
          },
          parts = [],
          cen = [];
        let off = 0;
        files.forEach(([name, txt]) => {
          const nb = enc.encode(name),
            db = enc.encode(txt),
            c = crc(db),
            h = new DataView(new ArrayBuffer(30)),
            ch = new DataView(new ArrayBuffer(46));
          h.setUint32(0, 0x04034b50, true);
          h.setUint16(4, 20, true);
          h.setUint16(12, 0x21, true);
          h.setUint32(14, c, true);
          h.setUint32(18, db.length, true);
          h.setUint32(22, db.length, true);
          h.setUint16(26, nb.length, true);
          ch.setUint32(0, 0x02014b50, true);
          ch.setUint16(4, 20, true);
          ch.setUint16(6, 20, true);
          ch.setUint16(14, 0x21, true);
          ch.setUint32(16, c, true);
          ch.setUint32(20, db.length, true);
          ch.setUint32(24, db.length, true);
          ch.setUint16(28, nb.length, true);
          ch.setUint32(42, off, true);
          parts.push(new Uint8Array(h.buffer), nb, db);
          cen.push(new Uint8Array(ch.buffer), nb);
          off += 30 + nb.length + db.length;
        });
        const cs = cen.reduce((a, b) => a + b.length, 0),
          e = new DataView(new ArrayBuffer(22));
        e.setUint32(0, 0x06054b50, true);
        e.setUint16(8, files.length, true);
        e.setUint16(10, files.length, true);
        e.setUint32(12, cs, true);
        e.setUint32(16, off, true);
        const all = [...parts, ...cen, new Uint8Array(e.buffer)],
          out = new Uint8Array(all.reduce((a, b) => a + b.length, 0));
        let p = 0;
        all.forEach((b) => {
          out.set(b, p);
          p += b.length;
        });
        return out;
      }
