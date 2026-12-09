import type { INestApplication } from "@nestjs/common";
import { createTestAuth, TEST_ENV } from "@seatsync/shared-nest/testing";
import { createApp } from "../app.module";

describe("GET /booking/me", () => {
  const { verifier, signToken } = createTestAuth();
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
    app = await createApp({ env: TEST_ENV, verifier });
    await app.listen(0);
    url = `${(await app.getUrl()).replace("[::1]", "localhost")}/booking/me`;
  });

  afterAll(() => app.close());

  it("returns the user from the token", async () => {
    const token = signToken({ sub: "user-42", "cognito:groups": ["attendee"] });
    const response = await fetch(url, { headers: { authorization: `Bearer ${token}` } });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ userId: "user-42", groups: ["attendee"] });
  });

  it("returns 401 without a token", async () => {
    expect((await fetch(url)).status).toBe(401);
  });
});
