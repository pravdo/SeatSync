import { Controller, Get } from "@nestjs/common";
import { type AuthUser, CurrentUser } from "@seatsync/shared-nest";

@Controller("me")
export class MeController {
  /** Who the token says the caller is. Proves sign-in works end to end. */
  @Get()
  me(@CurrentUser() user: AuthUser) {
    return user;
  }
}
