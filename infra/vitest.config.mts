import { defineConfig } from "vitest/config";

export default defineConfig({
  // Synthesizing every stack with cdk-nag takes a few seconds.
  test: { name: "infra", environment: "node", testTimeout: 30_000 },
});
