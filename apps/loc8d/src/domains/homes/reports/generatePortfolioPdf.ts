"use client";

// src/domains/homes/reports/generatePortfolioPdf.ts
//
// Portfolio-mode (split-capital) LOC8d report. A separate document from
// the single-district card export (generateDistrictCardPdf.ts) because it
// answers a different question: "which one district" vs "how to split across
// several". Lays out the three allocations (conservative / balanced /
// aggressive) plus the candidate pool they were drawn from.
//
// Styled to the Beavle house template through the shared ./pdfBrand.ts --
// identical chrome to the district report: charcoal header band with
// wordmarks, rust stripe, teal hero, cream callout, teal section bars with
// striped rows, page-numbered footer. Long lists now flow across pages
// instead of being clipped.

import { PDFDocument } from "pdf-lib";
import {
  BRAND,
  CONTENT_TOP,
  addBrandPage,
  drawCallout,
  drawFooters,
  drawHero,
  drawSection,
  drawTitleBlock,
  loadBrandAssets,
  triggerPdfDownload,
  type Flow,
  type SectionRow,
} from "./pdfBrand";

const PRODUCT_LOGO_PATH = "/pdf/loc8d-wordmark-white.png";
const FOOTER_LABEL = "LOC8d | loc8d.beavle.com";

// ---------- Types matching the API's portfolio output ----------

export interface PortfolioAllocationRow {
  id: string;
  weight: number;
  capitalNgn: number;
}

export interface PortfolioFrontierEntry {
  label: "aggressive" | "balanced" | "conservative" | string;
  riskAversion: number;
  weights: PortfolioAllocationRow[];
  expectedRoi: number;
  variance: number;
}

export interface PortfolioCandidate {
  id: string;
  district: { name: string; city?: string };
  meanRoi: number;
  baselineCost: number;
}

export interface HomesPortfolioReportArgs {
  city: string;
  capitalLabel: string; // pre-formatted, e.g. "1,500,000 USD"
  frontier: PortfolioFrontierEntry[]; // aggressive / balanced / conservative
  candidates: PortfolioCandidate[];
  fmtMoneyValue: (n: number) => string; // pre-bound to the app's currency formatter
  fileName?: string;
}

const TAB_LABELS: Record<string, string> = {
  aggressive: "Aggressive",
  balanced: "Balanced",
  conservative: "Conservative",
};
const TAB_BLURBS: Record<string, string> = {
  aggressive: "Chases the highest expected return; the widest spread of outcomes.",
  balanced: "A middle ground between chasing return and avoiding swings.",
  conservative: "Lowest swing between districts' up and down years; usually the widest split.",
};

/**
 * Generates and downloads the portfolio split report: the three
 * allocations (conservative first, the default-highlighted one on screen),
 * then the full candidate pool.
 */
export async function generateHomesPortfolioReportPdf(args: HomesPortfolioReportArgs): Promise<void> {
  const doc = await PDFDocument.create();
  const assets = await loadBrandAssets(doc, { productLogoPath: PRODUCT_LOGO_PATH, footerLabel: FOOTER_LABEL });
  const { fonts } = assets;

  const flow: Flow = { doc, assets, page: addBrandPage(doc, assets), y: CONTENT_TOP };

  flow.y = drawTitleBlock(flow.page, fonts, flow.y, {
    eyebrow: "Portfolio Assessment",
    title: "Portfolio Capital Split",
    subtitle: `${args.city} \u00B7 Capital: ${args.capitalLabel}`,
  });
  flow.y = drawHero(flow.page, fonts, flow.y, { label: "Capital to Allocate", value: args.capitalLabel });
  flow.y = drawCallout(flow.page, fonts, flow.y, {
    heading: "How to read this",
    body: "Your budget clears the threshold where spreading capital across a few districts beats putting it all into one. Below are three allocations (conservative, balanced and aggressive) and the candidate districts each was drawn from. Projections are estimates, not guarantees.",
  });

  const order = ["conservative", "balanced", "aggressive"];
  const sortedFrontier = [...args.frontier].sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label));

  sortedFrontier.forEach((entry, i) => {
    const rows: SectionRow[] = [
      {
        name: "Expected ROI",
        value: `${(entry.expectedRoi * 100).toFixed(1)}%`,
        sub: TAB_BLURBS[entry.label],
        valueColor: BRAND.teal,
      },
      ...[...entry.weights]
        .filter((w) => w.weight > 0.01)
        .sort((a, b) => b.weight - a.weight)
        .map((a): SectionRow => {
          const cand = args.candidates.find((c) => c.id === a.id);
          return {
            name: cand?.district?.name || a.id,
            value: args.fmtMoneyValue(a.capitalNgn),
            sub: `${Math.round(a.weight * 100)}% of capital`,
          };
        }),
    ];
    drawSection(flow, `${i + 1}. ${TAB_LABELS[entry.label] ?? entry.label} Split`, rows);
  });

  const pool = [...args.candidates].sort((a, b) => b.meanRoi - a.meanRoi);
  drawSection(
    flow,
    `${sortedFrontier.length + 1}. Candidate Pool`,
    pool.map((c, i): SectionRow => ({
      name: `${i + 1}. ${c.district.name}`,
      value: `${(c.meanRoi * 100).toFixed(1)}% expected ROI`,
      sub: `Cost to build ${args.fmtMoneyValue(c.baselineCost)}`,
    })),
  );

  drawFooters(doc, assets);
  const bytes = await doc.save();
  triggerPdfDownload(bytes, args.fileName ?? `portfolio_${args.city.replace(/[^a-z0-9]+/gi, "_")}.pdf`);
}
