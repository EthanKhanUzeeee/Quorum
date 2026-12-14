import type { RequestHandler } from "express";
import type { Db } from "../db/index.js";
import { AppError } from "../lib/errors.js";
import { isOfficerLevel } from "../lib/permissions.js";
import type { Role } from "../lib/permissions.js";
import type { Session } from "../lib/session.js";
import { findActiveUser } from "../services/users-service.js";
import type { User } from "../services/users-service.js";

declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

export function requireAuth(db: Db, session: Session): RequestHandler {
  return async (req, res, next) => {
    const userId = await session.readUserId(req);
    const user = userId === null ? null : await findActiveUser(db, userId);
    if (!user) {
      session.clearCookie(res);
      throw new AppError(401, "UNAUTHENTICATED", "Sign in to continue");
    }
    req.user = user;
    next();
  };
}

export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    const user = req.user;
    if (!user || !roles.some((role) => user.roles.includes(role))) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "You do not have permission to do this",
      );
    }
    next();
  };
}

export const requireOfficerLevel: RequestHandler = (req, _res, next) => {
  if (!req.user || !isOfficerLevel(req.user)) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "You do not have permission to do this",
    );
  }
  next();
};
