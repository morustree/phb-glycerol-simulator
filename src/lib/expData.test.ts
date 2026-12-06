import { describe, expect, it } from "vitest";
import { parseCsv, tableToData, toNumber } from "./expData";

describe("experimental data import", () => {
  it("reads numbers with decimal point or comma", () => {
    expect(toNumber("0.076")).toBe(0.076);
    expect(toNumber("0,076")).toBe(0.076);
    expect(toNumber("1.234,5", true)).toBe(1234.5);
    expect(toNumber("0.08", true)).toBe(0.08);
    expect(Number.isNaN(toNumber(""))).toBe(true);
  });

  it("parses the semicolon template with the sep= hint and decimal comma", () => {
    const { cells, decimalComma } = parseCsv("sep=;\nt (h);Gly (g/L);PHB (g/L);xR (g/L);X total (g/L);N (g/L)\n0;20;0,076;;0,156;0,212\n8,4;17,81;;;0,29;0,095\n");
    const d = tableToData(cells, "time", "f.csv", decimalComma);
    expect(d.rows).toHaveLength(2);
    expect(d.rows[1]["t"]).toBe(8.4);
    expect(d.rows[0]["phb"]).toBe(0.076);
    expect(Number.isNaN(d.rows[0]["xR"])).toBe(true);
    expect(d.points).toBe(7);
  });

  it("parses a comma-separated file and skips rows without x", () => {
    const { cells, decimalComma } = parseCsv("s,PHB,xR,X\n1,5.5,1.76,7.26\n,4,2,3\n2,4.5,2.97,7.46\n");
    const d = tableToData(cells, "sulphate", "f.csv", decimalComma);
    expect(d.rows.map((r) => r["s"])).toEqual([1, 2]);
    expect(d.skipped).toBe(1);
  });

  it("rejects a file without data", () => {
    expect(() => tableToData([["t", "Gly"]], "time", "f.csv")).toThrow();
  });
});
