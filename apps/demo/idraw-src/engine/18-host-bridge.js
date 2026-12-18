/* 18-host-bridge.js - Next.js bridge: theme sync, postMessage with the host page. Classic script: shares global scope with the other engine files; load order matters. */
      /* Next.js bridge: shares the editor's global scope (S, draw, clone, $) with the host page via same-origin postMessage. */
      (function () {
        var H = window.parent,
          O = location.origin,
          map = {
            "--bg": "--color-wave-bg",
            "--fg": "--color-wave-primary",
            "--card": "--color-wave-surface",
            "--ok": "--color-wave-green",
            "--bad": "--color-wave-red",
            "--acc": "--color-wave-accent",
            "--warn": "--color-wave-amber",
          };
        function fonts() {
          try {
            var css = "";
            Array.prototype.forEach.call(H.document.styleSheets, function (s) {
              try {
                Array.prototype.forEach.call(s.cssRules, function (r) {
                  if (r.type === 5) css += r.cssText;
                });
              } catch (e) {}
            });
            var f =
              document.getElementById("hf") ||
              document.head.appendChild(document.createElement("style"));
            f.id = "hf";
            f.textContent = css;
          } catch (e) {}
        }
        function theme(mode) {
          var r = document.documentElement,
            cs = getComputedStyle(H.document.documentElement),
            g = function (k) {
              return cs.getPropertyValue(k).trim();
            };
          r.setAttribute("data-theme", mode);
          Object.keys(map).forEach(function (k) {
            r.style.setProperty(k, g(map[k]));
          });
          r.style.setProperty(
            "--mut",
            "color-mix(in srgb," +
              g("--color-wave-primary") +
              " 62%,transparent)",
          );
          r.style.setProperty(
            "--bd",
            "color-mix(in srgb," +
              g("--color-wave-border") +
              " 55%,transparent)",
          );
          r.style.setProperty("--sh", g("--shadow-card"));
          /* Project tokens (globals.css @theme), so the editor chrome reads the same values as the rest of the app. */
          r.style.setProperty("--dim", g("--color-wave-dim"));
          r.style.setProperty("--bdr", g("--color-wave-border-card"));
          r.style.setProperty("--wb", g("--color-wave-border"));
          r.style.setProperty("--rc", g("--radius-control"));
          r.style.setProperty("--rcard", g("--radius-card"));
          r.style.setProperty("--shb", g("--shadow-button"));
          r.style.setProperty("--shba", g("--shadow-button-active"));
          r.style.setProperty("--shi", g("--shadow-input-inset"));
          r.style.setProperty("--ease", g("--ease-smooth"));
          r.style.setProperty("--wf", g("--font-inter"));
          r.style.setProperty("--wd", g("--font-fraunces"));
          r.style.setProperty("--wm", g("--font-ibm-plex-mono"));
          fonts();
        }
        function h() {
          H.postMessage(
            {
              type: "plan:height",
              height: Math.ceil(document.documentElement.scrollHeight),
            },
            O,
          );
        }
        window.addEventListener("message", function (e) {
          if (e.origin !== O || !e.data) return;
          var m = e.data;
          if (m.type === "plan:ping") H.postMessage({ type: "plan:ready" }, O);
          else if (m.type === "plan:theme") theme(m.mode);
          else if (m.type === "plan:load" && m.state) {
            window.__planLoaded = true;
            S = clone(m.state);
            try {
              stripTerraceWins(S); /* terrace side walls stay blind */
            } catch (x) {}
            setUnit(S.unit);
            if (window.__rules)
              try {
                __rules.settle(S);
              } catch (x) {}
            sel = null;
            hist = [];
            draw();
          } else if (m.type === "plan:click") {
            var b = document.querySelector(m.selector);
            if (b) b.click();
          } else if (m.type === "plan:get-state")
            H.postMessage(
              {
                type: "plan:state",
                reqId: m.reqId,
                state: clone(S),
                layoutJson: $("js").value,
                cam: window.camKey ? window.camKey() : "def",
              },
              O,
            );
          else if (m.type === "plan:render-views") {
            try {
              H.postMessage(
                { type: "plan:views", reqId: m.reqId, views: window.renderViews({ front: m.front, small: !!m.small }) },
                O,
              );
            } catch (err) {
              H.postMessage(
                { type: "plan:views", reqId: m.reqId, error: String((err && err.message) || err) },
                O,
              );
            }
          } else if (m.type === "plan:get-ifc") {
            try {
              var x = buildIFC();
              H.postMessage(
                {
                  type: "plan:ifc",
                  reqId: m.reqId,
                  ifc: x.ifc,
                  quantities: x.json,
                },
                O,
              );
            } catch (err) {
              H.postMessage(
                {
                  type: "plan:ifc",
                  reqId: m.reqId,
                  ifc: "",
                  quantities: "",
                  error: String((err && err.message) || err),
                },
                O,
              );
            }
          }
        });
        new ResizeObserver(h).observe(document.body);
        var wm = document.querySelector(".ws-main"), rz = 0;
        if (wm)
          new ResizeObserver(function () {
            cancelAnimationFrame(rz);
            rz = requestAnimationFrame(function () {
              window.dispatchEvent(new Event("resize"));
            });
          }).observe(wm);
        H.postMessage({ type: "plan:ready" }, O);
        /* Start-up nudge (bridge only, no engine code touched): on some loads the engine's very first plan is its
           un-sized default, which fails 6 of its own 12 checks. If that happens and nothing has been edited yet,
           press the engine's own "Suggest size" button off and on once so it sizes the plan itself. */
        setTimeout(function () {
          try {
            var m = document.querySelector("#chk .m"),
              t = m && /^(\d+) of (\d+)/.exec(m.textContent),
              au = document.getElementById("au");
            if (t && au && +t[1] < +t[2] && typeof hist !== "undefined" && !hist.length && /on/.test(au.textContent)) {
              au.click();
              au.click();
            }
          } catch (e) {}
        }, 900);
      })();