import { Duration, RemovalPolicy, Stack, Tags, Validations, type StackProps } from "aws-cdk-lib";
import {
  HttpMethod,
  HttpNoneAuthorizer,
  HttpRoute,
  HttpRouteKey,
  type IHttpApi,
  type IHttpRouteAuthorizer,
} from "aws-cdk-lib/aws-apigatewayv2";
import { HttpLambdaIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations";
import { Role, ServicePrincipal } from "aws-cdk-lib/aws-iam";
import { Architecture, Code, Function, Runtime, RuntimeFamily } from "aws-cdk-lib/aws-lambda";
import { LogGroup } from "aws-cdk-lib/aws-logs";
import type { Construct } from "constructs";
import { config } from "./config.ts";

export interface ServiceStackProps extends StackProps {
  service: string;
  runtime: Runtime;
  /** "lambda.handler" for Node; the assembly name for .NET. */
  handler: string;
  code: Code;
  api: IHttpApi;
  jwtAuthorizer: IHttpRouteAuthorizer;
  environment?: Record<string, string>;
}

/** One service as a Lambda function behind /<service>/ on the shared HTTP API. */
export class ServiceStack extends Stack {
  readonly fn: Function;

  constructor(scope: Construct, id: string, props: ServiceStackProps) {
    super(scope, id, props);
    const { service } = props;
    Tags.of(this).add("service", service);

    const logGroup = new LogGroup(this, "Logs", {
      retention: config.logRetention,
      removalPolicy: RemovalPolicy.DESTROY,
    });
    // Its own role that may only write to its own log group. Later chunks grant more.
    const role = new Role(this, "Role", {
      assumedBy: new ServicePrincipal("lambda.amazonaws.com"),
    });
    logGroup.grantWrite(role);

    this.fn = new Function(this, "Fn", {
      runtime: props.runtime,
      architecture: Architecture.ARM_64,
      handler: props.handler,
      code: props.code,
      memorySize: 512,
      timeout: Duration.seconds(10),
      role,
      logGroup,
      environment: props.environment,
    });

    const integration = new HttpLambdaIntegration("Integration", this.fn);
    const health = new HttpRoute(this, "HealthRoute", {
      httpApi: props.api,
      routeKey: HttpRouteKey.with(`/${service}/health`, HttpMethod.GET),
      integration,
      authorizer: new HttpNoneAuthorizer(),
    });
    new HttpRoute(this, "ProxyRoute", {
      httpApi: props.api,
      routeKey: HttpRouteKey.with(`/${service}/{proxy+}`, HttpMethod.ANY),
      integration,
      authorizer: props.jwtAuthorizer,
    });

    Validations.of(health).acknowledge({
      id: "AwsSolutions-APIG4",
      reason: "Health checks are public on purpose and return no data.",
    });
    if (props.runtime.family === RuntimeFamily.NODEJS) {
      Validations.of(this.fn).acknowledge({
        id: "AwsSolutions-L1",
        reason: "Node 24 LTS on purpose: the same version runs locally and in CI.",
      });
    }
  }
}
