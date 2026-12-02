import serverlessExpress from "@codegenie/serverless-express";
import type { Handler } from "aws-lambda";
import { createApp } from "./app.module";

// Started on the first request, then reused while the Lambda instance stays warm.
let server: Promise<Handler> | undefined;

async function start(): Promise<Handler> {
  const app = await createApp();
  await app.init();
  return serverlessExpress({ app: app.getHttpAdapter().getInstance() });
}

/** Entry point on AWS Lambda: API Gateway HTTP API events in, HTTP responses out. */
export const handler: Handler = async (event, context, callback) => {
  server ??= start();
  return (await server)(event, context, callback);
};
