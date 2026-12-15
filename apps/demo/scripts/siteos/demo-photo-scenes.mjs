// Illustrated construction scenes for the demo photo slots (640 x 360).
// Flat-colour drawings in the SiteOS palette, so the demo needs no downloaded images and carries no licensing.
// To use real photographs instead, see the note in scripts/siteos/generate-demo-photos.mjs.

const W = 640;
const H = 360;

const C = {
  skyTop: "#b9d8e5",
  skyLow: "#f7ebd3",
  sun: "#fff3c9",
  tree: "#5f7f52",
  treeFar: "#7f9a6f",
  earth: "#b0643f",
  earthL: "#c27a52",
  earthD: "#8a4a2e",
  soil: "#5b3524",
  soilL: "#7b4b33",
  conc: "#c4c1b8",
  concD: "#a5a198",
  concWet: "#b4b1aa",
  block: "#cdc7ba",
  mortar: "#a39d90",
  steel: "#4d5359",
  rust: "#8a5a3a",
  timber: "#b08455",
  timberD: "#8a6540",
  roof: "#9b3d2e",
  roofD: "#7d2f23",
  plaster: "#efe6d2",
  plasterD: "#ddd1b6",
  paint: "#9fc3bd",
  tile: "#e9e4d8",
  tileD: "#cfc8b8",
  wall: "#ddd5c3",
  floor: "#bdb4a2",
  white: "#f6f3ea",
  pipeBlue: "#3d7fa5",
  pipeGrey: "#8c9298",
  skin: "#6b4430",
  hat: "#f2c230",
  shirtA: "#d98b2b",
  shirtB: "#3f7a62",
  shirtC: "#a23b2a",
  denim: "#3b4a5a",
};

const defs = `<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.skyTop}"/><stop offset="1" stop-color="${C.skyLow}"/></linearGradient>
<linearGradient id="ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.earthL}"/><stop offset="1" stop-color="${C.earthD}"/></linearGradient>
<pattern id="blk" width="64" height="32" patternUnits="userSpaceOnUse"><rect width="64" height="32" fill="${C.block}"/><path d="M0 0H64M0 16H64M0 32H64M0 0V16M32 16V32" stroke="${C.mortar}" stroke-width="2.5" fill="none"/></pattern>
<pattern id="sheet" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="${C.roof}"/><path d="M3.5 0V14M10.5 0V14" stroke="${C.roofD}" stroke-width="3"/></pattern>
<pattern id="grit" width="18" height="18" patternUnits="userSpaceOnUse"><rect width="18" height="18" fill="#9a968c"/><circle cx="4" cy="5" r="2.2" fill="#7f7b72"/><circle cx="13" cy="11" r="2.6" fill="#b3afa5"/><circle cx="7" cy="15" r="1.8" fill="#6f6b63"/></pattern>
<pattern id="pave" width="36" height="18" patternUnits="userSpaceOnUse"><rect width="36" height="18" fill="#b9553f"/><path d="M0 0H36M0 9H36M0 18H36M9 0V9M27 9V18" stroke="#8c3c2b" stroke-width="1.6" fill="none"/></pattern>
</defs>`;

const r = (x, y, w, h, f, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${extra}/>`;
const p = (pts, f, extra = "") => `<polygon points="${pts}" fill="${f}" ${extra}/>`;
const l = (x1, y1, x2, y2, c, w = 2, extra = "") => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`;
const o = (cx, cy, rr, f, extra = "") => `<circle cx="${cx}" cy="${cy}" r="${rr}" fill="${f}" ${extra}/>`;
const e = (cx, cy, rx, ry, f, extra = "") => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}" ${extra}/>`;

function worker(x, y, s = 1, shirt = C.shirtA, tool = "") {
  return `<g transform="translate(${x} ${y}) scale(${s})">${r(-9, -32, 8, 32, C.denim)}${r(1, -32, 8, 32, C.denim)}${r(-12, -62, 24, 32, shirt)}${r(-17, -60, 6, 26, shirt)}${r(11, -60, 6, 26, shirt)}${o(0, -72, 9, C.skin)}<path d="M-11 -75a11 11 0 0 1 22 0z" fill="${C.hat}"/>${r(-13, -76, 26, 3, C.hat)}${tool}</g>`;
}

