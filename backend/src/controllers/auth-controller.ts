import type { RequestHandler, Response } from "express";
import { z } from "zod";
import type { Db } from "../db/index.js";
import { AppError } from "../lib/errors.js";
import type { GoogleIdentity, GoogleVerifier } from "../lib/google-verifier.js";
import type { Session } from "../lib/session.js";
import { recordSignIn, switchOwnRole } from "../services/users-service.js";

const devLoginBody = z.object({ email: z.string().email() });
const switchRoleBody = z.object({
  role: z.enum(["member", "treasurer", "officer", "admin"]),
});
const googleLoginBody = z.object({ credential: z.string() });

function parseBody<T>(
  schema: z.ZodType<T>,
  body: unknown,
  res: Response,
): T | undefined {
  const result = schema.safeParse(body);
  if (result.success) return result.data;

  const fields = Object.fromEntries(
    result.error.issues.map((issue) => [
      issue.path.join(".") || "body",
      issue.message,
    ]),
  );
  res.status(400).json({
    error: { code: "VALIDATION", message: "Invalid request body", fields },
  });
  return undefined;
}

export interface AuthControllerDeps {
  db: Db;
  session: Session;
  adminEmails: ReadonlySet<string>;
  roleSwitchEmails: ReadonlySet<string>;
  googleVerifier: GoogleVerifier;
}

export function createAuthController({
  db,
  session,
  adminEmails,
  roleSwitchEmails,
  googleVerifier,
}: AuthControllerDeps) {
  async function signIn(
    res: Response,
    email: string,
    google?: { sub: string; name?: string },
  ) {
    const user = await recordSignIn(db, email, adminEmails, google);
    const token = await session.sign(user.id);
    session.setCookie(res, token);
    res.json({ user });
  }

  const googleLogin: RequestHandler = async (req, res) => {
    const body = parseBody(googleLoginBody, req.body, res);
    if (!body) return;

    let identity: GoogleIdentity | null;
    try {
      identity = await googleVerifier.verify(body.credential);
    } catch {
      identity = null;
    }
    if (identity?.emailVerified !== true) {
      throw new AppError(
        401,
        "UNAUTHENTICATED",
        "Google could not verify your sign-in",
      );
    }

    await signIn(res, identity.email, identity);
  };

  const devLogin: RequestHandler = async (req, res) => {
    const body = parseBody(devLoginBody, req.body, res);
    if (body) await signIn(res, body.email);
  };

  const me: RequestHandler = (req, res) => {
    res.json({ user: req.user });
  };

  const switchRole: RequestHandler = async (req, res) => {
    const caller = req.user!;
    if (!caller.canSwitchRole || !roleSwitchEmails.has(caller.email.toLowerCase())) {
      throw new AppError(403, "FORBIDDEN", "You cannot switch roles");
    }
    const body = parseBody(switchRoleBody, req.body, res);
    if (!body) return;
    res.json({ user: await switchOwnRole(db, caller.id, body.role) });
  };

  const logout: RequestHandler = (_req, res) => {
    session.clearCookie(res);
    res.status(204).end();
  };

  return { googleLogin, devLogin, me, switchRole, logout };
}
