/* 22-shortcuts-help.js - "?" keyboard cheat sheet. Exposes window.__toggleKeys (used by the ? key in 14-edit-layer.js) and adds a Keys button next to View. */
(function () {
  var ROWS = [
    ["W", "Walls tool"], ["V", "Move tool"], ["P", "Resize plot tool"],
    ["F", "Fit view to the building"], ["Shift+F", "Show the whole plot"],
    ["2 / 3", "2D plan / 3D view"], ["+ / \u2212", "Zoom in / out"],
    ["Delete", "Delete the selected room"],
    ["Ctrl+Z", "Undo"], ["Ctrl+Y or Ctrl+Shift+Z", "Redo"],
    ["Arrow keys", "Nudge selected wall 50 mm (Shift: 0.5 m)"],
    ["Esc", "Cancel a drag, or clear the selection"],
    ["Wheel", "Zoom at the cursor"], ["Space + drag, or middle-drag", "Pan"],
    ["Double-click background", "Fit view"], ["Alt / Shift + drag wall", "Move a single wall / the linked run"],
    ["?", "Show or hide this list"]
  ];
  var box = null, prev = null;
  function close() { if (!box) return; box.remove(); box = null; if (prev && prev.focus) try { prev.focus(); } catch (e) {} }
  function open() {
    prev = document.activeElement;
    box = document.createElement("div");
    box.className = "keys-ov";
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Keyboard and mouse shortcuts");
    var h = '<div class="keys-card"><div class="keys-h"><b>Shortcuts</b><button type="button" class="keys-x" aria-label="Close">\u2715</button></div><dl>';
    ROWS.forEach(function (r) { h += "<dt><kbd>" + r[0].replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</kbd></dt><dd>" + r[1] + "</dd>"; });
    box.innerHTML = h + "</dl></div>";
    box.addEventListener("click", function (e) { if (e.target === box || e.target.closest(".keys-x")) close(); });
    document.body.appendChild(box);
    box.querySelector(".keys-x").focus();
  }
  window.__toggleKeys = function () { box ? close() : open(); };
  window.addEventListener("keydown", function (e) { if (box && e.key === "Escape") { e.stopPropagation(); close(); } }, true);
  var vw = document.getElementById("vw");
  if (vw) {
    var b = document.createElement("button");
    b.type = "button"; b.textContent = "? Keys"; b.title = "Keyboard and mouse shortcuts (?)";
    b.onclick = window.__toggleKeys; vw.appendChild(b);
  }
})();
