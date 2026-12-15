import { Router } from "express";
import {
  getExtractionDetail, getProjectWithExtractions, patchExtraction, postConfirmExtraction,
  postDiscardExtraction, postDocumentExtraction, postProjectExtraction,
} from "../controllers/extractions-controller.js";
import type { Db } from "../db/index.js";
import type { Session } from "../lib/session.js";
import { requireAuth, requireRole } from "../middlewares/auth.js";
import type { Storage } from "../storage/storage.js";

export function createExtractionsRouter(db: Db, session: Session, storage: Storage) {
  const router = Router();
  const auth = requireAuth(db, session);
  const treasurer = requireRole("treasurer");

  router.get("/projects/:id", auth, (req, res) => getProjectWithExtractions(db, req, res));
  router.post("/projects/:id/extractions", auth, (req, res) => postProjectExtraction(db, req, res));
  router.post("/documents/:id/extractions", auth, (req, res) => postDocumentExtraction(db, storage, req, res));
  router.get("/extractions/:id", auth, (req, res) => getExtractionDetail(db, req, res));
  router.patch("/extractions/:id", auth, treasurer, (req, res) => patchExtraction(db, req, res));
  router.post("/extractions/:id/discard", auth, treasurer, (req, res) => postDiscardExtraction(db, req, res));
  router.post("/extractions/:id/confirm", auth, treasurer, (req, res) => postConfirmExtraction(db, req, res));
  return router;
}
