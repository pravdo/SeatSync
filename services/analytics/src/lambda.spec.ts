import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
  Context,
} from "aws-lambda";
import { TEST_ENV } from "@seatsync/shared-nest/testing";
import { handler } from "./lambda";

// The smallest HTTP API (payload v2) event API Gateway sends for GET /analytics/health.
const event = {
  version: "2.0",
  routeKey: "GET /analytics/health",
  rawPath: "/analytics/health",
  rawQueryString: "",
  headers: { host: "api.example.com" },
  requestContext: {
    http: { method: "GET", path: "/analytics/health", protocol: "HTTP/1.1", sourceIp: "127.0.0.1" },
    requestId: "test",
    stage: "$default",
  },
  isBase64Encoded: false,
} as unknown as APIGatewayProxyEventV2;

describe("Lambda handler", () => {
  beforeAll(() => {
    Object.assign(process.env, TEST_ENV);
  });

  it("serves the health endpoint from an API Gateway event", async () => {
    const result = (await handler(event, {} as Context)) as APIGatewayProxyStructuredResultV2;

    expect(result.statusCode).toBe(200);
    expect(JSON.parse(result.body ?? "")).toEqual({ status: "ok", service: "analytics" });
  });

  it("takes (event, context) only, as the Node 24+ Lambda runtime requires", () => {
    // The runtime refuses to start a handler that declares a third (callback) parameter.
    expect(handler.length).toBeLessThan(3);
  });
});
