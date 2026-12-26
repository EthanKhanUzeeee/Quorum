import cookieParser from "cookie-parser";
import express from "express";
import { LoginTicket, OAuth2Client } from "google-auth-library";
import { SignJWT, jwtVerify } from "jose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createGoogleVerifier } from "../src/lib/google-verifier.js";
import type { GoogleVerifier } from "../src/lib/google-verifier.js";
import { createSession } from "../src/lib/session.js";
import {
  requireAuth,
  requireOfficerLevel,
  requireRole,
} from "../src/middlewares/auth.js";
import { errorHandler } from "../src/middlewares/error-handler.js";
import { recordSignIn } from "../src/services/users-service.js";
import { createTestApp, createTestDb } from "./helpers/index.js";

const authEnv = {
  NODE_ENV: "test",
  DEV_LOGIN: "true",
  SESSION_SECRET: "test-session-key-for-auth-fixtures",
  ADMIN_EMAILS: "  Bootstrap@My.XU.Edu.Ph , DISABLED@XU.EDU.PH  ",
};
const csrfHeader = "X-Quorum";
const googleLoginPath = "/api/auth/google";
const devLoginPath = "/api/auth/dev-login";
const mePath = "/api/auth/me";
const logoutPath = "/api/auth/logout";
const sessionKey = new TextEncoder().encode(authEnv.SESSION_SECRET);

function setCookie(response: request.Response): string {
  const cookies: string[] = response.headers["set-cookie"];
  expect(cookies).toHaveLength(1);
  return cookies[0];
}

function sessionCookie(response: request.Response): string {
  return setCookie(response).split(";")[0];
}

function expectClearedCookie(response: request.Response) {
  expect(setCookie(response)).toMatch(
    /^quorum_session=; Path=\/; Expires=Thu, 01 Jan 1970/,
  );
}

