import type { RequestHandler } from "express";

const protectedMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export const csrf: RequestHandler = (req, res, next) => {
  if (protectedMethods.has(req.method) && req.get("X-Quorum") !== "1") {
    res.status(403).json({
      error: { code: "CSRF", message: "The X-Quorum header must be set to 1" },
    });
    return;
  }
  next();
};
