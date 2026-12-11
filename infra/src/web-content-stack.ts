import { Stack, Validations, type StackProps } from "aws-cdk-lib";
import type { Distribution } from "aws-cdk-lib/aws-cloudfront";
import { LogGroup } from "aws-cdk-lib/aws-logs";
import type { Bucket } from "aws-cdk-lib/aws-s3";
import { BucketDeployment, CacheControl, Source } from "aws-cdk-lib/aws-s3-deployment";
import type { Construct } from "constructs";
import { config } from "./config.ts";

export interface WebContentStackProps extends StackProps {
  bucket: Bucket;
  distribution: Distribution;
  /** The built Angular app (dist/apps/web/browser). */
  siteDir: string;
  /** Served as /config.json, so one build works in every environment. */
  appConfig: Record<string, string>;
}

/**
 * Uploads the web app and its config.json. A separate stack because it needs both the web stack
 * (bucket, CDN) and the shared stack (API, Cognito), and the shared stack already uses the web
 * stack's address.
 */
export class WebContentStack extends Stack {
  constructor(scope: Construct, id: string, props: WebContentStackProps) {
    super(scope, id, props);

    new BucketDeployment(this, "Site", {
      sources: [Source.asset(props.siteDir), Source.jsonData("config.json", props.appConfig)],
      destinationBucket: props.bucket,
      // Browsers revalidate every file (cheap 304s); hashed file names make stale assets impossible.
      cacheControl: [CacheControl.noCache()],
      distribution: props.distribution,
      distributionPaths: ["/*"],
      memoryLimit: 512,
      logGroup: new LogGroup(this, "DeployLogs", { retention: config.logRetention }),
    });

    Validations.of(this).acknowledge(
      {
        id: "AwsSolutions-IAM4",
        reason:
          "CDK's upload helper Lambda uses AWS's basic execution policy; it runs only at deploy.",
      },
      {
        id: "AwsSolutions-IAM5",
        reason: "The upload helper must read and write every object of the site and asset buckets.",
      },
      { id: "AwsSolutions-L1", reason: "CDK manages the upload helper's runtime." },
    );
  }
}
