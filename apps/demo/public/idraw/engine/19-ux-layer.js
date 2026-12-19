/* 19-ux-layer.js - Presentation behaviour only (no engine logic): status-strip popovers, the Details toggle for the
   feasibility zone, and mirrors of engine-written text. Engine code keeps writing to #chk, #hint and #fz exactly as before.
   Classic script: loads after the engine and strict files. */
(function () {
  const byId = (i) => document.getElementById(i);
  const st = byId("ws-status"), chk = byId("chk"), sum = byId("chk-sum"), hint = byId("hint");
  const zs = byId("z-site"), fz = byId("fz"), bd = byId("bd"), more = byId("fz-more");
  const obs = (el, f, o) => { if (el) { new MutationObserver(f).observe(el, o); } };

  /* ---- status strip: Checks summary + hint, each with an on-demand popover ---- */
  function syncChecks() {
    const first = chk && chk.querySelector(":scope > .m");
    const errs = chk ? chk.querySelectorAll(".row.no").length : 0;
    /* Failing: say how many errors. Passing: keep the engine's own "N of N ... checks pass" text. */
    sum.textContent = errs ? errs + (errs === 1 ? " error" : " errors") : first ? first.textContent : "";
    st.classList.toggle("bad", errs > 0);
  }
  obs(chk, syncChecks, { childList: true, subtree: true, characterData: true });
  syncChecks();

  const syncHint = () => { hint.title = hint.textContent.trim(); };
  obs(hint, syncHint, { childList: true, characterData: true, subtree: true });
  syncHint();

  const closeAll = () => {
    st.classList.remove("chk-open", "hint-open");
    byId("chk-tog").setAttribute("aria-expanded", "false");
  };
  byId("chk-tog").onclick = (e) => {
    e.stopPropagation();
    const on = !st.classList.contains("chk-open");
    closeAll();
    st.classList.toggle("chk-open", on);
    byId("chk-tog").setAttribute("aria-expanded", String(on));
  };
  const toggleHint = (e) => {
    e.stopPropagation();
    const on = !st.classList.contains("hint-open");
    closeAll();
    st.classList.toggle("hint-open", on);
  };
  byId("hint-tog").onclick = toggleHint;
  hint.addEventListener("click", toggleHint);
  document.addEventListener("click", (e) => { if (!st.contains(e.target)) closeAll(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAll(); });

  /* ---- feasibility zone: compact by default, details on demand ---- */
  if (more && zs) {
    more.onclick = () => {
      const on = !zs.classList.contains("open");
      zs.classList.toggle("open", on);
      more.textContent = on ? "Hide details" : "Show details";
      more.setAttribute("aria-expanded", String(on));
    };
    /* The long "N-bed ✗: why" note is only shown up front when N is the bedroom count currently selected. */
    const syncFeas = () => {
      const sel = bd && bd.querySelector("button.on");
      const n = sel ? sel.dataset.b : "";
      let bad = false;
      if (fz) fz.querySelectorAll(".m.no").forEach((e) => {
        const mine = e.textContent.trim().indexOf(n + "-bed") === 0;
        e.classList.toggle("sel-note", mine);
        bad = bad || mine;
      });
      zs.classList.toggle("sel-bad", bad);
    };
    obs(fz, syncFeas, { childList: true, subtree: true, characterData: true });
    obs(bd, syncFeas, { attributes: true, attributeFilter: ["class"], subtree: true });
    syncFeas();
  }
})();