import serverlessExpress from "@codegenie/serverless-express";
import type { INestApplication } from "@nestjs/common";
import type { Context } from "aws-lambda";

// Node 24+ Lambda refuses handlers that declare a third `callback` parameter. serverless-express
// v5 is promise-based too, but its type still shows the callback form.
type LambdaHttpHandler = (event: unknown, context: Context) => Promise<unknown>;

export function createLambdaHandler(createApp: () => Promise<INestApplication>): LambdaHttpHandler {
  // Started on the first request, then reused while the instance stays warm.
  let server: Promise<LambdaHttpHandler> | undefined;

  const start = async () => {
    const app = await createApp();
    await app.init();
    return serverlessExpress({
      app: app.getHttpAdapter().getInstance(),
    }) as unknown as LambdaHttpHandler;
  };

  return async (event, context) => {
    server ??= start();
    return (await server)(event, context);
  };
}
