import { z } from "zod";

export const baseConfigSchema = z.object({
  COGNITO_USER_POOL_ID: z
    .string()
    .regex(/^[a-z]{2}-[a-z]+-\d_\w+$/, "must be a user pool ID like eu-central-1_AbC123"),
  COGNITO_CLIENT_ID: z.string().min(1),
});

/** Parses the environment, or stops startup listing every missing or invalid variable. */
export function loadConfig<S extends z.ZodType>(
  schema: S,
  env: Record<string, string | undefined> = process.env,
): z.infer<S> {
  const result = schema.safeParse(env);
  if (!result.success) throw new Error(`Invalid configuration:\n${z.prettifyError(result.error)}`);
  return result.data;
}
