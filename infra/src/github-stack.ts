import { CfnOutput, DefaultStackSynthesizer, Duration, Stack, type StackProps } from "aws-cdk-lib";
import {
  OidcProviderNative,
  PolicyStatement,
  Role,
  WebIdentityPrincipal,
} from "aws-cdk-lib/aws-iam";
import type { Construct } from "constructs";

export interface GitHubStackProps extends StackProps {
  owner: string;
  ownerId: number;
  repo: string;
  repoId: number;
  branch: string;
}

/**
 * Lets GitHub Actions deploy with short-lived credentials instead of stored access keys.
 */
export class GitHubStack extends Stack {
  readonly deployRole: Role;

  constructor(
    scope: Construct,
    id: string,
    { owner, ownerId, repo, repoId, branch, ...props }: GitHubStackProps,
  ) {
    super(scope, id, props);

    const issuer = "token.actions.githubusercontent.com";
    const provider = new OidcProviderNative(this, "GitHubOidc", {
      url: `https://${issuer}`,
      clientIds: ["sts.amazonaws.com"],
    });

    this.deployRole = new Role(this, "DeployRole", {
      description: `GitHub Actions deploys from ${owner}/${repo} on ${branch}`,
      maxSessionDuration: Duration.hours(1),
      assumedBy: new WebIdentityPrincipal(provider.oidcProviderArn, {
        StringEquals: {
          [`${issuer}:aud`]: "sts.amazonaws.com",
          [`${issuer}:sub`]: `repo:${owner}@${ownerId}/${repo}@${repoId}:ref:refs/heads/${branch}`,
        },
      }),
    });

    // The role can't change anything itself: it may only switch to the roles `cdk bootstrap`
    // created, which upload assets and run CloudFormation.
    const qualifier = DefaultStackSynthesizer.DEFAULT_QUALIFIER;
    this.deployRole.addToPolicy(
      new PolicyStatement({
        actions: ["sts:AssumeRole"],
        resources: ["deploy", "file-publishing", "lookup"].map(
          (name) =>
            `arn:${this.partition}:iam::${this.account}:role/cdk-${qualifier}-${name}-role-${this.account}-${this.region}`,
        ),
      }),
    );

    new CfnOutput(this, "DeployRoleArn", { value: this.deployRole.roleArn });
  }
}