function outdoor(horizon = 170) {
  const trees = [30, 95, 170, 260, 330, 420, 500, 590]
    .map((x, i) => o(x, horizon - 4 - (i % 3) * 4, 30 + (i % 4) * 7, i % 2 ? C.tree : C.treeFar))
    .join("");
  return `${r(0, 0, W, horizon + 10, "url(#sky)")}${o(520, 62, 26, C.sun)}${e(150, 60, 60, 14, "#fff", 'opacity=".75"')}${e(330, 40, 46, 11, "#fff", 'opacity=".6"')}${trees}${r(0, horizon, W, H - horizon, "url(#ground)")}`;
}

function room() {
  return `${r(0, 0, W, 250, C.wall)}${r(0, 250, W, 110, C.floor)}${l(0, 250, W, 250, "#a49b88", 3)}`;
}

const wheelbarrow = (x, y, load = C.concWet) =>
  `<g transform="translate(${x} ${y})"><path d="M0 -36 L64 -36 L54 -8 L10 -8z" fill="#c9701f"/><path d="M4 -36 Q32 -52 60 -36z" fill="${load}"/>${l(54, -22, 100, -40, C.steel, 4)}${o(8, 0, 11, "#2f2f2f")}${o(8, 0, 4, "#9aa")}${l(10, -8, 4, 0, C.steel, 3)}</g>`;

const scaffold = (x, y, w, h) => {
  const bays = Math.max(1, Math.round(w / 70));
  const bw = w / bays;
  let s = "";
  for (let i = 0; i <= bays; i++) s += l(x + i * bw, y, x + i * bw, y + h, C.steel, 4);
  for (let j = 0; j <= 3; j++) s += l(x, y + (j * h) / 3, x + w, y + (j * h) / 3, C.steel, 3.5);
  for (let i = 0; i < bays; i++) s += l(x + i * bw, y + h, x + (i + 1) * bw, y + h / 3, C.steel, 2);
  s += r(x - 6, y + h / 3 - 5, w + 12, 7, C.timber);
  return s;
};

const blockStack = (x, y, cols, rows) => {
  let s = "";
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) s += r(x + i * 30 + (j % 2) * 15, y - (j + 1) * 16, 28, 14, C.block, `stroke="${C.mortar}" stroke-width="1.5"`);
  return s;
};

const ladder = (x, y, h) => `${l(x, y, x + 12, y - h, C.timberD, 4)}${l(x + 26, y, x + 38, y - h, C.timberD, 4)}${[0.2, 0.4, 0.6, 0.8].map((t) => l(x + 12 * t + 0, y - h * t, x + 26 + 12 * t, y - h * t, C.timber, 3)).join("")}`;

const rebarGrid = (x, y, w, h, step = 24) => {
  let s = "";
  for (let xx = x; xx <= x + w; xx += step) s += l(xx, y, xx, y + h, C.rust, 2.5);
  s += l(x, y + 4, x + w, y + 4, C.steel, 3.5) + l(x, y + h - 4, x + w, y + h - 4, C.steel, 3.5);
  return s;
};

// ---------- Substructure ----------
function trench(flip) {
  const body = `${outdoor(150)}
${e(80, 262, 90, 24, C.earthD)}${e(560, 258, 100, 26, C.earthD)}
${p("30,236 610,236 640,306 0,306", C.soil)}${p("60,258 580,258 604,296 36,296", C.soilL)}
${p("296,170 350,170 372,236 276,236", C.soil)}${p("306,178 340,178 354,236 290,236", C.soilL)}
${[90, 210, 420, 540].map((x) => r(x, 222, 5, 20, C.timber) + l(x + 2, 224, x + 2, 224, C.timber)).join("")}${l(92, 226, 543, 226, "#d9534f", 2)}
${worker(520, 236, 1.1, C.shirtA, l(-20, -30, 30, 10, C.timberD, 4) + p("26,6 44,6 38,20 24,16", C.steel))}`;
  return flip ? `<g transform="translate(${W} 0) scale(-1 1)">${body}</g>` : body;
}

const subCage = () => `${outdoor(150)}${e(70, 262, 90, 22, C.earthD)}${e(575, 260, 90, 24, C.earthD)}
${p("30,236 610,236 640,316 0,316", C.soil)}${p("56,256 584,256 610,306 30,306", C.concD)}
${rebarGrid(84, 258, 470, 38, 26)}${l(76, 262, 560, 262, C.steel, 4)}${l(70, 292, 572, 292, C.steel, 4)}
${worker(300, 244, 1, C.shirtB)}${r(520, 200, 30, 30, C.timber)}`;

