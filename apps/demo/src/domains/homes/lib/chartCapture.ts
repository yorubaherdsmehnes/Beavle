// Screenshots the *live, on-screen* Recharts SVGs (drawdown line chart and
// BOQ donut) and rasterizes them to PNG bytes for embedding into the PDF
// report, instead of hand-redrawing the charts from raw numbers with
// SVG path math in generateHomesCardReportPdf.ts.
//
// Flow per chart: find the mounted <svg> node inside the given container
// ref -> clone it with explicit scaled width/height (so it rasterizes
// crisp, not blurry-upscaled) -> serialize to a string -> load it into an
// Image via a data:image/svg+xml URL -> draw onto an offscreen <canvas> ->
// canvas.toBlob() -> return PNG bytes as a Uint8Array.
//
// Either chart may not be mounted (e.g. its panel section isn't expanded),
// in which case its bytes come back as undefined and
// generateHomesCardReportPdf.ts falls back to its own vector-drawn version.

const CAPTURE_SCALE = 2; // render at 2x CSS size for a crisp embed, not a blurry upscale

async function captureSvgElementAsPng(
  svgEl: SVGSVGElement,
): Promise<Uint8Array | undefined> {
  try {
    const rect = svgEl.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width || Number(svgEl.getAttribute("width")) || 0));
    const height = Math.max(1, Math.round(rect.height || Number(svgEl.getAttribute("height")) || 0));
    if (!width || !height) return undefined;

    // Clone so we don't mutate the live, on-screen chart, and pin down
    // explicit pixel dimensions on the clone (Recharts sometimes leaves
    // width/height as "100%", which rasterizes at 0x0 without this).
    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("width", String(width));
    clone.setAttribute("height", String(height));
    if (!clone.getAttribute("xmlns")) {
      clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    }

    const serialized = new XMLSerializer().serializeToString(clone);
    const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`;

    const img = new Image();
    img.decoding = "async";
    const loaded = new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("chartCapture: failed to load SVG as image"));
    });
    img.src = svgDataUrl;
    await loaded;

    const canvas = document.createElement("canvas");
    canvas.width = width * CAPTURE_SCALE;
    canvas.height = height * CAPTURE_SCALE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) return undefined;

    const buf = await blob.arrayBuffer();
    return new Uint8Array(buf);
  } catch (err) {
    // Capture is a best-effort enhancement -- on any failure, return
    // undefined so the caller falls back to the hand-drawn vector chart
    // rather than blocking the whole PDF export.
    console.warn("chartCapture: failed to capture chart, falling back to vector render", err);
    return undefined;
  }
}

async function captureFirstSvgIn(container: HTMLElement | null): Promise<Uint8Array | undefined> {
  if (!container) return undefined;
  const svgEl = container.querySelector("svg");
  if (!svgEl) return undefined;
  return captureSvgElementAsPng(svgEl as SVGSVGElement);
}

/**
 * Captures both the drawdown line chart and the BOQ donut chart from their
 * live, mounted DOM containers. Either ref may be null/unmounted (e.g. the
 * detail panel isn't expanded) -- in that case the corresponding PNG comes
 * back undefined and the PDF generator falls back to its vector renderer.
 */
export async function captureExpandedHomesCharts(
  drawdownChartBox: HTMLElement | null,
  boqDonutBox: HTMLElement | null,
): Promise<{ drawdownChartPng?: Uint8Array; boqDonutPng?: Uint8Array }> {
  const [drawdownChartPng, boqDonutPng] = await Promise.all([
    captureFirstSvgIn(drawdownChartBox),
    captureFirstSvgIn(boqDonutBox),
  ]);
  return { drawdownChartPng, boqDonutPng };
}