import { RetentionDays } from "aws-cdk-lib/aws-logs";

/** Settings for the one `demo` environment. */
export const config = {
  region: "eu-central-1",
  tags: { project: "seatsync", environment: "demo" },
  monthlyBudgetUsd: 25,
  logRetention: RetentionDays.TWO_WEEKS,
  localWebOrigin: "http://localhost:4200",
  /** Must be unique in the region: <prefix>.auth.eu-central-1.amazoncognito.com */
  signInDomainPrefix: "seatsync-pravdo",
  /** Caps requests per second across the whole API, so a runaway client can't run up a bill. */
  apiThrottle: { rateLimit: 50, burstLimit: 100 },
  /** Where CI deploys from (see GitHubStack). */
  github: {
    owner: "pravdo",
    repo: "SeatSync",
    // GitHub puts these numeric IDs in its OIDC token, so a re-created repo with the same name
    // (after a rename or delete) can't deploy here. From api.github.com/repos/pravdo/SeatSync.
    ownerId: 40321240,
    repoId: 1473791329,
    branch: "main",
  },
};
