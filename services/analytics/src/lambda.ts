import { createLambdaHandler } from "@seatsync/shared-nest";
import { createApp } from "./app.module";

/** Entry point on AWS Lambda. */
export const handler = createLambdaHandler(() => createApp());
