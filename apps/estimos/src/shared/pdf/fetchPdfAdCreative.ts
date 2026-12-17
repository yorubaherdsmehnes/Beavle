// The shape of an optional ad the PDF layout can draw (see drawSponsorCreditImage / drawAdBannerImage in ./pdfBrandLayout.ts).
// EstimOS has no ad service, so nothing here fetches anything: the report is generated without one.
export interface PdfAdCreative {
  id: string;
  imageBytes: ArrayBuffer;
  imageFormat: "jpg" | "png";
  contactPhone: string;
  contactEmail?: string;
  advertiserName?: string;
}
