const PROPS = [
  "fill", "fill-opacity", "stroke", "stroke-width", "stroke-opacity", "stroke-dasharray", "stroke-linecap", "stroke-linejoin",
  "opacity", "font-family", "font-size", "font-weight", "font-style", "text-anchor", "dominant-baseline", "display", "visibility",
] as const;

export function inlineSvg(svg: SVGSVGElement, widthPx?: number): { svg: string; width: number; height: number } {
  const vb = svg.viewBox.baseVal;
  const w = vb.width || svg.clientWidth || 1, h = vb.height || svg.clientHeight || 1;
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const src = [svg, ...Array.from(svg.querySelectorAll("*"))] as Element[];
  const dst = [clone, ...Array.from(clone.querySelectorAll("*"))] as Element[];
  const view = svg.ownerDocument.defaultView;
  if (view) {
    src.forEach((el, i) => {
      const cs = view.getComputedStyle(el), t = dst[i];
      for (const p of PROPS) {
        const v = cs.getPropertyValue(p);
        if (v) (t as SVGElement).style.setProperty(p, v);
      }
    });
  }
  clone.querySelectorAll(".north-arrow, .north-arrow *").forEach((el) => (el as SVGElement).style.removeProperty("display"));
  const W = Math.round(widthPx ?? w), H = Math.round((h / w) * W);
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(W)); clone.setAttribute("height", String(H));
  if (!clone.getAttribute("viewBox")) clone.setAttribute("viewBox", `0 0 ${w} ${h}`);
  return { svg: new XMLSerializer().serializeToString(clone), width: W, height: H };
}
