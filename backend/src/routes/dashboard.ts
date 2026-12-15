import { Router } from "express";
import { getDashboardOverview } from "../controllers/dashboard-controller.js";
import type { Db } from "../db/index.js";
import type { Session } from "../lib/session.js";
import { requireAuth } from "../middlewares/auth.js";

export function createDashboardRouter(db: Db, session: Session) {
  const router = Router();
  router.get("/", requireAuth(db, session), (req, res) => getDashboardOverview(db, req, res));
  return router;
}
