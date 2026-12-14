import type { CookieOptions, Request, Response } from "express";
import { SignJWT, jwtVerify } from "jose";

const cookieName = "orgtrack_session";
const sessionLifetimeSeconds = 7 * 24 * 60 * 60;

export function createSession(secret: string | undefined, secure: boolean) {
  const key = secret ? new TextEncoder().encode(secret) : undefined;
  const options: CookieOptions = {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure,
  };

  return {
    async sign(userId: number): Promise<string> {
      if (!key) throw new Error("SESSION_SECRET is required for sign-in");
      return new SignJWT()
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(String(userId))
        .setExpirationTime(`${sessionLifetimeSeconds}s`)
        .sign(key);
    },

    async readUserId(req: Request): Promise<number | null> {
      const token: unknown = req.cookies?.[cookieName];
      if (!key || typeof token !== "string") return null;

      try {
        const { payload } = await jwtVerify(token, key, {
          algorithms: ["HS256"],
          requiredClaims: ["sub", "exp"],
        });
        if (!payload.sub || !/^[1-9]\d*$/.test(payload.sub)) return null;
        const userId = Number(payload.sub);
        return userId <= 2_147_483_647 ? userId : null;
      } catch {
        return null;
      }
    },

    setCookie(res: Response, token: string): void {
      res.cookie(cookieName, token, {
        ...options,
        maxAge: sessionLifetimeSeconds * 1000,
      });
    },

    clearCookie(res: Response): void {
      res.clearCookie(cookieName, options);
    },
  };
}

export type Session = ReturnType<typeof createSession>;
