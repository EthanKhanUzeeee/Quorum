import { extname } from "node:path";
import { Readable } from "node:stream";
// exceljs is CommonJS: Node only offers its default export, although Vitest also accepts named ones.
import exceljs from "exceljs";
import type { CellValue, Worksheet } from "exceljs";
import { ZodError } from "zod";
import { AppError } from "../lib/errors.js";
import { lineAmount, pesosToCentavos } from "../lib/money.js";
import { ledgerCategories } from "./ledger-service.js";

export const extractionKinds = ["budget", "liquidation"] as const;
export const rowTypes = ["funding", "expense", "returned"] as const;
export const templateHeaders = ["type", "particular", "category", "quantity", "unit_price"] as const;
export const extractionCategories = ledgerCategories.filter((category) => category !== "reversal");

export type ExtractionKind = typeof extractionKinds[number];
export interface ExtractionRow {
  type: typeof rowTypes[number];
  particular: string;
  category: typeof ledgerCategories[number];
  quantity: string;
  unitPriceCentavos: number;
  amountCentavos: number;
}

const xlsxSignature = Buffer.from("504b0304", "hex");
const nonSpreadsheetSignatures = [
  Buffer.from("%PDF"),
  Buffer.from("89504e470d0a1a0a", "hex"),
  Buffer.from("ffd8ff", "hex"),
];

export function spreadsheetExtension(filename: string) {
  const extension = extname(filename).toLowerCase();
  if (extension !== ".xlsx" && extension !== ".csv") throw unsupportedType();
  return extension;
}

function unsupportedType() {
  return new AppError(415, "UNSUPPORTED_TYPE", "Use an XLSX or CSV template or enter rows manually");
}

function invalidTemplate(field: string, message: string) {
  return new ZodError([{ code: "custom", path: [field], message }]);
}

function cellText(value: CellValue): string {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number") return String(value).trim();
  if (typeof value === "object") {
    if ("formula" in value || "sharedFormula" in value) return cellText(value.result);
    if ("richText" in value) return value.richText.map((part) => part.text).join("").trim();
    if ("hyperlink" in value) return value.text.trim();
  }
  return String(value);
}

function normalizeKey(value: string) {
  return value.toLowerCase().replace(/\s+/g, "");
}

export function normalizeQuantity(value: string) {
  const scaled = pesosToCentavos(value);
  if (scaled <= 0 || scaled > 9_999_999_999) {
    throw new RangeError("Quantity must be between 0.01 and 99999999.99");
  }
  return (scaled / 100).toFixed(2);
}

function parseRow(values: string[], kind: ExtractionKind): ExtractionRow {
  const [typeText, particular, categoryText, quantityText, unitPriceText] = values;
  const type = rowTypes.find((candidate) => candidate === normalizeKey(typeText));
  const categoryKey = normalizeKey(categoryText);
  const category = extractionCategories.find((candidate) => candidate === categoryKey);
  if (!type) throw new Error("type must be funding, expense, or returned");
  if (type === "returned" && kind === "budget") throw new Error("returned rows are only allowed in liquidations");
  if (!particular) throw new Error("particular is required");
  if (categoryKey === "reversal") throw new Error("category reversal is not allowed in extractions");
  if (!category) throw new Error("category is not a ledger category");

  let quantity: string;
  try {
    quantity = normalizeQuantity(quantityText);
  } catch {
    throw new Error(/^\d*\.?\d+$/.test(quantityText)
      ? "quantity must be positive, in range, and have at most two decimal places"
      : "quantity is not a number");
  }

  let unitPriceCentavos: number;
  try {
    unitPriceCentavos = pesosToCentavos(unitPriceText);
  } catch {
    throw new Error("unit_price must be a non-negative peso amount with up to two decimal places");
  }
  return { type, particular, category, quantity, unitPriceCentavos, amountCentavos: lineAmount(quantity, unitPriceCentavos) };
}

async function readSheet(contents: Buffer, extension: ReturnType<typeof spreadsheetExtension>) {
  const isZip = contents.subarray(0, xlsxSignature.length).equals(xlsxSignature);
  if (extension === ".xlsx" ? !isZip : isZip || contents.includes(0) ||
    nonSpreadsheetSignatures.some((signature) => contents.subarray(0, signature.length).equals(signature))) {
    throw unsupportedType();
  }

  const workbook = new exceljs.Workbook();
  let sheet: Worksheet | undefined;
  try {
    if (extension === ".xlsx") {
      await workbook.xlsx.load(Uint8Array.from(contents).buffer);
      sheet = workbook.getWorksheet("Quorum") ?? workbook.getWorksheet("OrgTrack") ?? workbook.worksheets[0];
    } else {
      sheet = await workbook.csv.read(Readable.from([contents]), {
        map: (value: string) => value,
      });
    }
  } catch {
    throw invalidTemplate("file", "Could not read the template");
  }
  return sheet;
}

export async function parseTemplate(contents: Buffer, filename: string, kind: ExtractionKind) {
  const sheet = await readSheet(contents, spreadsheetExtension(filename));
  if (!sheet) throw invalidTemplate("file", "The template has no worksheet");
  const header = sheet.getRow(1);
  if (header.cellCount !== templateHeaders.length ||
      !templateHeaders.every((label, index) => normalizeKey(cellText(header.getCell(index + 1).value)) === label)) {
    throw invalidTemplate("file", "Expected header: type, particular, category, quantity, unit_price");
  }

  const rows: ExtractionRow[] = [];
  const warnings: string[] = [];
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const values = templateHeaders.map((_, index) => cellText(row.getCell(index + 1).value));
    if (values.every((value) => value === "")) return;
    try {
      rows.push(parseRow(values, kind));
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      warnings.push(`Row ${rowNumber}: ${error.message}`);
    }
  });
  if (!rows.length) throw invalidTemplate("rows", "The template contains no valid rows");
  return { rows, warnings };
}
