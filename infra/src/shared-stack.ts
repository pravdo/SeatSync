import {
  CfnOutput,
  Duration,
  RemovalPolicy,
  Stack,
  Validations,
  type StackProps,
} from "aws-cdk-lib";
import {
  CfnStage,
  CorsHttpMethod,
  HttpApi,
  HttpAuthorizer,
  HttpAuthorizerType,
  type IHttpRouteAuthorizer,
} from "aws-cdk-lib/aws-apigatewayv2";
import { CfnBudget } from "aws-cdk-lib/aws-budgets";
import {
  AccountRecovery,
  CfnManagedLoginBranding,
  FeaturePlan,
  ManagedLoginVersion,
  OAuthScope,
  UserPool,
  type UserPoolClient,
} from "aws-cdk-lib/aws-cognito";
import { EventBus } from "aws-cdk-lib/aws-events";
import { LogGroup } from "aws-cdk-lib/aws-logs";
import type { Construct } from "constructs";
import { config } from "./config.ts";

export interface SharedStackProps extends StackProps {
  webOrigin: string;
  alertEmail: string;
}

/** What every service shares: the event bus, user sign-in, the HTTP API and the budget alarm. */
export class SharedStack extends Stack {
  readonly api: HttpApi;
  readonly jwtAuthorizer: IHttpRouteAuthorizer;
  readonly eventBus: EventBus;
  readonly userPool: UserPool;
  readonly webClient: UserPoolClient;
  /** Cognito's hosted sign-in page, e.g. https://seatsync-pravdo.auth.eu-central-1.amazoncognito.com */
  readonly authUrl: string;

  constructor(scope: Construct, id: string, props: SharedStackProps) {
    super(scope, id, props);
    const origins = [props.webOrigin, config.localWebOrigin];

    this.eventBus = new EventBus(this, "Bus", { eventBusName: "seatsync" });
    this.eventBus.archive("Archive", {
      eventPattern: { account: [this.account] },
      retention: Duration.days(30),
    });

    this.userPool = new UserPool(this, "Users", {
      featurePlan: FeaturePlan.ESSENTIALS,
      selfSignUpEnabled: true,
      signInAliases: { email: true },
      autoVerify: { email: true },
      accountRecovery: AccountRecovery.EMAIL_ONLY,
      passwordPolicy: {
        minLength: 12,
        requireLowercase: true,
        requireUppercase: true,
        requireDigits: true,
        requireSymbols: true,
      },
      removalPolicy: RemovalPolicy.DESTROY,
    });
    for (const group of ["attendee", "organizer", "staff"]) {
      this.userPool.addGroup(group, { groupName: group });
    }
    this.webClient = this.userPool.addClient("WebClient", {
      generateSecret: false,
      authFlows: {},
      oAuth: {
        flows: { authorizationCodeGrant: true },
        scopes: [OAuthScope.OPENID, OAuthScope.EMAIL, OAuthScope.PROFILE],
        callbackUrls: origins,
        logoutUrls: origins,
      },
      preventUserExistenceErrors: true,
    });

    // One HTTP API for all services; each service stack adds its routes.
    this.api = new HttpApi(this, "Api", {
      apiName: "seatsync",
      corsPreflight: {
        allowOrigins: origins,
        allowMethods: [CorsHttpMethod.ANY],
        allowHeaders: ["authorization", "content-type", "x-correlation-id"],
        exposeHeaders: ["x-correlation-id"],
        maxAge: Duration.days(1),
      },
    });
    const authorizer = new HttpAuthorizer(this, "JwtAuthorizer", {
      httpApi: this.api,
      type: HttpAuthorizerType.JWT,
      identitySource: ["$request.header.Authorization"],
      jwtIssuer: `https://cognito-idp.${this.region}.amazonaws.com/${this.userPool.userPoolId}`,
      jwtAudience: [this.webClient.userPoolClientId],
    });
    this.jwtAuthorizer = {
      bind: () => ({ authorizerId: authorizer.authorizerId, authorizationType: "JWT" }),
    };

    const accessLogs = new LogGroup(this, "ApiAccessLogs", {
      retention: config.logRetention,
      removalPolicy: RemovalPolicy.DESTROY,
    });
    const stage = this.api.defaultStage?.node.defaultChild as CfnStage;
    stage.accessLogSettings = {
      destinationArn: accessLogs.logGroupArn,
      format: JSON.stringify({
        requestId: "$context.requestId",
        ip: "$context.identity.sourceIp",
        method: "$context.httpMethod",
        path: "$context.path",
        status: "$context.status",
        latencyMs: "$context.responseLatency",
        authError: "$context.authorizer.error",
      }),
    };
    stage.defaultRouteSettings = {
      throttlingRateLimit: config.apiThrottle.rateLimit,
      throttlingBurstLimit: config.apiThrottle.burstLimit,
    };

    new CfnBudget(this, "MonthlyBudget", {
      budget: {
        budgetName: "seatsync-monthly",
        budgetType: "COST",
        timeUnit: "MONTHLY",
        budgetLimit: { amount: config.monthlyBudgetUsd, unit: "USD" },
      },
      notificationsWithSubscribers: (
        [
          ["ACTUAL", 80],
          ["FORECASTED", 100],
        ] as const
      ).map(([notificationType, threshold]) => ({
        notification: {
          notificationType,
          comparisonOperator: "GREATER_THAN",
          threshold,
          thresholdType: "PERCENTAGE",
        },
        subscribers: [{ subscriptionType: "EMAIL", address: props.alertEmail }],
      })),
    });

    const domain = this.userPool.addDomain("SignIn", {
      cognitoDomain: { domainPrefix: config.signInDomainPrefix },
      managedLoginVersion: ManagedLoginVersion.NEWER_MANAGED_LOGIN,
    });
    // The new managed login page shows nothing until it has a branding style.
    new CfnManagedLoginBranding(this, "SignInBranding", {
      userPoolId: this.userPool.userPoolId,
      clientId: this.webClient.userPoolClientId,
      useCognitoProvidedValues: true,
    });
    this.authUrl = domain.baseUrl();

    new CfnOutput(this, "ApiUrl", { value: this.api.apiEndpoint });
    new CfnOutput(this, "AuthUrl", { value: this.authUrl });
    new CfnOutput(this, "UserPoolId", { value: this.userPool.userPoolId });
    new CfnOutput(this, "WebClientId", { value: this.webClient.userPoolClientId });

    Validations.of(this.userPool).acknowledge(
      {
        id: "AwsSolutions-COG2",
        reason: "MFA would block one-click demo logins; offered later as optional.",
      },
      { id: "AwsSolutions-COG3", reason: "Threat protection needs the paid Plus plan." },
      {
        id: "AwsSolutions-COG8",
        reason: "Plus plan costs per user; Essentials is free for a demo.",
      },
    );
  }
}
