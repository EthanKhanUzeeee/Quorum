import { Router } from "express";
import { getComplianceBoard } from "../controllers/compliance-controller.js";
import type { Db } from "../db/index.js";
import type { Session } from "../lib/session.js";
import { requireAuth } from "../middlewares/auth.js";

export function createComplianceRouter(db: Db, session: Session) {
  const router = Router();
  router.get("/", requireAuth(db, session), (req, res) => getComplianceBoard(db, req, res));
  return router;
}
