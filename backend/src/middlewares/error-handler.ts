import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../lib/errors.js";

export const jsonErrorHandler: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent || !(error instanceof Error) || !("status" in error)) {
    next(error);
    return;
  }

  const status = error.status;
  if (typeof status !== "number" || !Number.isInteger(status) || status < 400 || status >= 500) {
    next(error);
    return;
  }

  switch (status) {
    case 403:
      res.status(status).json({ error: { code: "FORBIDDEN", message: "Request body rejected" } });
      return;
    case 413:
      res.status(status).json({
        error: { code: "FILE_TOO_LARGE", message: "JSON request body exceeds the 1 MB limit" },
      });
      return;
    case 415:
      res.status(status).json({
        error: { code: "UNSUPPORTED_TYPE", message: "Unsupported JSON charset or encoding" },
      });
      return;
    default:
      res.status(status).json({
        error: {
          code: "VALIDATION",
          message: "Invalid request",
          fields: { body: "Expected a valid JSON request body" },
        },
      });
  }
};

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ZodError) {
    const fields = Object.fromEntries(
      error.issues.map((issue) => [issue.path.join(".") || "body", issue.message]),
    );
    res.status(400).json({ error: { code: "VALIDATION", message: "Invalid request", fields } });
    return;
  }

  if (error instanceof AppError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }

  res.status(500).json({ error: { code: "INTERNAL", message: "Internal server error" } });
};
