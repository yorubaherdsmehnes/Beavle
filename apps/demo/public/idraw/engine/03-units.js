/* 03-units.js - Metre/feet display units and the page-wide text rewrite; plot/land actions. Classic script: shares global scope with the other engine files; load order matters. */
      /* Display unit for plot and plan dimensions: S.unit is "m" (default) or "ft". Everything is stored in metres. */
      let UNIT = "m";
      const FT_M = 3.28084,
        FT2_M2 = 10.7639,
        isFt = () => UNIT === "ft",
        uName = () => (isFt() ? "ft" : "m"),
        uNum = (m, dp) => (isFt() ? m * FT_M : m).toFixed(dp == null ? 2 : dp),
        uLen = (m, dp) => uNum(m, dp) + " " + uName(),
        plotLine = (P) =>
          "<span data-nc>" +
          (isFt()
            ? `${uNum(P.w, 1)} × ${uNum(P.d, 1)} ft (${+P.w.toFixed(2)} × ${+P.d.toFixed(2)} m)`
            : `${+P.w.toFixed(2)} × ${+P.d.toFixed(2)} m (${(P.w * FT_M).toFixed(1)} × ${(P.d * FT_M).toFixed(1)} ft)`) +
          "</span>",
        areaLine = (P) => {
          const a = P.w * P.d,
            f = Math.round(a * FT2_M2).toLocaleString("en-US");
          return "<span data-nc>" + (isFt() ? `${f} ft² (${a.toFixed(0)} m²)` : `${a.toFixed(0)} m² (${f} ft²)`) + "</span>";
        };
      /* Page-wide unit switch. Text the app writes in metres ("3.20 m", "20 × 30 m", "96 m²") is rewritten to feet in place;
         the original is remembered so switching back restores it. Anything inside [data-nc] is left alone. */
      const NC = new WeakMap(),
        RXU = /(\d+(?:\.\d+)?(?:\s*[×x]\s*\d+(?:\.\d+)?)*)\s?m(²)?(?![A-Za-z0-9_²])/g,
        toFt = (s) =>
          s.replace(RXU, (a, nums, sq) =>
            nums.replace(/\d+(?:\.\d+)?/g, (v) => {
              const dp = (v.split(".")[1] || "").length,
                x = parseFloat(v);
              return sq ? (x * FT2_M2).toFixed(dp ? 1 : 0) : (x * FT_M).toFixed(dp || 1);
            }) + (sq ? " ft²" : " ft"),
          ),
        skipEl = (p) => !p || p.nodeType != 1 || p.closest("[data-nc],script,style,textarea"),
        cvNode = (n) => {
          if (!isFt() || skipEl(n.parentNode)) return;
          const t = n.nodeValue,
            r = NC.get(n);
          if (!t || t.indexOf("m") < 0 || (r && r.c === t)) return;
          const c = toFt(t);
          if (c !== t) {
            NC.set(n, { o: t, c });
            n.nodeValue = c;
          }
        },
        eachText = (root, f) => {
          const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT),
            a = [];
          while (w.nextNode()) a.push(w.currentNode);
          a.forEach(f);
        },
        setUnit = (u) => {
          UNIT = S.unit = u == "ft" ? "ft" : "m";
          if (!isFt())
            eachText(document.body, (n) => {
              const r = NC.get(n);
              if (r && r.c === n.nodeValue) n.nodeValue = r.o;
              NC.delete(n);
            });
          document.querySelectorAll(".uu").forEach((x) => (x.textContent = uName()));
          try {
            $("hv").textContent = uNum(S.wh || 3.2, 1);
            $("sv").textContent = uNum(S.slab || 0.3, 2);
          } catch (e) {}
          document.querySelectorAll("#un button").forEach((x) => x.classList.toggle("on", x.dataset.u == UNIT));
          if (isFt()) eachText(document.body, cvNode);
        };
      new MutationObserver((ms) => {
        if (!isFt()) return;
        ms.forEach((m) => {
          if (m.type == "characterData") cvNode(m.target);
          else
            m.addedNodes.forEach((a) => {
              if (a.nodeType == 3) cvNode(a);
              else if (a.nodeType == 1) eachText(a, cvNode);
            });
        });
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
      function xAct(a) {
        const P = S.plot,
          L = S.land,
          [k, v] = a.split(":");
        plotFix();
        if (k == "u") setUnit(v);
        else if (k == "pon") P.on = !P.on;
        else if (k == "ps") {
          const [w, d] = v.split("x").map(Number);
          setPlot(w, d);
        } else if (k == "sw") setPlot(P.d, P.w);
        else if (k == "pm") {
          if (v == "l") P.x -= 0.5;
          if (v == "r") P.x += 0.5;
          if (v == "u") P.y -= 0.5;
          if (v == "d") P.y += 0.5;
        } else if (k == "pc") P.x = null;
        else if (k == "lon") L.on = !L.on;
        else if (k == "lt")
          L.trees = Math.max(0, Math.min(20, L.trees + (v == "+" ? 1 : -1)));
        else if (k == "ld") L.drive = !L.drive;
      }
