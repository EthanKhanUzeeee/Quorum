import { Router } from "express";
import { AppError } from "../lib/errors.js";
import { healthRouter } from "./health.js";

export function createApiRouter(authRouter: Router) {
  const router = Router();

  router.use(healthRouter);
  router.use("/auth", authRouter);
  router.use((_req, _res, next) => {
    next(new AppError(404, "NOT_FOUND", "Route not found"));
  });
  return router;
}
