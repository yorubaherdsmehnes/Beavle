import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { snapshotToXlsx } from "../xlsx";
import { SNAPSHOT } from "./fixtures";

const load = async (snap: typeof SNAPSHOT) => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(Buffer.from(await snapshotToXlsx(snap)) as unknown as ArrayBuffer);
  return wb.getWorksheet("Estimate")!;
};

describe("Excel export", () => {
  it("carries the same stages, totals and checklist as the PDF, with numeric costs and no rate column", async () => {
    const ws = await load(SNAPSHOT);
    const cells: unknown[] = [];
    ws.eachRow((row) => row.eachCell((c) => cells.push(c.value)));
    expect(cells).toContain("1. Stage one");
    expect(cells).toContain("Test material");
    expect(cells).toContain("TOTAL COST TO BUILD (materials + labour)");
    expect(cells).toContain(1500);
    expect(cells).toContain("Reinforcement");
    expect(cells.join(" ")).not.toMatch(/Rate \(NGN\)/i);
  });

  it("keeps hostile text as plain text, never a formula", async () => {
    const ws = await load({ ...SNAPSHOT, templateName: '=HYPERLINK("http://x")' });
    let formula = false;
    ws.eachRow((row) => row.eachCell((c) => { if (c.type === ExcelJS.ValueType.Formula) formula = true; }));
    expect(formula).toBe(false);
  });
});

describe("Excel export header and accents", () => {
  const build = async () => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await snapshotToXlsx(SNAPSHOT)) as never);
    return wb.getWorksheet("Estimate")!;
  };

  it("places both wordmarks as images", async () => {
    const images = (await build()).getImages();
    expect(images).toHaveLength(2);
    for (const image of images) expect(image.range.br).toBeTruthy(); // two-cell anchors, which Excel accepts
  });

  it("draws the accent edge on column 1 only", async () => {
    const ws = await build();
    let first = 0, stray = 0;
    ws.eachRow((row) => {
      for (let c = 1; c <= 5; c++) if (row.getCell(c).border?.left?.style === "thick") { if (c === 1) first++; else stray++; }
    });
    expect(first).toBeGreaterThan(0);
    expect(stray).toBe(0);
  });
});
