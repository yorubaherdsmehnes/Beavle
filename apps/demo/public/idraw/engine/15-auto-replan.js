/* 15-auto-replan.js - Auto re-plan when room counts change. Classic script: shares global scope with the other engine files; load order matters. */
      /* ===== Auto re-plan: redesign the whole layout whenever the room counts change ===== */
      const RP = (() => {
        const U = 0.05,
          GPU = 3,
          DW = 18,
          DWB = 15,
          DWE = 24; // grid unit (m), wall gap (units), door widths (units)
        const AREA = {
          living: 26,
          dining: 12,
          kitchen: 10.5,
          "master-bedroom": 19.6,
          bedroom: 16.3,
          bathroom: 4.5,
          corridor: 5,
          study: 9,
        };
        const WBASE = {
          living: 30,
          dining: 30,
          kitchen: 24,
          "master-bedroom": 24,
          bedroom: 24,
          study: 24,
          bathroom: 14,
          corridor: 0,
        };
        const HUBS = {
          living: 1,
          dining: 1,
          kitchen: 1,
          corridor: 1,
          study: 1,
        };
        const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
        const prng = (s) => () => {
          s |= 0;
          s = (s + 0x6d2b79f5) | 0;
          let t = Math.imul(s ^ (s >>> 15), 1 | s);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
        const hash = (str) => {
          let h = 2166136261;
          for (let i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 16777619);
          }
          return h >>> 0;
        };

        /* two rooms (unit rects) facing each other across a wall gap: which sides, and the shared stretch */
        function share(a, b) {
          let lo, hi;
          if (a.x + a.w + GPU == b.x) {
            lo = Math.max(a.y, b.y);
            hi = Math.min(a.y + a.h, b.y + b.h);
            if (hi > lo) return { sa: "E", sb: "W", lo, hi };
          }
          if (b.x + b.w + GPU == a.x) {
            lo = Math.max(a.y, b.y);
            hi = Math.min(a.y + a.h, b.y + b.h);
            if (hi > lo) return { sa: "W", sb: "E", lo, hi };
          }
          if (a.y + a.h + GPU == b.y) {
            lo = Math.max(a.x, b.x);
            hi = Math.min(a.x + a.w, b.x + b.w);
            if (hi > lo) return { sa: "S", sb: "N", lo, hi };
          }
          if (b.y + b.h + GPU == a.y) {
            lo = Math.max(a.x, b.x);
            hi = Math.min(a.x + a.w, b.x + b.w);
            if (hi > lo) return { sa: "N", sb: "S", lo, hi };
          }
          return null;
        }

        /* ---- what has to be planned: units (bedroom + ensuite) and single rooms ---- */
        function makeLeaves(cnt, mint) {
          const L = [],
            seen = {},
            lab = (t, b) => {
              seen[t] = (seen[t] || 0) + 1;
              return seen[t] > 1 ? b + " " + seen[t] : b;
            };
          const beds = [];
          for (let i = 0; i < cnt["master-bedroom"]; i++)
            beds.push("master-bedroom");
          for (let i = 0; i < cnt.bedroom; i++) beds.push("bedroom");
          let nb = cnt.bathroom,
            wc = 0;
          const ens = beds.map(() => false);
          if (nb > 0 && beds.length) {
            ens[0] = true;
            nb--;
          } // first bathroom: master ensuite
          if (nb > 0 && cnt.living > 0) {
            wc = 1;
            nb--;
          } // next: visitors' WC off the living room
          for (let i = 1; i < beds.length && nb > 0; i++) {
            ens[i] = true;
            nb--;
          } // then ensuites for the other bedrooms
          let mi = 0,
            bi = 0;
          beds.forEach((t, i) => {
            const name =
              t == "master-bedroom"
                ? ++mi > 1
                  ? "Master bedroom " + mi
                  : "Master bedroom"
                : "Bedroom " + (cnt["master-bedroom"] + ++bi);
            const bed = { id: mint(t), type: t, name, t: AREA[t] };
            const en = ens[i]
              ? {
                  id: mint("bathroom"),
                  type: "bathroom",
                  name:
                    "Bath (" +
                    (t == "master-bedroom"
                      ? name.replace("Master bedroom", "Master")
                      : name) +
                    " Ensuite)",
                  t: t == "master-bedroom" ? 4.8 : 4.2,
                  role: { ens: bed.id },
                }
              : null;
            L.push({
              k: "unit",
              bed,
              en,
              a: (bed.t + (en ? en.t : 0)) * 1.07,
              z: 0,
            });
          });
          if (wc)
            L.push({
              k: "room",
              r: {
                id: mint("bathroom"),
                type: "bathroom",
                name: "WC",
                t: 3,
                role: { wc: 1 },
              },
              a: 3.2,
              z: 1,
            });
          for (let i = 0; i < nb; i++)
            L.push({
              k: "room",
              r: {
                id: mint("bathroom"),
                type: "bathroom",
                name: lab("bathroom", "Bathroom"),
                t: 4.5,
                role: { shared: 1 },
              },
              a: 4.8,
              z: 1,
            });
          const NMS = {
            living: "Living",
            dining: "Dining",
            kitchen: "Kitchen",
            corridor: "Corridor",
            study: "Study",
          };
          ["living", "dining", "kitchen", "study", "corridor"].forEach((t) => {
            for (let i = 0; i < cnt[t]; i++) {
              const ta = t == "living" && cnt.living > 1 ? 20 : AREA[t];
              L.push({
                k: "room",
                r: { id: mint(t), type: t, name: lab(t, NMS[t]), t: ta },
                a: ta * 1.07,
                z: t == "corridor" ? 1 : 2,
              });
            }
          });
          return L;
        }

        /* ---- slicing floorplan (treemap) over an ordered list of leaves ---- */
        function treemap(items, W, H, rnd) {
          const out = [],
            cut = (len, f) => {
              const m = Math.min(6, len >> 1);
              return clamp(Math.round(len * f), m, len - m);
            };
          const rec = (it, x, y, w, h) => {
            if (it.length == 1) {
              out.push({ leaf: it[0], x, y, w, h });
              return;
            }
            const tot = it.reduce((s, i) => s + i.a, 0),
              tgt = tot * (0.12 + rnd() * 0.76);
            let acc = 0,
              bi = 1,
              bd = 1e18;
            for (let i = 1; i < it.length; i++) {
              acc += it[i - 1].a;
              const d = Math.abs(acc - tgt);
              if (d < bd) {
                bd = d;
                bi = i;
              }
            }
            const A = it.slice(0, bi),
              B = it.slice(bi),
              fa = A.reduce((s, i) => s + i.a, 0) / tot,
              vert = w > h ? rnd() < 0.88 : rnd() < 0.12;
            if (vert) {
              const wa = cut(w, fa);
              rec(A, x, y, wa, h);
              rec(B, x + wa, y, w - wa, h);
            } else {
              const ha = cut(h, fa);
              rec(A, x, y, w, ha);
              rec(B, x, y + ha, w, h - ha);
            }
          };
          rec(items, 0, 0, W, H);
          return out;
        }

        /* ---- turn treemap cells into rooms (units), splitting each bedroom unit into bedroom + ensuite ---- */
        function rooms(cells, W, H, mins) {
          const R = [],
            act = (c) => {
              const X = c.x + (c.x > 0 ? GPU : 0),
                Y = c.y + (c.y > 0 ? GPU : 0);
              return { x: X, y: Y, w: c.x + c.w - X, h: c.y + c.h - Y };
            };
          const hubs = cells
            .filter(
              (c) =>
                c.leaf.k == "room" &&
                HUBS[c.leaf.r.type] &&
                c.leaf.r.type != "kitchen",
            )
            .map(act);
          let pen = 0;
          cells.forEach((c) => {
            const g = act(c),
              lf = c.leaf;
            if (lf.k == "room") {
              R.push(Object.assign({}, lf.r, g));
              return;
            }
            if (!lf.en) {
              R.push(Object.assign({}, lf.bed, g));
              return;
            }
            let best = null;
            ["N", "S", "E", "W"].forEach((s) => {
              const len = s == "N" || s == "S" ? g.w : g.h,
                oth = s == "N" || s == "S" ? g.h : g.w;
              let t = Math.max(30, Math.ceil(lf.en.t / (len * U * U)));
              if (t > oth - GPU - 20) return;
              let e, b;
              if (s == "N") {
                e = { x: g.x, y: g.y, w: g.w, h: t };
                b = { x: g.x, y: g.y + t + GPU, w: g.w, h: g.h - t - GPU };
              } else if (s == "S") {
                b = { x: g.x, y: g.y, w: g.w, h: g.h - t - GPU };
                e = { x: g.x, y: g.y + g.h - t, w: g.w, h: t };
              } else if (s == "W") {
                e = { x: g.x, y: g.y, w: t, h: g.h };
                b = { x: g.x + t + GPU, y: g.y, w: g.w - t - GPU, h: g.h };
              } else {
                b = { x: g.x, y: g.y, w: g.w - t - GPU, h: g.h };
                e = { x: g.x + g.w - t, y: g.y, w: t, h: g.h };
              }
              const sh = Math.min(b.w, b.h) * U,
                mn = mins[lf.bed.type] || 3,
                asp = Math.max(e.w, e.h) / Math.min(e.w, e.h);
              let p =
                (sh < mn ? 300 * (mn - sh) + 40 : 0) +
                Math.abs((b.w * b.h * U * U) / lf.bed.t - 1) * 10 +
                (asp > 3 ? (asp - 3) * 6 : 0);
              const extS =
                s == "N"
                  ? e.y == 0
                  : s == "S"
                    ? e.y + e.h == H
                    : s == "W"
                      ? e.x == 0
                      : e.x + e.w == W;
              if (!extS) p += 5;
              if (
                !hubs.some((h) => {
                  const q = share(b, h);
                  return q && q.hi - q.lo >= DW + 4;
                })
              )
                p += 120;
              const be =
                (b.y == 0) + (b.y + b.h == H) + (b.x == 0) + (b.x + b.w == W);
              if (be < 2) p += be ? 18 : 100;
              if (!best || p < best.p) best = { p, e, b };
            });
            if (!best) {
              R.push(Object.assign({}, lf.bed, g));
              pen += 400;
              return;
            }
            R.push(Object.assign({}, lf.bed, best.b));
            R.push(Object.assign({}, lf.en, best.e));
            pen += best.p * 0.1;
          });
          return { R, pen };
        }

        /* ---- doors: entrance, a connected network through living/dining/kitchen/corridor, every bed/bath reachable ---- */
        function openings(R, W, H) {
          const iv = (r, s) =>
              (r.oc || (r.oc = { N: [], E: [], S: [], W: [] }))[s],
            doors = [];
          let fails = 0;
          const ok = (r, s, a, b) =>
              iv(r, s).every(([c, d]) => b + 2 <= c || a >= d + 2),
            byId = {};
          R.forEach((r) => (byId[r.id] = r));
          /* `pref`: exact start to use when it fits (keeps two doors on one line); `bias`: "lo" / "hi" pushes the
             opening toward that end of the shared wall instead of centring it; `out`: where to record it
             (service windows go to `svc`, not `doors`). */
          const svc = [];
          let klane = null; // the living -> kitchen door: { side of the kitchen, start, end }
          const place = (a, sa, b, sb, lo, hi, w, pref, bias, out) => {
            const fits = (o) =>
              o >= lo + 2 &&
              o + w <= hi - 2 &&
              ok(a, sa, o, o + w) &&
              (!b || ok(b, sb, o, o + w));
            let bo = null,
              bd = 1e9;
            if (pref != null && fits(pref)) bo = pref;
            else {
              const m =
                bias == "lo"
                  ? lo + 6 + w / 2
                  : bias == "hi"
                    ? hi - 6 - w / 2
                    : (lo + hi) / 2;
              for (let o = lo + 2; o + w <= hi - 2; o++) {
                const d = Math.abs(o + w / 2 - m);
                if (d < bd && fits(o)) {
                  bd = d;
                  bo = o;
                }
              }
            }
            if (bo == null) return false;
            iv(a, sa).push([bo, bo + w]);
            if (b) iv(b, sb).push([bo, bo + w]);
            (out || doors).push({
              r: a.id,
              s: sa,
              o: bo - (sa == "N" || sa == "S" ? a.x : a.y),
              w,
            });
            if (!out && !klane && b) {
              const k = a.type == "kitchen" ? a : b.type == "kitchen" ? b : null;
              if (k && (a.type == "living" || b.type == "living"))
                klane = { s: k == a ? sa : sb, a: bo, b: bo + w };
            }
            return true;
          };
          const edges = [];
          for (let i = 0; i < R.length; i++)
            for (let j = i + 1; j < R.length; j++) {
              const q = share(R[i], R[j]);
              if (q) edges.push({ a: R[i], b: R[j], q });
            }
          const par = R.map((_, i) => i),
            ix = new Map(R.map((r, i) => [r.id, i])),
            f = (x) => (par[x] == x ? x : (par[x] = f(par[x]))),
            un = (a, b) => {
              a = f(ix.get(a.id));
              b = f(ix.get(b.id));
              if (a == b) return false;
              par[a] = b;
              return true;
            };
          const tp = (a, b) =>
            a.type < b.type ? a.type + "|" + b.type : b.type + "|" + a.type;
          const hub = edges.filter((e) => HUBS[e.a.type] && HUBS[e.b.type]);
          hub.forEach((e) => {
            if (tp(e.a, e.b) == "dining|living" && e.q.hi - e.q.lo > 6)
              un(e.a, e.b);
          }); // open-plan: no door needed
          const rk = (e) =>
            ({
              "corridor|living": 1,
              "dining|kitchen": 9,
              "kitchen|living": 3,
              "corridor|study": 3,
              "living|study": 4,
              "living|living": 4,
              "corridor|dining": 4,
            })[tp(e.a, e.b)] || 6;
          /* The kitchen's door from the living room sits toward the end of the wall AWAY from the dining room, so
             the lane through the kitchen runs along one side and the cabinets take the other. */
          const kbias = (a, b) => {
            const k = a.type == "kitchen" ? a : b.type == "kitchen" ? b : null;
            if (!k || (a.type != "living" && b.type != "living")) return null;
            const dn = edges.find(
              (e) =>
                (e.a == k && e.b.type == "dining") ||
                (e.b == k && e.a.type == "dining"),
            );
            const sd = dn ? (dn.a == k ? dn.q.sa : dn.q.sb) : null;
            return sd == "E" ? "lo" : "hi";
          };
          [...hub]
            .sort((x, y) => rk(x) - rk(y))
            .forEach((e) => {
              if (
                f(ix.get(e.a.id)) != f(ix.get(e.b.id)) &&
                place(e.a, e.q.sa, e.b, e.q.sb, e.q.lo, e.q.hi, DW, null, kbias(e.a, e.b))
              )
                un(e.a, e.b);
            });
          R.filter((r) => r.type == "kitchen").forEach((k) =>
            hub.forEach((e) => {
              const o = e.a == k ? e.b : e.b == k ? e.a : null;
              if (!o || (o.type != "dining" && o.type != "living")) return;
              const sa = e.a == k ? e.q.sa : e.q.sb,
                sb = e.a == k ? e.q.sb : e.q.sa;
              const has = iv(k, sa).some(([c, d]) => e.q.lo <= c && d <= e.q.hi);
              if (o.type == "dining") {
                // No door between dining and kitchen: a service window in the shared wall instead
                // (a door only survives above when it was the kitchen's only way in).
                if (!has)
                  for (const sw of [24, 18, 14])
                    if (place(o, sb, k, sa, e.q.lo, e.q.hi, sw, null, null, svc)) break;
                return;
              }
              if (!has) place(k, sa, o, sb, e.q.lo, e.q.hi, DW, null, kbias(k, o));
            }),
          );
          const PR = {
            bed: { corridor: 1, living: 2, dining: 3, study: 4 },
            wc: { living: 1, corridor: 2, dining: 3, study: 4 },
            shared: { corridor: 1, living: 2, dining: 3, study: 4 },
          };
          R.forEach((r) => {
            if (
              r.type != "bedroom" &&
              r.type != "master-bedroom" &&
              r.type != "bathroom"
            )
              return;
            if (r.role && r.role.ens) {
              const bd = byId[r.role.ens],
                q = bd && share(bd, r);
              if (!q || !place(bd, q.sa, r, q.sb, q.lo, q.hi, DWB)) fails++;
              return;
            }
            const pr =
                r.role && r.role.wc
                  ? PR.wc
                  : r.role && r.role.shared
                    ? PR.shared
                    : PR.bed,
              w = r.type == "bathroom" ? DWB : DW;
            const cand = edges
              .filter(
                (e) => (e.a == r && pr[e.b.type]) || (e.b == r && pr[e.a.type]),
              )
              .map((e) => ({
                e,
                o: e.a == r ? e.b : e.a,
                s: e.a == r ? e.q.sa : e.q.sb,
                s2: e.a == r ? e.q.sb : e.q.sa,
              }))
              .sort((x, y) => pr[x.o.type] - pr[y.o.type]);
            for (const c of cand) {
              if (place(r, c.s, c.o, c.s2, c.e.q.lo, c.e.q.hi, w)) {
                r.via = c.o.type;
                r.viaR = c.o;
                if (c.o.type == "living" && r.role && r.role.wc) r.toLiving = 1;
                return;
              }
            }
            fails += 1;
            const alt = edges
              .filter((e) => e.a == r || e.b == r)
              .map((e) => ({
                e,
                o: e.a == r ? e.b : e.a,
                s: e.a == r ? e.q.sa : e.q.sb,
                s2: e.a == r ? e.q.sb : e.q.sa,
              }))
              .filter((c) => !(c.o.role && c.o.role.ens));
            for (const c of alt)
              if (place(r, c.s, c.o, c.s2, c.e.q.lo, c.e.q.hi, w)) return;
          });
          const hr = R.filter((r) => HUBS[r.type]);
          if (hr.length) {
            const c0 = f(ix.get(hr[0].id));
            hr.forEach((r) => {
              if (f(ix.get(r.id)) != c0) fails++;
            });
          }
          const lv = R.find((r) => r.type == "living");
          if (lv) {
            let done = false;
            for (const s of ["S", "E", "W", "N"]) {
              const ex =
                s == "S"
                  ? lv.y + lv.h == H
                  : s == "N"
                    ? lv.y == 0
                    : s == "E"
                      ? lv.x + lv.w == W
                      : lv.x == 0;
              if (!ex) continue;
              const lo = s == "N" || s == "S" ? lv.x : lv.y,
                hi = lo + (s == "N" || s == "S" ? lv.w : lv.h);
              if (place(lv, s, null, null, lo, hi, DWE)) {
                done = true;
                if (s != "S") fails += 0.12;
                break;
              }
            }
            if (!done) fails++;
          }
          const ki = R.find((r) => r.type == "kitchen");
          if (ki) {
            // Try the wall opposite the living-room door first, on the very same line (straight circulation lane).
            const opp = klane ? { N: "S", S: "N", E: "W", W: "E" }[klane.s] : null;
            const order = ["N", "W", "E", "S"];
            if (opp) order.splice(order.indexOf(opp), 1), order.unshift(opp);
            for (const s of order) {
              const ex =
                s == "S"
                  ? ki.y + ki.h == H
                  : s == "N"
                    ? ki.y == 0
                    : s == "E"
                      ? ki.x + ki.w == W
                      : ki.x == 0;
              if (!ex) continue;
              const lo = s == "N" || s == "S" ? ki.x : ki.y,
                hi = lo + (s == "N" || s == "S" ? ki.w : ki.h);
              if (place(ki, s, null, null, lo, hi, DW, s == opp ? klane.a : null)) break;
            }
          }
          return { doors, fails, svc };
        }

        /* ---- windows on every outer wall, widths tuned to land inside the 10-25% wall-to-window target ---- */
        function windows(R, W, H) {
          const run = (fac, fe) => {
            const wins = [];
            let sum = 0;
            R.forEach((r) => {
              const base = WBASE[r.type];
              if (!base) return;
              [
                ["N", r.y == 0],
                ["S", r.y + r.h == H],
                ["W", r.x == 0],
                ["E", r.x + r.w == W],
              ].forEach(([s, ex]) => {
                if (!ex) return;
                const hz = s == "N" || s == "S",
                  lo = hz ? r.x : r.y,
                  len = hz ? r.w : r.h,
                  I = ((r.oc && r.oc[s]) || []).map((a) => a.slice());
                let w = Math.round(base * fac * (hz ? 1 : fe));
                if (r.type == "bathroom") w = Math.min(w, 20);
                w = Math.min(w, len - 8);
                if (w < 10) return;
                const n =
                  r.type == "bathroom" || !hz
                    ? 1
                    : clamp(Math.floor(len / 60), 1, 3);
                for (let i = 0; i < n; i++) {
                  const c = lo + ((i + 0.5) * len) / n;
                  let pick = null;
                  for (let d = 0; d <= len / 2 && pick == null; d++)
                    for (const sg of [1, -1]) {
                      const a = Math.round(c - w / 2 + sg * d);
                      if (
                        a >= lo + 3 &&
                        a + w <= lo + len - 3 &&
                        I.every(([p, q]) => a + w + 2 <= p || a >= q + 2)
                      ) {
                        pick = a;
                        break;
                      }
                    }
                  if (pick == null) continue;
                  I.push([pick, pick + w]);
                  sum += w;
                  wins.push({ r: r.id, s, o: pick - lo, w });
                }
              });
            });
            return { wins, sum };
          };
          const TL = 2 * (W + H) - 8;
          let fe = 0.85,
            res;
          for (let k = 0; k < 8; k++) {
            const t = run(1, fe),
              f = t.sum ? clamp((0.44 * TL) / t.sum, 0.7, 1.8) : 1;
            res = run(f, fe);
            const ew = res.wins
                .filter((w) => w.s == "E" || w.s == "W")
                .reduce((q, w) => q + w.w, 0),
              tt = res.wins.reduce((q, w) => q + w.w, 0);
            if (!tt || ew / tt <= 0.32) break;
            fe *= 0.78;
          }
          return res.wins;
        }

        /* ---- score a candidate layout: lower is better ---- */
        function cost(R, od, pen, W, H, mins, plot) {
          let c = od.fails * 500 + pen + od.doors.length * 0.4;
          const byT = (t) => R.filter((r) => r.type == t),
            nExt = (r) =>
              (r.y == 0) + (r.x + r.w == W) + (r.y + r.h == H) + (r.x == 0);
          R.forEach((r) => {
            const w = r.w * U,
              h = r.h * U,
              sh = Math.min(w, h),
              lg = Math.max(w, h),
              asp = lg / sh;
            let mn = mins[r.type] || 2;
            if (r.role && r.role.wc)
              mn = r.toLiving ? mins["guest-wc"] || 0.9 : mins.bathroom || 1.5;
            if (sh < mn - 1e-6) c += 400 * (mn - sh) + 60;
            if (r.role && r.role.wc && r.toLiving && sh > 1.0001)
              c += 6 + 30 * (sh - 1);
            const AS = {
              living: 2,
              dining: 2,
              kitchen: 1.8,
              "master-bedroom": 1.45,
              bedroom: 1.45,
              study: 1.6,
              bathroom: 2.6,
            };
            if (r.type == "corridor") {
              if (sh > 1.8) c += 12 * (sh - 1.8);
            } else if (asp > AS[r.type]) c += 45 * (asp - AS[r.type]);
            if (r.role && r.role.ens && asp > 2.2) c += 8 * (asp - 2.2);
            c += Math.abs((w * h) / r.t - 1) * (r.role && r.role.ens ? 14 : 6);
            const ne = nExt(r),
              hab = r.type != "bathroom" && r.type != "corridor";
            if (hab && ne == 0) {
              const lvAdj =
                r.type == "dining" &&
                R.some((o) => o.type == "living" && share(r, o));
              c += lvAdj ? 40 : r.type == "study" ? 100 : 250;
            }
            if (r.type == "bedroom" || r.type == "master-bedroom") {
              if (ne == 0) c += 250;
              else if (ne == 1) c += 40;
              if (r.via == "dining")
                c += R.some((o) => o.type == "living" && share(o, r.viaR))
                  ? 4
                  : 40;
              else if (r.via == "study") c += 45;
            }
          });
          const lv = byT("living")[0],
            dn = byT("dining")[0],
            ki = byT("kitchen")[0];
          if (lv && lv.y + lv.h != H) c += 45;
          if (lv && dn) {
            const q = share(lv, dn);
            if (!(q && q.hi - q.lo > 6)) c += 70;
          }
          if (ki) {
            const ok = (o) => {
              const q = o && share(ki, o);
              return q && q.hi - q.lo >= DW + 4;
            };
            if (!ok(dn)) {
              c += ok(lv) ? 8 : 60;
            }
          }
          if (ki && nExt(ki) == 0) c += 40;
          byT("corridor").forEach((r) => {
            let n = 0;
            R.forEach((o) => {
              if (o != r && share(r, o)) n++;
            });
            if (n < 2) c += 25;
          });
          const asp = W / H;
          if (asp < 1.25) c += 60 * (1.25 - asp);
          if (asp > 1.9) c += 30 * (asp - 1.9);
          if (plot) {
            const mg = 2 * (0.9 + 0.225) + 0.2,
              ex =
                Math.max(0, W * U + mg - plot.w) +
                Math.max(0, H * U + mg - plot.d);
            c += ex * 60;
          }
          return c;
        }

        /* ---- search ---- */
        function plan(cnt, mint, opt) {
          opt = opt || {};
          const mins = opt.mins || {},
            leaves = makeLeaves(cnt, mint);
          if (!leaves.length) return null;
          const tot = leaves.reduce((s, l) => s + l.a, 0),
            rnd = prng(hash(JSON.stringify(cnt))),
            N = opt.iters || 2800,
            K = 8,
            M = opt.steps || 800,
            ASP = [1.3, 1.5, 1.7, 1.9, 2.1, 2.3, 1.15];
          let best = null;
          const elite = [];
          const sum = (a) => a.reduce((q, l) => q + l.a, 0);
          /* grouped slicing: top level splits the box into columns ('c') or bands ('r') of leaf groups, each group is a slicing treemap */
          const gmap = (order, sizes, sub, dir, W, H, rn) => {
            const gs = [];
            let k = 0;
            sizes.forEach((n) => {
              gs.push(order.slice(k, k + n));
              k += n;
            });
            const L = dir == "c" ? W : H,
              out = [];
            let acc = 0;
            gs.forEach((g, i) => {
              const last = i == gs.length - 1,
                room = 6 * (gs.length - 1 - i);
              let len = last
                ? L - acc
                : clamp(
                    Math.round(
                      ((L * sum(g)) / sum(order)) * (1 + (rn() - 0.5) * 0.3),
                    ),
                    6,
                    L - acc - room,
                  );
              const gw = dir == "c" ? len : W,
                gh = dir == "c" ? H : len,
                kk = sub[i] | 0,
                put = (cs) =>
                  cs.forEach((c) => {
                    c.x += dir == "c" ? acc : 0;
                    c.y += dir == "c" ? 0 : acc;
                    out.push(c);
                  });
              if (kk > 0 && kk < g.length) {
                const a = g.slice(0, kk),
                  b = g.slice(kk),
                  F = gw >= gh ? "h" : "v",
                  T = F == "h" ? gh : gw;
                let t1 = clamp(
                  Math.round(
                    ((T * sum(a)) / sum(g)) * (1 + (rn() - 0.5) * 0.2),
                  ),
                  6,
                  T - 6,
                );
                const c1 = treemap(
                    a,
                    F == "h" ? gw : t1,
                    F == "h" ? t1 : gh,
                    rn,
                  ),
                  c2 = treemap(
                    b,
                    F == "h" ? gw : T - t1,
                    F == "h" ? T - t1 : gh,
                    rn,
                  );
                c2.forEach((c) => {
                  if (F == "h") c.y += t1;
                  else c.x += t1;
                });
                put(c1);
                put(c2);
              } else put(treemap(g, gw, gh, rn));
              acc += len;
            });
            return out;
          };
          const mk = (order, sizes, sub, dir, asp, seed) => {
            const Wm = Math.sqrt(tot * asp),
              W = Math.max(30, Math.round(Wm / U)),
              H = Math.max(30, Math.round(tot / Wm / U));
            const cells = gmap(order, sizes, sub, dir, W, H, prng(seed)),
              { R, pen } = rooms(cells, W, H, mins),
              od = openings(R, W, H);
            return {
              c: cost(R, od, pen, W, H, mins, opt.plot),
              R,
              od,
              W,
              H,
              order,
              sizes,
              sub,
              dir,
              asp,
              seed,
            };
          };
          const units = leaves.filter((l) => l.k == "unit"),
            core = leaves.filter((l) => l.k != "unit"),
            shuf = (a) => {
              a = a.slice();
              for (let i = a.length - 1; i > 0; i--) {
                const j = (rnd() * (i + 1)) | 0;
                [a[i], a[j]] = [a[j], a[i]];
              }
              return a;
            };
          const zk = () => {
            const o = [rnd() * 3, rnd() * 3, rnd() * 3];
            return (l) => o[l.z] + rnd() * (rnd() < 0.3 ? 3 : 1.2);
          };
          const coreOrder = () => {
            const f = zk();
            return core
              .map((l) => [f(l), l])
              .sort((a, b) => a[0] - b[0])
              .map((a) => a[1]);
          };
          const rndSizes = (n) => {
            const g = 1 + ((rnd() * Math.min(3, n)) | 0),
              cuts = new Set();
            while (cuts.size < g - 1) cuts.add(1 + ((rnd() * (n - 1)) | 0));
            const c = [0, ...[...cuts].sort((a, b) => a - b), n];
            return c.slice(1).map((v, i) => v - c[i]);
          };
          const seedCand = (it) => {
            const r = rnd(),
              asp = ASP[it % 7],
              sd = (rnd() * 4294967296) >>> 0,
              u = shuf(units);
            let co = coreOrder(),
              sc = 0;
            if (rnd() < 0.6) {
              const lv = co.filter((l) => l.r && l.r.type == "living"),
                ot = co.filter((l) => !(l.r && l.r.type == "living"));
              if (lv.length && ot.length) {
                co = [...ot, ...lv];
                sc = ot.length;
              }
            }
            if (r < 0.5 && units.length && core.length) {
              // wings: bedroom units either side of the public core
              const nl =
                  units.length == 1
                    ? rnd() < 0.5
                      ? 1
                      : 0
                    : 1 + ((rnd() * (units.length - 1)) | 0),
                L = u.slice(0, nl),
                Rr = u.slice(nl),
                sz = [],
                sb = [],
                o = [];
              if (L.length) {
                o.push(...L);
                sz.push(L.length);
                sb.push(0);
              }
              o.push(...co);
              sz.push(co.length);
              sb.push(sc);
              if (Rr.length) {
                o.push(...Rr);
                sz.push(Rr.length);
                sb.push(0);
              }
              return mk(o, sz, sb, "c", asp, sd);
            }
            if (r < 0.72 && units.length && core.length) {
              // bands: public band and sleeping band
              const first = rnd() < 0.5,
                o = first ? [...co, ...u] : [...u, ...co],
                sz = first
                  ? [core.length, units.length]
                  : [units.length, core.length],
                sb = first ? [sc, 0] : [0, sc];
              return mk(o, sz, sb, rnd() < 0.7 ? "r" : "c", asp, sd);
            }
            const f = zk(),
              o = leaves
                .map((l) => [f(l), l])
                .sort((a, b) => a[0] - b[0])
                .map((a) => a[1]),
              sz = rndSizes(o.length);
            return mk(
              o,
              sz,
              sz.map(() => 0),
              rnd() < 0.5 ? "c" : "r",
              asp,
              sd,
            );
          };
          for (let it = 0; it < N; it++) {
            const c = seedCand(it);
            if (!best || c.c < best.c) best = c;
            if (elite.length < K || c.c < elite[elite.length - 1].c) {
              elite.push(c);
              elite.sort((a, b) => a.c - b.c);
              if (elite.length > K) elite.pop();
            }
          }
          elite.forEach((e0) => {
            let cur = e0;
            for (let st = 0; st < M; st++) {
              const o = cur.order.slice(),
                r = rnd(),
                n = o.length;
              let asp = cur.asp,
                seed = cur.seed,
                sz = cur.sizes.slice(),
                sb = cur.sub.slice(),
                dir = cur.dir;
              if (n > 1 && r < 0.35) {
                const i = (rnd() * n) | 0,
                  j = (rnd() * n) | 0;
                [o[i], o[j]] = [o[j], o[i]];
              } else if (n > 1 && r < 0.5) {
                const i = (rnd() * n) | 0,
                  x = o.splice(i, 1)[0];
                o.splice((rnd() * n) | 0, 0, x);
              } else if (sz.length > 1 && r < 0.7) {
                const i = (rnd() * (sz.length - 1)) | 0,
                  d = rnd() < 0.5 ? 1 : -1;
                if (sz[i] + d >= 1 && sz[i + 1] - d >= 1) {
                  sz[i] += d;
                  sz[i + 1] -= d;
                }
              } else if (r < 0.78) dir = dir == "c" ? "r" : "c";
              else if (r < 0.86) {
                const i = (rnd() * sb.length) | 0;
                sb[i] = clamp(sb[i] + (rnd() < 0.5 ? 1 : -1), 0, sz[i] - 1);
              } else seed = (rnd() * 4294967296) >>> 0;
              if (rnd() < 0.3) asp = clamp(asp + (rnd() - 0.5) * 0.3, 1, 2.5);
              const c = mk(o, sz, sb, dir, asp, seed);
              if (c.c <= cur.c) {
                cur = c;
                if (c.c < best.c) best = c;
              }
            }
          });
          const { R, od, W, H } = best,
            wn = windows(R, W, H),
            m = (v) => +(v * U).toFixed(2);
          return {
            rooms: R.map((r) => ({
              id: r.id,
              name: r.name,
              type: r.type,
              x: m(r.x),
              y: m(r.y),
              w: m(r.w),
              h: m(r.h),
            })),
            doors: od.doors.map((d) => ({
              r: d.r,
              s: d.s,
              o: m(d.o),
              w: m(d.w),
            })),
            wins: wn
              .concat(od.svc || [])
              .map((d) => ({ r: d.r, s: d.s, o: m(d.o), w: m(d.w) })),
            cost: best.c,
          };
        }
        return { plan };
      })();

      /* ===== Wire the planner into the Number-of-rooms buttons ===== */
      (() => {
        const TYPES = [
          "living",
          "dining",
          "kitchen",
          "master-bedroom",
          "bedroom",
          "bathroom",
          "corridor",
          "study",
        ];
        const count = () => {
          const c = {};
          TYPES.forEach(
            (t) => (c[t] = S.rooms.filter((r) => r.type == t).length),
          );
          return c;
        };
        function replan(cnt, select) {
          const pool = {},
            fresh = [];
          TYPES.forEach(
            (t) =>
              (pool[t] = S.rooms.filter((r) => r.type == t).map((r) => r.id)),
          );
          const mint = (t) => {
            if (pool[t] && pool[t].length) return pool[t].shift();
            const id = "n" + uid++;
            fresh.push(id);
            return id;
          };
          const res = RP.plan(cnt, mint, {
            mins: S.mins,
            plot: S.plot && S.plot.on ? S.plot : null,
          });
          if (!res) return false;
          const keep = new Set(res.rooms.map((r) => r.id));
          S.rooms = res.rooms;
          S.doors = res.doors;
          S.wins = res.wins;
          S.opens = [];
          Object.keys(S.clad).forEach((k) => {
            if (!keep.has(k.slice(0, -1))) delete S.clad[k];
          });
          S.shape = "R";
          S.plot.x = null;
          S.plot.y = null;
          selO = null;
          selWall = null;
          selEdge = null;
          sels = [];
          sel = select && fresh.length ? fresh[fresh.length - 1] : null;
          return true;
        }
        addRoom = function (k) {
          const c = count();
          c[k] = (c[k] || 0) + 1;
          if (replan(c, true))
            flash(
              "Layout re-planned for " +
                S.rooms.length +
                " rooms. Go back to undo.",
            );
        };
        delRoom = function (id) {
          const r = R(id);
          if (!r) return;
          const c = count();
          c[r.type]--;
          S.rooms = S.rooms.filter((q) => q.id != id);
          if (replan(c, false))
            flash(
              "Layout re-planned for " +
                S.rooms.length +
                " rooms. Go back to undo.",
            );
        };
      })();