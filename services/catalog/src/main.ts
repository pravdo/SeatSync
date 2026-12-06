import { Logger } from "@nestjs/common";
import { createApp } from "./app.module";
import { SERVICE_NAME } from "./service";

async function bootstrap() {
  const app = await createApp();
  const port = Number(process.env["PORT"] ?? 3001);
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
