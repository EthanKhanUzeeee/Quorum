import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApp, createTestDb } from "./helpers/index.js";

const baseEnv = {
  NODE_ENV: "test",
  DEV_LOGIN: "true",
  SESSION_SECRET: "test-session-key-for-switch-role",
};
const csrf = "X-Quorum";
const switchPath = "/api/auth/switch-role";

type TestDb = Awaited<ReturnType<typeof createTestDb>>;

async function addUser(db: TestDb, email: string, roles: string[]) {
  const { rows } = await db.query<{ id: number }>(
    "INSERT INTO users (email, name, roles) VALUES ($1, $2, $3) RETURNING id",
    [email, email.split("@")[0], roles],
  );
  return rows[0].id;
}

async function rolesOf(db: TestDb, id: number) {
  const { rows } = await db.query<{ roles: string[] }>(
    "SELECT roles FROM users WHERE id = $1",
    [id],
  );
  return rows[0].roles;
}

async function signIn(api: ReturnType<typeof request>, email: string) {
  const res = await api.post("/api/auth/dev-login").set(csrf, "1").send({ email });
  expect(res.status).toBe(200);
  return res.headers["set-cookie"][0].split(";")[0] as string;
}

describe("switch role", () => {
  let db: TestDb;
  let api: ReturnType<typeof request>;
  let ownerId: number;
  let otherId: number;
  let plainId: number;

  beforeAll(async () => {
    db = await createTestDb();
    ownerId = await addUser(db, "owner@my.xu.edu.ph", ["admin", "officer"]);
    otherId = await addUser(db, "other@my.xu.edu.ph", ["member"]);
    plainId = await addUser(db, "plain@my.xu.edu.ph", ["admin", "officer"]);
    const { app } = await createTestApp({
      db,
      authEnv: { ...baseEnv, ROLE_SWITCH_EMAILS: " Owner@My.XU.Edu.Ph , " },
    });
    api = request(app);
  });

  afterAll(async () => {
    await db?.close();
  });

  function post(cookie: string | null, body: unknown) {
    const req = api.post(switchPath).set(csrf, "1");
    if (cookie) req.set("Cookie", cookie);
    return req.send(body as object);
  }

  it("refuses a request that is not signed in", async () => {
    expect((await post(null, { role: "member" })).status).toBe(401);
  });

  it("refuses a signed-in user who is not listed, admins included", async () => {
    const cookie = await signIn(api, "plain@my.xu.edu.ph");
    const res = await post(cookie, { role: "member" });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
    expect(await rolesOf(db, plainId)).toEqual(["admin", "officer"]);
    const me = await api.get("/api/auth/me").set("Cookie", cookie);
    expect(me.body.user.canSwitchRole).toBe(false);
  });

  it("sets exactly the roles for each choice, case-insensitive match", async () => {
    const cookie = await signIn(api, "owner@my.xu.edu.ph");
    const expected = {
      member: ["member"],
      treasurer: ["treasurer"],
      officer: ["officer"],
      admin: ["admin", "officer"],
    };
    for (const role of ["member", "treasurer", "officer", "admin", "member"] as const) {
      const res = await post(cookie, { role });
      expect(res.status).toBe(200);
      expect(res.body.user.roles).toEqual(expected[role]);
      expect(res.body.user.canSwitchRole).toBe(true);
      const me = await api.get("/api/auth/me").set("Cookie", cookie);
      expect(me.body.user.roles).toEqual(expected[role]);
      expect(await rolesOf(db, ownerId)).toEqual(expected[role]);
    }
    // A member can switch back to admin.
    expect((await post(cookie, { role: "admin" })).body.user.roles).toEqual([
      "admin",
      "officer",
    ]);
  });

  it("rejects a bad role", async () => {
    const cookie = await signIn(api, "owner@my.xu.edu.ph");
    for (const body of [{ role: "root" }, {}, { role: 3 }]) {
      const res = await post(cookie, body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION");
    }
  });

  it("never changes another user through this route", async () => {
    const cookie = await signIn(api, "owner@my.xu.edu.ph");
    const res = await post(cookie, {
      role: "treasurer",
      userId: otherId,
      id: otherId,
      email: "other@my.xu.edu.ph",
    });
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(ownerId);
    expect(await rolesOf(db, otherId)).toEqual(["member"]);
    expect(await rolesOf(db, plainId)).toEqual(["admin", "officer"]);
    await post(cookie, { role: "admin" });
  });

  it("is off for everyone when ROLE_SWITCH_EMAILS is empty", async () => {
    const { app } = await createTestApp({
      db,
      authEnv: { ...baseEnv, ROLE_SWITCH_EMAILS: "" },
    });
    const off = request(app);
    const cookie = await signIn(off, "owner@my.xu.edu.ph");
    const res = await off
      .post(switchPath)
      .set(csrf, "1")
      .set("Cookie", cookie)
      .send({ role: "member" });
    expect(res.status).toBe(403);
    expect(await rolesOf(db, ownerId)).toEqual(["admin", "officer"]);
  });
});
