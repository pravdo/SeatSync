import serverlessExpress from "@codegenie/serverless-express";
import type { Context } from "aws-lambda";
import { createApp } from "./app.module";

// Node 24+ Lambda rejects handlers that declare a third `callback` parameter, so the handler takes
// (event, context) and returns a promise. serverless-express v5 works the same way, although its
// type still says the callback form.
type HttpHandler = (event: unknown, context: Context) => Promise<unknown>;

// Started on the first request, then reused while the Lambda instance stays warm.
let server: Promise<HttpHandler> | undefined;

async function start(): Promise<HttpHandler> {
  const app = await createApp();
  await app.init();
  return serverlessExpress({ app: app.getHttpAdapter().getInstance() }) as unknown as HttpHandler;
}

/** Entry point on AWS Lambda: API Gateway HTTP API events in, HTTP responses out. */
export const handler: HttpHandler = async (event, context) => {
  server ??= start();
  return (await server)(event, context);
};
