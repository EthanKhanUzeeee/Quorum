import { Router } from "express";
import { AppError } from "../lib/errors.js";
import { healthRouter } from "./health.js";

export const apiRouter = Router();

apiRouter.use(healthRouter);
apiRouter.use((_req, _res, next) => {
  next(new AppError(404, "NOT_FOUND", "Route not found"));
});
