import type { inlineSvg } from "./svgInline";
import type { RenderedViews, Side } from "@/types/plan";

export interface PreviewSheet { title: string; src: string; w: number; h: number }
export type PlanMarkup = ReturnType<typeof inlineSvg> | null;

const load = (src: string) => new Promise<HTMLImageElement>((res, rej) => {
  const i = new Image();
  i.decoding = "async";
  i.onload = () => res(i);
  i.onerror = () => rej(new Error("Could not draw a preview image."));
  i.src = src;
});

/* Every preview sheet is an A3 landscape page (420 x 297 mm, 1:1.414), so all three share one size and aspect ratio. */
const SHEET_W = 1680, SHEET_H = 1188, MARGIN = 48;

function canvas() {
  const c = document.createElement("canvas");
  c.width = SHEET_W; c.height = SHEET_H;
  const x = c.getContext("2d");
  if (!x) throw new Error("Canvas is not available.");
  x.fillStyle = "#ffffff"; x.fillRect(0, 0, SHEET_W, SHEET_H);
  return { c, x };
}
const jpeg = (c: HTMLCanvasElement, q: number) => c.toDataURL("image/jpeg", q);

/** Draw an image as large as fits inside the box, centred, keeping its own proportions. */
function fit(x: CanvasRenderingContext2D, img: CanvasImageSource, iw: number, ih: number, bx: number, by: number, bw: number, bh: number) {
  const k = Math.min(bw / iw, bh / ih), w = iw * k, h = ih * k;
  x.drawImage(img, bx + (bw - w) / 2, by + (bh - h) / 2, w, h);
}

const sheet = (title: string, c: HTMLCanvasElement, q: number): PreviewSheet => ({ title, src: jpeg(c, q), w: SHEET_W, h: SHEET_H });

async function planSheet(m: NonNullable<PlanMarkup>, title = "Sheet 1 · Floor plan"): Promise<PreviewSheet> {
  const url = URL.createObjectURL(new Blob([m.svg], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const img = await load(url);
    const { c, x } = canvas();
    fit(x, img, m.width, m.height, MARGIN, MARGIN, SHEET_W - 2 * MARGIN, SHEET_H - 2 * MARGIN);
    return sheet(title, c, 0.9);
  } finally { URL.revokeObjectURL(url); }
}

async function elevationsSheet(v: RenderedViews): Promise<PreviewSheet> {
  const sides: Side[] = ["N", "E", "S", "W"];
  const names: Record<Side, string> = { N: "North", E: "East", S: "South", W: "West" };
  const imgs = await Promise.all(sides.map((s) => load(v.elev[s].img)));
  const gap = 24, label = 40;
  const cw = (SHEET_W - 2 * MARGIN - gap) / 2, ch = (SHEET_H - 2 * MARGIN - gap) / 2;
  const { c, x } = canvas();
  x.font = "600 24px system-ui, sans-serif"; x.fillStyle = "#4a4f5c";
  sides.forEach((s, i) => {
    const px = MARGIN + (i % 2) * (cw + gap), py = MARGIN + Math.floor(i / 2) * (ch + gap);
    x.fillText(`${names[s]} elevation${s === v.front ? " (front)" : ""}`, px + 2, py + 26);
    fit(x, imgs[i], imgs[i].naturalWidth, imgs[i].naturalHeight, px, py + label, cw, ch - label);
  });
  return sheet("Sheet 2 · Elevations", c, 0.8);
}

async function isoSheet(v: RenderedViews): Promise<PreviewSheet> {
  const img = await load(v.iso.img);
  const { c, x } = canvas();
  fit(x, img, img.naturalWidth, img.naturalHeight, MARGIN, MARGIN, SHEET_W - 2 * MARGIN, SHEET_H - 2 * MARGIN);
  return sheet("Sheet 3 · Isometric view", c, 0.8);
}

export async function makePreviewSheets(plan: PlanMarkup, views: RenderedViews | null, detail: PlanMarkup = null): Promise<PreviewSheet[]> {
  const jobs: Promise<PreviewSheet | null>[] = [
    plan ? planSheet(plan).catch(() => null) : Promise.resolve(null),
    views ? elevationsSheet(views).catch(() => null) : Promise.resolve(null),
    views ? isoSheet(views).catch(() => null) : Promise.resolve(null),
    detail ? planSheet(detail, "Sheet 4 · Ground floor plan").catch(() => null) : Promise.resolve(null),
  ];
  return (await Promise.all(jobs)).filter((s): s is PreviewSheet => !!s);
}
