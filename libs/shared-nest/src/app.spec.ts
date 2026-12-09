import { Controller, Get, type INestApplication, Module } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createSeatSyncApp } from "./app";
import { type AuthUser, CurrentUser, Public, Roles } from "./auth";
import { createTestAuth, TEST_ENV } from "./testing";

@Controller()
class TestController {
  @Public()
  @Get("open")
  open() {
    return { ok: true };
  }

  @Get("me")
  me(@CurrentUser() user: AuthUser) {
    return user;
  }

  @Roles("organizer")
  @Get("organizer")
  organizer() {
    return { ok: true };
  }

  @Public()
  @Get("boom")
  boom() {
    throw new Error("database password is hunter2");
  }
}

@Module({ controllers: [TestController] })
class TestModule {}

const { verifier, signToken } = createTestAuth();
let app: INestApplication;
let baseUrl: string;
const logLines: Record<string, unknown>[] = [];

const get = (path: string, headers: Record<string, string> = {}) =>
  fetch(`${baseUrl}/test/${path}`, { headers });
const bearer = (claims?: Record<string, unknown>) => ({
  authorization: `Bearer ${signToken(claims)}`,
});

beforeAll(async () => {
  // Capture JSON log lines (errors go to stderr) and keep them out of the test output.
  for (const stream of [process.stdout, process.stderr]) {
    const write = stream.write.bind(stream);
    vi.spyOn(stream, "write").mockImplementation((chunk, ...rest) => {
      const lines = String(chunk)
        .split("\n")
        .filter((line) => line.startsWith("{"));
      for (const line of lines) logLines.push(JSON.parse(line));
      return lines.length > 0 || write(chunk, ...(rest as []));
    });
  }

  app = await createSeatSyncApp(TestModule, { service: "test", env: TEST_ENV, verifier });
  await app.listen(0);
  baseUrl = (await app.getUrl()).replace("[::1]", "localhost");
});

afterAll(async () => {
  await app.close();
  vi.restoreAllMocks();
});

describe("auth", () => {
  it("lets @Public() routes through without a token", async () => {
    expect((await get("open")).status).toBe(200);
  });

  it("rejects a request without a token with 401 problem+json", async () => {
    const response = await get("me");
    expect(response.status).toBe(401);
    expect(response.headers.get("content-type")).toContain("application/problem+json");
    expect(await response.json()).toMatchObject({
      status: 401,
      title: "Unauthorized",
      detail: "Missing bearer token",
      instance: "/test/me",
    });
  });

  it("takes the user from a valid token", async () => {
    const response = await get("me", bearer({ sub: "abc", "cognito:groups": ["attendee"] }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ userId: "abc", groups: ["attendee"] });
  });

  it.each([
    ["expired", { exp: Math.floor(Date.now() / 1000) - 60 }],
    ["for another app client", { client_id: "someone-else" }],
    ["an ID token instead of an access token", { token_use: "id" }],
    ["from another user pool", { iss: "https://cognito-idp.eu-central-1.amazonaws.com/x_y" }],
  ])("rejects a token that is %s", async (_, claims) => {
    expect((await get("me", bearer(claims))).status).toBe(401);
  });

  it("rejects a token signed with a different key", async () => {
    const forged = createTestAuth().signToken();
    expect((await get("me", { authorization: `Bearer ${forged}` })).status).toBe(401);
  });

  it("enforces @Roles(): 403 without the group, 200 with it", async () => {
    expect((await get("organizer", bearer({ "cognito:groups": ["attendee"] }))).status).toBe(403);
    expect((await get("organizer", bearer({ "cognito:groups": ["organizer"] }))).status).toBe(200);
  });
});

describe("correlation ID", () => {
  it("echoes the caller's ID and logs the request with it", async () => {
    const response = await get("open", { "x-correlation-id": "abc-123" });
    expect(response.headers.get("x-correlation-id")).toBe("abc-123");

    await vi.waitFor(() =>
      expect(logLines).toContainEqual(
        expect.objectContaining({
          message: "request completed",
          context: "HTTP",
          service: "test",
          correlationId: "abc-123",
          path: "/test/open",
          status: 200,
        }),
      ),
    );
  });

  it("creates an ID when the caller sends none or an unsafe one", async () => {
    const cases: Record<string, string>[] = [{}, { "x-correlation-id": "<script> id with spaces" }];
    for (const headers of cases) {
      const id = (await get("open", headers)).headers.get("x-correlation-id");
      expect(id).toMatch(/^[0-9a-f-]{36}$/);
    }
  });
});

describe("errors", () => {
  it("returns 404 for unknown routes as problem+json with the correlation ID", async () => {
    const response = await get("nope", { "x-correlation-id": "find-me" });
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ status: 404, correlationId: "find-me" });
  });

  it("hides the details of unexpected errors from the client but logs them", async () => {
    const response = await get("boom", { "x-correlation-id": "boom-1" });
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toEqual({
      type: "about:blank",
      title: "Internal Server Error",
      status: 500,
      instance: "/test/boom",
      correlationId: "boom-1",
    });
    expect(JSON.stringify(body)).not.toContain("hunter2");
    expect(logLines).toContainEqual(
      expect.objectContaining({ level: "error", service: "test", correlationId: "boom-1" }),
    );
  });
});

describe("config", () => {
  it("refuses to start, naming every missing or invalid variable", async () => {
    const env = { COGNITO_USER_POOL_ID: "not-a-pool" };
    await expect(createSeatSyncApp(TestModule, { service: "test", env })).rejects.toThrow(
      /COGNITO_USER_POOL_ID[\s\S]*COGNITO_CLIENT_ID|COGNITO_CLIENT_ID[\s\S]*COGNITO_USER_POOL_ID/,
    );
  });
});
