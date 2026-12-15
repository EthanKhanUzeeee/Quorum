import type { Request, Response } from "express";
import type { Db } from "../db/index.js";
import { getDashboard } from "../services/dashboard-service.js";

export async function getDashboardOverview(db: Db, req: Request, res: Response) {
  res.json(await getDashboard(db, req.user!.id));
}
