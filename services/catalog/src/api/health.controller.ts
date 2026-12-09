import { Controller, Get } from "@nestjs/common";
import { Public } from "@seatsync/shared-nest";
import { SERVICE_NAME } from "../service";

@Public()
@Controller("health")
export class HealthController {
  @Get()
  check() {
    return { status: "ok", service: SERVICE_NAME };
  }
}
