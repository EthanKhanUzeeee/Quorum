import { Router } from "express";
import type { AuthControllerDeps } from "../controllers/auth-controller.js";
import { AppError } from "../lib/errors.js";
import type { Storage } from "../storage/storage.js";
import { createAuthRouter } from "./auth.js";
import { createComplianceRouter } from "./compliance.js";
import { createDashboardRouter } from "./dashboard.js";
import { createDocumentAuditRouter, createDocumentsRouter } from "./documents.js";
import { createExtractionsRouter } from "./extractions.js";
import { createFilesRouter } from "./files.js";
import { healthRouter } from "./health.js";
import { createLedgerRouter } from "./ledger.js";
import { createProjectsRouter } from "./projects.js";
import { createSignaturesRouter } from "./signatures.js";
import { createTemplatesRouter } from "./templates.js";
import { createTermsRouter } from "./terms.js";
import { createUsersRouter } from "./users.js";

interface ApiRouterContext extends AuthControllerDeps {
  devLogin: boolean;
  storage: Storage;
}

export function createApiRouter(context: ApiRouterContext) {
  const router = Router();
  const { db, session } = context;

  router.use(healthRouter);
  router.use("/auth", createAuthRouter(context));
  router.use("/users", createUsersRouter(db, session));
  router.use("/terms", createTermsRouter(db, session));
  router.use("/files", createFilesRouter(db, session, context.storage));
  router.use("/templates", createTemplatesRouter(db, session));
  router.use(createExtractionsRouter(db, session, context.storage));
  router.use("/documents", createDocumentAuditRouter(db, session));
  router.use("/projects/:id/documents", createDocumentsRouter(db, session, context.storage));
  router.use("/projects/:id/signatures", createSignaturesRouter(db, session, context.storage));
  router.use("/projects", createProjectsRouter(db, session));
  router.use("/compliance", createComplianceRouter(db, session));
  router.use("/ledger", createLedgerRouter(db, session));
  router.use("/dashboard", createDashboardRouter(db, session));
  router.use((_req, _res, next) => {
    next(new AppError(404, "NOT_FOUND", "Route not found"));
  });
  return router;
}
