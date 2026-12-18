/* 16-three-view.js - Three.js 3D view and room interiors (needs three.min.js). Classic script: shares global scope with the other engine files; load order matters. */
      (function () {
        const T = THREE,
          cvq = document.getElementById("cv");
        let rd,
          sc,
          cm,
          root,
          hg,
          sun,
          KEY = "",
          RT = null;
        const WT = 0.225,
          M = (c, o) =>
            new T.MeshStandardMaterial(
              Object.assign(
                { color: c, roughness: 0.85, metalness: 0 },
                o || {},
              ),
            ),
          HL = { emissive: "#2563eb", emissiveIntensity: 0.45 };
        function init() {
          rd = new T.WebGLRenderer({ canvas: cvq, antialias: true });
          rd.shadowMap.enabled = true;
          rd.shadowMap.type = T.PCFSoftShadowMap;
          sc = new T.Scene();
          sc.background = new T.Color("#cfe3f2");
          sc.fog = new T.Fog("#cfe3f2", 80, 220);
          sc.add(new T.HemisphereLight("#e6f0ff", "#8a8f78", 0.6));
          sun = new T.DirectionalLight("#fff1d6", 0.75);
          sun.castShadow = true;
          sun.shadow.mapSize.set(2048, 2048);
          const c = sun.shadow.camera;
          c.left = c.bottom = -28;
          c.right = c.top = 28;
          c.near = 1;
          c.far = 100;
          sun.shadow.bias = -0.0005;
          sc.add(sun, sun.target);
          cm = new T.PerspectiveCamera(
            (2 * Math.atan(0.35) * 180) / Math.PI,
            1,
            0.1,
            500,
          );
          const k = document.createElement("canvas");
          k.width = k.height = 64;
          const x = k.getContext("2d");
          x.fillStyle = "#a2543f";
          x.fillRect(0, 0, 64, 64);
          for (let r = 0; r < 4; r++) {
            x.fillStyle = "rgba(0,0,0,.28)";
            x.fillRect(0, r * 16, 64, 2);
            x.fillStyle = "rgba(255,255,255,.08)";
            x.fillRect(0, r * 16 + 2, 64, 4);
            for (let q = 0; q < 4; q++) {
              x.fillStyle = "rgba(0,0,0,.18)";
              x.fillRect(q * 16 + (r % 2) * 8, r * 16 + 2, 1.5, 14);
            }
          }
          RT = new T.CanvasTexture(k);
          RT.wrapS = RT.wrapT = T.RepeatWrapping;
        }
        const add = (m, tag, p) => {
          m.castShadow = m.receiveShadow = true;
          m.userData.tag = tag;
          (p || root).add(m);
          return m;
        };
        const bx = (x0, x1, y0, y1, z0, z1, mat, tag, p) => {
          const m = new T.Mesh(
            new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0),
            mat,
          );
          m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
          return add(m, tag, p);
        };
        function opening(g, h, th, o, tag, ext, len, hs) {
          const w = h.u1 - h.u0,
            hh = h.y1 - h.y0,
            zc = th / 2,
            zo = o > 0 ? th : 0,
            zi = o > 0 ? 0 : th,
            sl = !!h.sl,
            u0 = h.u0,
            u1 = h.u1,
            f = 0.07,
            d = th + 0.05,
            cw = 0.075,
            cd = 0.02,
            F = M(
              h.k == "d" ? "#4a3426" : "#f4f2ec",
              sl ? HL : { roughness: 0.5 },
            ),
            W = M("#f7f5ef", sl ? HL : { roughness: 0.5 }),
            b = (x0, x1, y0, y1, z0, z1, mt) =>
              bx(x0, x1, y0, y1, z0, z1, mt || F, tag, g),
            zb = (z, dr, a, c) => {
              const p = z + dr * a,
                q = z + dr * c;
              return [Math.min(p, q), Math.max(p, q)];
            },
            fc = (z, dr, x0, x1, y0, y1, a, c, mt) => {
              const r = zb(z, dr, a, c);
              return b(x0, x1, y0, y1, r[0], r[1], mt || W);
            };
          b(u0, u0 + f, h.y0, h.y1, zc - d / 2, zc + d / 2);
          b(u1 - f, u1, h.y0, h.y1, zc - d / 2, zc + d / 2);
          b(u0, u1, h.y1 - f, h.y1, zc - d / 2, zc + d / 2);
          if (h.k == "d") {
            const L = M("#8a5a36", sl ? HL : { roughness: 0.6 }),
              PM = M("#7a4c2b", sl ? HL : { roughness: 0.6 }),
              BR = M("#c9a24a", { metalness: 0.8, roughness: 0.3 }),
              ST = M("#cfc9bb", { roughness: 0.9 }),
              lw = u1 - u0 - 2 * f,
              col = lw > 0.7 ? 2 : 1,
              st = 0.1,
              gp = 0.05,
              pw = (lw - 2 * st - gp * (col - 1)) / col,
              top = h.y1 - f,
              rows = [
                [0.2, Math.min(1.05, top * 0.5)],
                [Math.min(1.17, top * 0.55), top - 0.14],
              ];
            b(u0 + f, u1 - f, h.y0, top, zc - 0.03, zc + 0.03, L);
            b(u0, u1, h.y0, h.y0 + 0.02, 0, th, ST); // threshold
            [
              [zo, o],
              [zi, -o],
            ].forEach(([zf, dr]) => {
              const zl = zc + dr * 0.03; // leaf face on this side
              for (let c = 0; c < col; c++) {
                const a0 = u0 + f + st + c * (pw + gp),
                  a1 = a0 + pw;
                rows.forEach(([y0, y1]) => {
                  const r = zb(zl, dr, 0, 0.012),
                    m = zb(zl, dr, 0, 0.018),
                    e = 0.018;
                  b(a0, a1, h.y0 + y0, h.y0 + y1, r[0], r[1], PM);
                  b(a0 - e, a1 + e, h.y0 + y0 - e, h.y0 + y0, m[0], m[1], PM);
                  b(a0 - e, a1 + e, h.y0 + y1, h.y0 + y1 + e, m[0], m[1], PM);
                  b(a0 - e, a0, h.y0 + y0, h.y0 + y1, m[0], m[1], PM);
                  b(a1, a1 + e, h.y0 + y0, h.y0 + y1, m[0], m[1], PM);
                });
              }
              // lever handle on the right, with rose and back plate
              const hx = u1 - f - 0.07,
                hy = h.y0 + 1,
                r1 = zb(zl, dr, 0, 0.006),
                r2 = zb(zl, dr, 0.006, 0.026);
              b(hx - 0.022, hx + 0.022, hy - 0.11, hy + 0.11, r1[0], r1[1], BR);
              b(hx - 0.03, hx + 0.03, hy - 0.03, hy + 0.03, r2[0], r2[1], BR);
              const r3 = zb(zl, dr, 0.03, 0.05);
              b(hx - 0.115, hx + 0.007, hy - 0.01, hy + 0.01, r3[0], r3[1], BR);
              // architrave: two sides and a head that overhangs, plinth blocks on the room side
              fc(zf, dr, u0 - cw, u0, h.y0, h.y1 + cw, 0, cd);
              fc(zf, dr, u1, u1 + cw, h.y0, h.y1 + cw, 0, cd);
              fc(
                zf,
                dr,
                u0 - cw - 0.02,
                u1 + cw + 0.02,
                h.y1,
                h.y1 + cw,
                0,
                cd + 0.008,
              );
            });
            if (!ext) {
              fc(zi, -o, u0 - cw - 0.01, u0, h.y0, h.y0 + 0.16, 0, cd + 0.008);
              fc(zi, -o, u1, u1 + cw + 0.01, h.y0, h.y0 + 0.16, 0, cd + 0.008);
            }
            [0.25, 1.05, Math.min(1.85, top - 0.2)].forEach((y) =>
              b(
                u1 - f - 0.02,
                u1 - f + 0.01,
                h.y0 + y - 0.05,
                h.y0 + y + 0.05,
                zc - 0.036,
                zc + 0.036,
                BR,
              ),
            ); // hinges
            if (ext) {
              // wall lantern beside an entrance door, with a glowing lamp
              const sp = [u1 + 0.42, u0 - 0.42].find(
                (u) =>
                  u > 0.3 &&
                  u < len - 0.3 &&
                  !hs.some(
                    (q) => q !== h && u + 0.22 > q.u0 && u - 0.22 < q.u1,
                  ),
              );
              if (sp !== undefined) {
                const MT = M("#2c2c2e", { metalness: 0.7, roughness: 0.4 }),
                  GL = M("#fff1d0", {
                    emissive: "#ffdf9a",
                    emissiveIntensity: 1.4,
                    roughness: 0.4,
                  }),
                  ly = h.y0 + 1.8;
                fc(
                  zo,
                  o,
                  sp - 0.04,
                  sp + 0.04,
                  ly - 0.12,
                  ly + 0.12,
                  0,
                  0.014,
                  MT,
                );
                fc(
                  zo,
                  o,
                  sp - 0.012,
                  sp + 0.012,
                  ly - 0.015,
                  ly + 0.015,
                  0.014,
                  0.07,
                  MT,
                );
                fc(
                  zo,
                  o,
                  sp - 0.045,
                  sp + 0.045,
                  ly - 0.1,
                  ly + 0.1,
                  0.075,
                  0.145,
                  GL,
                );
                fc(
                  zo,
                  o,
                  sp - 0.06,
                  sp + 0.06,
                  ly + 0.1,
                  ly + 0.115,
                  0.065,
                  0.155,
                  MT,
                );
                fc(
                  zo,
                  o,
                  sp - 0.06,
                  sp + 0.06,
                  ly - 0.115,
                  ly - 0.1,
                  0.065,
                  0.155,
                  MT,
                );
              }
            }
          } else {
            const cols = w > 1.7 ? 3 : w > 0.95 ? 2 : 1,
              iA = u0 + f,
              iB = u1 - f,
              sp = iB - iA,
              tr = h.y0 + hh * 0.7,
              bar = 0.022;
            b(u0, u1, h.y0, h.y0 + f, zc - d / 2, zc + d / 2);
            /* Opaque satin glass: dark blue-grey, soft specular sheen, nothing visible through it. Phong keeps it cheap to render. */
            const gm = new T.MeshPhongMaterial({
              color: "#4a6074",
              specular: "#c9d6e0",
              shininess: 55,
              transparent: false,
              opacity: 1,
              flatShading: true,
            });
            b(u0 + f, u1 - f, h.y0 + f, h.y1 - f, zc - 0.008, zc + 0.008, gm);
            for (let c = 1; c < cols; c++) {
              const u = iA + (sp * c) / cols;
              b(
                u - bar / 2,
                u + bar / 2,
                h.y0 + f,
                h.y1 - f,
                zc - 0.035,
                zc + 0.035,
                W,
              );
            }
            b(iA, iB, tr - bar / 2, tr + bar / 2, zc - 0.035, zc + 0.035, W);
            for (let c = 0; c < cols; c++) {
              const a0 = iA + (sp * c) / cols,
                a1 = iA + (sp * (c + 1)) / cols;
              if (a1 - a0 > 0.6)
                b(
                  (a0 + a1) / 2 - 0.007,
                  (a0 + a1) / 2 + 0.007,
                  h.y0 + f,
                  tr,
                  zc - 0.03,
                  zc + 0.03,
                  W,
                );
            }
            // room side: casing, apron, stool with nosing
            const zr = zi,
              dn = -o;
            fc(zr, dn, u0 - cw, u0, h.y0 - 0.09, h.y1 + cw, 0, cd);
            fc(zr, dn, u1, u1 + cw, h.y0 - 0.09, h.y1 + cw, 0, cd);
            fc(
              zr,
              dn,
              u0 - cw - 0.02,
              u1 + cw + 0.02,
              h.y1,
              h.y1 + cw,
              0,
              cd + 0.008,
            );
            fc(zr, dn, u0 - cw, u1 + cw, h.y0 - 0.09, h.y0 - 0.03, 0, cd);
            fc(
              zr,
              dn,
              u0 - cw - 0.03,
              u1 + cw + 0.03,
              h.y0 - 0.03,
              h.y0 + 0.012,
              0,
              0.08,
            );
            fc(
              zr,
              dn,
              u0 - cw - 0.03,
              u1 + cw + 0.03,
              h.y0 - 0.045,
              h.y0 - 0.03,
              0,
              0.07,
            );
            // outside: render surround, drip head, projecting stone cill
            const ST = M("#d8d2c6", { roughness: 0.9 });
            fc(zo, o, u0 - 0.06, u0, h.y0 - 0.04, h.y1 + 0.06, 0, 0.014);
            fc(zo, o, u1, u1 + 0.06, h.y0 - 0.04, h.y1 + 0.06, 0, 0.014);
            fc(zo, o, u0 - 0.09, u1 + 0.09, h.y1, h.y1 + 0.06, 0, 0.035);
            fc(
              zo,
              o,
              u0 - 0.1,
              u1 + 0.1,
              h.y0 - 0.055,
              h.y0 + 0.015,
              0,
              0.075,
              ST,
            );
            fc(
              zo,
              o,
              u0 - 0.1,
              u1 + 0.1,
              h.y0 - 0.085,
              h.y0 - 0.055,
              0,
              0.045,
              ST,
            );
          }
        }
        function wall(
          ox,
          oz,
          dx,
          dz,
          nx,
          nz,
          len,
          th,
          HH,
          y0,
          col,
          tag,
          holes,
          sl,
          eps,
        ) {
          holes = holes.filter((h) => {
            h.y1 = Math.min(h.y1, HH - eps - 0.06);
            return h.y1 - h.y0 > 0.08;
          });
          const X = new T.Vector3(dx, 0, dz),
            Y = new T.Vector3(0, 1, 0),
            Z = new T.Vector3().crossVectors(X, Y),
            fl = Z.x * nx + Z.z * nz < 0,
            o = fl ? -1 : 1,
            s = new T.Shape([
              new T.Vector2(0, 0),
              new T.Vector2(len, 0),
              new T.Vector2(len, HH - eps),
              new T.Vector2(0, HH - eps),
            ]);
          holes.forEach((h) => {
            h.u0 = Math.max(0.02, h.u0);
            h.u1 = Math.min(len - 0.02, h.u1);
            const p = new T.Path();
            p.moveTo(h.u0, h.y0);
            p.lineTo(h.u1, h.y0);
            p.lineTo(h.u1, h.y1);
            p.lineTo(h.u0, h.y1);
            s.holes.push(p);
          });
          const g = new T.Group();
          g.matrixAutoUpdate = false;
          g.matrix
            .makeBasis(X, Y, Z)
            .setPosition(ox + (fl ? nx * th : 0), y0, oz + (fl ? nz * th : 0));
          root.add(g);
          add(
            new T.Mesh(
              new T.ExtrudeGeometry(s, { depth: th, bevelEnabled: false }),
              M(col, sl ? HL : {}),
            ),
            tag,
            g,
          );
          holes.forEach((h) =>
            opening(
              g,
              h,
              th,
              o,
              h.tag,
              !!(tag && tag.t == "ewall"),
              len,
              holes,
            ),
          );
        }
        // ---- NEW: cornice ring + ceiling light fixtures (paste immediately above "function build(){") ----
        const CORN = [
          [0, 0.2],
          [0.03, 0.2],
          [0.03, 0.18],
          [0.05, 0.18],
          [0.06, 0.14],
          [0.085, 0.115],
          [0.085, 0.09],
          [0.115, 0.065],
          [0.115, 0.035],
          [0.15, 0.015],
          [0.15, 0],
        ]; // [inset, drop below ceiling]
        function cornice(r, yc) {
          const x0 = r.x,
            x1 = r.x + r.w,
            z0 = r.y,
            z1 = r.y + r.h;
          if (Math.min(r.w, r.h) < 0.7) return;
          const SD = [
              [0, 1, (d) => [x0 + d, z0 + d], (d) => [x1 - d, z0 + d]],
              [0, -1, (d) => [x1 - d, z1 - d], (d) => [x0 + d, z1 - d]],
              [1, 0, (d) => [x0 + d, z1 - d], (d) => [x0 + d, z0 + d]],
              [-1, 0, (d) => [x1 - d, z0 + d], (d) => [x1 - d, z1 - d]],
            ],
            P = [],
            N = [];
          SD.forEach(([ix, iz, A, B]) => {
            for (let k = 0; k < CORN.length - 1; k++) {
              const [d0, h0] = CORN[k],
                [d1, h1] = CORN[k + 1];
              if (d0 == d1 && h0 == h1) continue;
              let nd = h1 - h0,
                ny = d1 - d0;
              if (nd - ny < 0) {
                nd = -nd;
                ny = -ny;
              }
              const nl = Math.hypot(nd, ny),
                n = new T.Vector3((ix * nd) / nl, ny / nl, (iz * nd) / nl),
                a0 = A(d0),
                b0 = B(d0),
                a1 = A(d1),
                b1 = B(d1),
                q = [
                  new T.Vector3(a0[0], yc - h0, a0[1]),
                  new T.Vector3(b0[0], yc - h0, b0[1]),
                  new T.Vector3(b1[0], yc - h1, b1[1]),
                  new T.Vector3(a1[0], yc - h1, a1[1]),
                ],
                fw = new T.Vector3().crossVectors(
                  q[1].clone().sub(q[0]),
                  q[2].clone().sub(q[0]),
                ),
                o = fw.dot(n) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 3, 2, 0, 2, 1];
              o.forEach((i) => {
                P.push(q[i].x, q[i].y, q[i].z);
                N.push(n.x, n.y, n.z);
              });
            }
          });
          const g = new T.BufferGeometry();
          g.setAttribute("position", new T.Float32BufferAttribute(P, 3));
          g.setAttribute("normal", new T.Float32BufferAttribute(N, 3));
          const m = new T.Mesh(g, M("#f6f4ee", { roughness: 0.85 }));
          root.add(m);
        }
        function fixtures(r, yc, cur) {
          const t = r.type,
            cx = r.x + r.w / 2,
            cz = r.y + r.h / 2,
            mn = Math.min(r.w, r.h),
            avg = (r.w + r.h) / 2,
            MT = M("#2c2c2e", { metalness: 0.7, roughness: 0.4 }),
            SH = new T.MeshStandardMaterial({
              color: "#f3ead6",
              roughness: 0.9,
              side: T.DoubleSide,
              emissive: "#ffd9a0",
              emissiveIntensity: 0.55,
            }),
            GL = new T.MeshBasicMaterial({
              color: new T.Color("#fff1d0").multiplyScalar(2),
              side: T.DoubleSide,
            }),
            put = (geo, mat, x, y, z) => {
              const m = new T.Mesh(geo, mat);
              m.position.set(x, y, z);
              root.add(m);
              return m;
            },
            lamp = (x, y, z, i, dist) => {
              if (cur) {
                const pl = new T.PointLight("#ffe2b5", i, dist);
                pl.position.set(x, y, z);
                root.add(pl);
              }
            };
          if (
            ["living", "dining", "master-bedroom", "bedroom", "study"].includes(
              t,
            ) &&
            mn >= 1.8
          ) {
            // pendant: rose, cord, drum shade, bulb
            const sr = Math.max(0.15, Math.min(0.3, mn * 0.055)),
              drop = Math.max(0.45, Math.min(0.8, (yc - SLH()) * 0.2)),
              sy = yc - drop - 0.12;
            put(
              new T.CylinderGeometry(0.06, 0.07, 0.025, 20),
              MT,
              cx,
              yc - 0.0125,
              cz,
            );
            put(
              new T.CylinderGeometry(0.004, 0.004, drop, 6),
              MT,
              cx,
              yc - drop / 2,
              cz,
            );
            put(
              new T.CylinderGeometry(sr * 0.72, sr, 0.24, 32, 1, true),
              SH,
              cx,
              sy,
              cz,
            );
            put(
              new T.TorusGeometry(sr, 0.006, 6, 32).rotateX(Math.PI / 2),
              MT,
              cx,
              sy - 0.12,
              cz,
            );
            put(
              new T.TorusGeometry(sr * 0.72, 0.006, 6, 32).rotateX(Math.PI / 2),
              MT,
              cx,
              sy + 0.12,
              cz,
            );
            put(new T.SphereGeometry(0.055, 16, 12), GL, cx, sy - 0.02, cz);
            lamp(cx, sy - 0.02, cz, 0.75, 14);
          } else if (t == "kitchen" || t == "bathroom") {
            // recessed downlight grid
            const nx = Math.max(1, Math.min(3, Math.floor(r.w / 1.25))),
              nz = Math.max(1, Math.min(3, Math.floor(r.h / 1.25)));
            for (let i = 0; i < nx; i++)
              for (let j = 0; j < nz; j++) {
                const x = r.x + (r.w * (i + 0.5)) / nx,
                  z = r.y + (r.h * (j + 0.5)) / nz;
                put(
                  new T.CylinderGeometry(0.075, 0.075, 0.008, 20),
                  MT,
                  x,
                  yc - 0.004,
                  z,
                );
                put(
                  new T.CircleGeometry(0.052, 20).rotateX(Math.PI / 2),
                  GL,
                  x,
                  yc - 0.0095,
                  z,
                );
              }
            lamp(cx, yc - 0.3, cz, 0.75, 14);
          } else {
            // flush drum light (corridors get one every ~2.4 m)
            const ax = r.w >= r.h,
              len = ax ? r.w : r.h,
              n = t == "corridor" ? Math.max(1, Math.round(len / 2.4)) : 1;
            for (let i = 0; i < n; i++) {
              const k = (i + 0.5) / n,
                x = ax && n > 1 ? r.x + r.w * k : cx,
                z = !ax && n > 1 ? r.y + r.h * k : cz;
              put(
                new T.CylinderGeometry(0.17, 0.19, 0.06, 28),
                SH,
                x,
                yc - 0.03,
                z,
              );
              put(
                new T.TorusGeometry(0.19, 0.006, 6, 28).rotateX(Math.PI / 2),
                MT,
                x,
                yc - 0.06,
                z,
              );
              put(
                new T.CircleGeometry(0.165, 28).rotateX(Math.PI / 2),
                GL,
                x,
                yc - 0.0615,
                z,
              );
            }
            lamp(cx, yc - 0.3, cz, 0.6, 12);
          }
        }
        const SLH = () => S.slab || 0.3; // floor level, so pendant drop is judged against the real room height

        /* Phone flow only: the hypothetical landscaped plot from 16b-estate.js. It lives in its own group outside `root`
           (so it is never picked, measured or exported), never touches S.plot / S.land, and is switched off for PDF/PNG renders. */
        const MOBILE = /[?&]embed=mobile/.test(location.search);
        let EXPORTING = false,
          ISO_EST = false,   /* the PDF's 3D page is drawn with the garden, house and trees, like the viewer */
          EST = null;
        const estOn = (IN, EYE) => MOBILE && (!EXPORTING || ISO_EST) && !!window.IdrawEstate && (!IN || EYE);
        function estClear() {
          if (!EST) return;
          sc.remove(EST);
          EST.traverse((m) => {
            if (m.geometry) m.geometry.dispose();
            if (m.material && m.material.map) m.material.map.dispose();
          });
          EST = null;
        }
        function estEntrance(b, cx, cz) {
          let ex = null, ey = null, nx = 0, ny = 1;
          try {
            const pp = porchPoly();
            if (pp) {
              const m = pp.m([pp.wp / 2, pp.dp]);
              ex = m[0]; ey = m[1]; nx = pp.n[0]; ny = pp.n[1];
            } else {
              const d = entranceDoor();
              if (d) {
                const g = geo(d);
                ex = g.x + (g.tx * g.w) / 2; ey = g.y + (g.ty * g.w) / 2; nx = -g.nx; ny = -g.ny;
              }
            }
          } catch (e) { ex = null; }
          if (ex == null) { ex = cx; ey = b.y1; nx = 0; ny = 1; }
          if (Math.abs(nx) >= Math.abs(ny)) { nx = nx > 0 ? 1 : -1; ny = 0; } else { ny = ny > 0 ? 1 : -1; nx = 0; }
          return { ex, ey, nx, ny };
        }
        function build() {
          if (!sc) init();
          estClear();
          if (root) {
            sc.remove(root);
            root.traverse((m) => {
              m.geometry && m.geometry.dispose();
              if (m.isSprite && m.material.map) m.material.map.dispose();
            });
          }
          root = new T.Group();
          sc.add(root);
          const IN = v3m == "int",
            SL = S.slab || 0.3,
            HW = WH(),
            HC = IN && cut3 ? Math.min(HW, 1.2) : HW,
            FID = IN && v3r && R(v3r) ? v3r : null,
            EYE = !!FID && v3e,
            HX = (id) => (EYE || id === FID ? HW : HC),
            E0 = SL + HW,
            tp = Math.tan(((S.pitch || 30) * Math.PI) / 180),
            rs = S.rooms,
            pp = porchPoly(),
            PL = S.plot,
            hs = (id) => sels.includes(id) && mode != "clad";
          const b = bb(),
            cx = (b.x0 + b.x1) / 2,
            cz = (b.y0 + b.y1) / 2;
          sun.target.position.set(cx, 0, cz);
          sun.position.set(cx + 14, 22, cz + 9);
          // ground, lawn, path, hedge
          const gr = new T.Mesh(new T.PlaneGeometry(500, 500), M("#c9c5b8"));
          gr.rotation.x = -Math.PI / 2;
          gr.position.set(cx, -0.02, cz);
          add(gr, { t: "ground" });
          if (PL.on && (!IN || EYE) && !estOn(IN, EYE)) {
            const lw = new T.Mesh(
              new T.PlaneGeometry(PL.w, PL.d),
              M("#7fae5a"),
            );
            lw.rotation.x = -Math.PI / 2;
            lw.position.set(PL.x + PL.w / 2, 0, PL.y + PL.d / 2);
            add(lw, { t: "ground" });
            [
              [PL.x, PL.x + PL.w, PL.y - 0.3, PL.y],
              [PL.x, PL.x + PL.w, PL.y + PL.d, PL.y + PL.d + 0.3],
              [PL.x - 0.3, PL.x, PL.y, PL.y + PL.d],
              [PL.x + PL.w, PL.x + PL.w + 0.3, PL.y, PL.y + PL.d],
            ].forEach((r) =>
              bx(r[0], r[1], 0, 0.7, r[2], r[3], M("#3f6f33"), { t: "ground" }),
            );
            const LN = land();
            if (LN) {
              if (LN.path) {
                const q = LN.path,
                  sh = new T.Shape(q.map((p) => new T.Vector2(p[0], -p[1]))),
                  pm = new T.Mesh(new T.ShapeGeometry(sh), M("#cfc9bb"));
                pm.rotation.x = -Math.PI / 2;
                pm.position.y = 0.012;
                add(pm, { t: "ground" });
              }
              LN.trees.forEach((t) => {
                bx(
                  t.x - 0.1,
                  t.x + 0.1,
                  0,
                  1.3,
                  t.y - 0.1,
                  t.y + 0.1,
                  M("#6b4a2b"),
                  { t: "ground" },
                );
                const f = new T.Mesh(
                  new T.IcosahedronGeometry(t.r * 1.15, 1),
                  M("#4f8a3c", { flatShading: true }),
                );
                f.scale.y = 1.25;
                f.position.set(t.x, 1.3 + t.r * 1.2, t.y);
                add(f, { t: "ground" });
              });
            }
          }
          if (estOn(IN, EYE))
            EST = window.IdrawEstate.build(T, { sc, M, b, cx, cz, ent: estEntrance(b, cx, cz), sun: [14, 9] });
          // floor slab: out to the OUTER face of every external wall, plus porch
          rs.forEach((r) => {
            bx(
              r.x - WT,
              r.x + r.w + WT,
              0,
              SL,
              r.y - WT,
              r.y + r.h + WT,
              M("#bdb8ae"),
              { t: "floor", id: r.id },
            );
            const f = new T.Mesh(
              new T.PlaneGeometry(r.w, r.h),
              M(Z[r.type], hs(r.id) ? HL : { roughness: 0.6 }),
            );
            f.rotation.x = -Math.PI / 2;
            f.position.set(r.x + r.w / 2, SL + 0.004, r.y + r.h / 2);
            add(f, { t: "floor", id: r.id });
          });
          for (let i = 0; i < rs.length; i++)
            for (let j = i + 1; j < rs.length; j++) {
              const a = adj(rs[i], rs[j]);
              if (a && isOpen(rs[i], rs[j])) {
                const f = new T.Mesh(
                  new T.PlaneGeometry(a.w, a.h),
                  M(Z[rs[i].type]),
                );
                f.rotation.x = -Math.PI / 2;
                f.position.set(a.x + a.w / 2, SL + 0.004, a.y + a.h / 2);
                add(f, { t: "floor", id: rs[i].id });
              }
            }
          if (pp) {
            const sh = new T.Shape(
                pp.pts.map((p) => new T.Vector2(p[0], -p[1])),
              ),
              m = new T.Mesh(
                new T.ExtrudeGeometry(sh, {
                  depth: SL - 0.02,
                  bevelEnabled: false,
                }),
                M("#d9cdb8"),
              );
            m.rotation.x = -Math.PI / 2;
            add(m, { t: "floor" });
          }
          // continuous external walls (one extruded solid per run, openings cut through)
          let ei = 0;
          rs.forEach((r) =>
            ["N", "E", "S", "W"].forEach((s) => {
              const g = G(r, s, 0),
                L = g[6],
                key = r.id + s;
              ext(r, s).forEach(([a, c]) => {
                const a2 = a < 1e-6 ? a - WT : a,
                  b2 = c > L - 1e-6 ? c + WT : c,
                  hl = [];
                [
                  [S.doors, "d"],
                  [S.wins, "w"],
                ].forEach(([A, k]) =>
                  A.forEach((d, i) => {
                    if (d.r != r.id || d.s != s) return;
                    const q = geo(d);
                    if (!q || q.other) return;
                    const mid = d.o + d.w / 2;
                    if (mid < a || mid > c) return;
                    hl.push({
                      u0: d.o - a2,
                      u1: d.o - a2 + d.w,
                      y0: k == "d" ? 0 : 0.9,
                      y1: Math.min(2.1, HW - 0.1),
                      k,
                      sl: !!(selO && selO.k == k && selO.i == i),
                      tag: { t: "open", k, i, id: d.r, key: d.r + d.s },
                    });
                  }),
                );
                wall(
                  g[0] + g[2] * a2,
                  g[1] + g[3] * a2,
                  g[2],
                  g[3],
                  -g[4],
                  -g[5],
                  b2 - a2,
                  WT,
                  HX(r.id),
                  SL,
                  MAT[S.clad[key] || 0][1],
                  { t: "ewall", id: r.id, key },
                  hl,
                  selWall == key && mode == "clad",
                  (ei++ % 7) * 0.0006,
                );
              });
            }),
          );
          if (IN)
            for (let i = 0; i < rs.length; i++)
              for (let j = i + 1; j < rs.length; j++) {
                const a = adj(rs[i], rs[j]);
                if (!a || isOpen(rs[i], rs[j])) continue;
                const hx = a.w >= a.h,
                  hl = [],
                  HP = EYE || rs[i].id === FID || rs[j].id === FID ? HW : HC;
                S.doors.forEach((d, k) => {
                  const q = geo(d);
                  if (!q || !q.other) return;
                  const x = q.x + (q.tx * q.w) / 2 - q.nx * 0.07,
                    y = q.y + (q.ty * q.w) / 2 - q.ny * 0.07;
                  if (
                    x > a.x - 0.02 &&
                    x < a.x + a.w + 0.02 &&
                    y > a.y - 0.02 &&
                    y < a.y + a.h + 0.02
                  ) {
                    const u = (q.tx ? q.x : q.y) - (hx ? a.x : a.y);
                    hl.push({
                      u0: u,
                      u1: u + q.w,
                      y0: 0,
                      y1: 2.1,
                      k: "d",
                      sl: !!(selO && selO.k == "d" && selO.i == k),
                      tag: { t: "open", k: "d", i: k, id: d.r, key: d.r + d.s },
                    });
                  }
                });
                hx
                  ? wall(
                      a.x,
                      a.y,
                      1,
                      0,
                      0,
                      1,
                      a.w,
                      a.h,
                      HP,
                      SL,
                      "#f1eee8",
                      { t: "iwall" },
                      hl,
                      false,
                      0.0003,
                    )
                  : wall(
                      a.x,
                      a.y,
                      0,
                      1,
                      1,
                      0,
                      a.h,
                      a.w,
                      HP,
                      SL,
                      "#f1eee8",
                      { t: "iwall" },
                      hl,
                      false,
                      0.0003,
                    );
              }
          // eaves (soffit slab + fascia) and porch columns
          if (eaves3 && !IN) {
            const EV = eaves(),
              yb = E0 - EAVE_H;
            EV.rects.forEach((r) =>
              bx(r.x0, r.x1, yb, E0, r.z0, r.z1, M("#e9e4d8"), { t: "eave" }),
            );
            EV.edges.forEach((e) => {
              const L = Math.hypot(e.x1 - e.x0, e.z1 - e.z0),
                m = new T.Mesh(
                  new T.BoxGeometry(L, EAVE_H + 0.04, 0.05),
                  M("#f7f4ec"),
                );
              m.position.set(
                (e.x0 + e.x1) / 2 + e.nx * 0.025,
                yb + EAVE_H / 2 - 0.02,
                (e.z0 + e.z1) / 2 + e.nz * 0.025,
              );
              m.rotation.y = -Math.atan2(e.z1 - e.z0, e.x1 - e.x0);
              add(m, { t: "eave" });
            });
            if (pp)
              pp.cols.forEach((c) => {
                const top = E0 - EAVE_H,
                  W2 = M("#f1ede3");
                if (top <= SL) return;
                bx(
                  c[0] - 0.17,
                  c[0] + 0.17,
                  SL - 0.02,
                  SL + 0.14,
                  c[1] - 0.17,
                  c[1] + 0.17,
                  W2,
                  { t: "ground" },
                );
                bx(
                  c[0] - 0.17,
                  c[0] + 0.17,
                  top - 0.14,
                  top,
                  c[1] - 0.17,
                  c[1] + 0.17,
                  W2,
                  { t: "ground" },
                );
                const sf = new T.Mesh(
                  new T.CylinderGeometry(0.1, 0.12, top - SL - 0.28, 20),
                  W2,
                );
                sf.position.set(c[0], (top + SL) / 2, c[1]);
                add(sf, { t: "ground" });
                bx(
                  c[0] - 0.13,
                  c[0] + 0.13,
                  SL + 0.14,
                  SL + 0.2,
                  c[1] - 0.13,
                  c[1] + 0.13,
                  W2,
                  { t: "ground" },
                );
              });
          }
          // roof
          if (roof3 && !IN) {
            const P = [],
              U = [];
            roofMesh().forEach((f) => {
              const q = f.map(([x, h, z]) => [x, E0 + h * tp, z]);
              for (let i = 1; i < q.length - 1; i++)
                [q[0], q[i], q[i + 1]].forEach((p) => {
                  P.push(p[0], p[1], p[2]);
                  U.push(p[0] * 0.55, p[2] * 0.55);
                });
            });
            const g = new T.BufferGeometry();
            g.setAttribute("position", new T.Float32BufferAttribute(P, 3));
            g.setAttribute("uv", new T.Float32BufferAttribute(U, 2));
            g.computeVertexNormals();
            add(
              new T.Mesh(
                g,
                new T.MeshStandardMaterial({
                  map: RT,
                  roughness: 0.8,
                  side: T.DoubleSide,
                  flatShading: true,
                }),
              ),
              { t: "roof" },
            );
          }
          // eye-level view: ceilings and a soft light in the room you are standing in
          // eye-level view: ceilings, cornices, light fixtures, and the lamps of the room you are standing in
          if (EYE) {
            rs.forEach((r) => {
              const c = new T.Mesh(
                new T.PlaneGeometry(r.w, r.h),
                M("#faf8f3", { emissive: "#fff3dd", emissiveIntensity: 0.42 }),
              );
              c.rotation.x = Math.PI / 2;
              c.position.set(r.x + r.w / 2, SL + HW, r.y + r.h / 2);
              c.receiveShadow = true;
              root.add(c);
              cornice(r, SL + HW);
              fixtures(r, SL + HW, r.id === FID);
            });
          }
          // internal view: room name + size labels
          if (IN && !EYE)
            rs.forEach((r) => {
              const c = document.createElement("canvas");
              c.width = 256;
              c.height = 96;
              const x = c.getContext("2d");
              x.fillStyle = "rgba(255,255,255,.9)";
              x.fillRect(0, 0, 256, 96);
              x.strokeStyle = "#64748b";
              x.lineWidth = 2;
              x.strokeRect(1, 1, 254, 94);
              x.fillStyle = "#0f172a";
              x.textAlign = "center";
              x.font = "bold 30px sans-serif";
              x.fillText(r.name, 128, 42, 240);
              x.font = "24px sans-serif";
              x.fillStyle = "#475569";
              x.fillText(
                uNum(r.w) + " x " + uNum(r.h) + " " + uName(),
                128,
                76,
                240,
              );
              const sp = new T.Sprite(
                  new T.SpriteMaterial({
                    map: new T.CanvasTexture(c),
                    depthTest: false,
                    transparent: true,
                  }),
                ),
                sw = Math.max(1, Math.min(2.4, r.w * 0.95));
              sp.scale.set(sw, sw * 0.375, 1);
              sp.position.set(r.x + r.w / 2, SL + 0.5, r.y + r.h / 2);
              sp.renderOrder = 5;
              root.add(sp);
            });
          // selection outlines + wall handles
          hg = new T.Group();
          root.add(hg);
          if (mode != "clad")
            sels.forEach((id) => {
              const r = R(id);
              if (!r) return;
              const l = new T.LineLoop(
                new T.BufferGeometry().setFromPoints(
                  [
                    [r.x, r.y],
                    [r.x + r.w, r.y],
                    [r.x + r.w, r.y + r.h],
                    [r.x, r.y + r.h],
                  ].map((p) => new T.Vector3(p[0], SL + 0.03, p[1])),
                ),
                new T.LineBasicMaterial({ color: "#2563eb", depthTest: false }),
              );
              l.renderOrder = 9;
              hg.add(l);
            });
          if (sel && R(sel) && mode == "massing" && sels.length < 2 && !msel) {
            const r = R(sel);
            [
              [r.x + r.w / 2, r.y],
              [r.x + r.w / 2, r.y + r.h],
              [r.x, r.y + r.h / 2],
              [r.x + r.w, r.y + r.h / 2],
            ].forEach((p) => {
              const m = new T.Mesh(
                new T.SphereGeometry(0.14, 16, 12),
                new T.MeshBasicMaterial({ color: "#2563eb", depthTest: false }),
              );
              m.position.set(p[0], SL + 0.03, p[1]);
              m.renderOrder = 10;
              hg.add(m);
            });
          }
        }
        let LIVECAM = null;
        window.render3d = function () {
          const cv = cvq;
          if (!cv || cv.clientWidth < 10) return;
          /* Phone flow (?embed=mobile): the 3D canvas fills its card instead of a fixed 4:5 strip, so no white bands above and below. */
          const FILL = /[?&]embed=mobile/.test(location.search),
            W = cv.clientWidth,
            Hh =
              FILL && cv.parentElement && cv.parentElement.clientHeight > 80
                ? cv.parentElement.clientHeight
                : Math.round(W * 0.8);
          cv.style.height = Hh + "px";
          const SL = S.slab || 0.3,
            HW = WH();
          $("rf").textContent = "Roof: " + (roof3 ? "on" : "off");
          $("ea").textContent = "Eaves: " + (eaves3 ? "on" : "off");
          $("hv").textContent = uNum(HW, 1);
          $("pv").textContent = S.pitch || 30;
          $("sv").textContent = uNum(SL, 2);
          {
            const IN = v3m == "int";
            $("vx").classList.toggle("on", !IN);
            $("vi").classList.toggle("on", IN);
            $("rf").style.display = $("ea").style.display = IN ? "none" : "";
            $("ct").style.display = IN ? "" : "none";
            $("ct").textContent = "Cut: " + (cut3 ? uLen(1.2, 1) : "full");
            const sl = $("v3sel");
            if (v3r && !R(v3r)) v3r = null;
            if (!v3r) v3e = false;
            $("v3rm").style.display = IN ? "inline-flex" : "none";
            const sg = S.rooms.map((r) => r.id + r.name).join("|");
            if (sl.dataset.sg !== sg) {
              sl.dataset.sg = sg;
              sl.innerHTML =
                '<option value="">Whole house</option>' +
                S.rooms
                  .map(
                    (r) =>
                      '<option value="' +
                      r.id +
                      '">' +
                      String(r.name)
                        .replace(/&/g, "&amp;")
                        .replace(/</g, "&lt;") +
                      "</option>",
                  )
                  .join("");
            }
            sl.value = v3r || "";
            const fr = v3r && R(v3r);
            $("v3eye").textContent = "View: " + (v3e ? "Inside" : "Orbit");
            $("v3rl").style.display = $("v3rr").style.display = v3e
              ? ""
              : "none";
            $("v3rn").textContent = fr
              ? fr.w.toFixed(2) +
                " x " +
                fr.h.toFixed(2) +
                " m, " +
                (fr.w * fr.h).toFixed(1) +
                " m2, wall " +
                HW.toFixed(1) +
                " m"
              : "";
          }
          const rs = S.rooms,
            pr = porchRect(),
            xs = rs.flatMap((r) => [r.x, r.x + r.w]),
            ys = rs.flatMap((r) => [r.y, r.y + r.h]);
          if (pr) {
            xs.push(pr.x, pr.x + pr.w);
            ys.push(pr.y, pr.y + pr.h);
          }
          const bx0 = Math.min(...xs),
            bx1 = Math.max(...xs),
            by0 = Math.min(...ys),
            by1 = Math.max(...ys);
          if (!(drag && cam.fit))
            cam.fit = {
              tx: (bx0 + bx1) / 2,
              tz: (by0 + by1) / 2,
              dist:
                (Math.hypot(
                  bx1 - bx0 + (MOBILE && v3m != "int" ? 7 : S.plot.on ? 6 : 3.6),
                  by1 - by0 + (MOBILE && v3m != "int" ? 7 : S.plot.on ? 6 : 3.6),
                ) /
                  2 /
                  Math.tan(0.35)) *
                1.15,
            };
          const k = JSON.stringify([
            S.rooms,
            S.doors,
            S.wins,
            S.clad,
            S.porch,
            S.plot,
            S.land,
            S.wh,
            S.pitch,
            S.slab,
            S.opens,
            roof3,
            eaves3,
            sels,
            sel,
            selWall,
            selO,
            mode,
            msel,
            v3m,
            cut3,
            v3r,
            v3e,
          ]);
          if (!sc) init();
          if (k != KEY) {
            KEY = k;
            build();
          }
          camSync();
          {
            const dv = $("v3def");
            if (dv) {
              const at = camIsDefault();
              dv.classList.toggle("on", at);
              dv.disabled = at;
            }
          }
          let { tx, tz } = cam.fit,
            dist = cam.fit.dist / cam.zoom,
            ly = 1.5,
            cp;
          const FR = v3m == "int" && v3r && R(v3r),
            EY = !!FR && v3e;
          if (FR) {
            tx = FR.x + FR.w / 2;
            tz = FR.y + FR.h / 2;
            dist =
              ((Math.hypot(FR.w + 2.4, FR.h + 2.4) / 2 / Math.tan(0.35)) *
                1.15) /
              cam.zoom;
          }
          /* Portrait card: pull back so the house keeps its width, then 12% closer so it leads the frame. */
          if (FILL && !EY && W / Hh < 1.25) dist *= (1.25 / (W / Hh)) * 0.88;
          let lx = tx,
            lz = tz;
          if (EY) {
            const lp = cam.pitch - 0.8;
            cp = [tx, 1.6, tz];
            lx = tx - Math.cos(lp) * Math.sin(cam.yaw);
            ly = 1.6 - Math.sin(lp);
            lz = tz - Math.cos(lp) * Math.cos(cam.yaw);
          } else
            cp = [
              tx + dist * Math.cos(cam.pitch) * Math.sin(cam.yaw),
              1.5 + dist * Math.sin(cam.pitch),
              tz + dist * Math.cos(cam.pitch) * Math.cos(cam.yaw),
            ];
          rd.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
          rd.setSize(W, Hh, false);
          cm.aspect = W / Hh;
          cm.fov = EY
            ? Math.max(35, Math.min(100, 80 / cam.zoom))
            : (2 * Math.atan(0.35) * 180) / Math.PI;
          /* Remember the on-screen outside camera so the PDF / preview 3D sheet can be framed exactly like this view. */
          LIVECAM = !EY && v3m == "ext" ? { tx, ty: 1.5, tz, dist, yaw: cam.yaw, pitch: cam.pitch } : null;
          cm.position.set(...cp);
          cm.up.set(0, 1, 0);
          cm.lookAt(lx, ly, lz);
          cm.updateProjectionMatrix();
          cm.updateMatrixWorld(true);
          const f = new T.Vector3(
              lx - cp[0],
              ly - cp[1],
              lz - cp[2],
            ).normalize(),
            rt = new T.Vector3(1, 0, 0).applyQuaternion(cm.quaternion),
            up = new T.Vector3(0, 1, 0).applyQuaternion(cm.quaternion);
          P3 = {
            cp,
            f: f.toArray(),
            rt: rt.toArray(),
            up: up.toArray(),
            FL: Hh / 2 / Math.tan((cm.fov * Math.PI) / 360),
            W,
            Hh,
            pj: (x, y, z) => {
              const v = new T.Vector3(x, y, z).project(cm);
              return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * Hh, 1];
            },
          };
          F3 = [];
          rd.render(sc, cm);
          if (window.IdrawPins) window.IdrawPins.frame(cm, root, W, Hh);
        };
        /* Offscreen renders of the editor's own 3D scene (tile roof, lawn, hedge, trees) for the PDF: four orthographic elevations and one isometric-style view.
           Uses a second WebGL renderer so the on-screen canvas never resizes or flickers, then restores the editor's view state. */
        /* Short text for the 3D camera as the PDF would use it: "def" while the view is the default (or inside / eye-level, which the export ignores). Part of the PDF cache key. */
        window.camKey = function () {
          if (v3m !== "ext" || v3e) return "def";
          const lf = LIVECAM ? "|" + LIVECAM.dist.toFixed(1) + "," + LIVECAM.tx.toFixed(1) + "," + LIVECAM.tz.toFixed(1) : "";
          if (camIsDefault()) return "def" + lf;
          return cam.yaw.toFixed(2) + "," + cam.pitch.toFixed(2) + "," + Math.min(cam.zoom, 1).toFixed(2) + lf;
        };
        window.renderViews = function (opts) {
          opts = opts || {};
          const front = ["N", "E", "S", "W"].includes(opts.front) ? opts.front : "S";
          if (!S.rooms.length) throw new Error("Nothing to render yet.");
          if (!sc) init();
          const keep = { v3m, roof3, eaves3, sels, sel, selWall, selO, v3r, v3e, cut3 };
          /* If the user has moved the 3D camera (outside view only), the 3D sheet is taken from that same view. */
          const liveCam = keep.v3m === "ext" && !keep.v3e && LIVECAM ? Object.assign({}, LIVECAM) : null;
          const camNow = keep.v3m === "ext" && !keep.v3e && !camIsDefault() ? { yaw: cam.yaw, pitch: cam.pitch, zoom: Math.min(cam.zoom, 1) } : null;   /* zoom is relative to the on-screen (portrait) fit, so it does not carry to the landscape sheet: keep the angle, never crop closer than the whole plot */
          const hemi = sc.children.find((c) => c.isHemisphereLight),
            hemiI = hemi ? hemi.intensity : 0.6,
            fog = sc.fog,
            bg = sc.background;
          const out = document.createElement("canvas"),
            r2 = new T.WebGLRenderer({ canvas: out, antialias: true, preserveDrawingBuffer: true });
          r2.shadowMap.enabled = true;
          r2.shadowMap.type = T.PCFSoftShadowMap;
          r2.setPixelRatio(1);
          const tagOf = (o) => {
            for (let p = o; p; p = p.parent) if (p.userData && p.userData.tag) return p.userData.tag;
            return null;
          };
          try {
            EXPORTING = true;
            v3m = "ext"; roof3 = true; eaves3 = true; sels = []; sel = null; selWall = null; selO = null; v3r = null; v3e = false;
            KEY = "";
            build();
            sc.fog = null;
            root.updateMatrixWorld(true);
            const SL = S.slab || 0.3, HW = WH(), PL = S.plot;
            // Building extents: every mesh that is not lawn, hedge, tree or path.
            const bb3 = new T.Box3(), tmp = new T.Box3();
            root.traverse((o) => {
              if (!o.isMesh) return;
              const t = tagOf(o);
              if (t && t.t === "ground") return;
              tmp.setFromObject(o);
              bb3.union(tmp);
            });
            const cx = (bb3.min.x + bb3.max.x) / 2, cz = (bb3.min.z + bb3.max.z) / 2, topY = bb3.max.y;
            const hedge = [];
            root.traverse((o) => {
              if (!o.isMesh) return;
              const hx = o.material && o.material.color ? o.material.color.getHexString() : "";
              // hedge boxes, tree trunks and tree crowns: hidden on the camera side of the elevations so they do not cover the walls
              if (hx === "3f6f33" || hx === "6b4a2b" || (o.geometry && /^Icosahedron/.test(o.geometry.type))) hedge.push(o);
            });
            const jpg = (w, h) => {
              r2.setSize(w, h, false);
              return out.toDataURL("image/jpeg", 0.92);
            };
            const sunFor = (dirToCam, right, spread) => {
              sun.position.set(cx + dirToCam.x * 12 + right.x * spread, 24, cz + dirToCam.z * 12 + right.z * spread);
              sun.target.position.set(cx, 0, cz);
              sun.target.updateMatrixWorld(true);
            };

            /* ---- elevations ---- */
            const K = opts.small ? 0.65 : 1, EW = Math.round(1850 * K), EH = Math.round(1000 * K), GROUND = 0.85;
            const wX = bb3.max.x - bb3.min.x, wZ = bb3.max.z - bb3.min.z;
            const Wm = Math.max(wX, wZ) / 0.926, Hm = (Wm * EH) / EW;
            const dirs = { S: [0, 1], N: [0, -1], E: [1, 0], W: [-1, 0] };
            const elev = {};
            const gblock = new T.Mesh(
              new T.BoxGeometry(Wm * 3, 0.5, Wm * 3),
              M(PL && PL.on ? "#7fae5a" : "#bdb8ae"),
            );
            gblock.position.set(cx, -0.25 - 0.001, cz);
            gblock.receiveShadow = true;
            root.add(gblock);
            sc.background = new T.Color("#f4f1ea");
            if (hemi) hemi.intensity = 0.85;
            ["N", "E", "S", "W"].forEach((s) => {
              const [dx, dz] = dirs[s];
              const camE = new T.OrthographicCamera(-Wm / 2, Wm / 2, Hm / 2, -Hm / 2, 0.1, 400);
              const cy = (GROUND - 0.5) * Hm;
              camE.position.set(cx + dx * 120, cy, cz + dz * 120);
              camE.up.set(0, 1, 0);
              camE.lookAt(cx, cy, cz);
              camE.updateProjectionMatrix();
              camE.updateMatrixWorld(true);
              // Hide hedge and trees on the camera side so they do not cover the walls.
              hedge.forEach((h) => {
                h.visible = !((h.position.x - cx) * dx + (h.position.z - cz) * dz > 0);
              });
              const right = new T.Vector3(1, 0, 0).applyQuaternion(camE.quaternion);
              sunFor({ x: dx, z: dz }, { x: -right.x, z: -right.z }, 9);
              r2.setSize(EW, EH, false);
              r2.render(sc, camE);
              const ndc = (x, y, z) => new T.Vector3(x, y, z).project(camE);
              const pa = ndc(bb3.min.x, 0, bb3.min.z), pb = ndc(bb3.max.x, 0, bb3.max.z);
              const xs = [pa.x, pb.x].map((v) => (v + 1) / 2), yOf = (y) => (1 - (ndc(cx, y, cz).y + 1) / 2);
              const horiz = s === "N" || s === "S";
              const x0 = horiz ? Math.min(...xs) : 0.5 - wZ / Wm / 2, x1 = horiz ? Math.max(...xs) : 0.5 + wZ / Wm / 2;
              elev[s] = {
                img: out.toDataURL("image/jpeg", 0.92),
                w: EW, h: EH,
                widthM: +(horiz ? wX : wZ).toFixed(2),
                heightM: +topY.toFixed(2),
                x0, x1,
                ground: yOf(0),
                floorAt: yOf(SL),
                eaveAt: yOf(SL + HW),
                topAt: yOf(topY),
                wallM: +HW.toFixed(2),
              };
            });
            root.remove(gblock);
            gblock.geometry.dispose();
            hedge.forEach((h) => (h.visible = true));

            /* ---- isometric-style view: front and right faces toward the viewer, whole plot in frame ---- */
            if (hemi) hemi.intensity = hemiI;
            sc.background = bg;
            /* 3D page: the garden is back (lawn, hedge, trees, car); rebuild once with it before the camera is placed */
            ISO_EST = true; KEY = ""; build(); root.updateMatrixWorld(true);
            const SHEET_YAW = -0.52, SHEET_PITCH = 0.09; /* the fixed three-quarter view from the front-left that the sheet uses, whatever the viewer is showing */
            const SHEET_PITCH_MAX = 0.26; /* radians (~15 deg): lower eye-level-ish three-quarter angle for the 3D sheet; raise to look down more */
            const IW = Math.round(1800 * K), IH = Math.round(1100 * K);
            const base = { S: 0, E: Math.PI / 2, N: Math.PI, W: (3 * Math.PI) / 2 }[front], yaw = base + SHEET_YAW, pitch = SHEET_PITCH;
            const camI = new T.PerspectiveCamera((2 * Math.atan(0.35) * 180) / Math.PI, IW / IH, 0.1, 500);
            const pts = [];
            const addBox = (x0, x1, y0, y1, z0, z1) => [x0, x1].forEach((x) => [y0, y1].forEach((y) => [z0, z1].forEach((z) => pts.push(new T.Vector3(x, y, z)))));
            const PM = 2.5; /* tighter garden margin so the house fills the sheet */
            addBox(bb3.min.x - PM, bb3.max.x + PM, 0, topY, bb3.min.z - PM, bb3.max.z + PM);
            /* Framed on the house with a garden margin (hedges and trees in front), like the editor's default view; the plot edge may fall outside the frame. */
            let tx = cx, tz = cz, ty = topY * 0.3;
            let dist = Math.hypot(bb3.max.x - bb3.min.x + 5, bb3.max.z - bb3.min.z + 5) / 2 / Math.tan(0.35);
            for (let it = 0; it < 6; it++) {
              camI.position.set(tx + dist * Math.cos(pitch) * Math.sin(yaw), ty + dist * Math.sin(pitch), tz + dist * Math.cos(pitch) * Math.cos(yaw));
              camI.up.set(0, 1, 0);
              camI.lookAt(tx, ty, tz);
              camI.updateProjectionMatrix();
              camI.updateMatrixWorld(true);
              let nx0 = 9, nx1 = -9, ny0 = 9, ny1 = -9;
              pts.forEach((p) => {
                const v = p.clone().project(camI);
                nx0 = Math.min(nx0, v.x); nx1 = Math.max(nx1, v.x); ny0 = Math.min(ny0, v.y); ny1 = Math.max(ny1, v.y);
              });
              const need = Math.max((nx1 - nx0) / 2, (ny1 - ny0) / 2) / 0.94;
              dist *= Math.pow(need, 0.9);
              // re-centre in the frame
              const rgt = new T.Vector3(1, 0, 0).applyQuaternion(camI.quaternion), upv = new T.Vector3(0, 1, 0).applyQuaternion(camI.quaternion);
              const half = dist * Math.tan(0.35);
              const mx = (nx0 + nx1) / 2, my = (ny0 + ny1) / 2;
              tx += rgt.x * mx * half * (IW / IH) + upv.x * my * half;
              ty += rgt.y * mx * half * (IW / IH) + upv.y * my * half;
              tz += rgt.z * mx * half * (IW / IH) + upv.z * my * half;
            }
            /* Same target, distance, angle and lens as the editor's 3D viewer, so the sheet shows what the viewer shows (wider only because the sheet is landscape). */
            camI.position.set(tx + dist * Math.cos(pitch) * Math.sin(yaw), ty + dist * Math.sin(pitch), tz + dist * Math.cos(pitch) * Math.cos(yaw));
            camI.lookAt(tx, ty, tz);
            camI.updateProjectionMatrix();
            camI.updateMatrixWorld(true);
            const rgtI = new T.Vector3(1, 0, 0).applyQuaternion(camI.quaternion);
            sunFor({ x: Math.sin(yaw), z: Math.cos(yaw) }, { x: -rgtI.x, z: -rgtI.z }, 10);
            r2.setSize(IW, IH, false);
            r2.render(sc, camI);
            const iso = { img: out.toDataURL("image/jpeg", 0.92), w: IW, h: IH, yaw };
            return { iso, elev, front };
          } finally {
            EXPORTING = false; ISO_EST = false;
            r2.dispose();
            if (r2.forceContextLoss) r2.forceContextLoss();
            sc.fog = fog;
            sc.background = bg;
            if (hemi) hemi.intensity = hemiI;
            v3m = keep.v3m; roof3 = keep.roof3; eaves3 = keep.eaves3; sels = keep.sels; sel = keep.sel; selWall = keep.selWall; selO = keep.selO; v3r = keep.v3r; v3e = keep.v3e; cut3 = keep.cut3;
            KEY = "";
            try { window.render3d(); } catch (e) { /* 3D view hidden: it rebuilds when shown */ }
          }
        };
        window.pick3 = function (e) {
          if (!P3 || !root) return {};
          const rc = cvq.getBoundingClientRect(),
            sx = e.clientX - rc.left,
            sy = e.clientY - rc.top;
          if (mode == "massing" && sel && R(sel) && sels.length < 2 && !msel) {
            const r = R(sel);
            for (const [m, x, z] of [
              ["n", r.x + r.w / 2, r.y],
              ["s", r.x + r.w / 2, r.y + r.h],
              ["w", r.x, r.y + r.h / 2],
              ["e", r.x + r.w, r.y + r.h / 2],
            ]) {
              const p = P3.pj(x, (S.slab || 0.3) + 0.03, z);
              if (Math.hypot(p[0] - sx, p[1] - sy) < 20) return { m, id: sel };
            }
          }
          const rc2 = new T.Raycaster();
          rc2.setFromCamera(
            new T.Vector2((sx / P3.W) * 2 - 1, -(sy / P3.Hh) * 2 + 1),
            cm,
          );
          for (const h of rc2.intersectObjects(root.children, true)) {
            const t = h.object.userData.tag;
            if (!t || t.t == "roof" || t.t == "eave" || t.t == "iwall")
              continue;
            if (t.t == "ground") return {};
            if (mode == "massing") return t.id ? { m: "move", id: t.id } : {};
            if (mode == "fen")
              return t.t == "open"
                ? { m: "open", k: t.k, i: t.i }
                : t.id
                  ? { m: "pick", id: t.id }
                  : {};
            return t.key ? { m: "wall", k: t.key } : {};
          }
          return {};
        };
      })();