const subPour = () => `${outdoor(150)}${e(70, 258, 90, 22, C.earthD)}${e(580, 262, 90, 24, C.earthD)}
${p("30,236 610,236 640,316 0,316", C.soil)}${p("56,256 584,256 610,306 30,306", C.concD)}
${p("56,256 360,256 372,306 30,306", C.concWet)}${p("56,258 360,258 366,268 46,268", "#d4d1c9")}
${rebarGrid(380, 258, 190, 38, 26)}${wheelbarrow(120, 232)}${worker(300, 236, 1.05, C.shirtC)}${worker(470, 236, 1, C.shirtB)}`;

const subPlinth = () => `${outdoor(130)}${r(0, 232, W, 128, "url(#ground)")}
${r(50, 150, 540, 100, "url(#blk)")}${r(50, 150, 540, 9, C.conc)}${r(50, 214, 540, 5, "#222")}${r(30, 246, 580, 20, C.conc)}
${blockStack(60, 336, 6, 5)}${worker(470, 340, 1.2, C.shirtA, r(-30, -40, 22, 10, C.block))}`;

const subHardcore = () => `${outdoor(120)}${p("90,200 550,200 624,330 16,330", "url(#grit)")}
${p("90,200 550,200 560,214 80,214", C.concD)}${r(16, 330, 608, 26, "url(#blk)")}
${p("40,330 40,300 64,300 64,330", C.block)}${worker(150, 306, 1.1, C.shirtB, l(10, -40, 40, 6, C.timberD, 4) + l(32, 6, 52, 6, C.steel, 6))}
${r(430, 262, 90, 30, "#d09b2a")}${o(450, 296, 12, "#333")}${o(500, 296, 12, "#333")}${r(436, 244, 12, 20, C.steel)}`;

// ---------- Superstructure ----------
const columns = () => `${outdoor(170)}${r(40, 292, 560, 22, C.conc)}${r(30, 314, 580, 46, "url(#ground)")}
${[90, 230, 370, 510].map((x) => r(x, 128, 26, 164, C.concD) + [140, 160, 180].map((y) => l(x - 4, y, x + 30, y, C.steel, 2.5)).join("") + [x + 4, x + 12, x + 20].map((xx) => l(xx, 100, xx, 128, C.rust, 3)).join("")).join("")}
${[110, 250, 390].map((x) => r(x + 26, 186, 114, 22, C.timber) + r(x + 26, 207, 114, 6, C.timberD)).join("")}
${worker(580, 314, 1.1, C.shirtA)}`;

const walls = (high = false) => {
  const top = high ? 70 : 120;
  return `${outdoor(190)}${r(40, 300, 570, 60, "url(#ground)")}${r(70, top, 500, 190, "url(#blk)")}
${r(70, top, 500, 8, C.conc)}${[[130, top + 52, 80, 66], [320, top + 52, 80, 66], [460, top + 52, 80, 66]].map(([x, y, w, h]) => r(x, y, w, h, C.skyLow, `stroke="${C.concD}" stroke-width="6"`)).join("")}
${scaffold(10, top - 6, 130, 300 - top + 6)}${worker(600, 322, 1.1, C.shirtB)}`;
};

const formwork = () => `${outdoor(180)}${r(0, 300, W, 60, "url(#ground)")}
${r(60, 120, 520, 18, C.timber)}${r(60, 136, 520, 6, C.timberD)}${rebarGrid(80, 100, 480, 20, 22)}
${Array.from({ length: 13 }, (_, i) => l(80 + i * 40, 142, 80 + i * 40, 300, C.timberD, 6)).join("")}${l(80, 200, 560, 200, C.timber, 5)}${l(80, 250, 560, 250, C.timber, 5)}
${r(30, 80, 40, 220, "url(#blk)")}${r(570, 80, 40, 220, "url(#blk)")}${worker(330, 300, 1.15, C.shirtC)}`;

