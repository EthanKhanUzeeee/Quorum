import { Router } from "express";
import multer from "multer";
import {
  authorizeSignatureLog, deleteProjectSignature, putProjectSignature,
} from "../controllers/signatures-controller.js";
import type { Db } from "../db/index.js";
import { AppError } from "../lib/errors.js";
import type { Session } from "../lib/session.js";
import { requireAuth } from "../middlewares/auth.js";
import type { Storage } from "../storage/storage.js";

const parsePhoto = multer({
  storage: multer.memoryStorage(),
  defParamCharset: "utf8",
  limits: { fileSize: 10 * 1024 * 1024 + 1, files: 1, fields: 2, fieldSize: 64 },
}).single("photo");

export function createSignaturesRouter(db: Db, session: Session, storage: Storage) {
  const router = Router({ mergeParams: true });
  router.use(requireAuth(db, session));
  router.put("/:package/:signatory", async (req, _res, next) => {
    await authorizeSignatureLog(db, req);
    next();
  }, (req, res, next) => {
    parsePhoto(req, res, (error?: unknown) => {
      if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
        return next(new AppError(413, "FILE_TOO_LARGE", "File exceeds the 10 MB limit"));
      }
      if (error) return next(new AppError(400, "VALIDATION", "Expected signedOn and an optional photo"));
      next();
    });
  }, (req, res) => putProjectSignature(db, storage, req, res));
  router.delete("/:package/:signatory", (req, res) => deleteProjectSignature(db, req, res));
  return router;
}
