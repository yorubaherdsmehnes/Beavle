/* strict-core.js: validate(state) -> list of red messages. Pure with respect to the editor:
   it asks the shared rule list (strict-rules.js, the same one the checklist panel shows).
   [] means nothing is red. */
(function () {
  if (!window.STRICT || !STRICT.enabled || !window.__rules) return;

  function withState(c, fn) {
    const o = S, ob = bad;
    S = c;
    try { return fn(); } finally { S = o; bad = ob; }
  }

  // Same centring the feasibility layer uses: house centred in the buildable area.
  function placePlot(c) {
    if (!c.plot || !c.plot.on) return c;
    withState(c, () => {
      const b = bb(), P = c.plot, f = c.facing || 'S', e = sbE(f);
      const cx = (b.x0 + b.x1) / 2, cz = (b.y0 + b.y1) / 2;
      P.x = +(cx - P.w / 2 - (e.l - e.r) / 2).toFixed(2);
      P.y = +(cz - P.d / 2 - (e.t - e.b) / 2).toFixed(2);
    });
    return c;
  }
  function sbE(f) {
    const a = SB.front, b = SB.rear, c = SB.side;
    return f == 'S' ? { l: c, r: c, t: b, b: a } : f == 'N' ? { l: c, r: c, t: a, b: b }
      : f == 'E' ? { l: b, r: a, t: c, b: c } : { l: a, r: b, t: c, b: c };
  }


  // The rule list lives in strict-rules.js: the checklist panel shows its rows and the gate blocks
  // on the rows that are not ok, so red in the panel always means blocked.
  function validate(c) { return __rules.gate(c); }

  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  window.__strict = { validate, withState, placePlot, sbE, same };
})();