const gable = () => `${outdoor(210)}${r(40, 310, 570, 50, "url(#ground)")}
${r(110, 190, 420, 120, "url(#blk)")}${p("110,190 530,190 320,60", "url(#blk)")}${l(110, 190, 320, 60, C.concD, 7)}${l(530, 190, 320, 60, C.concD, 7)}
${r(190, 230, 70, 60, C.skyLow, `stroke="${C.concD}" stroke-width="6"`)}${r(380, 230, 70, 60, C.skyLow, `stroke="${C.concD}" stroke-width="6"`)}
${scaffold(540, 120, 80, 190)}${worker(80, 322, 1.1, C.shirtA)}`;

const ringBeam = () => `${outdoor(200)}${r(40, 310, 570, 50, "url(#ground)")}
${r(80, 160, 480, 150, "url(#blk)")}${r(76, 140, 488, 26, C.conc)}${r(76, 164, 488, 4, C.concD)}
${Array.from({ length: 11 }, (_, i) => l(96 + i * 44, 110, 96 + i * 44, 140, C.rust, 3)).join("")}
${r(130, 205, 70, 60, C.skyLow, `stroke="${C.concD}" stroke-width="6"`)}${r(430, 205, 70, 60, C.skyLow, `stroke="${C.concD}" stroke-width="6"`)}
${worker(590, 322, 1.1, C.shirtB)}`;

// ---------- Roofing ----------
const roofing = (left, right, cap) => `${outdoor(250)}${r(40, 300, 570, 60, "url(#ground)")}
${r(100, 220, 440, 90, "url(#blk)")}${r(100, 214, 440, 8, C.conc)}
${p("80,220 320,70 560,220", "none", `stroke="${C.timberD}" stroke-width="8"`)}
${Array.from({ length: 7 }, (_, i) => l(110 + i * 70, 216, 320, 76, C.timber, 3)).join("")}
${left ? p("84,216 320,72 320,216", "url(#sheet)") : ""}${right ? p("320,72 556,216 320,216", "url(#sheet)", 'opacity=".96"') : ""}
${left && right ? l(320, 72, 320, 216, C.roofD, 3, 'opacity=".5"') : ""}
${cap ? `${l(84, 216, 320, 70, "#5d2118", 9)}${l(556, 216, 320, 70, "#5d2118", 9)}${l(320, 66, 320, 66, "#fff", 3)}${o(320, 70, 8, "#e8e4da")}` : ""}
${ladder(570, 308, 120)}${worker(60, 322, 1.05, C.shirtC)}`;

// ---------- MEP ----------
const mepElectrical = (flip) => {
  const body = `${r(0, 0, W, 360, "url(#blk)")}${r(0, 300, W, 60, C.floor)}
${l(60, 40, 60, 300, "#e9e6dc", 10)}${l(60, 120, 270, 120, "#e9e6dc", 10)}${l(480, 300, 480, 150, "#e9e6dc", 10)}${l(300, 190, 480, 190, "#e9e6dc", 10)}
${r(270, 80, 120, 150, "#d7d9d6", `stroke="${C.steel}" stroke-width="5"`)}${r(288, 100, 84, 100, "#eceee9", `stroke="${C.steel}" stroke-width="2"`)}
${Array.from({ length: 6 }, (_, i) => r(296 + (i % 3) * 26, 112 + Math.floor(i / 3) * 40, 18, 28, i % 2 ? "#2f3a40" : "#b8503e")).join("")}
${l(330, 230, 330, 300, "#e9e6dc", 8)}${l(330, 80, 330, 40, "#222", 4)}${l(340, 80, 420, 40, "#c0392b", 4)}${l(344, 80, 450, 60, "#2f6fb5", 4)}`;
  return flip ? `<g transform="translate(${W} 0) scale(-1 1)">${body}</g>` : body;
};

const mepPlumbing = () => `${r(0, 0, W, 360, C.plasterD)}${r(0, 300, W, 60, C.floor)}
${r(80, 110, 480, 16, C.pipeBlue)}${r(80, 170, 480, 16, C.pipeGrey)}
${[150, 250, 350, 450].map((x) => r(x, 126, 16, 44, C.pipeBlue) + r(x - 8, 150, 32, 10, C.steel) + o(x + 8, 156, 9, "#b8503e")).join("")}
${r(60, 100, 20, 96, C.steel)}${r(560, 100, 20, 96, C.steel)}${o(320, 250, 36, "#f6f3ea", `stroke="${C.steel}" stroke-width="7"`)}${l(320, 250, 340, 232, "#b8503e", 4)}${r(312, 286, 16, 24, C.steel)}`;

