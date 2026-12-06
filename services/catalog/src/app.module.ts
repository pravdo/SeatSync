import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { HealthController } from "./api/health.controller";
import { SERVICE_NAME } from "./service";

@Module({
  controllers: [HealthController],
})
export class AppModule {}

/** The app with its /<service> prefix, used by both the local server and the Lambda handler. */
export async function createApp() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix(SERVICE_NAME);
  return app;
}
