/* 21-pinch-3d.js - two-finger pinch zoom for the 3D view. Classic script: loaded after 20-pan-zoom.js.
   Why it was missing: the 3D canvas only had a one-pointer orbit handler (12-pointer-editing.js) and a mouse-wheel zoom.
   A second finger therefore re-started the orbit from that finger, the two fingers fought over it, and nothing zoomed.
   Here two touches on the canvas become a pinch: spread = zoom in, pinch = zoom out. The orbit in flight is cancelled when the second
   finger lands, and the finger left over after a pinch does not orbit until every finger is up (no sudden jump).
   Listens on document in the capture phase (like 20-pan-zoom.js) so it runs before the canvas' own on* handlers regardless of order. */
(function () {
  var cv = document.getElementById("cv");
  if (!cv) return;
  var pts = {}, pinch = null, quiet = false, MIN = 0.4, MAX = 4;

  function ids() { return Object.keys(pts); }
  function dist() { var a = pts[ids()[0]], b = pts[ids()[1]]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; }
  function eat(e) { e.stopPropagation(); e.preventDefault(); }
  function mine(e) { return e.target === cv && e.pointerType !== "mouse"; }

  document.addEventListener("pointerdown", function (e) {
    if (!mine(e)) return;
    /* A primary touch means no other finger is down: drop any ghost finger left by a lost pointerup. */
    if (e.isPrimary) { pts = {}; pinch = null; quiet = false; }
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (ids().length >= 2) {
      drag = null;   /* cancel the one-finger orbit that the first finger started */
      pinch = { d: dist(), z: cam.zoom };
      quiet = true;
      eat(e);
    } else if (quiet) eat(e);
  }, true);

  document.addEventListener("pointermove", function (e) {
    if (!pts[e.pointerId]) return;
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (!quiet) return;
    eat(e);
    if (pinch && ids().length >= 2) {
      cam.zoom = Math.max(MIN, Math.min(MAX, pinch.z * (dist() / pinch.d)));
      if (typeof render3d === "function") render3d();
    }
  }, true);

  function up(e) {
    if (!pts[e.pointerId]) return;
    delete pts[e.pointerId];
    if (quiet) {
      eat(e);
      pinch = null;                       /* one finger left: no zoom, and no orbit either */
      if (!ids().length) quiet = false;   /* everything lifted: orbit works again */
    }
  }
  document.addEventListener("pointerup", up, true);
  document.addEventListener("pointercancel", up, true);
})();
