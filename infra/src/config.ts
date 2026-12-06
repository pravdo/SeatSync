import { RetentionDays } from "aws-cdk-lib/aws-logs";

/** Settings for the one `demo` environment. */
export const config = {
  region: "eu-central-1",
  tags: { project: "seatsync", environment: "demo" },
  monthlyBudgetUsd: 25,
  logRetention: RetentionDays.TWO_WEEKS,
  localWebOrigin: "http://localhost:4200",
  /** Caps requests per second across the whole API, so a runaway client can't run up a bill. */
  apiThrottle: { rateLimit: 50, burstLimit: 100 },
  /** Where CI deploys from (see GitHubStack). */
  github: { repo: "pravdo/SeatSync", branch: "main" },
};
