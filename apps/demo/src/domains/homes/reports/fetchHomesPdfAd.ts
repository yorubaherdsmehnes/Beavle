// src/domains/homes/reports/fetchHomesPdfAd.ts
//
// Bridges /api/ads/homes_pdf_printout (creative metadata + impression
// logging) to generateDistrictCardPdf.ts's PdfAdCreative shape (actual
// image bytes, since pdf-lib needs to embed real bytes, not a URL).
// Called from wherever generateHomesCardReportPdf/
// generateHomesClusterReportPdf are actually invoked (HomesEngine*
// section components — see that file's own header for the current
// call-site list) — NOT wired into those call sites yet, since this
// export slot didn't exist in the codebase before this change (see the
// "Homes PDF printout ad" gap called out earlier). Wiring it in is:
//
//   const adCreative = isPdfAdFree(tier) ? null : await fetchHomesPdfAd();
//   await generateHomesCardReportPdf({ ...args, adCreative });
//
// Tier-gating stays the caller's job (same division as EngineActionsMenu
// already uses for the other PDF ad slots) — this function always
// fetches if called, it doesn't know about tiers.

import { reportError } from "@/lib/errors/client";
import type { PdfAdCreative } from "./generateDistrictCardPdf";

export async function fetchHomesPdfAd(): Promise<PdfAdCreative | null> {
  try {
    const res = await fetch("/api/ads/homes_pdf_printout");
    if (!res.ok) return null;
    const { creative } = (await res.json()) as {
      creative: {
        id: string;
        imageUrl: string | null;
        contactPhone: string | null;
        contactEmail: string | null;
        advertiserName: string | null;
      } | null;
    };
    if (!creative?.imageUrl || !creative.contactPhone) return null;

    const imgRes = await fetch(creative.imageUrl);
    if (!imgRes.ok) return null;
    const imageBytes = await imgRes.arrayBuffer();
    const imageFormat: "jpg" | "png" = creative.imageUrl.toLowerCase().endsWith(".png") ? "png" : "jpg";

    return {
      id: creative.id,
      imageBytes,
      imageFormat,
      contactPhone: creative.contactPhone,
      contactEmail: creative.contactEmail ?? undefined,
      advertiserName: creative.advertiserName ?? undefined,
    };
  } catch (err) {
    // A broken ad fetch should never block a report download — same
    // fail-open posture AdUnit uses (collapse to nothing, not an error).
    reportError(err, "homes/fetchHomesPdfAd");
    return null;
  }
}