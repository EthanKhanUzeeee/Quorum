import { Router } from "express";
import {
  getEditLogs,
  getProjectDetail,
  getProjects,
  patchProject,
  patchProjectHeads,
  postCancelProject,
  postProject,
  postStartPostEvent,
} from "../controllers/projects-controller.js";
import type { Db } from "../db/index.js";
import type { Session } from "../lib/session.js";
import { requireAuth, requireOfficerLevel } from "../middlewares/auth.js";

export function createProjectsRouter(db: Db, session: Session) {
  const router = Router();
  router.use(requireAuth(db, session));
  router.get("/", (req, res) => getProjects(db, req, res));
  router.post("/", requireOfficerLevel, (req, res) => postProject(db, req, res));
  router.get("/:id", (req, res) => getProjectDetail(db, req, res));
  router.patch("/:id", (req, res) => patchProject(db, req, res));
  router.patch("/:id/heads", requireOfficerLevel, (req, res) => patchProjectHeads(db, req, res));
  router.post("/:id/cancel", requireOfficerLevel, (req, res) => postCancelProject(db, req, res));
  router.post("/:id/start-post-event", (req, res) => postStartPostEvent(db, req, res));
  router.get("/:id/edit-logs", (req, res) => getEditLogs(db, req, res));
  return router;
}
