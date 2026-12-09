import type { INestApplication, Type } from "@nestjs/common";
import { NestFactory, Reflector } from "@nestjs/core";
import { CognitoJwtVerifier } from "aws-jwt-verify";
import { AuthGuard, type TokenVerifier } from "./auth";
import { baseConfigSchema, loadConfig } from "./config";
import { correlationMiddleware, JsonLogger } from "./logging";
import { ProblemDetailsFilter } from "./problem-details.filter";

export interface SeatSyncAppOptions {
  /** URL prefix (/<service>) and `service` field in logs. */
  service: string;
  env?: Record<string, string | undefined>;
  /** Tests pass one that trusts a local key (see testing.ts). */
  verifier?: TokenVerifier;
}

export async function createSeatSyncApp(
  module: Type<unknown>,
  { service, env, verifier }: SeatSyncAppOptions,
): Promise<INestApplication> {
  const config = loadConfig(baseConfigSchema, env);
  const app = await NestFactory.create(module, { logger: new JsonLogger(service) });

  app.setGlobalPrefix(service);
  app.use(correlationMiddleware());
  app.useGlobalFilters(new ProblemDetailsFilter());
  app.useGlobalGuards(
    new AuthGuard(
      app.get(Reflector),
      verifier ??
        CognitoJwtVerifier.create({
          userPoolId: config.COGNITO_USER_POOL_ID,
          clientId: config.COGNITO_CLIENT_ID,
          tokenUse: "access",
        }),
    ),
  );
  return app;
}
