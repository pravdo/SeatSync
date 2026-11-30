import { Controller, Get } from "@nestjs/common";
import { SERVICE_NAME } from "../service";

@Controller("health")
export class HealthController {
  @Get()
  check() {
    return { status: "ok", service: SERVICE_NAME };
  }
}
