import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { SERVICE_NAME } from "./service";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // Same prefix locally and behind API Gateway: /analytics/...
  app.setGlobalPrefix(SERVICE_NAME);
  const port = Number(process.env["PORT"] ?? 3003);
  await app.listen(port);

  // Lets "nx serve" know the server is ready.
  if (process.env["NX_READY_SIGNAL_SOCKET"]) {
    const load = new Function("s", "return import(s)") as (
      s: string,
    ) => Promise<{ emitReadySignal(server: unknown): boolean }>;
    (await load("@nx/js/ready-signal")).emitReadySignal(app.getHttpServer());
  }
  Logger.log(`${SERVICE_NAME} listening on http://localhost:${port}/${SERVICE_NAME}`);
}

void bootstrap();
