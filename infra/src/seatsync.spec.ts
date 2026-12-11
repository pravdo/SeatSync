import { App, Stack } from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";
import { Code } from "aws-cdk-lib/aws-lambda";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { addSeatSync } from "./seatsync.ts";

// The real packages are built by nx; the tests only need some file to point at.
const dir = mkdtempSync(path.join(tmpdir(), "seatsync-code-"));
writeFileSync(path.join(dir, "placeholder.txt"), "test");
// CDK needs a separate Code object per function.
const code = () => Code.fromAsset(dir);

const app = new App();
const { web, shared, serviceStacks, webContent, github } = addSeatSync(app, {
  env: { account: "111111111111", region: "eu-central-1" },
  alertEmail: "alerts@example.com",
  code: { catalog: code(), booking: code(), analytics: code(), payments: code() },
  siteDir: dir,
});
// Synth runs cdk-nag; it throws if any finding is not acknowledged with a reason.
const assembly = app.synth();
const template = (stack: Stack) => Template.fromStack(stack);
const allStacks = [web, shared, ...serviceStacks, webContent, github];

describe("SeatSync infrastructure", () => {
  it("passes cdk-nag (AwsSolutions) with no unacknowledged findings", () => {
    expect(assembly.stacks).toHaveLength(8);
  });

  it("keeps every log group for 14 days", () => {
    for (const stack of allStacks) {
      for (const logGroup of Object.values(template(stack).findResources("AWS::Logs::LogGroup"))) {
        expect(logGroup["Properties"]["RetentionInDays"]).toBe(14);
      }
    }
  });

  it("tags every taggable resource with the project and service", () => {
    const catalog = template(serviceStacks[0]);
    catalog.hasResourceProperties("AWS::Lambda::Function", {
      Tags: Match.arrayWith([
        { Key: "project", Value: "seatsync" },
        { Key: "service", Value: "catalog" },
      ]),
    });
    template(shared).hasResourceProperties("AWS::Events::EventBus", {
      Tags: Match.arrayWith([{ Key: "project", Value: "seatsync" }]),
    });
  });

  it("routes /<service>/health publicly and everything else through the JWT authorizer", () => {
    for (const [index, service] of ["catalog", "booking", "analytics", "payments"].entries()) {
      const routes = template(serviceStacks[index]);
      routes.hasResourceProperties("AWS::ApiGatewayV2::Route", {
        RouteKey: `GET /${service}/health`,
        AuthorizationType: "NONE",
      });
      routes.hasResourceProperties("AWS::ApiGatewayV2::Route", {
        RouteKey: `ANY /${service}/{proxy+}`,
        AuthorizationType: "JWT",
        AuthorizerId: Match.anyValue(),
      });
    }
  });

  it("runs Node services on Node 24 and Payments on .NET 10, all on arm64", () => {
    const runtimes = serviceStacks.map((stack) => {
      const fn = Object.values(template(stack).findResources("AWS::Lambda::Function"))[0];
      expect(fn["Properties"]["Architectures"]).toEqual(["arm64"]);
      return fn["Properties"]["Runtime"];
    });
    expect(runtimes).toEqual(["nodejs24.x", "nodejs24.x", "nodejs24.x", "dotnet10"]);
  });

  it("gives every service the user pool and client to verify tokens against", () => {
    for (const stack of serviceStacks) {
      const fn = Object.values(template(stack).findResources("AWS::Lambda::Function"))[0];
      const variables = fn.Properties.Environment.Variables;
      expect(Object.keys(variables)).toEqual(
        expect.arrayContaining(["COGNITO_USER_POOL_ID", "COGNITO_CLIENT_ID"]),
      );
    }
  });

  it("lets each function write only to its own log group", () => {
    const policies = template(serviceStacks[0]).findResources("AWS::IAM::Policy");
    const statements = Object.values(policies).flatMap(
      (p) => p["Properties"]["PolicyDocument"]["Statement"],
    );
    expect(statements).toEqual([
      {
        Action: ["logs:CreateLogStream", "logs:PutLogEvents"],
        Effect: "Allow",
        Resource: { "Fn::GetAtt": [expect.stringMatching(/^Logs/), "Arn"] },
      },
    ]);
  });

  it("signs users in with a public PKCE client and three role groups", () => {
    const auth = template(shared);
    auth.hasResourceProperties("AWS::Cognito::UserPoolClient", {
      GenerateSecret: false,
      AllowedOAuthFlows: ["code"],
      AllowedOAuthScopes: ["openid", "email", "profile"],
    });
    const groups = Object.values(auth.findResources("AWS::Cognito::UserPoolGroup"));
    expect(groups.map((g) => g["Properties"]["GroupName"]).sort()).toEqual([
      "attendee",
      "organizer",
      "staff",
    ]);
  });

  it("alerts by email at 80% of a $25 monthly budget", () => {
    template(shared).hasResourceProperties("AWS::Budgets::Budget", {
      Budget: Match.objectLike({ BudgetLimit: { Amount: 25, Unit: "USD" }, TimeUnit: "MONTHLY" }),
      NotificationsWithSubscribers: Match.arrayWith([
        {
          Notification: Match.objectLike({ NotificationType: "ACTUAL", Threshold: 80 }),
          Subscribers: [{ SubscriptionType: "EMAIL", Address: "alerts@example.com" }],
        },
      ]),
    });
  });

  it("serves the site from a private bucket through CloudFront", () => {
    const site = template(web);
    site.hasResourceProperties("AWS::S3::Bucket", {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
    });
    site.resourceCountIs("AWS::CloudFront::OriginAccessControl", 1);
  });

  it("signs users in on Cognito's managed login page, returning to the site or localhost", () => {
    const auth = template(shared);
    auth.hasResourceProperties("AWS::Cognito::UserPoolDomain", {
      Domain: "seatsync-pravdo",
      ManagedLoginVersion: 2,
    });
    auth.hasResourceProperties("AWS::Cognito::ManagedLoginBranding", {
      UseCognitoProvidedValues: true,
    });
    const client = Object.values(auth.findResources("AWS::Cognito::UserPoolClient"))[0];
    expect(JSON.stringify(client.Properties.CallbackURLs)).toContain("http://localhost:4200");
    expect(client.Properties.CallbackURLs).toHaveLength(2);
  });

  it("sends security headers with every page", () => {
    template(web).hasResourceProperties("AWS::CloudFront::Distribution", {
      DistributionConfig: {
        DefaultCacheBehavior: { ResponseHeadersPolicyId: Match.anyValue() },
      },
    });
  });

  it("uploads the site plus a config.json pointing at the API and Cognito, then refreshes the CDN", () => {
    const deployment = Object.values(
      template(webContent).findResources("Custom::CDKBucketDeployment"),
    )[0].Properties;
    expect(deployment.SourceMarkers).toHaveLength(2);
    expect(JSON.stringify(deployment.SourceMarkers[1])).toMatch(
      /ApiEndpoint.*Users.*UsersWebClient.*UsersSignIn/,
    );
    expect(deployment.DistributionPaths).toEqual(["/*"]);
    expect(deployment.SystemMetadata["cache-control"]).toBe("no-cache");
  });

  it("lets only GitHub Actions on pravdo/SeatSync main assume the deploy role", () => {
    template(github).hasResourceProperties("AWS::IAM::Role", {
      AssumeRolePolicyDocument: {
        Statement: [
          {
            Action: "sts:AssumeRoleWithWebIdentity",
            Effect: "Allow",
            Condition: {
              StringEquals: {
                "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
                "token.actions.githubusercontent.com:sub":
                  "repo:pravdo@40321240/SeatSync@1473791329:ref:refs/heads/main",
              },
            },
          },
        ],
      },
    });
  });

  it("gives the deploy role nothing but the CDK bootstrap roles", () => {
    const policies = Object.values(template(github).findResources("AWS::IAM::Policy"));
    expect(policies).toHaveLength(1);
    const statements = policies[0].Properties.PolicyDocument.Statement;
    expect(statements).toHaveLength(1);
    expect(statements[0]).toMatchObject({ Action: "sts:AssumeRole", Effect: "Allow" });
    // Each ARN is a join with { Ref: AWS::Partition }, which is "aws" in this region.
    const arns = statements[0].Resource.map((arn: { "Fn::Join": [string, unknown[]] }) =>
      arn["Fn::Join"][1].map((part) => (typeof part === "string" ? part : "aws")).join(""),
    );
    expect(arns).toEqual(
      ["deploy", "file-publishing", "lookup"].map(
        (name) =>
          `arn:aws:iam::111111111111:role/cdk-hnb659fds-${name}-role-111111111111-eu-central-1`,
      ),
    );
  });
});
