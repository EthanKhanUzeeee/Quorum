import request from "supertest";
import { expect, test } from "vitest";
import { createTestApp } from "./helpers/index.js";

test("manages the roster, filters users, and keeps an active admin", async () => {
  const { app, db } = await createTestApp({
    authEnv: {
      DEV_LOGIN: "true",
      SESSION_SECRET: "roster-test-session-secret",
    },
  });
  try {
    const {
      rows: [admin],
    } = await db.query<{ id: number }>(
      `INSERT INTO users (email, roles) VALUES
         ('admin@xu.edu.ph', ARRAY['admin']),
         ('reader@xu.edu.ph', ARRAY['member']),
         ('officer@xu.edu.ph', ARRAY['officer'])
       RETURNING id`,
    );
    const adminApi = request.agent(app).set("X-Quorum", "1");
    const memberApi = request.agent(app).set("X-Quorum", "1");
    const officerApi = request.agent(app).set("X-Quorum", "1");
    await adminApi
      .post("/api/auth/dev-login")
      .send({ email: "admin@xu.edu.ph" })
      .expect(200);
    await memberApi
      .post("/api/auth/dev-login")
      .send({ email: "reader@xu.edu.ph" })
      .expect(200);
    await officerApi
      .post("/api/auth/dev-login")
      .send({ email: "officer@xu.edu.ph" })
      .expect(200);

    const member = {
      email: "MEMBER@MY.XU.EDU.PH",
      name: "Test Student",
      roles: ["member"],
    };
    await request(app).get("/api/users/options").expect(401);
    await memberApi.get("/api/users").expect(403);
    const forbidden = await memberApi
      .post("/api/users")
      .send(member)
      .expect(403);
    expect(forbidden.body.error.code).toBe("FORBIDDEN");

    const invalid = await adminApi
      .post("/api/users")
      .send({ ...member, email: "member@example.org" })
      .expect(400);
    expect(invalid.body.error).toMatchObject({
      code: "VALIDATION",
      fields: { email: expect.any(String) },
    });
    for (const roles of [[], ["owner"]]) {
      await adminApi
        .post("/api/users")
        .send({ ...member, roles })
        .expect(400);
    }

    const created = await adminApi.post("/api/users").send(member).expect(201);
    expect(created.body).toEqual({
      ...member,
      id: expect.any(Number),
      email: "member@my.xu.edu.ph",
      active: true,
      joinedTermId: null,
      lastLoginAt: null,
      canSwitchRole: false,
    });
    await adminApi
      .post("/api/users")
      .send({ ...member, email: created.body.email })
      .expect(409);
    await officerApi
      .get("/api/users?q=STUDENT&role=member&active=true")
      .expect(200, { items: [created.body], page: 1, pageSize: 25, total: 1 });
    const options = await memberApi.get("/api/users/options").expect(200);
    expect(options.body).toContainEqual({
      id: created.body.id,
      email: created.body.email,
      name: member.name,
    });

    const memberPath = `/api/users/${created.body.id}`;
    await memberApi.patch(memberPath).send({ active: false }).expect(403);
    await adminApi
      .patch(memberPath)
      .send({ active: false })
      .expect(200, { ...created.body, active: false });
    const activeOptions = await memberApi.get("/api/users/options").expect(200);
    expect(activeOptions.body).toHaveLength(3);
    expect(activeOptions.body).not.toContainEqual({
      id: created.body.id,
      email: created.body.email,
      name: member.name,
    });

    for (const input of [{ active: false }, { roles: ["officer"] }]) {
      await adminApi
        .patch(`/api/users/${admin.id}`)
        .send(input)
        .expect(409, {
          error: { code: "CONFLICT", message: "Keep at least one admin" },
        });
    }
  } finally {
    await db.close();
  }
});
