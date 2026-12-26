import { Router } from "express";
import { createAuthController } from "../controllers/auth-controller.js";
import type { AuthControllerDeps } from "../controllers/auth-controller.js";
import { requireAuth } from "../middlewares/auth.js";

export function createAuthRouter(
  deps: AuthControllerDeps & { devLogin: boolean },
) {
  const router = Router();
  const controller = createAuthController(deps);

  router.post("/google", controller.googleLogin);
  if (deps.devLogin) router.post("/dev-login", controller.devLogin);
  router.get("/me", requireAuth(deps.db, deps.session), controller.me);
  router.post(
    "/switch-role",
    requireAuth(deps.db, deps.session),
    controller.switchRole,
  );
  router.post("/logout", controller.logout);
  return router;
}
