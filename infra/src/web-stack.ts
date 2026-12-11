import { CfnOutput, Stack, Validations, type StackProps } from "aws-cdk-lib";
import {
  Distribution,
  HttpVersion,
  PriceClass,
  ResponseHeadersPolicy,
  ViewerProtocolPolicy,
} from "aws-cdk-lib/aws-cloudfront";
import { S3BucketOrigin } from "aws-cdk-lib/aws-cloudfront-origins";
import { BlockPublicAccess, Bucket, BucketEncryption } from "aws-cdk-lib/aws-s3";
import type { Construct } from "constructs";

/** The Angular app: a private S3 bucket served through CloudFront. */
export class WebStack extends Stack {
  /** e.g. https://d1234abcd.cloudfront.net, the site's public address (no custom domain yet). */
  readonly origin: string;
  readonly bucket: Bucket;
  readonly distribution: Distribution;

  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const bucket = (this.bucket = new Bucket(this, "Site", {
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      encryption: BucketEncryption.S3_MANAGED,
      enforceSSL: true,
    }));

    const distribution = (this.distribution = new Distribution(this, "Cdn", {
      // Only CloudFront can read the bucket (origin access control).
      defaultBehavior: {
        origin: S3BucketOrigin.withOriginAccessControl(bucket),
        viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        // HSTS, no framing, no MIME sniffing, strict referrer. A Content-Security-Policy comes later.
        responseHeadersPolicy: ResponseHeadersPolicy.SECURITY_HEADERS,
      },
      defaultRootObject: "index.html",
      errorResponses: [403, 404].map((httpStatus) => ({
        httpStatus,
        responseHttpStatus: 200,
        responsePagePath: "/index.html",
      })),
      priceClass: PriceClass.PRICE_CLASS_100,
      httpVersion: HttpVersion.HTTP2_AND_3,
    }));

    this.origin = `https://${distribution.distributionDomainName}`;
    new CfnOutput(this, "SiteUrl", { value: this.origin });
    new CfnOutput(this, "SiteBucket", { value: bucket.bucketName });
    new CfnOutput(this, "DistributionId", { value: distribution.distributionId });

    Validations.of(this).acknowledge(
      {
        id: "AwsSolutions-S1",
        reason: "Access logs for a static demo site aren't worth the storage.",
      },
      { id: "AwsSolutions-CFR1", reason: "Public demo: no geo restriction." },
      { id: "AwsSolutions-CFR2", reason: "WAF costs at least $5/month; over budget for a demo." },
      {
        id: "AwsSolutions-CFR3",
        reason: "Access logs for a static demo site aren't worth the storage.",
      },
      {
        id: "AwsSolutions-CFR4",
        reason: "No custom domain yet; the default certificate fixes TLS 1.0 as minimum.",
      },
    );
  }
}
