import { Router } from "express";
import { getTemplate } from "../controllers/templates-controller.js";
import type { Db } from "../db/index.js";
import type { Session } from "../lib/session.js";
import { requireAuth } from "../middlewares/auth.js";

export function createTemplatesRouter(db: Db, session: Session) {
  const router = Router();
  router.use(requireAuth(db, session));
  router.get("/budget.xlsx", (req, res) => getTemplate("budget", req, res));
  router.get("/liquidation.xlsx", (req, res) => getTemplate("liquidation", req, res));
  return router;
}
