import { Router } from "express";
import multer from "multer";
import { postAudit } from "../controllers/audit-controller.js";
import {
  authorizeDocumentUpload,
  getDocumentHistory,
  postDocument,
} from "../controllers/documents-controller.js";
import type { Db } from "../db/index.js";
import { AppError } from "../lib/errors.js";
import type { Session } from "../lib/session.js";
import { requireAuth, requireRole } from "../middlewares/auth.js";
import type { Storage } from "../storage/storage.js";

// The standalone file parser accepts zero fields. Document uploads also need docType.
const parseUpload = multer({
  storage: multer.memoryStorage(),
  defParamCharset: "utf8",
  limits: { fileSize: 10 * 1024 * 1024 + 1, files: 1, fields: 1, fieldSize: 64 },
}).single("file");

export function createDocumentAuditRouter(db: Db, session: Session) {
  const router = Router();
  router.post("/:id/audit", requireAuth(db, session), requireRole("treasurer"), (req, res) => postAudit(db, req, res));
  return router;
}

export function createDocumentsRouter(db: Db, session: Session, storage: Storage) {
  const router = Router({ mergeParams: true });
  router.use(requireAuth(db, session));
  router.get("/", (req, res) => getDocumentHistory(db, req, res));
  router.post(
    "/",
    async (req, _res, next) => {
      await authorizeDocumentUpload(db, req);
      next();
    },
    (req, res, next) => {
      parseUpload(req, res, (error?: unknown) => {
        if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
          return next(new AppError(413, "FILE_TOO_LARGE", "File exceeds the 10 MB limit"));
        }
        if (error) {
          return next(new AppError(400, "VALIDATION", "Expected multipart file and docType"));
        }
        next();
      });
    },
    (req, res) => postDocument(db, storage, req, res),
  );
  return router;
}
