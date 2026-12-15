import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { Workbook } from "exceljs";
import { buildTemplate } from "../src/services/template-builder.js";
import { parseTemplate } from "../src/services/template-parser.js";

const fixture = (filename: string) => readFile(new URL(`./fixtures/${filename}`, import.meta.url));

test("parses the named worksheet and uses cached formula results", async () => {
  const parsed = await parseTemplate(await fixture("liquidation.xlsx"), "liquidation.XLSX", "liquidation");
  expect(parsed.warnings).toEqual([]);
  expect(parsed.rows).toEqual([
    { type: "funding", particular: "Workshop grant", category: "grant", quantity: "1.00",
      unitPriceCentavos: 50000, amountCentavos: 50000 },
    { type: "expense", particular: "Materials", category: "project_expense", quantity: "2.00",
      unitPriceCentavos: 5050, amountCentavos: 10100 },
    { type: "returned", particular: "Unspent cash", category: "returned_cash", quantity: "1.00",
      unitPriceCentavos: 1000, amountCentavos: 1000 },
  ]);
});

test("falls back to the first worksheet when OrgTrack is absent", async () => {
  const book = new Workbook();
  const first = book.addWorksheet("First");
  first.addRows([
    ["type", "particular", "category", "quantity", "unit_price"],
    ["expense", "Venue", "fees", 2, 10.25],
  ]);
  book.addWorksheet("Second");
  const { rows } = await parseTemplate(Buffer.from(await book.xlsx.writeBuffer()), "first.xlsx", "budget");
  expect(rows[0]).toMatchObject({ particular: "Venue", amountCentavos: 2050 });
});

test("parses CSV headers with spaces and casing, quoted fields, and decimal amounts", async () => {
  const parsed = await parseTemplate(await fixture("liquidation.csv"), "liquidation.csv", "liquidation");
  expect(parsed.warnings).toEqual([]);
  expect(parsed.rows[0]).toMatchObject({ particular: 'Workshop, day "one"', amountCentavos: 30100 });
  expect(parsed.rows.map(({ amountCentavos }) => amountCentavos)).toEqual([30100, 3128, 2000]);
});

test("skips blank, invalid, and budget-only excluded rows with accurate row numbers", async () => {
  const parsed = await parseTemplate(await fixture("bad-rows.csv"), "bad-rows.csv", "budget");
  expect(parsed.rows.map(({ particular }) => particular)).toEqual(["Supplies", "More supplies"]);
  expect(parsed.warnings).toEqual([
    "Row 4: returned rows are only allowed in liquidations",
    "Row 7: quantity is not a number",
  ]);
});

test("skips reversal rows in both XLSX and CSV with a row warning", async () => {
  const rows = [
    ["type", "particular", "category", "quantity", "unit_price"],
    ["funding", "Reversal", " Reversal ", 1, 100],
    ["expense", "Supplies", "fees", 1, 50],
  ];
  const workbook = new Workbook();
  workbook.addWorksheet("OrgTrack").addRows(rows);
  const spreadsheets = [
    { name: "liquidation.xlsx", contents: Buffer.from(await workbook.xlsx.writeBuffer()) },
    { name: "liquidation.csv", contents: Buffer.from(rows.map((row) => row.join(",")).join("\n")) },
  ];
  for (const { name, contents } of spreadsheets) {
    const parsed = await parseTemplate(contents, name, "liquidation");
    expect(parsed.rows.map(({ particular }) => particular)).toEqual(["Supplies"]);
    expect(parsed.warnings).toEqual(["Row 2: category reversal is not allowed in extractions"]);
  }
});

test("rejects a renamed PDF and templates with no valid rows", async () => {
  const pdf = await fixture("renamed-pdf.csv");
  for (const name of ["renamed-pdf.csv", "renamed-pdf.xlsx", "report.pdf"]) {
    await expect(parseTemplate(pdf, name, "budget")).rejects.toMatchObject({ status: 415, code: "UNSUPPORTED_TYPE" });
  }
  await expect(parseTemplate(
    Buffer.from("type,particular,category,quantity,unit_price\nexpense,Test,fees,oops,1"),
    "empty.csv", "budget",
  )).rejects.toMatchObject({ issues: [{ path: ["rows"], message: "The template contains no valid rows" }] });
});

test.each(["budget", "liquidation"] as const)("builds a usable %s workbook with dropdowns and peso formatting", async (kind) => {
  const contents = await buildTemplate(kind);
  const workbook = new Workbook();
  await workbook.xlsx.load(Uint8Array.from(contents).buffer);
  expect(workbook.worksheets.map(({ name }) => name)).toEqual(["OrgTrack"]);
  const sheet = workbook.worksheets[0];
  const { rows, warnings } = await parseTemplate(contents, `${kind}.xlsx`, kind);
  expect(rows).toHaveLength(3);
  expect(rows.some(({ type }) => type === "returned")).toBe(kind === "liquidation");
  expect(warnings).toEqual([]);
  expect(sheet.getCell("A2").dataValidation.formulae).toEqual([
    kind === "liquidation" ? '"funding,expense,returned"' : '"funding,expense"',
  ]);
  expect(sheet.getCell("C8").dataValidation.formulae?.[0]).toContain("returned_cash");
  expect(sheet.getCell("C8").dataValidation.formulae?.[0]).not.toContain("reversal");
  expect(sheet.getCell("E2").numFmt).toContain("₱");
});
