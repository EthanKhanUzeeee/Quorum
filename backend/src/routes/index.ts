import { Router } from "express";
import type { AuthControllerDeps } from "../controllers/auth-controller.js";
import { AppError } from "../lib/errors.js";
import { createAuthRouter } from "./auth.js";
import { healthRouter } from "./health.js";
import { createTermsRouter } from "./terms.js";
import { createUsersRouter } from "./users.js";

interface ApiRouterContext extends AuthControllerDeps {
  devLogin: boolean;
}

export function createApiRouter(context: ApiRouterContext) {
  const router = Router();
  const { db, session } = context;

  router.use(healthRouter);
  router.use("/auth", createAuthRouter(context));
  router.use("/users", createUsersRouter(db, session));
  router.use("/terms", createTermsRouter(db, session));
  router.use((_req, _res, next) => {
    next(new AppError(404, "NOT_FOUND", "Route not found"));
  });
  return router;
}