const mepSockets = () => `${r(0, 0, W, 360, "url(#blk)")}${r(0, 300, W, 60, C.floor)}
${l(0, 140, W, 140, "#3f7a62", 2, 'stroke-dasharray="10 8"')}
${[[110, 210], [270, 130], [430, 210], [540, 130]].map(([x, y]) => l(x + 15, y, x + 15, 0, "#e9e6dc", 8) + r(x, y, 36, 48, "#d9d4c7", `stroke="${C.steel}" stroke-width="3"`) + r(x + 5, y + 6, 26, 36, "#444")).join("")}
${r(300, 250, 150, 22, C.timber)}${worker(560, 322, 1.0, C.shirtB)}`;

// ---------- Finishes ----------
const finPlaster = (flip) => {
  const body = `${r(0, 0, W, 360, C.plaster)}${r(0, 292, W, 68, C.floor)}${r(0, 286, W, 8, C.plasterD)}
${Array.from({ length: 9 }, (_, i) => `<path d="M${30 + i * 70} ${60 + (i % 3) * 60}q30 -18 60 0" stroke="${C.plasterD}" stroke-width="3" fill="none"/>`).join("")}
${r(480, 40, 110, 140, C.skyLow, `stroke="${C.plasterD}" stroke-width="10"`)}${l(535, 40, 535, 180, C.plasterD, 6)}
${worker(180, 326, 1.35, C.shirtA, r(14, -78, 34, 8, "#b9b6ad") + r(26, -72, 6, 22, C.timberD))}`;
  return flip ? `<g transform="translate(${W} 0) scale(-1 1)">${body}</g>` : body;
};

const finTiling = () => {
  let s = `${r(0, 0, W, 190, C.plaster)}${r(0, 180, W, 10, C.plasterD)}${r(0, 190, W, 170, C.tile)}`;
  const vp = 320;
  for (let i = -8; i <= 8; i++) s += l(vp + i * 14, 190, vp + i * 90, 360, C.tileD, 2.5);
  let y = 190;
  let gap = 12;
  while (y < 360) { s += l(0, y, W, y, C.tileD, 2.5); y += gap; gap *= 1.25; }
  s += p("410,190 640,190 640,360 440,360", C.concD);
  s += p("410,190 424,190 456,360 440,360", "#8f8b82");
  s += worker(540, 300, 1.2, C.shirtC, r(-34, 6, 30, 8, C.steel));
  s += r(470, 322, 60, 22, "#e1ddd1", 'stroke="#cfc8b8" stroke-width="2"');
  return s;
};

const finPaint = () => `${r(0, 0, W, 360, C.plaster)}${r(0, 300, W, 60, C.floor)}${r(0, 0, 330, 300, C.paint)}${r(326, 0, 8, 300, C.plasterD, 'opacity=".5"')}
${ladder(70, 304, 200)}${worker(430, 324, 1.4, C.shirtB, r(18, -88, 12, 40, "#d4cbb5") + r(16, -92, 34, 12, C.paint))}${r(520, 270, 40, 36, "#c9c3b2", `stroke="${C.steel}" stroke-width="2"`)}`;

const finDoors = () => `${r(0, 0, W, 360, C.plaster)}${r(0, 300, W, 60, C.floor)}${r(0, 294, W, 8, C.plasterD)}
${[[90, 1], [390, 0]].map(([x]) => r(x - 8, 46, 156, 256, C.timberD) + r(x, 54, 140, 248, C.timber) + r(x + 14, 70, 48, 90, C.timberD, 'opacity=".45"') + r(x + 78, 70, 48, 90, C.timberD, 'opacity=".45"') + r(x + 14, 180, 112, 100, C.timberD, 'opacity=".45"') + o(x + 120, 190, 7, "#d9b24a")).join("")}`;

