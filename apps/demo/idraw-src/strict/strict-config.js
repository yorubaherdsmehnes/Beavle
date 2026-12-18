/* strict-config.js: switches for the "never red" gate.
   Set enabled:false to restore the original, permissive editor behaviour. */
/* Free editing: while FREE.on is true the gate in strict-gate.js no longer reverts red edits. */
window.FREE = { on: true };
window.STRICT = {
  enabled: true,
  // How long the toast ("Blocked: ...", "Detached 3-bed: ...") stays on screen (ms).
  noticeMs: 10000,
  // Domain switches (each can be turned off on its own):
  ventPlacement: true, // windows at wall ends, farthest apart; two end windows on a single-wall room
  porchEdit: true, // porch can be dragged / resized on the plan and must cover the entrance door
};
