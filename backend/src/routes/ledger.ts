import { Router } from "express";
import {
  getEntries,
  getEntry,
  getSummary,
  postEntry,
  postReversal,
} from "../controllers/ledger-controller.js";
import type { Db } from "../db/index.js";
import type { Session } from "../lib/session.js";
import { requireAuth, requireRole } from "../middlewares/auth.js";

export function createLedgerRouter(db: Db, session: Session) {
  const router = Router();
  const treasurer = requireRole("treasurer");
  router.use(requireAuth(db, session));
  router.get("/summary", (req, res) => getSummary(db, req, res));
  router.get("/entries", (req, res) => getEntries(db, req, res));
  router.get("/entries/:id", (req, res) => getEntry(db, req, res));
  router.post("/entries", treasurer, (req, res) => postEntry(db, req, res));
  router.post("/entries/:id/reverse", treasurer, (req, res) => postReversal(db, req, res));
  return router;
}
