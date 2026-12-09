import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  ForbiddenException,
  SetMetadata,
  UnauthorizedException,
} from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import type { Request } from "express";

export interface AuthUser {
  userId: string;
  groups: string[];
}

export interface TokenVerifier {
  verify(token: string): Promise<{ sub: string; "cognito:groups"?: string[] }>;
}

type AuthRequest = Request & { user?: AuthUser };

const IS_PUBLIC = "seatsync:public";
const ROLES = "seatsync:roles";

export const Public = () => SetMetadata(IS_PUBLIC, true);
/** The user must be in at least one of these Cognito groups. */
export const Roles = (...roles: string[]) => SetMetadata(ROLES, roles);
export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<AuthRequest>().user,
);

/**
 * Every route needs a valid Cognito access token unless it is @Public(). API Gateway checks the
 * token too; checking here as well protects local runs and any misconfigured route.
 */
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly verifier: TokenVerifier,
  ) {}

  async canActivate(context: ExecutionContext) {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const request = context.switchToHttp().getRequest<AuthRequest>();
    const [scheme, token] = request.header("authorization")?.split(" ") ?? [];
    if (scheme !== "Bearer" || !token) throw new UnauthorizedException("Missing bearer token");

    const claims = await this.verifier.verify(token).catch(() => {
      throw new UnauthorizedException("Invalid or expired token");
    });
    const user = { userId: claims.sub, groups: claims["cognito:groups"] ?? [] };
    request.user = user;

    const roles = this.reflector.getAllAndOverride<string[] | undefined>(ROLES, targets);
    if (roles?.length && !roles.some((role) => user.groups.includes(role))) {
      throw new ForbiddenException(`Requires one of these roles: ${roles.join(", ")}`);
    }
    return true;
  }
}