const finFinal = () => `${r(0, 0, W, 360, C.paint)}${r(0, 280, W, 80, C.tile)}${r(0, 274, W, 8, C.white)}
${Array.from({ length: 8 }, (_, i) => l(i * 90, 282, i * 90 - 40, 360, C.tileD, 2)).join("")}${l(0, 318, W, 318, C.tileD, 2)}
${r(70, 50, 150, 130, C.skyLow, `stroke="${C.white}" stroke-width="10"`)}${l(145, 50, 145, 180, C.white, 5)}
${r(380, 34, 150, 246, C.timberD)}${r(388, 42, 134, 238, C.timber)}${o(508, 170, 7, "#d9b24a")}
${r(300, 160, 30, 44, C.white, `stroke="${C.tileD}" stroke-width="2"`)}${r(310, 172, 10, 20, "#bfbaa9")}
${l(180, 0, 180, 14, "#555", 3)}<path d="M150 14h60l-10 22h-40z" fill="${C.white}" stroke="${C.tileD}" stroke-width="2"/>`;

// ---------- External works ----------
const extFence = () => `${outdoor(175)}${r(0, 175, W, 185, "url(#ground)")}
${r(190, 90, 260, 90, "url(#blk)")}${p("180,90 320,30 460,90", C.roof)}
${r(0, 232, W, 78, "url(#blk)")}${r(0, 224, W, 10, C.conc)}
${[40, 300, 560].map((x) => r(x, 190, 40, 120, C.block, `stroke="${C.mortar}" stroke-width="3"`) + r(x - 4, 182, 48, 12, C.conc)).join("")}
${r(344, 238, 216, 72, "#2f3a40")}${Array.from({ length: 14 }, (_, i) => l(352 + i * 15, 238, 352 + i * 15, 310, "#59656c", 4)).join("")}${l(344, 262, 560, 262, "#59656c", 4)}${l(344, 288, 560, 288, "#59656c", 4)}
${worker(150, 340, 1.2, C.shirtA)}`;

const extPaving = () => `${outdoor(120)}${p("120,150 520,150 640,330 0,330", "url(#pave)")}
${p("0,330 640,330 640,360 0,360", C.concD)}${r(0, 318, 640, 14, C.conc)}${p("120,150 520,150 526,162 114,162", C.concD)}
${r(80, 330, 90, 22, "#6e6a62")}${worker(460, 300, 1.15, C.shirtB, l(14, -40, 40, 4, C.timberD, 4))}${blockStack(560, 350, 2, 3)}`;

const extApron = () => `${outdoor(150)}${r(0, 150, W, 210, "url(#ground)")}
${r(150, 60, 340, 90, "url(#blk)")}${p("130,60 320,0 510,60", C.roof)}${r(280, 96, 56, 54, C.timber)}
${p("100,180 540,180 620,300 20,300", C.conc)}${l(100, 180, 20, 300, C.concD, 3)}${l(540, 180, 620, 300, C.concD, 3)}
${e(320, 318, 100, 24, C.concD)}${e(320, 312, 84, 18, "#8f8b82")}${o(320, 312, 12, C.steel)}
${l(240, 312, 120, 270, C.pipeGrey, 8)}${worker(560, 340, 1.1, C.shirtA)}`;

const SCENES = {
  "sub-1": () => trench(false),
  "sub-2": subCage,
  "sub-3": subPour,
  "sub-4": subPlinth,
  "sub-5": subHardcore,
  "sub-replacement": () => trench(true),
  "sup-1": columns,
  "sup-2": () => walls(false),
  "sup-3": formwork,
  "sup-4": gable,
  "sup-5": ringBeam,
  "sup-replacement": () => walls(true),
  "rof-1": () => roofing(true, false, false),
  "rof-2": () => roofing(true, true, false),
  "rof-3": () => roofing(true, true, true),
  "rof-replacement": () => roofing(false, true, false),
  "mep-1": () => mepElectrical(false),
  "mep-2": mepPlumbing,
  "mep-3": mepSockets,
  "mep-replacement": () => mepElectrical(true),
  "fin-1": () => finPlaster(false),
  "fin-2": finTiling,
  "fin-3": finPaint,
  "fin-4": finDoors,
  "fin-5": finFinal,
  "fin-replacement": () => finPlaster(true),
  "ext-1": extFence,
  "ext-2": extPaving,
  "ext-3": extApron,
  "ext-replacement": () => `<g transform="translate(${W} 0) scale(-1 1)">${extFence()}</g>`,
};

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

export function buildScene(fileName, caption) {
  const key = fileName.replace(/\.svg$/, "");
  const scene = SCENES[key];
  if (!scene) throw new Error(`No scene drawn for ${fileName}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(caption)}"><title>${esc(caption)}</title>${defs}${scene()}<!-- ${key} --></svg>`;
}
