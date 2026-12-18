/* 00-remote.js - The link to the Beavle layout engine. Plans, brief checks and re-plans are worked out on the Beavle API, not in this page. Classic script; loads before everything else that uses it. */
(function () {
  var KEYS = ["rooms","doors","wins","clad","opens","mins","porch","plot","land","rates","facing","wh","pitch","slab","beds","shape","auto","unit","multi"];
  var seq = {};
  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  function call(op, args, tries) {
    return fetch("/api/engine/idraw/" + op, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(args),
      credentials: "same-origin",
    }).then(function (r) {
      if (r.status === 503 && (tries || 0) < 1) {
        return new Promise(function (ok) { setTimeout(ok, 500); }).then(function () { return call(op, args, 1); });
      }
      return r.json().catch(function () { return null; }).then(function (j) {
        if (!r.ok || !j || j.error || j.data === undefined) {
          var e = new Error("engine " + r.status); e.status = r.status; throw e;
        }
        return j.data;
      });
    });
  }
  window.RemoteEngine = {
    /* Only the plan fields the engine needs are sent. */
    plan: function (s) {
      var o = {};
      KEYS.forEach(function (k) { if (s[k] !== undefined && s[k] !== null) o[k] = copy(s[k]); });
      return o;
    },
    sb: function () { var b = window.SB || { front: 3, rear: 2, side: 1.5 }; return { front: b.front, rear: b.rear, side: b.side }; },
    call: call,
    /* Latest request per key wins: an older answer that arrives late is dropped. */
    run: function (op, args, apply, failMsg, key, onFail) {
      var k = key || op, id = (seq[k] = (seq[k] || 0) + 1);
      return call(op, args).then(
        function (d) { if (seq[k] === id) apply(d); },
        function (e) {
          if (seq[k] !== id) return;
          if (failMsg !== null && typeof flash == "function") flash(failMsg || "The layout service is busy. Try again in a moment.");
          if (onFail) onFail(e);
          if (typeof window.__remoteFail == "function") window.__remoteFail(op, e);
        }
      );
    },
  };
})();
