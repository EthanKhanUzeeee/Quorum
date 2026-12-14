import { Router } from "express";
import {
  getCurrentTerm,
  getTerms,
  patchTerm,
  postTerm,
} from "../controllers/terms-controller.js";
import type { Db } from "../db/index.js";
import type { Session } from "../lib/session.js";
import { requireAuth, requireRole } from "../middlewares/auth.js";

export function createTermsRouter(db: Db, session: Session) {
  const router = Router();
  const admin = requireRole("admin");
  router.use(requireAuth(db, session));
  router.get("/", (_req, res) => getTerms(db, res));
  router.get("/current", (_req, res) => getCurrentTerm(db, res));
  router.post("/", admin, (req, res) => postTerm(db, req, res));
  router.patch("/:id", admin, (req, res) => patchTerm(db, req, res));
  return router;
}
