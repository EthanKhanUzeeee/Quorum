import request from "supertest";
import { afterAll, beforeAll, describe, it } from "vitest";
import { createTestApp } from "./helpers/index.js";

describe("API scaffold", () => {
  let testApp: Awaited<ReturnType<typeof createTestApp>>;

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  afterAll(async () => {
    await testApp?.db.close();
  });

  it("returns the public health response", async () => {
    await request(testApp.app).get("/api/health").expect(200, { ok: true });
  });

  it("returns the API error shape for unknown routes", async () => {
    await request(testApp.app)
      .get("/api/unknown")
      .expect(404, { error: { code: "NOT_FOUND", message: "Route not found" } });
  });

  it("rejects a POST without the CSRF header", async () => {
    await request(testApp.app)
      .post("/api/health")
      .expect(403, { error: { code: "CSRF", message: "The X-OrgTrack header must be set to 1" } });
  });

  it("returns body validation details for malformed JSON", async () => {
    await request(testApp.app)
      .post("/api/unknown")
      .set("X-OrgTrack", "1")
      .type("json")
      .send('{"invalid":')
      .expect(400, {
        error: {
          code: "VALIDATION",
          message: "Invalid request",
          fields: { body: "Expected a valid JSON request body" },
        },
      });
  });

  it("returns 413 when the JSON body exceeds 1 MB", async () => {
    await request(testApp.app)
      .post("/api/unknown")
      .set("X-OrgTrack", "1")
      .send({ text: "x".repeat(1024 * 1024) })
      .expect(413, {
        error: { code: "FILE_TOO_LARGE", message: "JSON request body exceeds the 1 MB limit" },
      });
  });

  it("preserves the parser's 415 for a JSON body with an unsupported charset", async () => {
    await request(testApp.app)
      .post("/api/unknown")
      .set("X-OrgTrack", "1")
      .set("Content-Type", "application/json; charset=iso-8859-1")
      .send("{}")
      .expect(415, {
        error: { code: "UNSUPPORTED_TYPE", message: "Unsupported JSON charset or encoding" },
      });
  });
});
