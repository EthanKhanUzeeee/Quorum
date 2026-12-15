import type { Request, Response } from "express";
import { buildTemplate } from "../services/template-builder.js";
import type { ExtractionKind } from "../services/template-parser.js";

export async function getTemplate(kind: ExtractionKind, _req: Request, res: Response) {
  const workbook = await buildTemplate(kind);
  res.attachment(`${kind}.xlsx`)
    .type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    .send(workbook);
}
