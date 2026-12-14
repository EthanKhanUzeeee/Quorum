import { Router } from "express";
import { getFile, postFile } from "../controllers/files-controller.js";
import type { Db } from "../db/index.js";
import type { Session } from "../lib/session.js";
import { requireAuth } from "../middlewares/auth.js";
import { uploadFile } from "../middlewares/upload.js";
import { createFilesService } from "../services/files-service.js";
import type { Storage } from "../storage/storage.js";

export function createFilesRouter(db: Db, session: Session, storage: Storage) {
  const router = Router();
  const files = createFilesService(db, storage);
  router.use(requireAuth(db, session));
  router.post(
    "/",
    async (req, _res, next) => {
      await files.requireUploadPermission(req.user!);
      next();
    },
    uploadFile,
    (req, res) => postFile(files, req, res),
  );
  router.get("/:id", (req, res) => getFile(files, req, res));
  return router;
}
