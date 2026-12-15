// src/shared/pdf/fetchPdfAdCreative.ts
//
// Bridges /api/ads/[placement] (creative metadata + impression logging)
// to actual image bytes pdf-lib can embed. Same shape/pattern as
// src/domains/homes/reports/fetchHomesPdfAd.ts, generalized to any
// placement so it can serve both engine_pdf_credit (quiet last-page
// credit) and engine_pdf_banner (every-page strip) — see
// drawSponsorCreditImage / drawAdBannerImage in ./pdfBrandLayout.ts for
// the drawing side.
//
// These two placements are IMAGE_PLACEMENTS now (src/lib/ads/adTypes.ts)
// — the old text-only pools (sponsorCredits.ts / adBannerCopy.ts) are
// stale for engine_pdf_credit / engine_pdf_banner specifically and
// should no longer be read from for those two. sim_png_export is
// deliberately unaffected: it remains the one text-only PDF/image credit
// placement (see adTypes.ts's IMAGE_PLACEMENTS comment), and
// share-card/route.tsx keeps drawing its own text credit for that slot.

import { reportError } from "@/lib/errors/client";
export interface PdfAdCreative {
  id: string;
  imageBytes: ArrayBuffer;
  imageFormat: "jpg" | "png";
  // These are CONTACT_ONLY_PLACEMENTS (adTypes.ts) — a phone number
  // (always present) + optional email, not a click_url. A PDF is a
  // static document, there's nothing for a link to do once it's
  // downloaded/printed; a phone/email is something a reader can
  // actually act on.
  contactPhone: string;
  contactEmail?: string;
  advertiserName?: string;
}

export async function fetchPdfAdCreative(
  placement: string,
  excludeId?: string,
): Promise<PdfAdCreative | null> {
  try {
    const url = excludeId
      ? `/api/ads/${placement}?excludeId=${encodeURIComponent(excludeId)}`
      : `/api/ads/${placement}`;
    const res = await fetch(url);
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
    // fail-open posture AdUnit/fetchHomesPdfAd use (collapse to nothing).
    reportError(err, `shared/pdf/fetchPdfAdCreative:${placement}`);
    return null;
  }
}

/**
 * Fetches up to `count` DISTINCT live creatives for a placement, for PDF
 * layouts that show several ads in a row (e.g. BEGiN's export) instead
 * of a single quiet credit. `/api/ads/[placement]` only ever returns one
 * weighted-random pick per call, so this calls it sequentially, feeding
 * each successful pick's id back in as the next call's `excludeId` (same
 * "never repeat the last one" mechanism AdUnit's mockAdProvider already
 * uses) so a placement with fewer than `count` live creatives can't
 * return duplicates just to fill the row. Stops early — rather than
 * padding with repeats — the moment a fetch returns null (no live
 * creative left to exclude toward, or the fetch failed), so a row asked
 * for 3 ads correctly renders as 1 or 2 when that's all that's live.
 */
export async function fetchPdfAdCreatives(
  placement: string,
  count: number,
): Promise<PdfAdCreative[]> {
  const results: PdfAdCreative[] = [];
  let excludeId: string | undefined;
  for (let i = 0; i < count; i++) {
    const creative = await fetchPdfAdCreative(placement, excludeId);
    if (!creative) break;
    results.push(creative);
    excludeId = creative.id;
  }
  return results;
}