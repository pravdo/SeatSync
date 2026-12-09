import { Module } from "@nestjs/common";
import { createSeatSyncApp, type SeatSyncAppOptions } from "@seatsync/shared-nest";
import { HealthController } from "./api/health.controller";
import { SERVICE_NAME } from "./service";

@Module({
  controllers: [HealthController],
})
export class AppModule {}

/** The service app, used by the local server, the Lambda handler and tests. */
export function createApp(options: Omit<SeatSyncAppOptions, "service"> = {}) {
  return createSeatSyncApp(AppModule, { service: SERVICE_NAME, ...options });
}
