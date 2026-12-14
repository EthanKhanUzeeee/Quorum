import { Router } from "express";
import {
  getUserOptions,
  getUsers,
  patchUser,
  postUser,
} from "../controllers/users-controller.js";
import type { Db } from "../db/index.js";
import type { Session } from "../lib/session.js";
import {
  requireAuth,
  requireOfficerLevel,
  requireRole,
} from "../middlewares/auth.js";

export function createUsersRouter(db: Db, session: Session) {
  const router = Router();
  const admin = requireRole("admin");
  router.use(requireAuth(db, session));
  router.get("/", requireOfficerLevel, (req, res) => getUsers(db, req, res));
  router.get("/options", (_req, res) => getUserOptions(db, res));
  router.post("/", admin, (req, res) => postUser(db, req.user!.id, req, res));
  router.patch("/:id", admin, (req, res) => patchUser(db, req, res));
  return router;
}
