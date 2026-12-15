import exceljs from "exceljs";
import { extractionCategories, rowTypes, templateHeaders } from "./template-parser.js";
import type { ExtractionKind } from "./template-parser.js";

export async function buildTemplate(kind: ExtractionKind) {
  const workbook = new exceljs.Workbook();
  const sheet = workbook.addWorksheet("OrgTrack");
  sheet.columns = templateHeaders.map((header, index) => ({ header, width: [16, 36, 27, 13, 18][index] }));
  sheet.getRow(1).font = { bold: true };
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  sheet.getColumn("E").numFmt = '"₱"#,##0.00';

  sheet.addRows([
    ["funding", "Participant contributions", "participant_counterpart", 10, 150],
    ["expense", "Workshop materials", "project_expense", 5, 125.50],
    kind === "liquidation"
      ? ["returned", "Unspent cash", "returned_cash", 1, 200]
      : ["expense", "Equipment rental", "equipment", 1, 350],
  ]);

  const types = kind === "budget" ? rowTypes.filter((type) => type !== "returned") : rowTypes;
  for (const [column, values] of [["A", types], ["C", extractionCategories]] as const) {
    for (let row = 2; row <= 1000; row += 1) {
      sheet.getCell(`${column}${row}`).dataValidation = {
        type: "list",
        allowBlank: true,
        showErrorMessage: true,
        formulae: [`"${values.join(",")}"`],
      };
    }
  }
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
