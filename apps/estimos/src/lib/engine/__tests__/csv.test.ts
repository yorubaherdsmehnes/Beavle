import { describe, expect, it } from "vitest";
import { csvCell, snapshotToCsv } from "../csv";
import { SNAPSHOT } from "./fixtures";

describe("CSV export", () => {
  it("escapes commas, quotes and line breaks", () => {
    expect(csvCell('a,"b"\nc')).toBe('"a,""b""\nc"');
    expect(csvCell(undefined)).toBe("");
    expect(csvCell(1234)).toBe("1234");
  });

  it("neutralises cells a spreadsheet would run as a formula, but leaves real numbers alone", () => {
    for (const evil of ["=HYPERLINK(\"http://x\")", "+1+1", "-2+3", "@SUM(A1)", "\tcmd"]) expect(csvCell(evil).replace(/^"/, "")).toMatch(/^'/);
    expect(csvCell(-5)).toBe("-5");
    expect(csvCell("-12.5")).toBe("-12.5");
  });

  it("lays the report out stage by stage with the totals and the checklist, and no unit-rate column", () => {
    const csv = snapshotToCsv(SNAPSHOT);
    const lines = csv.split("\n");
    expect(lines[0]).toBe("EstimOS - Test bungalow - Abuja - Affordable");
    expect(lines).toContain("1. Stage one");
    expect(lines).toContain("Item,Unit,Qty,Stage %,Cost (NGN)");
    expect(lines).toContain("Test material,bag,10,100%,900");
    expect(lines).toContain("Stage subtotal,,,,900");
    expect(lines).toContain("TOTAL COST TO BUILD (materials + labour),,,,1500");
    expect(lines.some((l) => l.startsWith("Reinforcement,Check bar diameter."))).toBe(true);
    expect(csv).not.toMatch(/Rate \(NGN\)/i);
  });

  it("says when the quantities were measured from a drawing", () => {
    expect(snapshotToCsv({ ...SNAPSHOT, geometrySource: "survey" })).toMatch(/measured from the drawing/);
    expect(snapshotToCsv(SNAPSHOT)).toMatch(/geometry-derived from typical dimensions/);
  });
});
