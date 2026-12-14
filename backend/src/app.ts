import express from "express";
import type { Db } from "./db/index.js";
import { csrf } from "./middlewares/csrf.js";
import { errorHandler, jsonErrorHandler } from "./middlewares/error-handler.js";
import { apiRouter } from "./routes/index.js";

export interface AppDeps {
  db: Db;
  frontendOrigin: string;
}

export function createApp({ db, frontendOrigin }: AppDeps) {
  const app = express();
  app.locals.db = db;
  app.disable("x-powered-by");

  app.use((req, res, next) => {
    res.vary("Origin");
    if (req.get("Origin") === frontendOrigin) {
      res.set("Access-Control-Allow-Origin", frontendOrigin);
      res.set("Access-Control-Allow-Credentials", "true");

      if (req.method === "OPTIONS" && req.get("Access-Control-Request-Method")) {
        res.set("Access-Control-Allow-Methods", "GET, HEAD, POST, PUT, PATCH, DELETE");
        res.set("Access-Control-Allow-Headers", "Content-Type, X-OrgTrack");
        res.sendStatus(204);
        return;
      }
    }
    next();
  });

  app.use("/api", csrf, express.json({ limit: "1mb" }), jsonErrorHandler, apiRouter);
  app.use(errorHandler);
  return app;
}