describe("auth routes", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>;
  let api: ReturnType<typeof request>;
  const verify = vi.fn<GoogleVerifier["verify"]>().mockResolvedValue(null);
  const googleVerifier = { verify };

  beforeAll(async () => {
    db = await createTestDb();
    const { app } = await createTestApp({ db, authEnv, googleVerifier });
    api = request(app);
  });

  afterAll(async () => {
    await db?.close();
  });

  function devLogin(email: string) {
    return api.post(devLoginPath).set(csrfHeader, "1").send({ email });
  }

  function googleLogin(client = api) {
    return client
      .post(googleLoginPath)
      .set(csrfHeader, "1")
      .send({ credential: "test-token" });
  }

  async function rowsFor(email: string) {
    const { rows } = await db.query(
      `SELECT id, name, roles, active, google_sub, added_by, last_login_at
       FROM users WHERE email = $1`,
      [email],
    );
    return rows;
  }

  it("validates the Google sign-in body and enforces CSRF before verification", async () => {
    verify.mockClear();
    const invalid = await api
      .post(googleLoginPath)
      .set(csrfHeader, "1")
      .send({})
      .expect(400);
    expect(invalid.body.error).toMatchObject({
      code: "VALIDATION",
      fields: { credential: expect.any(String) },
    });
    const missingHeader = await api
      .post(googleLoginPath)
      .send({ credential: "test-token" })
      .expect(403);
    expect(missingHeader.body.error.code).toBe("CSRF");
    expect(verify).not.toHaveBeenCalled();
  });

  it.each<{ reason: string; verifyToken: GoogleVerifier["verify"] }>([
    { reason: "an invalid token", verifyToken: async () => null },
    {
      reason: "an unverifiable token",
      verifyToken: async () => {
        throw new Error("Google verification failed");
      },
    },
    {
      reason: "an unverified email",
      verifyToken: async () => ({
        email: "unverified@xu.edu.ph",
        emailVerified: false,
        sub: "unverified-sub",
      }),
    },
  ])("rejects Google sign-in with $reason", async ({ verifyToken }) => {
    verify.mockImplementationOnce(verifyToken);
    const response = await googleLogin().expect(401);
    expect(response.body).toEqual({
      error: { code: "UNAUTHENTICATED", message: expect.any(String) },
    });
    expect(response.headers["set-cookie"]).toBeUndefined();
    expect(await rowsFor("unverified@xu.edu.ph")).toEqual([]);
  });

  it.each([
    "google@evil-xu.edu.ph",
    "google@xu.edu.ph.evil.com",
    "x@sub.xu.edu.ph",
  ])("rejects Google account %s outside XU's exact domains", async (email) => {
    verify.mockResolvedValueOnce({
      email,
      emailVerified: true,
      sub: "outside-xu",
    });
    const response = await googleLogin().expect(403);
    expect(response.body.error.code).toBe("WRONG_DOMAIN");
    expect(await rowsFor(email)).toEqual([]);
  });

  it("adds a new XU Google account as a plain member and reuses the row", async () => {
    const email = "google-new@my.xu.edu.ph";
    const identity = {
      email: "Google-New@My.XU.Edu.Ph",
      emailVerified: true,
      sub: "google-new-subject",
      name: "New Member",
    };
    verify.mockResolvedValueOnce(identity);
    const first = await googleLogin().expect(200);
    expect(first.body.user).toEqual({
      id: expect.any(Number),
      email,
      name: identity.name,
      roles: ["member"],
      joinedTermId: null,
      active: true,
      lastLoginAt: expect.any(String),
      canSwitchRole: false,
    });
    const me = await api
      .get(mePath)
      .set("Cookie", sessionCookie(first))
      .expect(200);
    expect(me.body).toEqual(first.body);

    verify.mockResolvedValueOnce(identity);
    const second = await googleLogin().expect(200);
    expect(second.body.user.id).toBe(first.body.user.id);
    expect(await rowsFor(email)).toEqual([
      expect.objectContaining({
        id: first.body.user.id,
        name: identity.name,
        roles: ["member"],
        active: true,
        google_sub: identity.sub,
        added_by: null,
      }),
    ]);
  });

  it("refuses a deactivated account without reactivating or duplicating it", async () => {
    const email = "google-disabled@xu.edu.ph";
    await db.query("INSERT INTO users (email, active) VALUES ($1, false)", [
      email,
    ]);
    const before = await rowsFor(email);
    verify.mockResolvedValueOnce({
      email: email.toUpperCase(),
      emailVerified: true,
      sub: "google-disabled-subject",
      name: "Disabled Person",
    });
    const response = await googleLogin().expect(403);
    expect(response.body.error.code).toBe("NOT_ON_ROSTER");
    expect(response.headers["set-cookie"]).toBeUndefined();
    expect(await rowsFor(email)).toEqual(before);
  });

  it("does not keep a new member whose Google subject belongs to another email", async () => {
    const email = "google-second-email@xu.edu.ph";
    const sub = "google-taken-subject";
    await db.query("INSERT INTO users (email, google_sub) VALUES ($1, $2)", [
      "google-first-email@xu.edu.ph",
      sub,
    ]);
    verify.mockResolvedValueOnce({ email, emailVerified: true, sub });
    const response = await googleLogin().expect(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
    expect(response.headers["set-cookie"]).toBeUndefined();
    expect(await rowsFor(email)).toEqual([]);
  });

  it("adds one member when the same person's first sign-ins run at once", async () => {
    const email = "google-twice@xu.edu.ph";
    const identity = { sub: "google-twice-subject", name: "Twice" };
    const [first, second] = await Promise.all([
      recordSignIn(db, email, new Set(), identity),
      recordSignIn(db, email, new Set(), identity),
    ]);
    expect(second.id).toBe(first.id);
    expect(first.roles).toEqual(["member"]);
    expect(await rowsFor(email)).toHaveLength(1);
  });

  it("links a Google subject, fills an empty name, records the login, and issues a session", async () => {
    const email = "google-roster@xu.edu.ph";
    await db.query(
      "INSERT INTO users (email, roles) VALUES ($1, ARRAY['treasurer'])",
      [email],
    );
    const identity = {
      email: email.toUpperCase(),
      emailVerified: true,
      sub: "google-roster-subject",
      name: "Google Roster User",
    };
    const startedAt = Date.now();
    verify.mockResolvedValueOnce(identity);
    const response = await googleLogin().expect(200);
    expect(verify).toHaveBeenLastCalledWith("test-token");
    expect(response.body).toEqual({
      user: {
        id: expect.any(Number),
        email,
        name: identity.name,
        roles: ["treasurer"],
        joinedTermId: null,
        active: true,
        lastLoginAt: expect.any(String),
        canSwitchRole: false,
      },
    });
    const loginTime = Date.parse(response.body.user.lastLoginAt);
    expect(loginTime).toBeGreaterThanOrEqual(startedAt);
    const { rows } = await db.query<{
      google_sub: string;
      last_login_at: Date | string;
    }>("SELECT google_sub, last_login_at FROM users WHERE email = $1", [email]);
    expect(rows[0].google_sub).toBe(identity.sub);
    expect(new Date(rows[0].last_login_at).toISOString()).toBe(
      response.body.user.lastLoginAt,
    );
    const me = await api
      .get(mePath)
      .set("Cookie", sessionCookie(response))
      .expect(200);
    expect(me.body).toEqual(response.body);

    verify.mockResolvedValueOnce({ ...identity, name: "Changed Google Name" });
    const nextLogin = await googleLogin().expect(200);
    expect(nextLogin.body.user.name).toBe(identity.name);
  });

  it("rejects a different Google subject on a linked email without changing roster data", async () => {
    const email = "google-linked@xu.edu.ph";
    const subject = "original-subject";
    await db.query("INSERT INTO users (email, google_sub) VALUES ($1, $2)", [
      email,
      subject,
    ]);
    verify.mockResolvedValueOnce({
      email,
      emailVerified: true,
      sub: "different-subject",
    });
    const response = await googleLogin().expect(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
    expect(response.headers["set-cookie"]).toBeUndefined();
    const { rows } = await db.query(
      "SELECT google_sub, last_login_at FROM users WHERE email = $1",
      [email],
    );
    expect(rows).toEqual([{ google_sub: subject, last_login_at: null }]);
  });

  it("validates the dev-login body and enforces CSRF on POSTs", async () => {
    const missing = await api
      .post(devLoginPath)
      .set(csrfHeader, "1")
      .send({})
      .expect(400);
    expect(missing.body.error).toMatchObject({
      code: "VALIDATION",
      fields: { email: expect.any(String) },
    });

    const login = await api
      .post(devLoginPath)
      .send({ email: "dev@xu.edu.ph" })
      .expect(403);
    const logout = await api.post(logoutPath).expect(403);
    expect(login.body.error.code).toBe("CSRF");
    expect(logout.body.error.code).toBe("CSRF");
  });

  it.each([
    "dev@evil-xu.edu.ph",
    "dev@xu.edu.ph.evil.com",
    "dev@sub.xu.edu.ph",
  ])(
    "rejects a dev-login email outside XU's exact domains (%s)",
    async (email) => {
      const response = await devLogin(email).expect(403);
      expect(response.body.error.code).toBe("WRONG_DOMAIN");
    },
  );

  it("rejects dev sign-in for missing and disabled roster accounts", async () => {
    await db.query("INSERT INTO users (email, active) VALUES ($1, false)", [
      "disabled@xu.edu.ph",
    ]);
    const missing = await devLogin("missing@xu.edu.ph").expect(403);
    const disabled = await devLogin("disabled@xu.edu.ph").expect(403);
    expect(missing.body.error.code).toBe("NOT_ON_ROSTER");
    expect(disabled.body.error.code).toBe("NOT_ON_ROSTER");
    expect(await rowsFor("missing@xu.edu.ph")).toEqual([]);
  });

  it("bootstraps a listed admin using a case-insensitive dev login", async () => {
    const response = await devLogin("BOOTSTRAP@MY.XU.EDU.PH").expect(200);
    expect(response.body.user).toMatchObject({
      email: "bootstrap@my.xu.edu.ph",
      roles: ["admin", "officer"],
      active: true,
    });
    const { rows } = await db.query(
      "SELECT google_sub FROM users WHERE id = $1",
      [response.body.user.id],
    );
    expect(rows).toEqual([{ google_sub: null }]);
  });

  it("issues a seven-day HS256 session and uses it for me and logout", async () => {
    await db.query("INSERT INTO users (email, name) VALUES ($1, 'Dev User')", [
      "dev@xu.edu.ph",
    ]);
    const now = Math.floor(Date.now() / 1000);
    const login = await devLogin("DEV@XU.EDU.PH").expect(200);
    expect(setCookie(login)).toContain("Max-Age=604800");
    expect(setCookie(login)).toContain("Path=/");
    expect(setCookie(login)).toContain("HttpOnly");
    expect(setCookie(login)).toContain("SameSite=Lax");
    expect(setCookie(login)).not.toContain("Secure");
    const cookie = sessionCookie(login);
    const { payload, protectedHeader } = await jwtVerify(
      cookie.slice("quorum_session=".length),
      sessionKey,
    );
    expect(protectedHeader.alg).toBe("HS256");
    expect(payload).toEqual({
      sub: String(login.body.user.id),
      exp: expect.any(Number),
    });
    expect(payload.exp).toBeGreaterThanOrEqual(now + 604800);
    expect(payload.exp).toBeLessThanOrEqual(
      Math.floor(Date.now() / 1000) + 604800,
    );

    const me = await api.get(mePath).set("Cookie", cookie).expect(200);
    expect(me.body).toEqual(login.body);
    const logout = await api
      .post(logoutPath)
      .set("Cookie", cookie)
      .set(csrfHeader, "1")
      .expect(204);
    expectClearedCookie(logout);
    expect(logout.text).toBe("");
  });

  it("rejects missing, tampered, expired, and deleted-user sessions and clears the cookie", async () => {
    await db.query("INSERT INTO users (email) VALUES ($1)", [
      "session@xu.edu.ph",
    ]);
    const login = await devLogin("session@xu.edu.ph").expect(200);
    const userId = login.body.user.id;
    const expired = await new SignJWT()
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(String(userId))
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(sessionKey);

    const missing = await api.get(mePath).expect(401);
    expect(missing.body.error.code).toBe("UNAUTHENTICATED");
    expectClearedCookie(missing);
    for (const cookie of [
      `${sessionCookie(login)}x`,
      `quorum_session=${expired}`,
    ]) {
      const response = await api.get(mePath).set("Cookie", cookie).expect(401);
      expect(response.body.error.code).toBe("UNAUTHENTICATED");
      expectClearedCookie(response);
    }

    await db.query("DELETE FROM users WHERE id = $1", [userId]);
    const deleted = await api
      .get(mePath)
      .set("Cookie", sessionCookie(login))
      .expect(401);
    expect(deleted.body.error.code).toBe("UNAUTHENTICATED");
    expectClearedCookie(deleted);
  });

  it("re-reads roles and active status before applying role guards", async () => {
    await db.query("INSERT INTO users (email) VALUES ($1)", [
      "guard@xu.edu.ph",
    ]);
    const login = await devLogin("guard@xu.edu.ph").expect(200);
    const cookie = sessionCookie(login);
    const userId = login.body.user.id;
    const guardApp = express();
    guardApp.use(
      cookieParser(),
      requireAuth(db, createSession(authEnv.SESSION_SECRET, false)),
    );
    guardApp.get("/officer", requireOfficerLevel, (_req, res) =>
      res.sendStatus(200),
    );
    guardApp.get("/finance", requireRole("treasurer", "admin"), (_req, res) =>
      res.sendStatus(200),
    );
    guardApp.use(errorHandler);

    const forbidden = await request(guardApp)
      .get("/officer")
      .set("Cookie", cookie)
      .expect(403);
    expect(forbidden.body.error.code).toBe("FORBIDDEN");
    await db.query("UPDATE users SET roles = ARRAY['officer'] WHERE id = $1", [
      userId,
    ]);
    await request(guardApp).get("/officer").set("Cookie", cookie).expect(200);
    const finance = await request(guardApp)
      .get("/finance")
      .set("Cookie", cookie)
      .expect(403);
    expect(finance.body.error.code).toBe("FORBIDDEN");
    await db.query(
      "UPDATE users SET roles = ARRAY['treasurer'] WHERE id = $1",
      [userId],
    );
    await request(guardApp).get("/finance").set("Cookie", cookie).expect(200);

    await db.query("UPDATE users SET active = false WHERE id = $1", [userId]);
    const inactive = await api.get(mePath).set("Cookie", cookie).expect(401);
    expect(inactive.body.error.code).toBe("UNAUTHENTICATED");
    expectClearedCookie(inactive);
  });

  it.each([
    { NODE_ENV: "production", DEV_LOGIN: "true" },
    { NODE_ENV: "development", DEV_LOGIN: "false" },
  ])("does not register dev-login with %j", async (env) => {
    const { app } = await createTestApp({
      db,
      authEnv: { ...authEnv, ...env },
    });
    const response = await request(app)
      .post(devLoginPath)
      .set(csrfHeader, "1")
      .send({ email: "dev@xu.edu.ph" })
      .expect(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("bootstraps a listed Google admin and sets Secure on production sign-in and logout", async () => {
    const email = "google-admin@my.xu.edu.ph";
    const { app } = await createTestApp({
      db,
      authEnv: {
        ...authEnv,
        NODE_ENV: "production",
        ADMIN_EMAILS: `  ${email.toUpperCase()}  `,
      },
      googleVerifier,
    });
    verify.mockResolvedValueOnce({
      email,
      emailVerified: true,
      sub: "google-admin-subject",
      name: "Google Admin",
    });
    const production = request(app);
    const login = await googleLogin(production).expect(200);
    expect(login.body.user).toMatchObject({
      email,
      roles: ["admin", "officer"],
      active: true,
    });
    expect(setCookie(login)).toContain("Secure");
    expect(setCookie(login)).toContain("HttpOnly");
    expect(setCookie(login)).toContain("SameSite=Lax");
    expect(setCookie(login)).toContain("Path=/");
    const response = await production
      .post(logoutPath)
      .set(csrfHeader, "1")
      .expect(204);
    expectClearedCookie(response);
    expect(setCookie(response)).toContain("Secure");
  });

  it("links only one Google subject when two first sign-ins race for a bootstrap email", async () => {
    const email = "race@xu.edu.ph";
    const admins = new Set([email]);
    const outcomes = await Promise.allSettled([
      recordSignIn(db, email, admins, {
        sub: "google-race-one",
        name: "First Name",
      }),
      recordSignIn(db, email, admins, {
        sub: "google-race-two",
        name: "Second Name",
      }),
    ]);
    expect(outcomes).toContainEqual({
      status: "fulfilled",
      value: expect.objectContaining({ roles: ["admin", "officer"] }),
    });
    expect(outcomes).toContainEqual({
      status: "rejected",
      reason: expect.objectContaining({ status: 403, code: "FORBIDDEN" }),
    });
    const { rows } = await db.query(
      "SELECT google_sub FROM users WHERE email = $1",
      [email],
    );
    expect(rows).toHaveLength(1);
    expect(["google-race-one", "google-race-two"]).toContain(
      rows[0].google_sub,
    );
  });

  it("rolls back admin bootstrap when the Google subject belongs to another email", async () => {
    const email = "already-linked@xu.edu.ph";
    const sub = "google-existing-link";
    await db.query("INSERT INTO users (email, google_sub) VALUES ($1, $2)", [
      "linked@xu.edu.ph",
      sub,
    ]);
    await expect(
      recordSignIn(db, email, new Set([email]), { sub }),
    ).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    });
    const { rows } = await db.query("SELECT id FROM users WHERE email = $1", [
      email,
    ]);
    expect(rows).toEqual([]);
  });
});

it("uses GOOGLE_CLIENT_ID as the Google verifier audience", async () => {
  const clientId = "auth-test.apps.googleusercontent.com";
  const verifyIdToken = vi.spyOn(OAuth2Client.prototype, "verifyIdToken");
  verifyIdToken.mockImplementation(
    async () =>
      new LoginTicket(undefined, {
        aud: clientId,
        iss: "https://accounts.google.com",
        iat: 1,
        exp: 2,
        sub: "google-test-subject",
        email: "verified@xu.edu.ph",
        email_verified: true,
        name: "Verified User",
      }),
  );

  try {
    await expect(
      createGoogleVerifier(clientId).verify("test-token"),
    ).resolves.toEqual({
      sub: "google-test-subject",
      email: "verified@xu.edu.ph",
      emailVerified: true,
      name: "Verified User",
    });
    expect(verifyIdToken).toHaveBeenCalledWith({
      idToken: "test-token",
      audience: clientId,
    });
  } finally {
    verifyIdToken.mockRestore();
  }
});
