import cookieParser from "cookie-parser";
import express from "express";
import type { Db } from "./db/index.js";
import { createGoogleVerifier } from "./lib/google-verifier.js";
import type { GoogleVerifier } from "./lib/google-verifier.js";
import { createSession } from "./lib/session.js";
import { csrf } from "./middlewares/csrf.js";
import { errorHandler, jsonErrorHandler } from "./middlewares/error-handler.js";
import { createApiRouter } from "./routes/index.js";
import { setRoleSwitchEmails } from "./services/users-service.js";
import { LocalStorage } from "./storage/local-storage.js";
import type { Storage } from "./storage/storage.js";

type AuthEnv = Partial<
  Record<
    | "NODE_ENV"
    | "SESSION_SECRET"
    | "ADMIN_EMAILS"
    | "ROLE_SWITCH_EMAILS"
    | "OPEN_ROLE_SWITCH"
    | "DEV_LOGIN"
    | "GOOGLE_CLIENT_ID",
    string
  >
>;

export interface AppDeps {
  db: Db;
  frontendOrigin: string;
  authEnv?: AuthEnv;
  googleVerifier?: GoogleVerifier;
  storage?: Storage;
}

export function createApp({
  db,
  frontendOrigin,
  authEnv = process.env,
  googleVerifier,
  storage = new LocalStorage("./uploads"),
}: AppDeps) {
  const app = express();
  const secure = authEnv.NODE_ENV === "production";
  const devLogin = authEnv.DEV_LOGIN === "true" && !secure;
  if (
    (devLogin || googleVerifier || authEnv.GOOGLE_CLIENT_ID) &&
    !authEnv.SESSION_SECRET
  ) {
    throw new Error("SESSION_SECRET is required for sign-in");
  }
  const session = createSession(authEnv.SESSION_SECRET, secure);
  const adminEmails = new Set(
    authEnv.ADMIN_EMAILS?.split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
  const roleSwitchEmails = new Set(
    authEnv.ROLE_SWITCH_EMAILS?.split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
  const openRoleSwitch = authEnv.OPEN_ROLE_SWITCH === "true";
  setRoleSwitchEmails(roleSwitchEmails, openRoleSwitch);
  const apiContext = {
    db,
    storage,
    session,
    adminEmails,
    devLogin,
    googleVerifier:
      googleVerifier ?? createGoogleVerifier(authEnv.GOOGLE_CLIENT_ID),
  };
  app.locals.db = db;
  app.disable("x-powered-by");

  app.use((req, res, next) => {
    res.vary("Origin");
    if (req.get("Origin") === frontendOrigin) {
      res.set("Access-Control-Allow-Origin", frontendOrigin);
      res.set("Access-Control-Allow-Credentials", "true");

      if (
        req.method === "OPTIONS" &&
        req.get("Access-Control-Request-Method")
      ) {
        res.set(
          "Access-Control-Allow-Methods",
          "GET, HEAD, POST, PUT, PATCH, DELETE",
        );
        res.set("Access-Control-Allow-Headers", "Content-Type, X-Quorum");
        res.sendStatus(204);
        return;
      }
    }
    next();
  });

  app.use(
    "/api",
    csrf,
    express.json({ limit: "1mb" }),
    jsonErrorHandler,
    cookieParser(),
    createApiRouter(apiContext),
  );
  app.use(errorHandler);
  return app;
}
