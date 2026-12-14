import request from "supertest";
import { expect, test } from "vitest";
import { createTestApp } from "./helpers/index.js";

test("lists, creates, and updates terms and switches the current term atomically", async () => {
  const { app, db } = await createTestApp({
    authEnv: { DEV_LOGIN: "true", SESSION_SECRET: "terms-test-session-secret" },
  });
  try {
    await db.query(
      `INSERT INTO users (email, roles) VALUES
         ('admin@xu.edu.ph', ARRAY['admin']),
         ('reader@xu.edu.ph', ARRAY['member'])`,
    );
    const adminApi = request.agent(app).set("X-OrgTrack", "1");
    const memberApi = request.agent(app).set("X-OrgTrack", "1");
    await adminApi
      .post("/api/auth/dev-login")
      .send({ email: "admin@xu.edu.ph" })
      .expect(200);
    await memberApi
      .post("/api/auth/dev-login")
      .send({ email: "reader@xu.edu.ph" })
      .expect(200);

    await request(app).get("/api/terms/current").expect(401);
    const initial = await memberApi.get("/api/terms/current").expect(200);
    expect(initial.body).toBeNull();
    const forbidden = await memberApi
      .post("/api/terms")
      .send({ label: "Member term" })
      .expect(403);
    expect(forbidden.body.error.code).toBe("FORBIDDEN");

    const first = await adminApi
      .post("/api/terms")
      .send({ label: "First term", startsOn: "2026-08-01", isCurrent: true })
      .expect(201);
    expect(first.body).toEqual({
      id: expect.any(Number),
      label: "First term",
      startsOn: "2026-08-01",
      endsOn: null,
      isCurrent: true,
    });
    const second = await adminApi
      .post("/api/terms")
      .send({ label: "Second term", isCurrent: true })
      .expect(201);
    await memberApi
      .patch(`/api/terms/${first.body.id}`)
      .send({ isCurrent: true })
      .expect(403);
    await memberApi.get("/api/terms/current").expect(200, second.body);

    await adminApi
      .post("/api/terms")
      .send({ label: "First term", isCurrent: true })
      .expect(409, {
        error: { code: "CONFLICT", message: "Term label already exists" },
      });
    await memberApi.get("/api/terms/current").expect(200, second.body);

    await adminApi
      .patch(`/api/terms/${first.body.id}`)
      .send({ label: "Second term", isCurrent: true })
      .expect(409);
    await memberApi.get("/api/terms/current").expect(200, second.body);

    const switched = await adminApi
      .patch(`/api/terms/${first.body.id}`)
      .send({ isCurrent: true, startsOn: null })
      .expect(200);
    expect(switched.body).toEqual({ ...first.body, startsOn: null });
    await memberApi.get("/api/terms/current").expect(200, switched.body);
    await memberApi
      .get("/api/terms")
      .expect(200, [{ ...second.body, isCurrent: false }, switched.body]);
  } finally {
    await db.close();
  }
});
