/**
 * Import of experimental data (CSV or XLSX) to be plotted as points over the
 * model curves. Columns are read by position, after one header row, following
 * the templates in `public/templates/`.
 *
 *   time course:  t (h) | Gly | PHB | xR | total biomass | N        (g/L)
 *   sulphate:     (NH4)2SO4 (g/L) | PHB | xR | total biomass         (g/L)
 *
 * Empty cells are allowed (no point for that variable).
 */

export type ExpKind = "time" | "sulphate";

export const COLUMNS: Record<ExpKind, string[]> = {
  time: ["t", "glycerol", "phb", "xR", "totalBiomass", "nitrogen"],
  sulphate: ["s", "phb", "xR", "totalBiomass"],
};

export const TEMPLATE_FILES: Record<ExpKind, { csv: string; xlsx: string }> = {
  time: { csv: "templates/dados_tempo.csv", xlsx: "templates/dados_tempo.xlsx" },
  sulphate: { csv: "templates/dados_sulfato.csv", xlsx: "templates/dados_sulfato.xlsx" },
};

/** One experimental row; missing values are NaN. */
export type ExpRow = Record<string, number>;

export interface ExpData {
  kind: ExpKind;
  fileName: string;
  rows: ExpRow[];
  /** number of data points (non-empty cells besides the x column) */
  points: number;
  /** rows ignored because the x value was missing or not a number */
  skipped: number;
}

export class ExpDataError extends Error {
  constructor(public code: "empty" | "columns" | "format" | "read") {
    super(code);
  }
}

type Cell = string | number | boolean | Date | null | undefined;

/** Number from a cell; accepts decimal comma ("1,5") and blanks. */
export function toNumber(c: Cell, decimalComma = false): number {
  if (c === null || c === undefined || c === "") return NaN;
  if (typeof c === "number") return c;
  if (typeof c === "boolean" || c instanceof Date) return NaN;
  let s = c.trim();
  if (s === "") return NaN;
  if (s.includes(",")) {
    // "1.234,5" (pt-BR with thousands) or "1,5" -> 1234.5 / 1.5
    s = decimalComma || /^-?\d+,\d+$/.test(s) ? s.replace(/\./g, "").replace(",", ".") : s;
  }
  const v = Number(s);
  return Number.isFinite(v) ? v : NaN;
}

/** Splits CSV text into cells. Detects ";", tab or "," as separator and handles quotes. */
export function parseCsv(text: string): { cells: string[][]; decimalComma: boolean } {
  let clean = text.replace(/^﻿/, "");
  // Optional Excel hint line, e.g. "sep=;"
  const hint = /^sep=(.)\r?\n/i.exec(clean);
  if (hint) clean = clean.slice(hint[0].length);
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? "";
  const sep = hint ? hint[1] : firstLine.includes(";") ? ";" : firstLine.includes("\t") ? "\t" : ",";
  const cells: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { row.push(cur); cur = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(cur); cells.push(row); row = []; cur = "";
    } else cur += ch;
  }
  if (cur !== "" || row.length) { row.push(cur); cells.push(row); }
  // With ";" as separator, spreadsheets in pt-BR write decimals with a comma.
  return { cells, decimalComma: sep === ";" };
}

/** Builds the data set from a table whose first row is the header. */
export function tableToData(table: Cell[][], kind: ExpKind, fileName: string, decimalComma = false): ExpData {
  const cols = COLUMNS[kind];
  const body = table.slice(1).filter((r) => r.some((c) => c !== null && c !== undefined && String(c).trim() !== ""));
  if (body.length === 0) throw new ExpDataError("empty");
  const width = Math.max(...table.map((r) => r.length));
  if (width < 2) throw new ExpDataError("columns");
  const rows: ExpRow[] = [];
  let skipped = 0;
  let points = 0;
  for (const r of body) {
    const x = toNumber(r[0], decimalComma);
    if (!Number.isFinite(x)) { skipped++; continue; }
    const row: ExpRow = { [cols[0]]: x };
    for (let j = 1; j < cols.length; j++) {
      const v = toNumber(r[j], decimalComma);
      row[cols[j]] = v;
      if (Number.isFinite(v)) points++;
    }
    rows.push(row);
  }
  if (rows.length === 0 || points === 0) throw new ExpDataError("format");
  rows.sort((a, b) => a[cols[0]] - b[cols[0]]);
  return { kind, fileName, rows, points, skipped };
}

/** Reads a .csv or .xlsx file chosen by the user. */
export async function readExpFile(file: File, kind: ExpKind): Promise<ExpData> {
  const name = file.name.toLowerCase();
  try {
    if (name.endsWith(".xlsx")) {
      const { readSheet } = await import("read-excel-file/browser");
      const table = (await readSheet(file)) as Cell[][];
      return tableToData(table, kind, file.name);
    }
    const { cells, decimalComma } = parseCsv(await file.text());
    return tableToData(cells, kind, file.name, decimalComma);
  } catch (e) {
    if (e instanceof ExpDataError) throw e;
    throw new ExpDataError("read");
  }
}
