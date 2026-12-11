import { Tags, Validations, type App, type Environment } from "aws-cdk-lib";
import { Runtime, type Code } from "aws-cdk-lib/aws-lambda";
import { AwsSolutionsChecks } from "cdk-nag";
import { config } from "./config.ts";
import { GitHubStack } from "./github-stack.ts";
import { ServiceStack } from "./service-stack.ts";
import { SharedStack } from "./shared-stack.ts";
import { WebContentStack } from "./web-content-stack.ts";
import { WebStack } from "./web-stack.ts";

export interface SeatSyncOptions {
  env: Environment;
  alertEmail: string;
  /** The deployment package for each service. */
  code: Record<"catalog" | "booking" | "analytics" | "payments", Code>;
  /** The built Angular app. */
  siteDir: string;
}

/** Adds every SeatSync stack to the app. Used by main.ts and by the tests. */
export function addSeatSync(app: App, { env, alertEmail, code, siteDir }: SeatSyncOptions) {
  const web = new WebStack(app, "SeatSync-Web", { env });
  const shared = new SharedStack(app, "SeatSync-Shared", {
    env,
    webOrigin: web.origin,
    alertEmail,
  });

  const node = {
    runtime: Runtime.NODEJS_24_X,
    handler: "lambda.handler",
    // Stack traces point at the TypeScript source instead of the bundle.
    environment: { NODE_OPTIONS: "--enable-source-maps" },
  };
  const services: {
    service: string;
    runtime: Runtime;
    handler: string;
    code: Code;
    environment?: Record<string, string>;
  }[] = [
    { service: "catalog", ...node, code: code.catalog },
    { service: "booking", ...node, code: code.booking },
    { service: "analytics", ...node, code: code.analytics },
    {
      service: "payments",
      runtime: Runtime.DOTNET_10,
      handler: "Payments.Api",
      code: code.payments,
    },
  ];
  const serviceStacks = services.map(
    (props) =>
      new ServiceStack(app, `SeatSync-${props.service[0].toUpperCase()}${props.service.slice(1)}`, {
        env,
        ...props,
        api: shared.api,
        jwtAuthorizer: shared.jwtAuthorizer,
        // Every service verifies tokens itself too, against the same pool and client.
        environment: {
          ...props.environment,
          COGNITO_USER_POOL_ID: shared.userPool.userPoolId,
          COGNITO_CLIENT_ID: shared.webClient.userPoolClientId,
        },
      }),
  );

  const webContent = new WebContentStack(app, "SeatSync-WebContent", {
    env,
    bucket: web.bucket,
    distribution: web.distribution,
    siteDir,
    appConfig: {
      apiUrl: shared.api.apiEndpoint,
      userPoolId: shared.userPool.userPoolId,
      clientId: shared.webClient.userPoolClientId,
      authUrl: shared.authUrl,
    },
  });

  const github = new GitHubStack(app, "SeatSync-GitHub", { env, ...config.github });

  for (const [key, value] of Object.entries(config.tags)) Tags.of(app).add(key, value);
  Validations.of(app).addPlugins(new AwsSolutionsChecks(app));

  return { web, shared, serviceStacks, webContent, github };
}
