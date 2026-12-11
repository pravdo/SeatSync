import { App } from "aws-cdk-lib";
import { Code } from "aws-cdk-lib/aws-lambda";
import path from "node:path";
import { config } from "./config.ts";
import { addSeatSync } from "./seatsync.ts";

const alertEmail = process.env["SEATSYNC_ALERT_EMAIL"];
if (!alertEmail) {
  throw new Error(
    "Set SEATSYNC_ALERT_EMAIL (e.g. in infra/.env) to the address that should get budget alerts.",
  );
}

// Built by `nx run infra:synth`, which builds the services and the web app first.
const root = path.resolve(import.meta.dirname, "../..");
const asset = (dir: string) => Code.fromAsset(path.join(root, dir));

addSeatSync(new App(), {
  env: { account: process.env["CDK_DEFAULT_ACCOUNT"], region: config.region },
  alertEmail,
  code: {
    catalog: asset("dist/services/catalog"),
    booking: asset("dist/services/booking"),
    analytics: asset("dist/services/analytics"),
    payments: asset("services/payments/src/Payments.Api/bin/Release/net10.0/publish"),
  },
  siteDir: path.join(root, "dist/apps/web/browser"),
});
